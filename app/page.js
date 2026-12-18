"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import ExecutiveKpiGrid from "@/components/Analyticscomponents/ExecutiveKpiGrid";
import BusinessFinancialTally from "@/components/Analyticscomponents/BusinessFinancialTally";
import RevenueVelocityChart from "@/components/Analyticscomponents/RevenueVelocityChart";
import CategoryBreakdownCard from "@/components/Analyticscomponents/CategoryBreakdownCard";
import OperationalActionCenter from "@/components/Analyticscomponents/OperationalActionCenter";
import UserOwnerActivityStrip from "@/components/Analyticscomponents/UserOwnerActivityStrip";
import {
  getAnalyticsSummary,
  getRevenueTrends,
  getPropertyTypeAnalytics,
  getBookingStatusAnalytics,
  getUserOwnerActivity,
} from "@/lib/API/Analytics/Analytics";
import { getAdminPendingHosts } from "@/lib/API/Payout/AdminPayout";
import { getAllDisputes } from "@/lib/API/Dispute/Dispute";
import { subscribeAdminEvents } from "@/lib/Socket/socketClient";
import { RefreshCw, Radio } from "lucide-react";

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [bookingStatus, setBookingStatus] = useState(null);
  const [revenueTrends, setRevenueTrends] = useState([]);
  const [categoryData, setCategoryData] = useState([]);
  const [payoutStats, setPayoutStats] = useState(null);
  const [disputeStats, setDisputeStats] = useState(null);
  const [activitySummary, setActivitySummary] = useState(null);
  const [period, setPeriod] = useState("month");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [tallyRefreshKey, setTallyRefreshKey] = useState(0);

  const loadAllAnalytics = useCallback(async (selectedPeriod = period) => {
    try {
      const [
        summaryRes,
        bookingStatusRes,
        trendsRes,
        categoriesRes,
        payoutRes,
        disputeRes,
        activityRes,
      ] = await Promise.all([
        getAnalyticsSummary(),
        getBookingStatusAnalytics(),
        getRevenueTrends(selectedPeriod),
        getPropertyTypeAnalytics(),
        getAdminPendingHosts(),
        getAllDisputes({ limit: 1 }),
        getUserOwnerActivity({ limit: 1 }),
      ]);

      if (summaryRes?.success && summaryRes?.data) {
        setSummary(summaryRes.data);
      }
      if (bookingStatusRes?.success && bookingStatusRes?.data) {
        setBookingStatus(bookingStatusRes.data);
      }
      if (trendsRes?.success && Array.isArray(trendsRes?.data)) {
        setRevenueTrends(trendsRes.data);
      }
      if (categoriesRes?.success && Array.isArray(categoriesRes?.data)) {
        setCategoryData(categoriesRes.data);
      }
      if (payoutRes?.success && payoutRes?.stats) {
        setPayoutStats(payoutRes.stats);
      }
      if (disputeRes?.success && disputeRes?.stats) {
        setDisputeStats(disputeRes.stats);
      }
      if (activityRes?.success && activityRes?.data?.summary) {
        setActivitySummary(activityRes.data.summary);
      }
    } catch (err) {
      console.warn("Failed to load dashboard metrics:", err?.message || err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [period]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadAllAnalytics(period);
    });

    // Real-time socket event subscription for live updates
    const unsubscribe = subscribeAdminEvents(() => {
      // Re-fetch metrics silently when an administrative event arrives
      loadAllAnalytics(period);
      setTallyRefreshKey((k) => k + 1);
    });

    return () => {
      active = false;
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [period, loadAllAnalytics]);

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    loadAllAnalytics(period);
    setTallyRefreshKey((k) => k + 1);
  };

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
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[0.6875rem] font-semibold">
                <Radio className="w-2.5 h-2.5 text-emerald-500 animate-pulse" />
                Live Node
              </div>
            </div>
            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
              Portfolio revenue, guest disputes, host settlements & booking velocity
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shadow-2xs hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              />
              {isRefreshing ? "Syncing..." : "Sync Metrics"}
            </button>
          </div>
        </div>

        {/* 1. Top Executive KPIs */}
        <ExecutiveKpiGrid
          summary={summary}
          bookingStatus={bookingStatus}
          payoutStats={payoutStats}
          disputeStats={disputeStats}
          loading={loading}
        />

        {/* Live User & Owner Activity Overview */}
        <UserOwnerActivityStrip
          activitySummary={activitySummary}
          loading={loading}
        />

        {/* 2. Business Financial Tally & Actual Revenue */}
        <BusinessFinancialTally refreshTrigger={tallyRefreshKey} />

        {/* 3. Analytics Split Row for 14-inch Screen Density */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch">
          <div className="lg:col-span-7 min-w-0">
            <RevenueVelocityChart
              data={revenueTrends}
              period={period}
              onPeriodChange={(newPeriod) => {
                setPeriod(newPeriod);
              }}
              loading={loading}
            />
          </div>
          <div className="lg:col-span-5 min-w-0">
            <CategoryBreakdownCard
              data={categoryData}
              loading={loading}
            />
          </div>
        </div>

        {/* 4. Operational Command Hub */}
        <OperationalActionCenter
          payoutStats={payoutStats}
          disputeStats={disputeStats}
        />
      </div>
    </ScrollArea>
  );
}
