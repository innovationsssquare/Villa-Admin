"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ScrollArea } from "@/components/ui/scroll-area";
import UserOwnerActivityStrip from "@/components/Analyticscomponents/UserOwnerActivityStrip";
import NeedsAttentionQueue from "@/components/Analyticscomponents/NeedsAttentionQueue";
import TodaysOperations from "@/components/Analyticscomponents/TodaysOperations";
import ActivityTimeline from "@/components/Analyticscomponents/ActivityTimeline";
import DailyBriefingCard from "@/components/Analyticscomponents/DailyBriefingCard";
import AutomatedRemindersPanel from "@/components/Analyticscomponents/AutomatedRemindersPanel";
import {
  getUserOwnerActivity,
  getOperationsOverview,
} from "@/lib/API/Analytics/Analytics";
import {
  getDailyBriefing,
  getAutomationReminders,
  markReminderRead,
  dismissReminder,
  markAllRemindersRead,
} from "@/lib/API/Automation/Automation";
import { getAdminPendingHosts } from "@/lib/API/Payout/AdminPayout";
import { getAllDisputes } from "@/lib/API/Dispute/Dispute";
import { getAllHostInquiries } from "@/lib/API/HostInquiry/HostInquiry";
import { getAllSupportTickets } from "@/lib/API/Support/AdminSupport";
import { GetAllbooking } from "@/lib/API/Booking/Booking";
import { listOwnerVerifications } from "@/lib/API/Owner/Owner";
import { apiFetch } from "@/lib/API/apiClient";
import {
  subscribeAdminEvents,
  subscribeAdminConnection,
} from "@/lib/Socket/socketClient";
import {
  getDashboardRefreshTargets,
  formatSocketActivityEvent,
  mergeActivityTimeline,
} from "@/lib/operationsQueue";
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Radio,
  RefreshCw,
  WifiOff,
} from "lucide-react";

const OPS_SLICES = ["activity", "operations", "payouts", "automation"];

function formatSyncTime(dateIso) {
  if (!dateIso) return "Never";
  try {
    return new Date(dateIso).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "Never";
  }
}

