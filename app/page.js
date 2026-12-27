"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ScrollArea } from "@/components/ui/scroll-area";
import ExecutiveKpiGrid from "@/components/Analyticscomponents/ExecutiveKpiGrid";
import BusinessFinancialTally from "@/components/Analyticscomponents/BusinessFinancialTally";
import RevenueVelocityChart from "@/components/Analyticscomponents/RevenueVelocityChart";
import CategoryBreakdownCard from "@/components/Analyticscomponents/CategoryBreakdownCard";
import OperationalActionCenter from "@/components/Analyticscomponents/OperationalActionCenter";
import DailyBriefingCard from "@/components/Analyticscomponents/DailyBriefingCard";
import DailyAiBriefingCard from "@/components/Analyticscomponents/DailyAiBriefingCard";
import AiAgentSummaryCard from "@/components/Analyticscomponents/AiAgentSummaryCard";
import {
  getAnalyticsSummary,
  getRevenueTrends,
  getPropertyTypeAnalytics,
  getBookingStatusAnalytics,
  getOperationsOverview,
} from "@/lib/API/Analytics/Analytics";
import { getDailyBriefing } from "@/lib/API/Automation/Automation";
import { getAdminPendingHosts } from "@/lib/API/Payout/AdminPayout";
import { getAllDisputes } from "@/lib/API/Dispute/Dispute";
import {
  subscribeAdminEvents,
  subscribeAdminConnection,
} from "@/lib/Socket/socketClient";
import { getDashboardRefreshTargets } from "@/lib/operationsQueue";
import {
  RefreshCw,
  Radio,
  WifiOff,
  AlertCircle,
  Clock,
  ArrowRight,
  AlertTriangle,
} from "lucide-react";

