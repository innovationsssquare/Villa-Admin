"use client";

import React from "react";
import Link from "next/link";
import {
  Building2,
  CalendarCheck,
  CalendarX2,
  Clock,
  LifeBuoy,
  RefreshCw,
  Scale,
  UserPlus,
  WalletCards,
} from "lucide-react";

const EVENT_META = {
  booking_created: { icon: CalendarCheck, tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" },
  booking_cancelled: { icon: CalendarX2, tone: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" },
  property_submitted: { icon: Building2, tone: "bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300" },
  owner_registered: { icon: UserPlus, tone: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300" },
  support_ticket_created: { icon: LifeBuoy, tone: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300" },
  dispute_updated: { icon: Scale, tone: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" },
  payout_completed: { icon: WalletCards, tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" },
};

function formatRelative(dateInput) {
  if (!dateInput) return "";
  try {
    const d = new Date(dateInput);
    const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
    if (diffSec < 60) return "Just now";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  } catch {
    return "";
  }
}

export default function ActivityTimeline({
  events = [],
  loading = false,
  error = null,
  onRetry = null,
}) {
  return (
    <section className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs p-3 sm:p-3.5 space-y-2.5 h-full flex flex-col">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-700/80">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
            Recent Activity
          </h2>
          <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
            Bookings, listings, owners, tickets, disputes &amp; payouts
          </p>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={() => onRetry()}
            aria-label="Refresh activity feed"
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex-1 max-h-[290px] overflow-y-auto custom-scrollbar pr-1">
        {loading && events.length === 0 ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 rounded-lg bg-slate-100 dark:bg-[#0F172A]/60 animate-pulse" />
            ))}
          </div>
        ) : error && events.length === 0 ? (
          <div className="py-6 text-center space-y-2 rounded-lg border border-dashed border-rose-200 dark:border-rose-800/70">
            <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
            <button
              type="button"
              onClick={() => onRetry?.()}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : events.length === 0 ? (
          <div className="py-8 text-center rounded-lg bg-slate-50/70 dark:bg-[#0F172A]/40 border border-dashed border-slate-200 dark:border-slate-700/80">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              No recent activity recorded yet.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {events.map((evt) => {
              const meta = EVENT_META[evt.eventType] || EVENT_META.booking_created;
              const Icon = meta.icon;
              return (
                <Link
                  key={evt.id}
                  href={evt.href || "/"}
                  className="p-2 rounded-lg border border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600 bg-slate-50/50 dark:bg-[#0F172A]/40 flex items-start gap-2.5 transition-colors"
                >
                  <div className={`p-1.5 rounded-md shrink-0 mt-0.5 ${meta.tone}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {evt.title}
                      </p>
                      <span className="inline-flex items-center gap-0.5 text-[0.625rem] text-slate-400 shrink-0 tabular-nums">
                        <Clock className="w-2.5 h-2.5" />
                        {formatRelative(evt.timestamp)}
                      </span>
                    </div>
                    {evt.description && (
                      <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 truncate">
                        {evt.description}
                      </p>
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
