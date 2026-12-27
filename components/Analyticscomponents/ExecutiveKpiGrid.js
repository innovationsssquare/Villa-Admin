"use client";

import React from "react";
import {
  TrendingUp,
  ReceiptIndianRupee,
  CalendarCheck,
  WalletCards,
  Scale,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  Clock,
  AlertCircle,
} from "lucide-react";
import Link from "next/link";

export default function ExecutiveKpiGrid({ summary, bookingStatus, payoutStats, disputeStats, loading }) {
  const formatCurrency = (val) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val || 0);
  };

  if (loading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-24 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3 animate-pulse shadow-2xs flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className="h-3 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="w-7 h-7 bg-slate-200 dark:bg-slate-700 rounded-lg" />
            </div>
            <div>
              <div className="h-5 w-28 bg-slate-200 dark:bg-slate-700 rounded mb-1.5" />
              <div className="h-3 w-36 bg-slate-100 dark:bg-slate-800 rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const totalRev = summary?.totalRevenue || 0;
  const paidRev = summary?.totalPaidAmount || 0;
  const pendingRev = summary?.totalPendingAmount || 0;
  const collectionRate = totalRev > 0 ? Math.round((paidRev / totalRev) * 100) : 0;

  const totalBookings = summary?.totalBookings || 0;
  const confirmedCount = (bookingStatus?.confirmed || 0) + (bookingStatus?.completed || 0);
  const cancelledCount = bookingStatus?.cancelled || 0;

  const totalPendingPayout = payoutStats?.totalPendingAmount || 0;
  const readyHosts = payoutStats?.readyHostsCount || 0;

  const openDisputes = (disputeStats?.openCount || 0) + (disputeStats?.investigatingCount || 0);
  const urgentDisputes = disputeStats?.urgentCount || 0;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      {/* 1. Gross Revenue Card */}
      <Link
        href="/revenue"
        className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3 shadow-2xs hover:border-slate-400 dark:hover:border-slate-500 transition-colors group block"
      >
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1 truncate">
            Gross Volume
            <ArrowUpRight className="w-3 h-3 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors shrink-0" />
          </span>
          <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 text-[#1E293B] dark:text-slate-200 border border-slate-200/70 dark:border-slate-700/70 shrink-0">
            <ReceiptIndianRupee className="w-3.5 h-3.5" />
          </div>
        </div>
        <div className="text-lg font-bold text-slate-900 dark:text-white tracking-tight tabular-nums leading-tight mb-1">
          {formatCurrency(totalRev)}
        </div>
        <div className="flex items-center gap-1.5 text-[0.6875rem] text-slate-500 dark:text-slate-400 truncate">
          <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center shrink-0">
            <CheckCircle2 className="w-3 h-3 mr-0.5" />
            {collectionRate}%
          </span>
          <span className="text-slate-300 dark:text-slate-600">•</span>
          <span className="truncate tabular-nums">
            {formatCurrency(pendingRev)} due
          </span>
        </div>
      </Link>

      {/* 2. Bookings Card */}
      <Link
        href="/booking"
        className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3 shadow-2xs hover:border-slate-400 dark:hover:border-slate-500 transition-colors group block"
      >
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1 truncate">
            Reservations
            <ArrowUpRight className="w-3 h-3 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors shrink-0" />
          </span>
          <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 text-[#1E293B] dark:text-slate-200 border border-slate-200/70 dark:border-slate-700/70 shrink-0">
            <CalendarCheck className="w-3.5 h-3.5" />
          </div>
        </div>
        <div className="text-lg font-bold text-slate-900 dark:text-white tracking-tight tabular-nums leading-tight mb-1">
          {totalBookings}{" "}
          <span className="text-xs font-normal text-slate-500 dark:text-slate-400">stays</span>
        </div>
        <div className="flex items-center gap-1.5 text-[0.6875rem] text-slate-500 dark:text-slate-400 truncate">
          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
            {confirmedCount} confirmed
          </span>
          {cancelledCount > 0 && (
            <>
              <span className="text-slate-300 dark:text-slate-600">•</span>
              <span className="text-rose-600 dark:text-rose-400 font-medium">
                {cancelledCount} cancelled
              </span>
            </>
          )}
        </div>
      </Link>

      {/* 3. Host Payouts Card */}
      <Link
        href="/payouts"
        className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3 shadow-2xs hover:border-slate-400 dark:hover:border-slate-500 transition-colors group block"
      >
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1 truncate">
            Host Settlements
            <ArrowUpRight className="w-3 h-3 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors shrink-0" />
          </span>
          <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 text-[#1E293B] dark:text-slate-200 border border-slate-200/70 dark:border-slate-700/70 shrink-0">
            <WalletCards className="w-3.5 h-3.5" />
          </div>
        </div>
        <div className="text-lg font-bold text-slate-900 dark:text-white tracking-tight tabular-nums leading-tight mb-1">
          {formatCurrency(totalPendingPayout)}
        </div>
        <div className="flex items-center gap-1.5 text-[0.6875rem] text-slate-500 dark:text-slate-400 truncate">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            {readyHosts} hosts ready
          </span>
          <span className="text-slate-300 dark:text-slate-600">•</span>
          <span className="truncate">RazorpayX</span>
        </div>
      </Link>

      {/* 4. Disputes & Resolution Card */}
      <Link
        href="/disputes"
        className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3 shadow-2xs hover:border-slate-400 dark:hover:border-slate-500 transition-colors group block"
      >
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1 truncate">
            Disputes
            <ArrowUpRight className="w-3 h-3 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors shrink-0" />
          </span>
          <div
            className={`p-1.5 rounded-lg border shrink-0 ${
              urgentDisputes > 0
                ? "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/70 text-rose-600 dark:text-rose-400"
                : "bg-slate-100 dark:bg-[#0F172A]/80 border-slate-200/70 dark:border-slate-700/70 text-[#1E293B] dark:text-slate-200"
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
          </div>
        </div>
        <div className="text-lg font-bold text-slate-900 dark:text-white tracking-tight tabular-nums leading-tight mb-1 flex items-center gap-1.5">
          <span>{openDisputes}</span>
          <span className="text-xs font-normal text-slate-500 dark:text-slate-400">open</span>
        </div>
        <div className="flex items-center gap-1.5 text-[0.6875rem] truncate">
          {urgentDisputes > 0 ? (
            <span className="font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" />
              {urgentDisputes} urgent action
            </span>
          ) : (
            <span className="font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              Healthy queue
            </span>
          )}
        </div>
      </Link>
    </div>
  );
}