const DASHBOARD_SLICES = [
  "summary",
  "bookingStatus",
  "trends",
  "categories",
  "payouts",
  "disputes",
  "operations",
  "automation",
];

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

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [bookingStatus, setBookingStatus] = useState(null);
  const [revenueTrends, setRevenueTrends] = useState([]);
  const [categoryData, setCategoryData] = useState([]);
  const [payoutStats, setPayoutStats] = useState(null);
  const [disputeStats, setDisputeStats] = useState(null);
  const [queueCounts, setQueueCounts] = useState(null);
  const [briefing, setBriefing] = useState(null);
  const [briefingError, setBriefingError] = useState(null);

  const [sliceState, setSliceState] = useState(() => ({
    summary: { loading: true, error: null },
    bookingStatus: { loading: true, error: null },
    trends: { loading: true, error: null },
    categories: { loading: true, error: null },
    payouts: { loading: true, error: null },
    disputes: { loading: true, error: null },
  }));

  const [period, setPeriod] = useState("month");
  const periodRef = useRef(period);
  useEffect(() => {
    periodRef.current = period;
  }, [period]);

  const [connState, setConnState] = useState({
    state: "disconnected",
    connected: false,
    error: null,
  });
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [tallyRefreshKey, setTallyRefreshKey] = useState(0);

  const pendingTargetsRef = useRef(new Set());
  const coalesceTimerRef = useRef(null);

  const setSliceStatus = useCallback((key, patch) => {
    setSliceState((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  }, []);

  const refreshSlices = useCallback(
    async (targets = DASHBOARD_SLICES, overridePeriod = periodRef.current) => {
      const targetSet = new Set(targets);
      const tasks = [];
      let anySucceeded = false;

      if (targetSet.has("summary")) {
        tasks.push(
          (async () => {
            try {
              const res = await getAnalyticsSummary();
              if (res?.success && res?.data) {
                setSummary(res.data);
                setSliceStatus("summary", { loading: false, error: null });
                anySucceeded = true;
              } else {
                setSliceStatus("summary", { loading: false, error: res?.message || "Summary unavailable" });
              }
            } catch (e) {
              setSliceStatus("summary", { loading: false, error: e?.message || "Summary failed" });
            }
          })()
        );
      }

      if (targetSet.has("bookingStatus")) {
        tasks.push(
          (async () => {
            try {
              const res = await getBookingStatusAnalytics();
              if (res?.success && res?.data) {
                setBookingStatus(res.data);
                setSliceStatus("bookingStatus", { loading: false, error: null });
                anySucceeded = true;
              } else {
                setSliceStatus("bookingStatus", { loading: false, error: res?.message || "Booking status unavailable" });
              }
            } catch (e) {
              setSliceStatus("bookingStatus", { loading: false, error: e?.message || "Booking status failed" });
            }
          })()
        );
      }

      if (targetSet.has("trends")) {
        tasks.push(
          (async () => {
            try {
              const res = await getRevenueTrends(overridePeriod);
              if (res?.success && Array.isArray(res?.data)) {
                setRevenueTrends(res.data);
                setSliceStatus("trends", { loading: false, error: null });
                anySucceeded = true;
              } else {
                setSliceStatus("trends", { loading: false, error: res?.message || "Trends unavailable" });
              }
            } catch (e) {
              setSliceStatus("trends", { loading: false, error: e?.message || "Trends failed" });
            }
          })()
        );
      }

      if (targetSet.has("categories")) {
        tasks.push(
          (async () => {
            try {
              const res = await getPropertyTypeAnalytics();
              if (res?.success && Array.isArray(res?.data)) {
                setCategoryData(res.data);
                setSliceStatus("categories", { loading: false, error: null });
                anySucceeded = true;
              } else {
                setSliceStatus("categories", { loading: false, error: res?.message || "Categories unavailable" });
              }
            } catch (e) {
              setSliceStatus("categories", { loading: false, error: e?.message || "Categories failed" });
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
                if (res.stats) setPayoutStats(res.stats);
                setSliceStatus("payouts", { loading: false, error: null });
                anySucceeded = true;
              } else {
                setSliceStatus("payouts", { loading: false, error: res?.message || "Payouts unavailable" });
              }
            } catch (e) {
              setSliceStatus("payouts", { loading: false, error: e?.message || "Payouts failed" });
            }
          })()
        );
      }

      if (targetSet.has("disputes")) {
        tasks.push(
          (async () => {
            try {
              const res = await getAllDisputes({ limit: 1 });
              if (res?.success && res?.stats) {
                setDisputeStats(res.stats);
                setSliceStatus("disputes", { loading: false, error: null });
                anySucceeded = true;
              } else {
                setSliceStatus("disputes", { loading: false, error: res?.message || "Disputes unavailable" });
              }
            } catch (e) {
              setSliceStatus("disputes", { loading: false, error: e?.message || "Disputes failed" });
            }
          })()
        );
      }

      if (targetSet.has("operations")) {
        tasks.push(
          (async () => {
            const overviewRes = await getOperationsOverview().catch(() => null);
            if (overviewRes?.success && overviewRes?.data?.queueCounts) {
              setQueueCounts(overviewRes.data.queueCounts);
              anySucceeded = true;
            }
          })()
        );
      }

      if (targetSet.has("automation")) {
        tasks.push(
          (async () => {
            const brRes = await getDailyBriefing().catch(() => null);
            if (brRes?.success && brRes?.data) {
              setBriefing(brRes.data);
              setBriefingError(null);
              anySucceeded = true;
            } else if (brRes && !brRes.success) {
              setBriefingError(brRes.message || "Daily briefing unavailable");
            }
          })()
        );
      }

      if (targetSet.has("tally")) {
        setTallyRefreshKey((k) => k + 1);
      }

      await Promise.all(tasks);
      if (anySucceeded) setLastSyncedAt(new Date().toISOString());
      setIsRefreshing(false);
    },
    [setSliceStatus]
  );

  const scheduleCoalescedRefresh = useCallback(
    (targets) => {
      const relevant = (targets || []).filter((t) => t !== "activity");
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
    refreshSlices(DASHBOARD_SLICES, periodRef.current);

    const unsubscribeEvents = subscribeAdminEvents(({ event }) => {
      scheduleCoalescedRefresh(getDashboardRefreshTargets(event));
    });

    const unsubscribeConn = subscribeAdminConnection((next) => {
      setConnState(next);
      if (next.connected && next.isReconnect) {
        refreshSlices(DASHBOARD_SLICES, periodRef.current);
        setTallyRefreshKey((k) => k + 1);
      }
    });

    return () => {
      if (coalesceTimerRef.current) clearTimeout(coalesceTimerRef.current);
      if (typeof unsubscribeEvents === "function") unsubscribeEvents();
      if (typeof unsubscribeConn === "function") unsubscribeConn();
    };
  }, [refreshSlices, scheduleCoalescedRefresh]);

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    refreshSlices(DASHBOARD_SLICES, period);
    setTallyRefreshKey((k) => k + 1);
  };

  const handlePeriodChange = (newPeriod) => {
    setPeriod(newPeriod);
    setSliceStatus("trends", { loading: true, error: null });
    refreshSlices(["trends"], newPeriod);
  };

  const kpiError =
    sliceState.summary.error || sliceState.payouts.error || sliceState.disputes.error;

  const openQueueTotal = queueCounts
    ? Number(queueCounts.hostInquiries || 0) +
      Number(queueCounts.propertyApprovals || 0) +
      Number(queueCounts.ownerVerifications || 0) +
      Number(queueCounts.cancellationRequests || 0) +
      Number(queueCounts.openDisputes || 0) +
      Number(queueCounts.openTickets || 0) +
      Number(queueCounts.payoutReviews || 0)
    : null;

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
        {/* Compact Executive Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-700/80">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Executive Command Console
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
              Portfolio revenue, booking velocity &amp; financial reconciliation
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
            <Link
              href="/operations"
              className="px-2.5 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Operations Hub</span>
              {openQueueTotal !== null && openQueueTotal > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[0.625rem] tabular-nums">
                  {openQueueTotal}
                </span>
              )}
              <ArrowRight className="w-3 h-3" />
            </Link>
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shadow-2xs hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              {isRefreshing ? "Syncing..." : "Sync Metrics"}
            </button>
          </div>
        </div>

        {/* Independent KPI partial error banner */}
        {kpiError && (
          <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-1.5 flex items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
            <span>Some KPI metrics failed to refresh ({kpiError}). Showing last valid values.</span>
            <button
              type="button"
              onClick={() => refreshSlices(["summary", "bookingStatus", "payouts", "disputes"])}
              className="font-semibold underline cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* 1. Top Executive KPIs */}
        <ExecutiveKpiGrid
          summary={summary}
          bookingStatus={bookingStatus}
          payoutStats={payoutStats}
          disputeStats={disputeStats}
          loading={sliceState.summary.loading && !summary}
        />

        {/* 2. Revenue Charts & Property Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch">
          <div className="lg:col-span-7 min-w-0">
            <RevenueVelocityChart
              data={revenueTrends}
              period={period}
              onPeriodChange={handlePeriodChange}
              loading={sliceState.trends.loading && revenueTrends.length === 0}
              error={sliceState.trends.error}
              onRetry={() => refreshSlices(["trends"], period)}
            />
          </div>
          <div className="lg:col-span-5 min-w-0">
            <CategoryBreakdownCard
              data={categoryData}
              loading={sliceState.categories.loading && categoryData.length === 0}
              error={sliceState.categories.error}
              onRetry={() => refreshSlices(["categories"])}
            />
          </div>
        </div>

        {/* 3. Supervised AI Agent, Daily AI Briefing & Deterministic Operations Snapshot */}
        <AiAgentSummaryCard />
        <DailyAiBriefingCard />
        <DailyBriefingCard
          briefing={briefing}
          loading={sliceState.summary.loading && !briefing}
          error={briefingError}
          onRetry={() => refreshSlices(["automation"])}
          compact
        />

        {/* 4. Business Financial Tally */}
        <BusinessFinancialTally refreshTrigger={tallyRefreshKey} />

        {/* 5. Quick Actions */}
        <OperationalActionCenter
          payoutStats={payoutStats}
          disputeStats={disputeStats}
          queueCounts={queueCounts}
        />
      </div>
    </ScrollArea>
  );
}
