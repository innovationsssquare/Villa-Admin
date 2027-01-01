"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import Logo from "@/public/Asset/applogo.png";
import LogoDark from "@/public/Asset/applogodark.png";
import Logo2 from "@/public/Asset/icon.png";
import {
  LayoutDashboard,
  PackageSearch,
  Heart,
  ReceiptIndianRupee,
  Users,
  LogOut,
  Pin,
  PinOff,
  ChevronRight,
  ChevronDown,
  PackageCheck,
  List,
  WalletCards,
  Scale,
  LifeBuoy,
  Megaphone,
  Sparkles,
  Film,
  Menu,
  Activity,
  PhoneCall,
  ClipboardList,
  Workflow,
  Bot,
  MessageCircle,
  ServerCog,
  Smartphone,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { logoutAdminSession } from "@/lib/authClient";
import { getOperationsOverview } from "@/lib/API/Analytics/Analytics";
import { getWhatsAppSummary } from "@/lib/API/WhatsApp/WhatsApp";
import { subscribeAdminEvents } from "@/lib/Socket/socketClient";

const SIDEBAR_PIN_KEY = "villa_admin_sidebar_pinned";
export const SIDEBAR_GROUPS_KEY = "villa_admin_sidebar_groups";

const isRouteActive = (pathname, path) => {
  if (path === "/" && pathname === "/") return true;
  if (path === "/") return false;
  const basePathRegex = new RegExp(`^${path}(/|$)`);
  return basePathRegex.test(pathname);
};

export const ADMIN_NAV_GROUPS = [
  {
    key: "overview",
    label: "Overview",
    items: [
      { label: "Dashboard", icon: LayoutDashboard, path: "/" },
      { label: "Operations Hub", icon: ClipboardList, path: "/operations", countKey: "totalOps" },
      { label: "AI Agent Workspace", icon: Bot, path: "/agent" },
      { label: "Automation", icon: Workflow, path: "/automation" },
      { label: "User & Owner Activity", icon: Activity, path: "/activity" },
      { label: "System Health & Logs", icon: ServerCog, path: "/observability" },
      { label: "App Versions", icon: Smartphone, path: "/app-versions" },
    ],
  },
  {
    key: "operations",
    label: "Operations",
    items: [
      { label: "Bookings", icon: PackageCheck, path: "/booking", countKey: "cancellationRequests" },
      { label: "Offline Bookings", icon: Users, path: "/offline-booking" },
      { label: "Host Inquiries", icon: PhoneCall, path: "/host-inquiries", countKey: "hostInquiries" },
    ],
  },
  {
    key: "properties",
    label: "Properties",
    items: [
      { label: "Property Owners", icon: PackageSearch, path: "/property-owner", countKey: "ownerVerifications" },
      { label: "Manage Properties", icon: Heart, path: "/manage-property", countKey: "propertyApprovals" },
      { label: "Categories", icon: List, path: "/categories" },
    ],
  },
  {
    key: "finance",
    label: "Finance",
    items: [
      { label: "Revenue & Commission", icon: ReceiptIndianRupee, path: "/revenue" },
      { label: "Host Payouts", icon: WalletCards, path: "/payouts", countKey: "payoutReviews" },
    ],
  },
  {
    key: "support",
    label: "Support",
    items: [
      { label: "WhatsApp Inbox", icon: MessageCircle, path: "/whatsapp", countKey: "whatsappUnread" },
      { label: "Support & Helpdesk", icon: LifeBuoy, path: "/support", countKey: "openTickets" },
      { label: "Disputes", icon: Scale, path: "/disputes", countKey: "openDisputes" },
    ],
  },
  {
    key: "content",
    label: "Content",
    items: [
      { label: "Announcements", icon: Megaphone, path: "/announcements" },
      { label: "Reels & Promotions", icon: Film, path: "/reels-promotion" },
      { label: "Hero Banners", icon: Sparkles, path: "/hero-banner" },
    ],
  },
];

export const ADMIN_NAV_ITEMS = ADMIN_NAV_GROUPS.flatMap((g) => g.items);

function usePendingNavCounts() {
  const [counts, setCounts] = useState({});

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [opsRes, waRes] = await Promise.all([
          getOperationsOverview().catch(() => null),
          getWhatsAppSummary().catch(() => null),
        ]);
        if (!active) return;
        const c = opsRes?.success && opsRes?.data?.queueCounts ? opsRes.data.queueCounts : {};
        const totalOps =
          Number(c.hostInquiries || 0) +
          Number(c.propertyApprovals || 0) +
          Number(c.ownerVerifications || 0) +
          Number(c.cancellationRequests || 0) +
          Number(c.openDisputes || 0) +
          Number(c.openTickets || 0) +
          Number(c.payoutReviews || 0);
        const whatsappUnread =
          waRes?.success && waRes?.data
            ? Number(waRes.data.unreadConversations || 0)
            : 0;
        setCounts((prev) => ({
          ...prev,
          ...(opsRes?.success && opsRes?.data?.queueCounts ? c : {}),
          ...(opsRes?.success && opsRes?.data?.queueCounts ? { totalOps } : {}),
          ...(waRes?.success ? { whatsappUnread } : {}),
        }));
      } catch {}
    };

    Promise.resolve().then(() => {
      if (active) load();
    });

    const unsub = subscribeAdminEvents(({ event }) => {
      if (event !== "activity_update") load();
    });

    return () => {
      active = false;
      if (typeof unsub === "function") unsub();
    };
  }, []);

  return counts;
}

