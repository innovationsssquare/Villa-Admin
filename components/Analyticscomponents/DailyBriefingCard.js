"use client";

import React from "react";
import Link from "next/link";
import {
  CalendarCheck,
  Clock,
  RefreshCw,
  Settings2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

export default function DailyBriefingCard({
  briefing,
  loading = false,
  error = null,
  onRetry = null,
  compact = false,
}) {
  const counts = briefing?.counts || {};
  const delta = briefing?.changesSinceYesterday || {};
  const items = Array.isArray(briefing?.items) ? briefing.items : [];

  const renderDelta = (val, label) => {
    const n = Number(val || 0);
    if (n === 0) {
      return (
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {label}: same as yesterday
        </span>
      );
    }
    const positive = n > 0;
    return (
      <span
        className={`inline-flex items-center gap-0.5 text-[11px] font-semibold tabular-nums ${
          positive
            ? "text-emerald-700 dark:text-emerald-400"
            : "text-amber-700 dark:text-amber-400"
        }`}
      >
        {positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
        {label}: {positive ? `+${n}` : n} vs yesterday
      </span>
    );
  };

  return (
    <section className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3 sm:p-3.5 shadow-2xs space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-700/80">
        <div className="flex items-start gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 border border-slate-200/70 dark:border-slate-700/70 text-[#1E293B] dark:text-slate-200 shrink-0 mt-0.5">
            <CalendarCheck className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                {briefing?.title || "Today's Villa Operations"}
              </h2>
              {briefing?.dateKey && (
                <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-[0.625rem] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                  {briefing.dateKey} IST
                </span>
              )}
              {(counts.overdueCount || 0) > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[0.625rem] font-semibold tabular-nums">
                  {counts.overdueCount} Overdue
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 flex-wrap mt-0.5">
              {renderDelta(delta.bookingsDelta, "Bookings")}
              {renderDelta(delta.inquiriesDelta, "Inquiries")}
              <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Tomorrow check-ins: <strong>{counts.upcomingCheckInsTomorrow ?? 0}</strong>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {error && (
            <button
              type="button"
              onClick={() => onRetry?.()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-[11px] font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Retry
            </button>
          )}
          <Link
            href="/automation"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors"
          >
            <Settings2 className="w-3 h-3" />
            Automation
          </Link>
        </div>
      </div>

      {loading && !briefing ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="h-12 rounded-lg bg-slate-100 dark:bg-[#0F172A]/60 animate-pulse border border-slate-200/70 dark:border-slate-800"
            />
          ))}
        </div>
      ) : (
        <div
          className={`grid gap-2 ${
            compact
              ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9"
              : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
          }`}
        >
          {items.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0F172A]/60 hover:border-slate-400 dark:hover:border-slate-500 transition-colors min-w-0"
            >
              <span className="text-base font-bold text-slate-900 dark:text-white tabular-nums block leading-tight">
                {item.count}
              </span>
              <span className="text-[0.6875rem] text-slate-500 dark:text-slate-400 line-clamp-1">
                {item.label}
              </span>
            </Link>
          ))}
        </div>
      )}

      {briefing?.lastGeneratedAt && (
        <p className="text-[0.625rem] text-slate-400 flex items-center gap-1">
          <Clock className="w-2.5 h-2.5" />
          Last scheduled digest: {new Date(briefing.lastGeneratedAt).toLocaleString("en-IN")} •{" "}
          Email digest:{" "}
          {briefing.emailDigestStatus === "configured"
            ? "SMTP configured"
            : "In-app only (SMTP not configured)"}
        </p>
      )}
    </section>
  );
}
