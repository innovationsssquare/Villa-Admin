"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/components/ui/toast-provider";
import { getUserOwnerActivity } from "@/lib/API/Analytics/Analytics";
import { subscribeAdminEvents } from "@/lib/Socket/socketClient";
import { cn } from "@/lib/utils";
import {
  Activity,
  Building2,
  Copy,
  ExternalLink,
  Globe,
  MessageSquare,
  MonitorSmartphone,
  MoreVertical,
  Radio,
  RefreshCw,
  Search,
  Smartphone,
  UserCheck,
  Users,
  Wifi,
  X,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
} from "lucide-react";
import { TablePaginationBar } from "@/components/ui/data-table-controls";

function formatRelativeTime(iso) {
  if (!iso) return "Never";
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return "—";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatExactTime(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

export default function UserOwnerActivityPage() {
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [channelFilter, setChannelFilter] = useState("all");
  const [timeframeFilter, setTimeframeFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [activityPage, setActivityPage] = useState(1);
  const [activityLimit, setActivityLimit] = useState(20);
  const [activitySortBy, setActivitySortBy] = useState("createdAt");
  const [activitySortOrder, setActivitySortOrder] = useState("desc");
  const [activityData, setActivityData] = useState(null);
  const debounceTimerRef = useRef(null);
  const { addToast } = useToast();

  const handleCopyAccountId = useCallback(
    async (accountId, label) => {
      if (!accountId) return;
      try {
        await navigator.clipboard.writeText(accountId);
        addToast({
          title: "Account ID Copied",
          description: `${label || "Account"}: ${accountId}`,
          variant: "default",
        });
      } catch {}
    },
    [addToast]
  );

  const applyResponse = useCallback((res) => {
    if (res?.success && res?.data) {
      setActivityData(res.data);
      setErrorMsg(null);
    } else {
      setErrorMsg(res?.message || "Failed to load user and owner activity");
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  const fetchActivity = useCallback(
    async ({
      role = roleFilter,
      status = statusFilter,
      channel = channelFilter,
      timeframe = timeframeFilter,
      search = searchQuery,
      page = activityPage,
      limit = activityLimit,
      sortBy = activitySortBy,
      sortOrder = activitySortOrder,
    } = {}) => {
      const res = await getUserOwnerActivity({
        role,
        status,
        channel,
        timeframe,
        search: search.trim(),
        page,
        limit,
        sortBy,
        sortOrder,
      });
      applyResponse(res);
    },
    [
      roleFilter,
      statusFilter,
      channelFilter,
      timeframeFilter,
      searchQuery,
      activityPage,
      activityLimit,
      activitySortBy,
      activitySortOrder,
      applyResponse,
    ]
  );

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      getUserOwnerActivity({
        role: roleFilter,
        status: statusFilter,
        channel: channelFilter,
        timeframe: timeframeFilter,
        search: searchQuery.trim(),
        page: activityPage,
        limit: activityLimit,
        sortBy: activitySortBy,
        sortOrder: activitySortOrder,
      }).then((res) => {
        if (!active) return;
        applyResponse(res);
      });
    }, searchQuery ? 250 : 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    roleFilter,
    statusFilter,
    channelFilter,
    timeframeFilter,
    searchQuery,
    activityPage,
    activityLimit,
    activitySortBy,
    activitySortOrder,
    applyResponse,
  ]);

  useEffect(() => {
    const unsubscribe = subscribeAdminEvents((evt) => {
      if (evt?.event && evt.event !== "activity_update" && evt.event !== "owner_registered") {
        return;
      }
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        fetchActivity();
      }, 1500);
    });

    const pollInterval = setInterval(() => {
      fetchActivity();
    }, 30000);

    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      clearInterval(pollInterval);
    };
  }, [fetchActivity]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchActivity();
  };

  const summary = activityData?.summary || {};
  const onlineNow = summary.onlineNow || { users: 0, owners: 0, total: 0, totalSockets: 0 };
  const activeSessions = summary.activeSessions || {
    users: 0,
    owners: 0,
    total: 0,
    webUsers: 0,
    appUsers: 0,
    webOwners: 0,
    appOwners: 0,
  };
  const active15m = summary.activeLast15m || { users: 0, owners: 0, total: 0 };
  const active24h = summary.activeLast24h || { users: 0, owners: 0, total: 0 };
  const loginsToday = summary.loginsToday || { users: 0, owners: 0, total: 0 };
  const newSignups7d = summary.newSignupsLast7d || { users: 0, owners: 0, total: 0 };
  const totals = summary.totals || { users: 0, owners: 0, verifiedOwners: 0, pendingOwners: 0 };

  const rows = Array.isArray(activityData?.activity) ? activityData.activity : [];

  return (
    <ScrollArea className="bg-[#F8FAFC] dark:bg-[#0F172A] h-[calc(100vh-44px)] pb-4 text-slate-900 dark:text-slate-100">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-4 py-2.5 space-y-2.5">
        {/* Compact Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-700/80">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#1E293B] dark:text-slate-200" />
                User &amp; Owner Activity
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[0.6875rem] font-semibold tabular-nums">
                <Radio className="w-2.5 h-2.5 text-emerald-500 animate-pulse" />
                {onlineNow.total} Online ({onlineNow.users} Users · {onlineNow.owners} Owners)
              </span>
            </div>
            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
              Live signed-in counts, website vs mobile app presence, and recent user &amp; host logins
            </p>
          </div>

          <div className="flex items-center gap-2">
            {activityData?.generatedAt ? (
              <span className="text-[0.6875rem] text-slate-400 dark:text-slate-500 hidden md:inline tabular-nums">
                Synced {formatExactTime(activityData.generatedAt)}
              </span>
            ) : null}
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshing}
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shadow-2xs hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              <RefreshCw className={cn("w-3.5 h-3.5", refreshing && "animate-spin")} />
              {refreshing ? "Syncing..." : "Refresh"}
            </button>
          </div>
        </div>

        {/* Top 4 Activity KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {/* Card 1: Logged-In Sessions */}
          <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[0.625rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                Logged-In Accounts
              </span>
              <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 border border-slate-200/70 dark:border-slate-700/70 text-[#1E293B] dark:text-slate-200 shrink-0">
                <UserCheck className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums leading-tight">
              {activeSessions.total}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-1">
                active
              </span>
            </div>
            <div className="flex items-center gap-2 text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-1 tabular-nums flex-wrap">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {activeSessions.users} Users
              </span>
              <span className="text-slate-300 dark:text-slate-600">•</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {activeSessions.owners} Owners
              </span>
            </div>
          </div>

          {/* Card 2: Live Online / Active 15m */}
          <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[0.625rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                Online / Active (15m)
              </span>
              <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400 shrink-0">
                <Wifi className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums leading-tight">
              {active15m.total}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-1">
                ({onlineNow.total} live socket)
              </span>
            </div>
            <div className="flex items-center gap-2 text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-1 tabular-nums flex-wrap">
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                {active15m.users} Users
              </span>
              <span className="text-slate-300 dark:text-slate-600">•</span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {active15m.owners} Owners
              </span>
            </div>
          </div>

          {/* Card 3: Website vs App Split */}
          <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[0.625rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                Website vs Mobile App
              </span>
              <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 border border-slate-200/70 dark:border-slate-700/70 text-[#1E293B] dark:text-slate-200 shrink-0">
                <MonitorSmartphone className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums leading-tight">
              {activeSessions.webUsers + activeSessions.webOwners}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400 mx-1">
                Web ·
              </span>
              {activeSessions.appUsers + activeSessions.appOwners}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-1">
                App
              </span>
            </div>
            <div className="flex items-center gap-2 text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-1 tabular-nums truncate">
              <span>Web: {activeSessions.webUsers}U / {activeSessions.webOwners}O</span>
              <span className="text-slate-300 dark:text-slate-600">•</span>
              <span>App: {activeSessions.appUsers}U / {activeSessions.appOwners}O</span>
            </div>
          </div>

          {/* Card 4: Today & Directory Totals */}
          <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[0.625rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                Logins Today / Total
              </span>
              <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 border border-slate-200/70 dark:border-slate-700/70 text-[#1E293B] dark:text-slate-200 shrink-0">
                <Users className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums leading-tight">
              {loginsToday.total} today
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-1.5">
                ({active24h.total} / 24h)
              </span>
            </div>
            <div className="flex items-center gap-2 text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-1 tabular-nums truncate">
              <span>Total: {totals.users} Users · {totals.owners} Owners</span>
              {newSignups7d.total > 0 && (
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  +{newSignups7d.total} (7d)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-2.5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* Role Filter */}
            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-[#0F172A] p-0.5 border border-slate-200 dark:border-slate-700">
              {[
                { id: "all", label: "All Accounts" },
                { id: "user", label: `Users (${totals.users})` },
                { id: "owner", label: `Owners (${totals.owners})` },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRoleFilter(opt.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer",
                    roleFilter === opt.id
                      ? "bg-[#1E293B] text-white dark:bg-[#334155]"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Session Status Filter */}
            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-[#0F172A] p-0.5 border border-slate-200 dark:border-slate-700">
              {[
                { id: "all", label: "All Status" },
                { id: "online", label: "Online Now" },
                { id: "active", label: "Logged In" },
                { id: "signed_out", label: "Signed Out" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  className={cn(
                    "px-2 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer",
                    statusFilter === opt.id
                      ? "bg-[#1E293B] text-white dark:bg-[#334155]"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Channel Filter */}
            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-[#0F172A] p-0.5 border border-slate-200 dark:border-slate-700">
              {[
                { id: "all", label: "All Platforms" },
                { id: "web", label: "Website" },
                { id: "app", label: "Mobile App" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setChannelFilter(opt.id)}
                  className={cn(
                    "px-2 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer",
                    channelFilter === opt.id
                      ? "bg-[#1E293B] text-white dark:bg-[#334155]"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Timeframe Filter */}
            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-[#0F172A] p-0.5 border border-slate-200 dark:border-slate-700">
              {[
                { id: "all", label: "All Time" },
                { id: "today", label: "Today" },
                { id: "24h", label: "Last 24h" },
                { id: "7d", label: "Last 7 Days" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTimeframeFilter(opt.id)}
                  className={cn(
                    "px-2 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer",
                    timeframeFilter === opt.id
                      ? "bg-[#1E293B] text-white dark:bg-[#334155]"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative w-full lg:w-64 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, device..."
              className="pl-8 pr-8 h-8 text-xs bg-slate-50 dark:bg-[#0F172A]/80 border-slate-200 dark:border-slate-700 rounded-lg"
            />
            {searchQuery ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        {errorMsg ? (
          <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={handleManualRefresh}
              className="font-semibold underline cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        ) : null}

        {/* Activity Table */}
        <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Session &amp; Activity Ledger
              </h2>
              <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                Showing {rows.length} of {activityData?.totalMatching ?? rows.length} matching accounts
              </p>
            </div>
            <span className="text-[0.6875rem] text-slate-400 dark:text-slate-500 tabular-nums">
              {totals.verifiedOwners} Verified · {totals.pendingOwners} Pending Owners
            </span>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="activity-table-caption"
            className="overflow-auto max-h-[58vh]"
          >
            <table className="w-full text-left text-xs border-collapse">
              <caption id="activity-table-caption" className="sr-only">
                User and owner login sessions, platform channels, and recent activity timestamps
              </caption>
              <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-700 text-[0.6875rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    <button type="button" onClick={() => { setActivitySortBy("name"); setActivitySortOrder(activitySortBy === "name" && activitySortOrder === "asc" ? "desc" : "asc"); setActivityPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                      Account {activitySortBy === "name" ? (activitySortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                    </button>
                  </th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">
                    <button type="button" onClick={() => { setActivitySortBy("role"); setActivitySortOrder(activitySortBy === "role" && activitySortOrder === "asc" ? "desc" : "asc"); setActivityPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                      Role {activitySortBy === "role" ? (activitySortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                    </button>
                  </th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">
                    <button type="button" onClick={() => { setActivitySortBy("isOnlineNow"); setActivitySortOrder(activitySortBy === "isOnlineNow" && activitySortOrder === "desc" ? "asc" : "desc"); setActivityPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                      Session State {activitySortBy === "isOnlineNow" ? (activitySortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                    </button>
                  </th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Platform &amp; Device</th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">
                    <button type="button" onClick={() => { setActivitySortBy("lastActiveAt"); setActivitySortOrder(activitySortBy === "lastActiveAt" && activitySortOrder === "desc" ? "asc" : "desc"); setActivityPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                      Last Active {activitySortBy === "lastActiveAt" ? (activitySortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                    </button>
                  </th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">
                    <button type="button" onClick={() => { setActivitySortBy("createdAt"); setActivitySortOrder(activitySortBy === "createdAt" && activitySortOrder === "desc" ? "asc" : "desc"); setActivityPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                      Joined / Last Login {activitySortBy === "createdAt" ? (activitySortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                    </button>
                  </th>
                  <th className="py-2.5 px-2.5 w-12 whitespace-nowrap text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-1.5 text-slate-400" />
                      Loading user &amp; owner activity...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      No matching users or owners found for the selected filters.
                    </td>
                  </tr>
                ) : (
                  rows.map((item) => (
                    <tr
                      key={`${item.role}-${item.id}`}
                      className="hover:bg-slate-50/80 dark:hover:bg-[#0F172A]/50 transition-colors"
                    >
                      <th scope="row" className="py-2 px-3 font-normal text-left">
                        <div className="flex items-center gap-2 min-w-[160px] max-w-[230px]">
                          <Avatar className="h-7 w-7 rounded-lg ring-1 ring-slate-200 dark:ring-slate-700 shrink-0">
                            <AvatarImage src={item.profilePic || "/placeholder.svg"} alt={item.name} />
                            <AvatarFallback className="text-[0.625rem] font-bold bg-[#1E293B] text-white">
                              {(item.name || "U").slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white truncate" title={item.name}>
                              {item.name}
                            </p>
                            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 truncate">
                              {item.email || item.phoneMasked || `ID: ${item.id.slice(-6)}`}
                            </p>
                          </div>
                        </div>
                      </th>

                      <td className="py-2 px-2.5 whitespace-nowrap">
                        {item.role === "owner" ? (
                          <Badge className="bg-[#1E293B] text-white dark:bg-[#334155] border border-transparent text-[0.6875rem] font-semibold px-2 py-0.5 gap-1">
                            <Building2 className="w-3 h-3" />
                            Owner {item.isVerified ? "· Verified" : ""}
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 text-[0.6875rem] font-semibold px-2 py-0.5 gap-1"
                          >
                            <Users className="w-3 h-3" />
                            User
                          </Badge>
                        )}
                      </td>

                      <td className="py-2 px-2.5 whitespace-nowrap tabular-nums">
                        {item.isOnlineNow ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 text-[0.6875rem] font-semibold text-emerald-700 dark:text-emerald-300">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Online Now ({item.activeSessionCount})
                          </span>
                        ) : item.hasActiveSession ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[0.6875rem] font-semibold text-slate-700 dark:text-slate-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-500 dark:bg-slate-400" />
                            Logged In ({item.activeSessionCount})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 px-2 py-0.5 text-[0.6875rem] font-medium text-slate-400 dark:text-slate-500">
                            Signed Out
                          </span>
                        )}
                      </td>

                      <td className="py-2 px-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                          {item.channel === "web" ? (
                            <Globe className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                          ) : item.channel === "app" ? (
                            <Smartphone className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                          ) : (
                            <MonitorSmartphone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          )}
                          <span className="truncate max-w-[140px]" title={item.deviceLabel}>
                            {item.channel === "web"
                              ? `Website · ${item.deviceLabel}`
                              : item.channel === "app"
                              ? `App · ${item.deviceLabel}`
                              : item.deviceLabel}
                          </span>
                        </div>
                      </td>

                      <td className="py-2 px-2.5 whitespace-nowrap tabular-nums">
                        <span
                          className="font-medium text-slate-800 dark:text-slate-200"
                          title={formatExactTime(item.lastActiveAt)}
                        >
                          {formatRelativeTime(item.lastActiveAt)}
                        </span>
                      </td>

                      <td className="py-2 px-2.5 whitespace-nowrap tabular-nums text-slate-500 dark:text-slate-400">
                        {formatExactTime(item.lastLoginAt)}
                      </td>

                      <td className="py-2 px-2.5 w-12 whitespace-nowrap text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              aria-label={`Actions for ${item.name}`}
                              title="Actions"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A]/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 transition-colors cursor-pointer"
                            >
                              <MoreVertical className="w-3.5 h-3.5" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="w-48 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 shadow-lg"
                          >
                            <DropdownMenuLabel className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 truncate">
                              {item.name}
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                            {item.whatsappUrl ? (
                              <DropdownMenuItem asChild className="cursor-pointer focus:bg-slate-100 dark:focus:bg-slate-800">
                                <a
                                  href={item.whatsappUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400"
                                >
                                  <MessageSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                  <span>Chat on WhatsApp</span>
                                </a>
                              </DropdownMenuItem>
                            ) : null}
                            {item.role === "owner" ? (
                              <DropdownMenuItem asChild className="cursor-pointer focus:bg-slate-100 dark:focus:bg-slate-800">
                                <Link
                                  href={`/property-owner/Viewdetails/${encodeURIComponent(item.id)}`}
                                  className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-100"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                  <span>View Host Profile</span>
                                </Link>
                              </DropdownMenuItem>
                            ) : null}
                            <DropdownMenuItem
                              onSelect={() => handleCopyAccountId(item.id, item.name)}
                              className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300 focus:bg-slate-100 dark:focus:bg-slate-800"
                            >
                              <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                              <span>Copy Account ID</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="p-2.5 border-t border-slate-200 dark:border-slate-700/80">
            <TablePaginationBar
              page={activityData?.pagination?.page || activityPage}
              limit={activityData?.pagination?.limit || activityLimit}
              total={activityData?.pagination?.total ?? activityData?.totalMatching ?? rows.length}
              totalPages={activityData?.pagination?.totalPages || 1}
              itemLabel="accounts"
              onPageChange={(p) => setActivityPage(p)}
              onLimitChange={(l) => { setActivityLimit(l); setActivityPage(1); }}
            />
          </div>
        </div>
      </div>
    </ScrollArea>
  );
}
