"use client";

import React from "react";
import Link from "next/link";
import {
  WalletCards,
  Scale,
  UserCheck,
  PackageCheck,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  Clock,
  PhoneCall,
  Building2,
} from "lucide-react";

export default function OperationalActionCenter({ payoutStats, disputeStats }) {
  const formatCurrency = (val) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val || 0);
  };

  const pendingPayout = payoutStats?.totalPendingAmount || 0;
  const readyHosts = payoutStats?.readyHostsCount || 0;
  const openDisputes = (disputeStats?.openCount || 0) + (disputeStats?.investigatingCount || 0);
  const urgentDisputes = disputeStats?.urgentCount || 0;

  return (
    <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3.5 shadow-2xs">
      <div className="mb-2.5 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
            Operational Command Center
          </h3>
          <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
            Administrative workflows & priority queues
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
        {/* Action 1: Host Settlements */}
        <Link
          href="/payouts"
          className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80 hover:border-slate-400 dark:hover:border-slate-500 bg-slate-50/70 dark:bg-[#0F172A]/60 hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition-colors flex items-start justify-between gap-2 group"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="p-1.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-[#1E293B] dark:text-slate-200 shrink-0 mt-0.5">
              <WalletCards className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-semibold text-xs text-slate-900 dark:text-white">
                  Host Payouts
                </span>
                {readyHosts > 0 && (
                  <span className="px-1.5 py-0.5 text-[0.625rem] font-semibold rounded bg-[#1E293B] dark:bg-slate-700 text-white">
                    {readyHosts} Ready
                  </span>
                )}
              </div>
              <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                IMPS / NEFT payouts to verified bank accounts
              </p>
              <div className="mt-1 text-[0.6875rem] font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                Pending:{" "}
                <span className="text-slate-900 dark:text-white">{formatCurrency(pendingPayout)}</span>
              </div>
            </div>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors shrink-0 mt-0.5" />
        </Link>

        {/* Action 2: Disputes & Claims */}
        <Link
          href="/disputes"
          className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80 hover:border-slate-400 dark:hover:border-slate-500 bg-slate-50/70 dark:bg-[#0F172A]/60 hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition-colors flex items-start justify-between gap-2 group"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`p-1.5 rounded-md shrink-0 mt-0.5 ${
                urgentDisputes > 0
                  ? "bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400"
                  : "bg-slate-200/70 dark:bg-slate-800 text-[#1E293B] dark:text-slate-200"
              }`}
            >
              <Scale className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-semibold text-xs text-slate-900 dark:text-white">
                  Dispute Resolution
                </span>
                {urgentDisputes > 0 ? (
                  <span className="px-1.5 py-0.5 text-[0.625rem] font-semibold rounded bg-rose-600 text-white">
                    {urgentDisputes} Urgent
                  </span>
                ) : openDisputes > 0 ? (
                  <span className="px-1.5 py-0.5 text-[0.625rem] font-semibold rounded bg-amber-500 text-white">
                    {openDisputes} Active
                  </span>
                ) : null}
              </div>
              <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                Inspect guest & host claims and issue settlements
              </p>
              <div className="mt-1 text-[0.6875rem] font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                Active Cases:{" "}
                <span className={openDisputes > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}>
                  {openDisputes} case{openDisputes === 1 ? "" : "s"}
                </span>
              </div>
            </div>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors shrink-0 mt-0.5" />
        </Link>

        {/* Action 3: Owner Verification */}
        <Link
          href="/property-owner"
          className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80 hover:border-slate-400 dark:hover:border-slate-500 bg-slate-50/70 dark:bg-[#0F172A]/60 hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition-colors flex items-start justify-between gap-2 group"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="p-1.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-[#1E293B] dark:text-slate-200 shrink-0 mt-0.5">
              <UserCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="font-semibold text-xs text-slate-900 dark:text-white block">
                Host Onboarding & KYC
              </span>
              <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                Verify Aadhaar, PAN, GST & host bank details
              </p>
              <div className="mt-1 text-[0.6875rem] font-semibold text-slate-700 dark:text-slate-300">
                Verification pipeline →
              </div>
            </div>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors shrink-0 mt-0.5" />
        </Link>

        {/* Action 4: All Bookings */}
        <Link
          href="/booking"
          className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80 hover:border-slate-400 dark:hover:border-slate-500 bg-slate-50/70 dark:bg-[#0F172A]/60 hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition-colors flex items-start justify-between gap-2 group"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="p-1.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-[#1E293B] dark:text-slate-200 shrink-0 mt-0.5">
              <PackageCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="font-semibold text-xs text-slate-900 dark:text-white block">
                Reservations & Check-ins
              </span>
              <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                Guest arrival schedules & booking fulfillment ledger
              </p>
              <div className="mt-1 text-[0.6875rem] font-semibold text-slate-700 dark:text-slate-300">
                Booking ledger →
              </div>
            </div>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors shrink-0 mt-0.5" />
        </Link>

        {/* Action 5: Property Approvals */}
        <Link
          href="/manage-property"
          className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80 hover:border-slate-400 dark:hover:border-slate-500 bg-slate-50/70 dark:bg-[#0F172A]/60 hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition-colors flex items-start justify-between gap-2 group"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="p-1.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-[#1E293B] dark:text-slate-200 shrink-0 mt-0.5">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-semibold text-xs text-slate-900 dark:text-white">
                  Property Submissions
                </span>
                <span className="px-1.5 py-0.5 text-[0.625rem] font-semibold rounded bg-[#1E293B] dark:bg-slate-700 text-white">
                  Listings
                </span>
              </div>
              <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                Review submitted villas, camps, cottages & hotels
              </p>
              <div className="mt-1 text-[0.6875rem] font-semibold text-slate-700 dark:text-slate-300">
                Pending review →
              </div>
            </div>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors shrink-0 mt-0.5" />
        </Link>

        {/* Action 6: Host Inquiries / Leads */}
        <Link
          href="/host-inquiries"
          className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80 hover:border-slate-400 dark:hover:border-slate-500 bg-slate-50/70 dark:bg-[#0F172A]/60 hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition-colors flex items-start justify-between gap-2 group"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="p-1.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-[#1E293B] dark:text-slate-200 shrink-0 mt-0.5">
              <PhoneCall className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-semibold text-xs text-slate-900 dark:text-white">
                  Host Inquiries
                </span>
                <span className="px-1.5 py-0.5 text-[0.625rem] font-semibold rounded bg-[#1E293B] dark:bg-slate-700 text-white">
                  Leads
                </span>
              </div>
              <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                Prospective owner leads requesting onboarding
              </p>
              <div className="mt-1 text-[0.6875rem] font-semibold text-slate-700 dark:text-slate-300">
                Open inquiries hub →
              </div>
            </div>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors shrink-0 mt-0.5" />
        </Link>
      </div>
    </div>
  );
}
