"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Check,
  Info,
  MessageSquare,
  Package,
  ShieldAlert,
  Wallet,
  X,
  Building2,
  ExternalLink,
  Wifi,
  WifiOff,
  PhoneCall,
  LifeBuoy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { sanitizeSafeInternalPath } from "@/lib/urlUtils";
import {
  subscribeAdminEvents,
  subscribeAdminConnection,
} from "@/lib/Socket/socketClient";
import {
  extractNotificationId,
  dedupeNotifications,
} from "@/lib/operationsQueue";
import {
  fetchAdminNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
} from "@/lib/API/Notification/Notification";
import { useToast } from "@/components/ui/toast-provider";
import {
  enableAdminWebPush,
  disableAdminWebPush,
  getPushPermissionState,
  getStoredWebPushToken,
  isWebPushConfigured,
  subscribeForegroundAdminPush,
} from "@/lib/webPush";

function formatRelativeTime(dateInput) {
  if (!dateInput) return "Just now";
  try {
    const date = new Date(dateInput);
    if (isNaN(date.getTime())) return "Just now";
    const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
    if (diffSec < 45) return "Just now";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
    return date.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
  } catch {
    return "Just now";
  }
}

function playNotificationChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch {}
}

export default function NotificationSheet() {
  const router = useRouter();
  const { addToast } = useToast();
  const [notifs, setNotifs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [connState, setConnState] = useState({ state: "disconnected", connected: false });
  const [pushState, setPushState] = useState("idle");
  const [pushBusy, setPushBusy] = useState(false);

  // 1. Fetch persisted admin notifications from backend and deduplicate cleanly
  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetchAdminNotifications(1, 50);
      if (res?.success && Array.isArray(res?.data)) {
        const formatted = res.data.map((doc) => {
          const isProp =
            doc.type === "new_property_added" ||
            doc.type === "property_created" ||
            doc.category === "property";
          const persistentId = String(doc._id || doc.id);

          return {
            id: persistentId,
            dedupeKey: doc.data?.propertyId
              ? `prop-${doc.data.propertyId}`
              : doc.data?.disputeId
              ? `dsp-${doc.data.disputeId}`
              : doc.data?.ticketId
              ? `tkt-${doc.data.ticketId}`
              : null,
            type: isProp ? "property" : doc.category || "info",
            title: doc.title,
            description: doc.message,
            time: formatRelativeTime(doc.createdAt),
            createdAt: doc.createdAt,
            read: Boolean(doc.isRead),
            actionUrl: doc.actionButton?.url || (isProp ? "/manage-property" : null),
            data: doc.data,
          };
        });
        setNotifs(dedupeNotifications([], formatted, 50));
      }
    } catch (err) {
      console.warn("Failed to load admin notifications:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const syncPushUiState = useCallback(() => {
    const perm = getPushPermissionState();
    if (perm === "unsupported") {
      setPushState("unsupported");
    } else if (!isWebPushConfigured()) {
      setPushState("unconfigured");
    } else if (perm === "denied") {
      setPushState("denied");
    } else if (perm === "granted" && getStoredWebPushToken()) {
      setPushState("enabled");
    } else {
      setPushState("disabled");
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) syncPushUiState();
    });
    let unsubFcm = () => {};
    if (isWebPushConfigured()) {
      subscribeForegroundAdminPush((payload) => {
        if (!active) return;
        loadNotifications();
        const title = payload?.notification?.title || payload?.data?.title || "Admin Alert";
        const body = payload?.notification?.body || payload?.data?.body || "";
        addToast({ title, description: body, variant: "info" });
      })
        .then((fn) => {
          if (typeof fn === "function") unsubFcm = fn;
        })
        .catch(() => {});
    }
    return () => {
      active = false;
      unsubFcm();
    };
  }, [syncPushUiState, loadNotifications, addToast]);

  const handleToggleBrowserPush = async () => {
    setPushBusy(true);
    try {
      if (pushState === "enabled") {
        await disableAdminWebPush();
        setPushState("disabled");
        addToast({ title: "Browser alerts turned off", description: "You will still receive in-app alerts.", variant: "info" });
      } else {
        const res = await enableAdminWebPush();
        if (res.ok) {
          setPushState("enabled");
          addToast({ title: "Browser alerts enabled", description: "You will receive desktop push notifications.", variant: "success" });
        } else {
          syncPushUiState();
          addToast({ title: "Could not enable alerts", description: res.message, variant: "destructive" });
        }
      }
    } catch (err) {
      addToast({ title: "Could not update browser alerts", description: err?.message || "Unexpected error", variant: "destructive" });
    } finally {
      setPushBusy(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadNotifications();
    });

    const interval = setInterval(loadNotifications, 20000);
    const onFocus = () => loadNotifications();
    window.addEventListener("focus", onFocus);

    const unsubConn = subscribeAdminConnection((next) => {
      setConnState(next);
      if (next.connected && next.isReconnect) {
        loadNotifications();
      }
    });

    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      if (typeof unsubConn === "function") unsubConn();
    };
  }, [loadNotifications]);

  const unreadCount = notifs.filter((n) => !n.read).length;

  // 2. Real-time WebSocket subscription with persistent IDs & fixed addToast
  useEffect(() => {
    const unsubscribe = subscribeAdminEvents(({ event, data }) => {
      let newNotif = null;
      const timeStr = "Just now";
      const stableId = extractNotificationId(event, data);

      switch (event) {
        case "property_created":
        case "broadcast_property_created":
        case "admin_notification_new":
        case "broadcast_admin_notification_new": {
          const isPropertyEvent =
            event.includes("property_created") ||
            data?.category === "property" ||
            data?.type === "new_property_added";

          if (isPropertyEvent) {
            const pType = data?.propertyType || "Property";
            const pName = data?.propertyName || data?.title || "New Listing";
            const ownerInfo = data?.ownerName ? `by ${data.ownerName}` : "by Owner";
            const loc = data?.location ? ` in ${data.location}` : "";

            newNotif = {
              id: stableId || `prop-fallback-${pName}-${ownerInfo}`,
              dedupeKey: data?.propertyId ? `prop-${data.propertyId}` : null,
              type: "property",
              title: data?.title || `New ${pType} Added: ${pName}`,
              description:
                data?.description ||
                data?.message ||
                `Owner ${ownerInfo}${loc} submitted a new ${pType} for approval.`,
              time: timeStr,
              createdAt: data?.timestamp || new Date().toISOString(),
              read: false,
              actionUrl: data?.actionUrl || "/manage-property",
              data: data?.data || data,
            };

            try {
              playNotificationChime();
              addToast({
                title: `New ${pType} Added`,
                description: `${pName} submitted ${ownerInfo}${loc}.`,
                variant: "success",
              });
            } catch {}
          } else if (data?.title || data?.message) {
            newNotif = {
              id: stableId || `notif-${data?.type || "admin"}-${data?.title || ""}`,
              type: data?.category || "info",
              title: data?.title || "Admin Alert",
              description: data?.message || data?.description || "",
              time: timeStr,
              createdAt: data?.createdAt || data?.timestamp || new Date().toISOString(),
              read: false,
              actionUrl: data?.actionButton?.url || data?.actionUrl || null,
              data: data?.data || data,
            };
          }
          break;
        }

        case "new_host_inquiry":
          newNotif = {
            id: stableId || `inq-${data?.phone || "lead"}`,
            type: "inquiry",
            title: `New Host Inquiry: ${data?.fullName || "Prospective Host"}`,
            description: `${data?.propertyType || "Property"} in ${data?.location || "Lonavala"}${data?.bedrooms ? ` (${data.bedrooms} BHK)` : ""}`,
            time: timeStr,
            createdAt: data?.createdAt || new Date().toISOString(),
            read: false,
            actionUrl: "/host-inquiries",
          };
          break;

        case "admin_new_support_ticket":
          newNotif = {
            id: stableId || `tkt-${data?.ticketId || data?.id || "new"}`,
            dedupeKey: data?.ticketId ? `tkt-${data.ticketId}` : null,
            type: "support",
            title: `Support Ticket: ${data?.ticketId || "New"}`,
            description: `${data?.subject || "New ticket"} from ${data?.senderName || data?.source || "User"} [${data?.priority || "medium"}]`,
            time: timeStr,
            createdAt: data?.createdAt || new Date().toISOString(),
            read: false,
            actionUrl: "/support",
          };
          break;

        case "admin_ticket_replied":
          newNotif = {
            id: stableId || `tkt-reply-${data?.ticketId || "x"}`,
            type: "message",
            title: `Ticket Reply: ${data?.ticketId || ""}`,
            description: String(data?.message || "New reply received").slice(0, 140),
            time: timeStr,
            createdAt: new Date().toISOString(),
            read: false,
            actionUrl: "/support",
          };
          break;

        case "admin_new_dispute":
          newNotif = {
            id: stableId || `dsp-${data?.disputeId || "new"}`,
            dedupeKey: data?.disputeId ? `dsp-${data.disputeId}` : null,
            type: "alert",
            title: `Dispute: ${data?.disputeId || "New Case"}`,
            description: `${data?.title || "Complaint filed"} by ${data?.raisedByName || "User"}. Amount: ₹${Number(data?.disputedAmount || 0).toLocaleString("en-IN")} [${data?.priority || "NORMAL"}]`,
            time: timeStr,
            createdAt: data?.createdAt || new Date().toISOString(),
            read: false,
            actionUrl: "/disputes",
          };
          break;

        case "admin_dispute_status_changed":
          newNotif = {
            id: stableId || `dsp-st-${data?.disputeId || "x"}-${data?.status || ""}`,
            type: "alert",
            title: `Dispute Updated: ${data?.disputeId || ""}`,
            description: `Status changed to ${data?.status || "updated"} [${data?.priority || "NORMAL"}]`,
            time: timeStr,
            createdAt: new Date().toISOString(),
            read: false,
            actionUrl: "/disputes",
          };
          break;

        case "admin_dispute_note_added":
          newNotif = {
            id: stableId || `dsp-note-${data?.disputeId || "x"}`,
            type: "message",
            title: `Owner Dispute Response: ${data?.disputeId || ""}`,
            description: String(data?.note || "Owner posted a response").slice(0, 140),
            time: timeStr,
            createdAt: new Date().toISOString(),
            read: false,
            actionUrl: "/disputes",
          };
          break;

        case "admin_dispute_resolved":
          newNotif = {
            id: stableId || `dsp-res-${data?.disputeId || "x"}`,
            type: "success",
            title: `Dispute Resolved: ${data?.disputeId || ""}`,
            description: `Action: ${data?.action || "resolved"}. ${data?.summary || ""}`,
            time: timeStr,
            createdAt: new Date().toISOString(),
            read: false,
            actionUrl: "/disputes",
          };
          break;

        case "admin_dispute_payout_hold":
          newNotif = {
            id: stableId || `hold-${data?.payoutId || "x"}`,
            type: "alert",
            title: "Payout Held (Dispute)",
            description: `Payout ${String(data?.payoutId || "").slice(-6)} placed on hold for dispute ${data?.disputeId || ""}.`,
            time: timeStr,
            createdAt: new Date().toISOString(),
            read: false,
            actionUrl: "/payouts",
          };
          break;

        case "admin_payout_executed":
          newNotif = {
            id: stableId || `pay-${data?.payoutId || "x"}`,
            type: "wallet",
            title: `Payout Sent: ₹${Number(data?.amount || 0).toLocaleString("en-IN")}`,
            description: `Disbursed to ${data?.ownerName || "Host"} via ${data?.mode || "IMPS"}. Ref: ${data?.utr || data?.payoutId || ""}`,
            time: timeStr,
            createdAt: new Date().toISOString(),
            read: false,
            actionUrl: "/payouts",
          };
          break;

        case "admin_settlement_run":
          if (data?.summary?.payoutsMarkedEligible || data?.summary?.payoutsHeldInDispute) {
            newNotif = {
              id: stableId || `settle-${data?.timestamp || "run"}`,
              type: "wallet",
              title: "Settlement Cycle Complete",
              description: `${data.summary.payoutsMarkedEligible || 0} eligible • ${data.summary.payoutsHeldInDispute || 0} held in dispute.`,
              time: timeStr,
              createdAt: data?.timestamp || new Date().toISOString(),
              read: false,
              actionUrl: "/payouts",
            };
          }
          break;

        case "new_booking":
        case "booking_cancelled":
          newNotif = {
            id: stableId || `bk-${event}-${data?.propertyName || ""}`,
            type: "package",
            title: event === "booking_cancelled" ? "Booking Cancelled" : "New Booking Received",
            description: `${data?.propertyName || "Property"} — ₹${Number(data?.totalAmount || 0).toLocaleString("en-IN")}`,
            time: timeStr,
            createdAt: new Date().toISOString(),
            read: false,
            actionUrl: "/booking",
          };
          break;

        case "automation_reminder_new":
        case "daily_briefing_ready":
          newNotif = {
            id: stableId || `auto-${data?.ruleKey || event}`,
            type: "automation",
            title:
              event === "daily_briefing_ready"
                ? `Daily Briefing Ready (${data?.briefing?.dateKey || "Today"})`
                : `Automation: ${data?.ruleName || "Reminder"}`,
            description:
              event === "daily_briefing_ready"
                ? `${data?.briefing?.counts?.checkInsToday ?? 0} check-ins • ${data?.briefing?.counts?.overdueCount ?? 0} overdue tasks`
                : `${data?.createdCount || 0} new • ${data?.escalatedCount || 0} escalated`,
            time: timeStr,
            createdAt: data?.timestamp || new Date().toISOString(),
            read: false,
            actionUrl: event === "daily_briefing_ready" ? "/operations" : "/automation",
          };
          break;

        default:
          break;
      }

      if (newNotif) {
        setNotifs((prev) => dedupeNotifications(prev, newNotif, 50));
      }
    });

    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [addToast]);

  const handleMarkAsRead = async (id, e) => {
    if (e) e.stopPropagation();
    setNotifs((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    // Only call backend for Mongo ObjectIds
    if (/^[a-f0-9]{24}$/i.test(String(id))) {
      try {
        await markNotificationRead(id);
      } catch {}
    }
  };

  const handleDismiss = async (id, e) => {
    if (e) e.stopPropagation();
    setNotifs((prev) => prev.filter((n) => n.id !== id));
    if (/^[a-f0-9]{24}$/i.test(String(id))) {
      try {
        await deleteNotification(id);
      } catch {}
    }
  };

  const handleMarkAllAsRead = async () => {
    setNotifs((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await markAllNotificationsRead();
    } catch {}
  };

  const handleNotificationClick = (notification) => {
    handleMarkAsRead(notification.id);
    const safePath = sanitizeSafeInternalPath(notification.actionUrl);
    if (safePath) {
      setOpen(false);
      router.push(safePath);
    }
  };

  const getIcon = (type) => {
    switch (type) {
      case "property":
        return <Building2 className="h-4 w-4 text-[#1E293B] dark:text-slate-200" />;
      case "inquiry":
        return <PhoneCall className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
      case "support":
        return <LifeBuoy className="h-4 w-4 text-blue-600 dark:text-blue-400" />;
      case "message":
        return <MessageSquare className="h-4 w-4" />;
      case "alert":
        return <ShieldAlert className="h-4 w-4 text-rose-500" />;
      case "wallet":
        return <Wallet className="h-4 w-4 text-[#1E293B] dark:text-slate-200" />;
      case "success":
        return <Check className="h-4 w-4 text-emerald-500" />;
      case "package":
        return <Package className="h-4 w-4 text-amber-500" />;
      case "automation":
        return <Bell className="h-4 w-4 text-[#1E293B] dark:text-slate-200" />;
      default:
        return <Info className="h-4 w-4 text-blue-500" />;
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(val) => {
        setOpen(val);
        if (val) loadNotifications();
      }}
    >
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label="Open notifications"
          className="relative h-7 w-7 cursor-pointer rounded-md border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/80 hover:border-slate-300 dark:hover:border-slate-600"
        >
          <Bell className="h-3.5 w-3.5 text-slate-700 dark:text-slate-300" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-[#1E293B] dark:bg-slate-600 text-[0.625rem] text-white font-semibold">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-md bg-white dark:bg-[#1E293B] border-l border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-slate-100">
        <SheetHeader className="border-b border-slate-100 dark:border-slate-800/80 pb-4">
          <div className="flex items-center justify-between">
            <SheetTitle className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span>Notifications</span>
              <span
                className={cn(
                  "text-xs px-2 py-0.5 rounded-full font-medium border flex items-center gap-1",
                  connState.connected
                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700"
                )}
              >
                {connState.connected ? (
                  <>
                    <Wifi className="w-3 h-3" />
                    Connected
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3 h-3" />
                    Polling
                  </>
                )}
              </span>
            </SheetTitle>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleMarkAllAsRead}
                className="text-[#1E293B] dark:text-slate-200 hover:text-[#0F172A] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs"
              >
                Mark all as read
              </Button>
            )}
          </div>
          {pushState !== "unsupported" && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 px-3 py-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  Browser Push Alerts
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {pushState === "enabled"
                    ? "Enabled on this browser"
                    : pushState === "denied"
                    ? "Blocked in browser settings"
                    : pushState === "unconfigured"
                    ? "Add NEXT_PUBLIC_FIREBASE_VAPID_KEY to enable"
                    : "Get alerts even when this tab is closed"}
                </p>
              </div>
              {pushState === "enabled" || pushState === "disabled" ? (
                <Button
                  type="button"
                  size="sm"
                  variant={pushState === "enabled" ? "outline" : "default"}
                  disabled={pushBusy}
                  onClick={handleToggleBrowserPush}
                  className="h-7 px-2.5 text-[11px] shrink-0"
                >
                  {pushBusy ? "..." : pushState === "enabled" ? "Disable" : "Enable"}
                </Button>
              ) : null}
            </div>
          )}
        </SheetHeader>
        <ScrollArea className="mt-4 h-[calc(90vh-80px)] p-2">
          <div className="flex flex-col gap-3 pr-2">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-neutral-400">
                <Bell className="h-8 w-8 animate-bounce text-[#1E293B]/50 dark:text-slate-400/60 mb-2" />
                <p className="text-xs">Loading notifications...</p>
              </div>
            ) : notifs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Bell className="h-12 w-12 text-muted-foreground mb-4 opacity-40" />
                <h3 className="text-lg font-medium text-neutral-900 dark:text-neutral-100">
                  No notifications
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {`You're all caught up! No alerts right now.`}
                </p>
              </div>
            ) : (
              notifs.map((notification) => (
                <div
                  key={notification.id}
                  onClick={() => handleNotificationClick(notification)}
                  className={cn(
                    "flex gap-3 p-3.5 rounded-xl border transition-all cursor-pointer group",
                    notification.read
                      ? "bg-slate-50/60 dark:bg-slate-900/40 border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                      : "bg-slate-100/70 dark:bg-slate-800/90 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-slate-100 shadow-sm hover:border-slate-400"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg shadow-sm transition-transform group-hover:scale-105",
                      notification.read
                        ? "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                        : "bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-[#1E293B] dark:text-slate-100"
                    )}
                  >
                    {getIcon(notification.type)}
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={cn(
                          "text-sm font-semibold leading-tight",
                          !notification.read
                            ? "text-neutral-900 dark:text-neutral-100"
                            : "text-neutral-700 dark:text-neutral-300"
                        )}
                      >
                        {notification.title}
                      </p>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {!notification.read && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Mark as read"
                            className="h-6 w-6 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-emerald-600 shrink-0"
                            onClick={(e) => handleMarkAsRead(notification.id, e)}
                          >
                            <Check className="h-3 w-3" />
                            <span className="sr-only">Mark as read</span>
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Dismiss"
                          className="h-6 w-6 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-rose-600 shrink-0"
                          onClick={(e) => handleDismiss(notification.id, e)}
                        >
                          <X className="h-3 w-3" />
                          <span className="sr-only">Dismiss</span>
                        </Button>
                      </div>
                    </div>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      {notification.description}
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <p className="text-[10px] text-neutral-400 font-medium">
                        {notification.time}
                      </p>
                      {notification.actionUrl && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E293B] dark:text-slate-200 group-hover:underline">
                          Review
                          <ExternalLink className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