function useCollapsedGroups(pathname) {
  const [collapsed, setCollapsed] = useState({});

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = localStorage.getItem(SIDEBAR_GROUPS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object") setCollapsed(parsed);
        }
      } catch {}
    });
    return () => {
      active = false;
    };
  }, []);

  const toggleGroup = (key) => {
    setCollapsed((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(SIDEBAR_GROUPS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Always show the group containing the currently active page
  const isExpanded = (group) => {
    const containsActive = group.items.some((item) => isRouteActive(pathname, item.path));
    if (containsActive) return true;
    return !collapsed[group.key];
  };

  return { toggleGroup, isExpanded };
}

function NavGroupList({ pathname, counts, isExpanded, toggleGroup, onNavigate, compact = false }) {
  return (
    <div className="space-y-1.5">
      {ADMIN_NAV_GROUPS.map((group) => {
        const open = isExpanded(group);
        return (
          <div key={group.key}>
            <button
              type="button"
              onClick={() => toggleGroup(group.key)}
              aria-expanded={open}
              className="w-full px-2 py-1 flex items-center justify-between text-[0.625rem] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer select-none"
            >
              <span>{group.label}</span>
              {open ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
            </button>
            {open && (
              <div className="space-y-0.5 mt-0.5">
                {group.items.map((item) => {
                  const active = isRouteActive(pathname, item.path);
                  const badgeCount = item.countKey ? Number(counts[item.countKey] || 0) : 0;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => onNavigate(item.path)}
                      className={cn(
                        "w-full flex items-center justify-between gap-1.5 px-2.5 text-xs leading-snug rounded-md transition-colors cursor-pointer text-left",
                        compact ? "py-1.5" : "py-2",
                        active
                          ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white border border-transparent dark:border-slate-600/80 font-semibold shadow-sm"
                          : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#0F172A]/70 hover:text-[#0F172A] dark:hover:text-white font-medium border border-transparent"
                      )}
                    >
                      <span className="flex items-center min-w-0">
                        <item.icon
                          size={compact ? 14 : 15}
                          className={cn(
                            "mr-2 shrink-0",
                            active ? "text-white" : "text-slate-500 dark:text-slate-400"
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {badgeCount > 0 && (
                        <span
                          className={cn(
                            "px-1.5 py-0.2 rounded-full text-[0.625rem] font-semibold tabular-nums shrink-0",
                            active
                              ? "bg-white/20 text-white"
                              : "bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                          )}
                        >
                          {badgeCount > 99 ? "99+" : badgeCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function MobileSidenavDrawer() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const counts = usePendingNavCounts();
  const { toggleGroup, isExpanded } = useCollapsedGroups(pathname);

  const handleSignOut = async () => {
    await logoutAdminSession();
    setOpen(false);
    router.push("/Signin");
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="Open navigation menu"
          className="md:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-700 dark:text-slate-200 hover:border-slate-400 hover:text-[#0F172A] dark:hover:text-white transition-colors cursor-pointer"
        >
          <Menu className="w-4 h-4" />
        </button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="w-64 p-0 bg-white dark:bg-[#1E293B] border-r border-slate-200 dark:border-slate-700/80 flex flex-col"
      >
        <SheetHeader className="h-11 px-3.5 border-b border-slate-200 dark:border-slate-700/80 flex flex-row items-center justify-start gap-2">
          <SheetTitle className="sr-only">Admin Navigation</SheetTitle>
          <Image
            className="object-contain block dark:hidden h-7 w-auto max-w-[130px]"
            src={Logo}
            alt="Villa Logo"
            height={28}
            width={130}
          />
          <Image
            className="object-contain hidden dark:block h-7 w-auto max-w-[130px]"
            src={LogoDark}
            alt="Villa Logo"
            height={28}
            width={130}
          />
        </SheetHeader>

        <ScrollArea className="flex-1 min-h-0 px-2 py-2">
          <NavGroupList
            pathname={pathname}
            counts={counts}
            isExpanded={isExpanded}
            toggleGroup={toggleGroup}
            onNavigate={(path) => {
              router.push(path);
              setOpen(false);
            }}
          />
        </ScrollArea>

        <div className="p-2.5 border-t border-slate-200 dark:border-slate-700/80">
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold cursor-pointer"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

const Sidenav = () => {
  const [isPinned, setIsPinned] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [userName, setUserName] = useState("Admin");
  const [userAvatar, setUserAvatar] = useState("/placeholder.svg");
  const [currentDate, setCurrentDate] = useState("");
  const hoverTimerRef = useRef(null);
  const router = useRouter();
  const pathname = usePathname();
  const counts = usePendingNavCounts();
  const { toggleGroup, isExpanded: isGroupExpanded } = useCollapsedGroups(pathname);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const name = localStorage.getItem("fullName");
      const avatar = localStorage.getItem("profilePic");
      const savedPin = localStorage.getItem(SIDEBAR_PIN_KEY);

      if (name) setUserName(name);
      if (avatar) setUserAvatar(avatar);
      if (savedPin === "true") setIsPinned(true);

      setCurrentDate(
        new Date().toLocaleDateString("en-GB", {
          weekday: "short",
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      );
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onPeek = (event) => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
      const openState = event?.detail?.open;
      setIsHovered(typeof openState === "boolean" ? openState : (prev) => !prev);
    };
    const onTogglePin = () => {
      setIsPinned((prev) => {
        const next = !prev;
        try {
          localStorage.setItem(SIDEBAR_PIN_KEY, String(next));
        } catch {}
        return next;
      });
    };

    window.addEventListener("villa-admin-sidebar-peek", onPeek);
    window.addEventListener("villa-admin-sidebar-toggle-pin", onTogglePin);
    return () => {
      window.removeEventListener("villa-admin-sidebar-peek", onPeek);
      window.removeEventListener("villa-admin-sidebar-toggle-pin", onTogglePin);
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    };
  }, []);

  const isExpanded = isPinned || isHovered;

  const openHoverDrawer = () => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    setIsHovered(true);
  };

  const scheduleCloseDrawer = () => {
    if (isPinned) return;
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => {
      setIsHovered(false);
    }, 140);
  };

  const togglePin = () => {
    const next = !isPinned;
    setIsPinned(next);
    if (!next) setIsHovered(false);
    try {
      localStorage.setItem(SIDEBAR_PIN_KEY, String(next));
    } catch {}
  };

  const handleSignOut = async () => {
    await logoutAdminSession();
    router.push("/Signin");
  };

  return (
    <div
      className={cn(
        "hidden md:block shrink-0 h-screen relative transition-[width] duration-200 ease-out",
        isPinned ? "w-56" : "w-3"
      )}
    >
      {!isPinned && !isExpanded && (
        <div
          onMouseEnter={openHoverDrawer}
          onClick={openHoverDrawer}
          role="button"
          tabIndex={0}
          aria-label="Reveal navigation sidebar"
          onFocus={openHoverDrawer}
          title="Hover to open sidebar"
          className="fixed inset-y-0 left-0 z-40 w-3 bg-slate-100/90 dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800 hover:w-4 hover:bg-slate-200 dark:hover:bg-slate-800 transition-all duration-150 flex items-center justify-center cursor-pointer group"
        >
          <span className="w-1 h-10 rounded-full bg-slate-300 dark:bg-slate-700 group-hover:bg-slate-500 dark:group-hover:bg-slate-400 transition-colors" />
          <ChevronRight className="w-2.5 h-2.5 text-slate-400 dark:text-slate-500 opacity-0 group-hover:opacity-100 absolute" />
        </div>
      )}

      <aside
        onMouseEnter={openHoverDrawer}
        onMouseLeave={scheduleCloseDrawer}
        onFocusCapture={openHoverDrawer}
        onBlurCapture={(e) => {
          if (!isPinned && !e.currentTarget.contains(e.relatedTarget)) {
            setIsHovered(false);
          }
        }}
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] transition-all duration-200 ease-out overflow-hidden",
          isExpanded
            ? cn(
                "translate-x-0 opacity-100",
                isPinned ? "w-56 shadow-none" : "w-60 shadow-2xl shadow-slate-950/40"
              )
            : "-translate-x-full opacity-0 w-60 pointer-events-none"
        )}
      >
        <div className="shrink-0 border-b border-slate-200 dark:border-slate-700/80 w-full h-11 flex justify-between items-center px-3 bg-white dark:bg-[#1E293B]">
          <div className="flex items-center gap-2 min-w-0">
            <Image
              className="object-contain block dark:hidden h-6 w-auto max-w-[122px]"
              src={Logo}
              alt="Villa Logo"
              height={26}
              width={122}
              priority
            />
            <Image
              className="object-contain hidden dark:block h-6 w-auto max-w-[122px]"
              src={LogoDark}
              alt="Villa Logo"
              height={26}
              width={122}
              priority
            />
          </div>

          <button
            type="button"
            onClick={togglePin}
            aria-label={isPinned ? "Auto-hide sidebar" : "Pin sidebar open"}
            title={isPinned ? "Switch to hover auto-hide" : "Pin sidebar open"}
            className={cn(
              "inline-flex h-7 w-7 items-center justify-center rounded-md border transition-colors cursor-pointer shrink-0",
              isPinned
                ? "bg-[#1E293B] text-white border-[#1E293B] dark:bg-[#334155] dark:text-white dark:border-slate-600"
                : "bg-slate-50 dark:bg-[#0F172A]/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
            )}
          >
            {isPinned ? <PinOff size={13} /> : <Pin size={13} />}
          </button>
        </div>

        <ScrollArea className="flex-1 w-full min-h-0">
          <nav aria-label="Admin Navigation" className="py-2 px-2">
            {!isPinned && (
              <div className="flex items-center justify-end px-2 mb-1">
                <span className="text-[0.625rem] text-slate-400 dark:text-slate-500">
                  Auto-hide
                </span>
              </div>
            )}
            <NavGroupList
              pathname={pathname}
              counts={counts}
              isExpanded={isGroupExpanded}
              toggleGroup={toggleGroup}
              compact
              onNavigate={(path) => {
                router.push(path);
                if (!isPinned) setIsHovered(false);
              }}
            />
          </nav>
        </ScrollArea>

        <div className="shrink-0 w-full border-t border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0F172A]/60 px-2.5 py-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                <Image
                  src={userAvatar || Logo2}
                  alt="User Avatar"
                  width={28}
                  height={28}
                  className="w-full h-full object-cover"
                  onError={() => setUserAvatar("/placeholder.svg")}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate leading-tight">
                  {userName}
                </p>
                <p className="text-[0.625rem] text-slate-500 dark:text-slate-400 truncate leading-tight">
                  {currentDate || "Active Session"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer shrink-0"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};

export default Sidenav;