export default function OperationsPage() {
  const [activitySummary, setActivitySummary] = useState(null);
  const [pendingHostsList, setPendingHostsList] = useState([]);
  const [queueCounts, setQueueCounts] = useState(null);
  const [todayIST, setTodayIST] = useState("");
  const [todayOperations, setTodayOperations] = useState(null);
  const [activityFeed, setActivityFeed] = useState([]);
  const [queueSources, setQueueSources] = useState({
    inquiries: [],
    pendingProperties: [],
    verifications: [],
    cancellations: [],
    disputes: [],
    tickets: [],
    payoutReviews: [],
  });
  const [queueFailedSources, setQueueFailedSources] = useState([]);
  const [briefing, setBriefing] = useState(null);
  const [briefingError, setBriefingError] = useState(null);
  const [reminders, setReminders] = useState([]);
  const [reminderCounts, setReminderCounts] = useState(null);
  const [remindersLoading, setRemindersLoading] = useState(true);

  const [sliceState, setSliceState] = useState(() => ({
    activity: { loading: true, error: null },
    operations: { loading: true, error: null },
  }));

  const [connState, setConnState] = useState({
    state: "disconnected",
    connected: false,
    error: null,
  });
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const pendingTargetsRef = useRef(new Set());
  const coalesceTimerRef = useRef(null);

  const setSliceStatus = useCallback((key, patch) => {
    setSliceState((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  }, []);

  const refreshSlices = useCallback(
    async (targets = OPS_SLICES) => {
      const targetSet = new Set(targets);
      const tasks = [];
      let anySucceeded = false;

      if (targetSet.has("activity")) {
        tasks.push(
          (async () => {
            try {
              const res = await getUserOwnerActivity({ limit: 1 });
              if (res?.success && res?.data?.summary) {
                setActivitySummary(res.data.summary);
                setSliceStatus("activity", { loading: false, error: null });
                anySucceeded = true;
              } else {
                setSliceStatus("activity", {
                  loading: false,
                  error: res?.message || "Activity unavailable",
                });
              }
            } catch (e) {
              setSliceStatus("activity", {
                loading: false,
                error: e?.message || "Activity failed",
              });
            }
          })()
        );
      }

      if (targetSet.has("payouts")) {
        tasks.push(
          (async () => {
            try {
              const res = await getAdminPendingHosts();
              if (res?.success) {
                setPendingHostsList(Array.isArray(res.data) ? res.data : []);
                anySucceeded = true;
              }
            } catch {}
          })()
        );
      }

      if (targetSet.has("automation")) {
        tasks.push(
          (async () => {
            const [brRes, remRes] = await Promise.all([
              getDailyBriefing().catch(() => null),
              getAutomationReminders({ limit: 30 }).catch(() => null),
            ]);
            if (brRes?.success && brRes?.data) {
              setBriefing(brRes.data);
              setBriefingError(null);
              anySucceeded = true;
            } else if (brRes && !brRes.success) {
              setBriefingError(brRes.message || "Daily briefing unavailable");
            }
            if (remRes?.success) {
              setReminders(Array.isArray(remRes.data) ? remRes.data : []);
              setReminderCounts(remRes.counts || null);
              anySucceeded = true;
            }
            setRemindersLoading(false);
          })()
        );
      }

      if (targetSet.has("operations")) {
        tasks.push(
          (async () => {
            const overviewRes = await getOperationsOverview().catch(() => null);
            if (overviewRes?.success && overviewRes?.data) {
              const d = overviewRes.data;
              setQueueCounts(d.queueCounts || null);
              setTodayIST(d.todayIST || "");
              setTodayOperations(d.todayOperations || null);
              setQueueSources({
                inquiries: d.queueItems?.inquiries || [],
                pendingProperties: d.queueItems?.pendingProperties || [],
                verifications: d.queueItems?.verifications || [],
                cancellations: d.queueItems?.cancellations || [],
                disputes: d.queueItems?.disputes || [],
                tickets: d.queueItems?.tickets || [],
                payoutReviews: d.queueItems?.payoutReviews || [],
              });
              setActivityFeed((prev) =>
                mergeActivityTimeline(prev, d.recentActivity || [], 25)
              );
              setQueueFailedSources([]);
              setSliceStatus("operations", { loading: false, error: null });
              anySucceeded = true;
              return;
            }

            // Fallback when /Analytics/operations-overview is not yet deployed
            const failed = [];
            const [inqRes, propRes, verRes, cancelRes, dspRes, tktRes] = await Promise.all([
              getAllHostInquiries({ status: "new", limit: 15 }).catch(() => null),
              apiFetch("/Admin/properties/category/all?isapproved=pending&limit=15", {
                fallbackData: [],
                logTag: "Ops Fallback Properties",
              }).catch(() => null),
              listOwnerVerifications({ status: "FINAL_REVIEW", limit: 15 }).catch(() => null),
              GetAllbooking({ status: "cancellation_requested", limit: 15 }).catch(() => null),
              getAllDisputes({ limit: 15 }).catch(() => null),
              getAllSupportTickets({ status: "open", limit: 20 }).catch(() => null),
            ]);

            setQueueSources((prev) => {
              const next = { ...prev };
              if (inqRes?.success) next.inquiries = Array.isArray(inqRes.data) ? inqRes.data : [];
              else failed.push("Inquiries");
              if (propRes?.success) next.pendingProperties = Array.isArray(propRes.data) ? propRes.data : [];
              else failed.push("Properties");
              if (verRes?.success) {
                const list = verRes.data?.list ?? verRes.data;
                next.verifications = Array.isArray(list) ? list : [];
              } else failed.push("KYC");
              if (cancelRes?.success) next.cancellations = Array.isArray(cancelRes.data) ? cancelRes.data : [];
              else failed.push("Cancellations");
              if (dspRes?.success) next.disputes = Array.isArray(dspRes.data) ? dspRes.data : [];
              else failed.push("Disputes");
              if (tktRes?.status === "success" || tktRes?.success) next.tickets = Array.isArray(tktRes.data) ? tktRes.data : [];
              else failed.push("Tickets");
              return next;
            });

            setQueueFailedSources(failed);
            setSliceStatus("operations", {
              loading: false,
              error: failed.length === 6 ? "Operations overview unavailable" : null,
            });
            if (failed.length < 6) anySucceeded = true;
          })()
        );
      }

      await Promise.all(tasks);
      if (anySucceeded) setLastSyncedAt(new Date().toISOString());
      setIsRefreshing(false);
    },
    [setSliceStatus]
  );

  const scheduleCoalescedRefresh = useCallback(
    (targets) => {
      const relevant = (targets || []).filter((t) => OPS_SLICES.includes(t));
      if (relevant.length === 0) return;
      relevant.forEach((t) => pendingTargetsRef.current.add(t));
      if (coalesceTimerRef.current) clearTimeout(coalesceTimerRef.current);
      coalesceTimerRef.current = setTimeout(() => {
        const batch = Array.from(pendingTargetsRef.current);
        pendingTargetsRef.current.clear();
        refreshSlices(batch);
      }, 600);
    },
    [refreshSlices]
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) refreshSlices(OPS_SLICES);
    });

    const unsubscribeEvents = subscribeAdminEvents(({ event, data, timestamp }) => {
      const liveActivity = formatSocketActivityEvent(event, data, timestamp);
      if (liveActivity) {
        setActivityFeed((prev) => mergeActivityTimeline(prev, [liveActivity], 25));
      }
      scheduleCoalescedRefresh(getDashboardRefreshTargets(event));
    });

    const unsubscribeConn = subscribeAdminConnection((next) => {
      setConnState(next);
      if (next.connected && next.isReconnect) {
        refreshSlices(OPS_SLICES);
      }
    });

    return () => {
      active = false;
      if (coalesceTimerRef.current) clearTimeout(coalesceTimerRef.current);
      if (typeof unsubscribeEvents === "function") unsubscribeEvents();
      if (typeof unsubscribeConn === "function") unsubscribeConn();
    };
  }, [refreshSlices, scheduleCoalescedRefresh]);

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    refreshSlices(OPS_SLICES);
  };

  const badgeTone =
    connState.state === "connected"
      ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
      : connState.state === "connecting"
      ? "bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300"
      : connState.state === "error"
      ? "bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300"
      : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300";

  const badgeLabel =
    connState.state === "connected"
      ? "Live Connected"
      : connState.state === "connecting"
      ? "Connecting..."
      : connState.state === "error"
      ? "Socket Error"
      : "Offline";

  return (
    <ScrollArea className="bg-[#F8FAFC] dark:bg-[#0F172A] h-[calc(100vh-44px)] pb-3 text-slate-900 dark:text-slate-100">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-4 py-2.5 space-y-2.5">
        {/* Compact Operations Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-700/80">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Operations Hub
              </h1>
              <div
                title={connState.error ? `Socket: ${connState.error}` : `Socket state: ${connState.state}`}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-full border text-[0.6875rem] font-semibold ${badgeTone}`}
              >
                {connState.state === "connected" ? (
                  <Radio className="w-2.5 h-2.5 text-emerald-500 animate-pulse" />
                ) : connState.state === "error" ? (
                  <AlertCircle className="w-2.5 h-2.5" />
                ) : (
                  <WifiOff className="w-2.5 h-2.5" />
                )}
                {badgeLabel}
              </div>
              <span className="inline-flex items-center gap-1 text-[0.6875rem] text-slate-500 dark:text-slate-400 tabular-nums">
                <Clock className="w-3 h-3" />
                Synced: {formatSyncTime(lastSyncedAt)}
              </span>
            </div>
            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
              Live presence, Needs Attention queue, Today&apos;s Operations &amp; recent activity timeline
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Link
              href="/"
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Dashboard
            </Link>
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              {isRefreshing ? "Syncing..." : "Sync Queue"}
            </button>
          </div>
        </div>

        {/* 1. Live User & Owner Activity */}
        <UserOwnerActivityStrip
          activitySummary={activitySummary}
          loading={sliceState.activity.loading && !activitySummary}
          error={sliceState.activity.error}
          onRetry={() => refreshSlices(["activity"])}
        />

        {/* 1B. Daily Operations Briefing */}
        <DailyBriefingCard
          briefing={briefing}
          loading={remindersLoading && !briefing}
          error={briefingError}
          onRetry={() => refreshSlices(["automation"])}
          compact
        />

        {/* 1C. Automated Reminders */}
        <AutomatedRemindersPanel
          reminders={reminders}
          counts={reminderCounts}
          loading={remindersLoading}
          onMarkRead={async (id) => {
            await markReminderRead(id);
            refreshSlices(["automation"]);
          }}
          onDismiss={async (id) => {
            await dismissReminder(id);
            refreshSlices(["automation"]);
          }}
          onMarkAllRead={async () => {
            await markAllRemindersRead();
            refreshSlices(["automation"]);
          }}
        />

        {/* 2. Needs Attention */}
        <NeedsAttentionQueue
          sources={{ ...queueSources, pendingHosts: pendingHostsList }}
          authoritativeCounts={queueCounts}
          loading={sliceState.operations.loading}
          error={sliceState.operations.error}
          failedSources={queueFailedSources}
          onRetry={() => refreshSlices(["operations", "payouts"])}
          onTaskUpdated={() => refreshSlices(["operations"])}
        />

        {/* 3. Today's Operations & 4. Recent Activity */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-2.5 items-stretch">
          <div className="xl:col-span-7 min-w-0">
            <TodaysOperations
              data={todayOperations}
              todayIST={todayIST}
              loading={sliceState.operations.loading}
              error={sliceState.operations.error}
              onRetry={() => refreshSlices(["operations"])}
            />
          </div>
          <div className="xl:col-span-5 min-w-0">
            <ActivityTimeline
              events={activityFeed}
              loading={sliceState.operations.loading}
              error={sliceState.operations.error}
              onRetry={() => refreshSlices(["operations"])}
            />
          </div>
        </div>
      </div>
    </ScrollArea>
  );
}
