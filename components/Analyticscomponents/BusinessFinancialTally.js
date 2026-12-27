"use client";

import React, { useState, useEffect } from "react";
import {
  ReceiptIndianRupee,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Building2,
  CreditCard,
  Percent,
  Receipt,
  Scale,
  CalendarCheck2,
  RefreshCw,
  ArrowRight,
  TrendingUp,
  Clock,
  Lock,
  ChevronDown,
} from "lucide-react";
import { getBusinessFinancialTally } from "@/lib/API/Analytics/Analytics";

export default function BusinessFinancialTally({ refreshTrigger }) {
  const [timeframe, setTimeframe] = useState("all_time");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const formatCurrency = (val) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(val || 0);
  };

  const formatCurrencyCompact = (val) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val || 0);
  };

  const loadTallyData = async (selectedTimeframe = timeframe) => {
    try {
      setLoading(true);
      setError(null);
      const res = await getBusinessFinancialTally({ timeframe: selectedTimeframe });
      if (res?.success && res?.data) {
        setData(res.data);
      } else {
        setError(res?.message || "Could not load financial tally");
      }
    } catch (err) {
      console.error("Failed to load financial tally:", err);
      setError(err?.message || "Failed to load financial tally");
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadTallyData(timeframe);
  }, [timeframe, refreshTrigger]);

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    loadTallyData(timeframe);
  };

  const summary = data?.summary || {};
  const razorpay = data?.razorpaySettlement || {};
  const ownerPayouts = data?.ownerPayouts || {};
  const taxes = data?.taxesAndDeductions || {};
  const commission = data?.platformCommission || {};
  const reconciliation = data?.reconciliation || {};

  return (
    <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs transition-colors">
      <div className="p-3 sm:p-3.5 space-y-3">
        {/* Compact Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-slate-700/80">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Business Financial Tally & Actual Revenue
              </h2>
              {!loading && !error && data && reconciliation?.isBalanced === true && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.6875rem] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                  <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  100% Reconciled
                </span>
              )}
              {!loading && error && (
                <button
                  type="button"
                  onClick={handleManualRefresh}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.6875rem] font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 cursor-pointer"
                >
                  <AlertCircle className="w-3 h-3" />
                  Retry Tally
                </button>
              )}
            </div>
            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5">
              Strictly confirmed & completed bookings • Verified settlements, host liabilities & platform profit.
            </p>
          </div>

          <div className="flex items-center gap-1.5 self-start sm:self-auto flex-wrap">
            {/* Timeframe Chips */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 border border-slate-200 dark:border-slate-700 text-[0.6875rem] font-medium">
              {[
                { id: "all_time", label: "All Time" },
                { id: "this_month", label: "This Month" },
                { id: "last_month", label: "Last Month" },
                { id: "this_year", label: "This Year" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTimeframe(tab.id)}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    timeframe === tab.id
                      ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white shadow-2xs font-semibold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing || loading}
              className="p-1.5 rounded-lg bg-slate-50 dark:bg-[#0F172A]/80 border border-slate-200 dark:border-slate-700 hover:border-slate-300 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              title="Refresh financial tally"
              aria-label="Refresh financial tally"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* 5 Main Financial Pillar Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {/* 1. Actual Confirmed Booking Volume */}
          <div className="p-2.5 rounded-lg bg-slate-50/80 dark:bg-[#0F172A]/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[0.625rem] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider leading-tight">
                Confirmed Booking
              </span>
              <div className="w-6 h-6 rounded-md bg-slate-200/70 dark:bg-slate-800 text-[#1E293B] dark:text-slate-200 flex items-center justify-center shrink-0">
                <CalendarCheck2 className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight tabular-nums leading-tight">
              {loading ? "..." : formatCurrencyCompact(summary.grossBookingAmount)}
            </div>
            <div className="space-y-0.5 text-[0.6875rem] text-slate-500 dark:text-slate-400">
              <div className="flex items-center justify-between">
                <span>Confirmed:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                  {summary.confirmedBookingsCount || 0}
                </span>
              </div>
              <div className="flex items-center justify-between text-[0.625rem]">
                <span>Avg Ticket:</span>
                <span className="tabular-nums text-slate-700 dark:text-slate-300">
                  {formatCurrencyCompact(summary.averageBookingValue)}
                </span>
              </div>
            </div>
            <div className="pt-1 border-t border-slate-200/70 dark:border-slate-700/60 flex items-center gap-1 text-[0.625rem] text-emerald-600 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="w-3 h-3 shrink-0" /> Excludes cancelled
            </div>
          </div>

          {/* 2. Razorpay Settlement Amount */}
          <div className="p-2.5 rounded-lg bg-slate-50/80 dark:bg-[#0F172A]/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[0.625rem] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider leading-tight">
                Razorpay Net
              </span>
              <div className="w-6 h-6 rounded-md bg-slate-200/70 dark:bg-slate-800 text-[#1E293B] dark:text-slate-200 flex items-center justify-center shrink-0">
                <CreditCard className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight tabular-nums leading-tight">
              {loading ? "..." : formatCurrencyCompact(razorpay.netSettledToBank)}
            </div>
            <div className="space-y-0.5 text-[0.6875rem] text-slate-500 dark:text-slate-400">
              <div className="flex items-center justify-between">
                <span>Collected:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                  {formatCurrencyCompact(razorpay.totalCollected)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[0.625rem] text-rose-600 dark:text-rose-400">
                <span>Gateway Fee:</span>
                <span className="tabular-nums">-{formatCurrency(razorpay.gatewayFee)}</span>
              </div>
            </div>
            <div className="pt-1 border-t border-slate-200/70 dark:border-slate-700/60 text-[0.625rem] text-slate-500 dark:text-slate-400 truncate">
              Net settled to bank
            </div>
          </div>

          {/* 3. Total to Property Owners */}
          <div className="p-2.5 rounded-lg bg-slate-50/80 dark:bg-[#0F172A]/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[0.625rem] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider leading-tight">
                Owner Payable
              </span>
              <div className="w-6 h-6 rounded-md bg-slate-200/70 dark:bg-slate-800 text-[#1E293B] dark:text-slate-200 flex items-center justify-center shrink-0">
                <Building2 className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight tabular-nums leading-tight">
              {loading ? "..." : formatCurrencyCompact(ownerPayouts.totalOwnerPayable)}
            </div>
            <div className="space-y-0.5 text-[0.6875rem]">
              <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
                <span>Disbursed:</span>
                <span className="font-semibold tabular-nums">{formatCurrencyCompact(ownerPayouts.alreadyDisbursed)}</span>
              </div>
              <div className="flex items-center justify-between text-amber-600 dark:text-amber-400">
                <span>Pending:</span>
                <span className="font-semibold tabular-nums">{formatCurrencyCompact(ownerPayouts.totalPendingAll)}</span>
              </div>
            </div>
            <div className="pt-1 border-t border-slate-200/70 dark:border-slate-700/60 text-[0.625rem] text-slate-500 dark:text-slate-400">
              Disbursed rate: <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums">{ownerPayouts.disbursementRate || 0}%</span>
            </div>
          </div>

          {/* 4. Total Commission */}
          <div className="p-2.5 rounded-lg bg-slate-50/80 dark:bg-[#0F172A]/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[0.625rem] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider leading-tight">
                Platform Comm
              </span>
              <div className="w-6 h-6 rounded-md bg-slate-200/70 dark:bg-slate-800 text-[#1E293B] dark:text-slate-200 flex items-center justify-center shrink-0">
                <Percent className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight tabular-nums leading-tight">
              {loading ? "..." : formatCurrencyCompact(commission.totalCommission)}
            </div>
            <div className="space-y-0.5 text-[0.6875rem] text-slate-500 dark:text-slate-400">
              <div className="flex items-center justify-between">
                <span>Take Rate:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                  {commission.effectiveRate || 15}%
                </span>
              </div>
              <div className="flex items-center justify-between text-[0.625rem]">
                <span>Net Margin:</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatCurrencyCompact(commission.netProfitMargin)}
                </span>
              </div>
            </div>
            <div className="pt-1 border-t border-slate-200/70 dark:border-slate-700/60 text-[0.625rem] text-slate-500 dark:text-slate-400 truncate">
              Retained earnings
            </div>
          </div>

          {/* 5. Taxes & Deductions */}
          <div className="p-2.5 rounded-lg bg-slate-50/80 dark:bg-[#0F172A]/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[0.625rem] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider leading-tight">
                Taxes & TDS
              </span>
              <div className="w-6 h-6 rounded-md bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Receipt className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-base sm:text-lg font-bold text-rose-600 dark:text-rose-400 tracking-tight tabular-nums leading-tight">
              {loading ? "..." : formatCurrencyCompact(taxes.totalDeductions)}
            </div>
            <div className="space-y-0.5 text-[0.6875rem] text-slate-500 dark:text-slate-400">
              <div className="flex items-center justify-between">
                <span>TDS (1% 194O):</span>
                <span className="tabular-nums text-slate-700 dark:text-slate-300">{formatCurrency(taxes.tdsDeduction)}</span>
              </div>
              <div className="flex items-center justify-between text-[0.625rem]">
                <span>GST (18%):</span>
                <span className="tabular-nums text-slate-700 dark:text-slate-300">{formatCurrency(taxes.gstOnCommission)}</span>
              </div>
            </div>
            <div className="pt-1 border-t border-slate-200/70 dark:border-slate-700/60 text-[0.625rem] text-slate-500 dark:text-slate-400 truncate">
              Statutory withholdings
            </div>
          </div>
        </div>

        {/* Double-Entry Balance Sheet Reconciliation (Overall Tally) */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-[#0F172A]/45 p-2.5 sm:p-3 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <Scale className="w-3.5 h-3.5 text-slate-700 dark:text-slate-300 shrink-0" />
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                Balance Sheet Reconciliation
              </h3>
              <span className="text-[0.6875rem] text-slate-500 dark:text-slate-400 hidden sm:inline">
                • Exact allocation of every rupee collected
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400">Variance:</span>
              <span
                className={`font-mono font-bold tabular-nums ${
                  loading || !data
                    ? "text-slate-400"
                    : reconciliation?.isBalanced
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {loading || !data ? "—" : formatCurrency(reconciliation.variance)}
              </span>
              {!loading && data && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[0.625rem] font-bold ${
                    reconciliation?.isBalanced
                      ? "bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {reconciliation?.isBalanced ? "BALANCED" : "REVIEW VARIANCE"}
                </span>
              )}
            </div>
          </div>

          {/* Balance Sheet Columns */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {/* INFLOW (Left Column) */}
            <div className="p-2.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 space-y-1.5">
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-700/80">
                <span className="text-[0.6875rem] font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                  1. Gross Customer Inflow
                </span>
                <span className="text-xs font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatCurrency(reconciliation.grossInflow)}
                </span>
              </div>

              <div className="space-y-1 text-[0.6875rem]">
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                    Confirmed Booking Value
                  </span>
                  <span className="font-mono text-slate-900 dark:text-white tabular-nums">
                    {formatCurrency(summary.grossBookingAmount)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-500 shrink-0" />
                    Collected via Razorpay Gateway
                  </span>
                  <span className="font-mono text-slate-900 dark:text-white tabular-nums">
                    {formatCurrency(razorpay.totalCollected)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                    Gateway Fee Deductions
                  </span>
                  <span className="font-mono text-rose-600 dark:text-rose-400 tabular-nums">
                    -{formatCurrency(razorpay.gatewayFee)}
                  </span>
                </div>

                <div className="pt-1.5 border-t border-slate-100 dark:border-slate-700/80 flex items-center justify-between font-semibold text-slate-900 dark:text-white">
                  <span>Net Funds in Bank:</span>
                  <span className="font-mono text-slate-900 dark:text-white font-bold tabular-nums">
                    {formatCurrency(razorpay.netSettledToBank)}
                  </span>
                </div>
              </div>
            </div>

            {/* OUTFLOW & ALLOCATIONS (Right Column) */}
            <div className="p-2.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 space-y-1.5">
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-700/80">
                <span className="text-[0.6875rem] font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                  2. Allocations & Outflow
                </span>
                <span className="text-xs font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatCurrency(reconciliation.totalAllocations)}
                </span>
              </div>

              <div className="space-y-1 text-[0.6875rem]">
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-600 shrink-0" />
                    Host Net Payable (Paid + Pending)
                  </span>
                  <span className="font-mono text-slate-900 dark:text-white tabular-nums">
                    {formatCurrency(reconciliation.hostShare)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
                    Platform Commission Retained
                    {commission?.effectiveRate ? ` (${commission.effectiveRate}%)` : ""}
                  </span>
                  <span className="font-mono text-slate-900 dark:text-white tabular-nums">
                    {formatCurrency(reconciliation.platformShare)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                    Taxes on Commission (TDS + GST)
                  </span>
                  <span className="font-mono text-slate-900 dark:text-white tabular-nums">
                    {formatCurrency(reconciliation.statutoryTaxShare)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-500 shrink-0" />
                    Payment Gateway Fee
                  </span>
                  <span className="font-mono text-slate-900 dark:text-white tabular-nums">
                    {formatCurrency(reconciliation.gatewayFeeShare)}
                  </span>
                </div>

                <div className="pt-1.5 border-t border-slate-100 dark:border-slate-700/80 flex items-center justify-between font-semibold text-slate-900 dark:text-white">
                  <span>Reconciled Sum:</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
                    {formatCurrency(reconciliation.totalAllocations)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Mathematical Verification Equation Banner */}
          <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 flex flex-col md:flex-row items-center justify-between gap-2 text-[0.6875rem]">
            <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-medium tabular-nums">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                <strong>Tally Equation:</strong> Inflow ({formatCurrencyCompact(reconciliation.grossInflow)}) = Host ({formatCurrencyCompact(reconciliation.hostShare)}) + Comm ({formatCurrencyCompact(reconciliation.platformShare)}) + Tax ({formatCurrencyCompact(reconciliation.statutoryTaxShare)}) + Fees ({formatCurrencyCompact(reconciliation.gatewayFeeShare)})
              </span>
            </div>
            <div
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-white font-semibold text-[0.625rem] shrink-0 ${
                loading || !data
                  ? "bg-slate-400"
                  : reconciliation?.isBalanced
                  ? "bg-emerald-600"
                  : "bg-amber-600"
              }`}
            >
              <CheckCircle2 className="w-3 h-3" />
              {loading || !data
                ? "Pending Sync"
                : reconciliation?.isBalanced
                ? "Zero Discrepancy"
                : "Needs Reconciliation"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
