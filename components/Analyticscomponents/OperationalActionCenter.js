"use client";

import React from "react";
import Link from "next/link";
import {
  WalletCards,
  Scale,
  UserCheck,
  CalendarX2,
  ChevronRight,
  PhoneCall,
  Building2,
  LifeBuoy,
} from "lucide-react";

export default function OperationalActionCenter({ payoutStats, disputeStats, queueCounts = null }) {
  const formatCurrency = (val) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val || 0);

  const pendingPayout = payoutStats?.totalPendingAmount || 0;
  const readyHosts = payoutStats?.readyHostsCount || 0;
  const openDisputes = queueCounts?.openDisputes ?? ((disputeStats?.openCount || 0) + (disputeStats?.investigatingCount || 0));
  const urgentDisputes = queueCounts?.urgentDisputes ?? (disputeStats?.urgentCount || 0);
  const newInquiries = queueCounts?.hostInquiries ?? null;
  const pendingProperties = queueCounts?.propertyApprovals ?? null;
  const cancellations = queueCounts?.cancellationRequests ?? null;
  const overdueTickets = queueCounts?.overdueTickets ?? null;
  const pendingKyc = queueCounts?.ownerVerifications ?? null;

  const actions = [
    {
      href: "/host-inquiries?status=new",
      icon: PhoneCall,
      title: "Review New Inquiries",
      desc: "Call or WhatsApp prospective hosts awaiting onboarding",
      badge: newInquiries !== null ? `${newInquiries} New` : "Leads",
      tone: "bg-[#1E293B] dark:bg-slate-700 text-white",
    },
    {
      href: "/manage-property?status=pending",
      icon: Building2,
      title: "Review Pending Properties",
      desc: "Approve or reject submitted villas, camps, cottages & hotels",
      badge: pendingProperties !== null ? `${pendingProperties} Pending` : "Listings",
      tone: "bg-[#1E293B] dark:bg-slate-700 text-white",
    },
    {
      href: "/booking?status=cancellation_requested",
      icon: CalendarX2,
      title: "Review Cancellation Requests",
      desc: "Process manual refund decisions & booking cancellations",
      badge: cancellations !== null ? `${cancellations} Pending` : "Bookings",
      tone: cancellations > 0 ? "bg-amber-600 text-white" : "bg-[#1E293B] dark:bg-slate-700 text-white",
    },
    {
      href: "/support?status=open&overdue=true",
      icon: LifeBuoy,
      title: "Open Overdue Tickets",
      desc: "Follow up on support tickets breaching 24h SLA",
      badge: overdueTickets !== null ? `${overdueTickets} Overdue` : "Support",
      tone: overdueTickets > 0 ? "bg-rose-600 text-white" : "bg-[#1E293B] dark:bg-slate-700 text-white",
    },
    {
      href: "/disputes?priority=URGENT",
      icon: Scale,
      title: "Open Urgent Disputes",
      desc: "Inspect guest & host claims and issue settlements",
      badge: urgentDisputes > 0 ? `${urgentDisputes} Urgent` : `${openDisputes} Active`,
      tone: urgentDisputes > 0 ? "bg-rose-600 text-white" : "bg-amber-500 text-white",
    },
    {
      href: "/payouts?filter=ready",
      icon: WalletCards,
      title: "Review Pending Payouts",
      desc: `Pending: ${formatCurrency(pendingPayout)} • ${readyHosts} hosts ready`,
      badge: queueCounts?.payoutReviews ? `${queueCounts.payoutReviews} Review` : `${readyHosts} Ready`,
      tone: "bg-[#1E293B] dark:bg-slate-700 text-white",
    },
  ];

  return (
    <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3.5 shadow-2xs">
      <div className="mb-2.5 flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
            Quick Actions
          </h3>
          <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
            Jump directly to filtered high-priority administrative queues
          </p>
        </div>
        <Link
          href="/property-owner"
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-[0.6875rem] font-semibold text-slate-700 dark:text-slate-200 transition-colors"
        >
          <UserCheck className="w-3 h-3" />
          <span>Owner KYC{pendingKyc !== null ? ` (${pendingKyc})` : ""}</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
        {actions.map((a) => {
          const Icon = a.icon;
          return (
            <Link
              key={a.title}
              href={a.href}
              className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80 hover:border-slate-400 dark:hover:border-slate-500 bg-slate-50/70 dark:bg-[#0F172A]/60 hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition-colors flex items-start justify-between gap-2 group"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="p-1.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-[#1E293B] dark:text-slate-200 shrink-0 mt-0.5">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-xs text-slate-900 dark:text-white">
                      {a.title}
                    </span>
                    <span className={`px-1.5 py-0.5 text-[0.625rem] font-semibold rounded tabular-nums ${a.tone}`}>
                      {a.badge}
                    </span>
                  </div>
                  <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                    {a.desc}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors shrink-0 mt-0.5" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
