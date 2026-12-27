"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  BellRing,
  Check,
  CheckCheck,
  ExternalLink,
  Settings2,
  X,
} from "lucide-react";

const CATEGORY_LABELS = {
  inquiries: "Host Inquiries",
  properties: "Properties & KYC",
  bookings: "Bookings",
  support: "Support",
  disputes_payouts: "Disputes & Payouts",
  briefing: "Daily Briefing",
};

const PRIORITY_TONE = {
  urgent: "bg-rose-600 text-white",
  high: "bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-700/70",
  medium: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800",
  low: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700",
};

export default function AutomatedRemindersPanel({
  reminders = [],
  counts = null,
  loading = false,
  onMarkRead = null,
  onDismiss = null,
  onMarkAllRead = null,
}) {
  const [categoryFilter, setCategoryFilter] = useState("all");

  const filtered = useMemo(() => {
    const list = Array.isArray(reminders) ? reminders : [];
    if (categoryFilter === "all") return list;
    return list.filter((r) => r.category === categoryFilter);
  }, [reminders, categoryFilter]);

  const byCategory = counts?.byCategory || {};
  const unreadCount = Number(counts?.unreadCount || 0);

  return (
    <section className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3 sm:p-3.5 shadow-2xs space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-700/80">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 border border-slate-200/70 dark:border-slate-700/70 text-[#1E293B] dark:text-slate-200 shrink-0">
            <BellRing className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                Automated Reminders
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[0.6875rem] font-semibold bg-slate-100 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 tabular-nums">
                {counts?.activeCount ?? reminders.length} active
              </span>
              {(counts?.escalatedCount || 0) > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[0.6875rem] font-semibold bg-rose-600 text-white tabular-nums">
                  {counts.escalatedCount} Escalated
                </span>
              )}
            </div>
            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
              Deduplicated IST reminders from backend automation rules (no repeated spam alerts)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {unreadCount > 0 && onMarkAllRead && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A]/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <CheckCheck className="w-3 h-3" />
              Mark All Read
            </button>
          )}
          <Link
            href="/automation"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white text-[11px] font-semibold transition-colors"
          >
            <Settings2 className="w-3 h-3" />
            Configure Rules
          </Link>
        </div>
      </div>

      {/* Category Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        <button
          type="button"
          onClick={() => setCategoryFilter("all")}
          className={`px-2 py-1 rounded-md border text-[0.6875rem] font-semibold whitespace-nowrap cursor-pointer ${
            categoryFilter === "all"
              ? "bg-[#1E293B] text-white border-[#1E293B] dark:bg-[#334155]"
              : "bg-slate-50 dark:bg-[#0F172A]/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
          }`}
        >
          All ({reminders.length})
        </button>
        {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
          const c = Number(byCategory[key] || 0);
          if (c === 0 && categoryFilter !== key) return null;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setCategoryFilter(key)}
              className={`px-2 py-1 rounded-md border text-[0.6875rem] font-semibold whitespace-nowrap cursor-pointer tabular-nums ${
                categoryFilter === key
                  ? "bg-[#1E293B] text-white border-[#1E293B] dark:bg-[#334155]"
                  : "bg-slate-50 dark:bg-[#0F172A]/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
              }`}
            >
              {label} ({c})
            </button>
          );
        })}
      </div>

      {loading && reminders.length === 0 ? (
        <div className="h-16 rounded-lg bg-slate-100 dark:bg-[#0F172A]/60 animate-pulse" />
      ) : filtered.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center rounded-lg border border-dashed border-slate-200 dark:border-slate-700">
          No active automated reminders right now. Visit Automation Settings to preview or run rules.
        </p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
          {filtered.slice(0, 8).map((r) => (
            <div
              key={r._id}
              className={`p-2.5 rounded-lg border flex items-start justify-between gap-2 ${
                r.status === "read"
                  ? "border-slate-200/70 dark:border-slate-800 bg-slate-50/40 dark:bg-[#0F172A]/30 opacity-85"
                  : r.status === "escalated" || r.priority === "urgent"
                  ? "border-rose-200 dark:border-rose-900/70 bg-rose-50/30 dark:bg-rose-950/15"
                  : "border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0F172A]/60"
              }`}
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`px-1.5 py-0.2 rounded text-[0.625rem] font-semibold uppercase ${
                      PRIORITY_TONE[r.priority] || PRIORITY_TONE.medium
                    }`}
                  >
                    {r.priority}
                  </span>
                  {r.status === "escalated" && (
                    <span className="px-1.5 py-0.2 rounded text-[0.625rem] font-bold bg-rose-700 text-white">
                      Escalated
                    </span>
                  )}
                  <span className="text-[0.625rem] text-slate-400">
                    {CATEGORY_LABELS[r.category] || r.category}
                  </span>
                  {r.assignedToName && (
                    <span className="text-[0.625rem] px-1.5 py-0.2 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {r.assignedToName}
                    </span>
                  )}
                </div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {r.title}
                </p>
                <p className="text-[0.6875rem] text-slate-600 dark:text-slate-400 line-clamp-1">
                  {r.message || r.reason}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Link
                  href={r.href || "/operations"}
                  title="Open record"
                  className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                >
                  <ExternalLink className="w-3 h-3" />
                </Link>
                {r.status !== "read" && onMarkRead && (
                  <button
                    type="button"
                    onClick={() => onMarkRead(r._id)}
                    title="Mark read"
                    aria-label="Mark reminder read"
                    className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                  </button>
                )}
                {onDismiss && (
                  <button
                    type="button"
                    onClick={() => onDismiss(r._id)}
                    title="Dismiss reminder"
                    aria-label="Dismiss reminder"
                    className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
