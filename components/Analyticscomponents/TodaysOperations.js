"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  CalendarX2,
  LogIn,
  LogOut,
  PhoneCall,
  RefreshCw,
} from "lucide-react";

const TABS = [
  { key: "checkIns", label: "Check-ins Today", icon: LogIn, href: "/booking" },
  { key: "checkOuts", label: "Check-outs Today", icon: LogOut, href: "/booking" },
  { key: "recentBookings", label: "Recent Bookings", icon: CalendarCheck, href: "/booking" },
  { key: "newInquiries", label: "New Inquiries", icon: PhoneCall, href: "/host-inquiries" },
  { key: "pendingCancellations", label: "Cancellations", icon: CalendarX2, href: "/booking" },
];

function guestLabel(item) {
  const name = [item?.customerDetails?.firstName, item?.customerDetails?.lastName]
    .filter(Boolean)
    .join(" ");
  return name || item?.customerDetails?.email || item?.fullName || "Guest";
}

function fmtTime(dateStr) {
  if (!dateStr) return "";
  try {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });
  } catch {
    return "";
  }
}

export default function TodaysOperations({
  data = null,
  todayIST = "",
  loading = false,
  error = null,
  onRetry = null,
}) {
  const [activeTab, setActiveTab] = useState("checkIns");

  const counts = {
    checkIns: data?.checkInsCount ?? (data?.checkInsToday?.length || 0),
    checkOuts: data?.checkOutsCount ?? (data?.checkOutsToday?.length || 0),
    recentBookings: data?.recentBookings?.length || 0,
    newInquiries: data?.newInquiries?.length || 0,
    pendingCancellations: data?.pendingCancellations?.length || 0,
  };

  const rowsByTab = {
    checkIns: data?.checkInsToday || [],
    checkOuts: data?.checkOutsToday || [],
    recentBookings: data?.recentBookings || [],
    newInquiries: data?.newInquiries || [],
    pendingCancellations: data?.pendingCancellations || [],
  };

  const activeRows = rowsByTab[activeTab] || [];
  const activeMeta = TABS.find((t) => t.key === activeTab) || TABS[0];

  return (
    <section className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs p-3 sm:p-3.5 space-y-2.5 h-full flex flex-col">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-700/80">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
              Today&apos;s Operations
            </h2>
            {todayIST && (
              <span className="text-[0.6875rem] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-medium tabular-nums">
                {todayIST} IST
              </span>
            )}
          </div>
          <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
            Arrivals, departures, recent bookings, leads &amp; cancellations
          </p>
        </div>

        <Link
          href={activeMeta.href}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E293B] dark:text-slate-200 hover:underline shrink-0"
        >
          View all
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>

      {/* Compact Metric Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                active
                  ? "bg-[#1E293B] text-white border-[#1E293B] dark:bg-[#334155] dark:border-slate-500"
                  : "bg-slate-50/70 dark:bg-[#0F172A]/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700/80 hover:border-slate-400"
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-0.5">
                <Icon className={`w-3.5 h-3.5 ${active ? "text-white" : "text-slate-500 dark:text-slate-400"}`} />
                <span className="text-sm font-bold tabular-nums">{counts[tab.key]}</span>
              </div>
              <span className={`text-[0.625rem] font-semibold block truncate ${active ? "text-slate-200" : "text-slate-500 dark:text-slate-400"}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="flex-1 min-h-[160px]">
        {loading && !data ? (
          <div className="space-y-1.5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-11 rounded-lg bg-slate-100 dark:bg-[#0F172A]/60 animate-pulse" />
            ))}
          </div>
        ) : error && !data ? (
          <div className="py-6 text-center space-y-2 rounded-lg border border-dashed border-rose-200 dark:border-rose-800/70">
            <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
            <button
              type="button"
              onClick={() => onRetry?.()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" /> Retry
            </button>
          </div>
        ) : activeRows.length === 0 ? (
          <div className="py-8 text-center rounded-lg bg-slate-50/70 dark:bg-[#0F172A]/40 border border-dashed border-slate-200 dark:border-slate-700/80">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              No {activeMeta.label.toLowerCase()} right now.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700/70 overflow-hidden">
            {activeRows.slice(0, 6).map((row) => {
              const isInquiry = activeTab === "newInquiries";
              return (
                <Link
                  key={row._id}
                  href={activeMeta.href}
                  className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-[#0F172A]/60 transition-colors bg-white dark:bg-[#1E293B]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {isInquiry
                        ? row.fullName || row.phone || "New Lead"
                        : `${row.bookingReference || String(row._id).slice(-6).toUpperCase()} • ${row.propertyName || "Property"}`}
                    </p>
                    <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 truncate">
                      {isInquiry
                        ? `${row.propertyType || "Property"} • ${row.location || "Lonavala"} • ${row.phone || ""}`
                        : `${guestLabel(row)} • ${fmtTime(activeTab === "checkOuts" ? row.checkOut : row.checkIn || row.createdAt)}`}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {isInquiry ? (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[0.625rem] font-semibold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        New
                      </span>
                    ) : (
                      <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                        ₹{Number(row.pricing?.totalAmount || 0).toLocaleString("en-IN")}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
