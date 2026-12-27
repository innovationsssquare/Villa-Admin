"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  Building2,
  ChevronRight,
  Globe,
  Smartphone,
  Users,
  Wifi,
} from "lucide-react";

export default function UserOwnerActivityStrip({ activitySummary, loading, error = null, onRetry = null }) {
  if (loading) {
    return (
      <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3 shadow-2xs animate-pulse flex items-center justify-between gap-3">
        <div className="h-4 w-48 bg-slate-200 dark:bg-slate-700 rounded" />
        <div className="h-4 w-32 bg-slate-200 dark:bg-slate-700 rounded" />
      </div>
    );
  }

  const hasLiveSummary = Boolean(activitySummary);
  const onlineNow = activitySummary?.onlineNow || { users: 0, owners: 0, total: 0 };
  const activeSessions = activitySummary?.activeSessions || {
    users: 0,
    owners: 0,
    total: 0,
    webUsers: 0,
    appUsers: 0,
    webOwners: 0,
    appOwners: 0,
  };
  const loginsToday = activitySummary?.loginsToday || { users: 0, owners: 0, total: 0 };
  const totals = activitySummary?.totals || { users: 0, owners: 0 };

  return (
    <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 px-3.5 py-2.5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 border border-slate-200/70 dark:border-slate-700/70 text-[#1E293B] dark:text-slate-200 shrink-0">
          <Activity className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Live User &amp; Owner Activity
            </h2>
            {hasLiveSummary ? (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[0.625rem] font-semibold tabular-nums">
                <Wifi className="w-2.5 h-2.5" />
                {onlineNow.total} Online
              </span>
            ) : error ? (
              <button
                type="button"
                onClick={() => onRetry?.()}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-[0.625rem] font-semibold cursor-pointer"
              >
                Unavailable · Retry
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-[0.625rem] font-semibold">
                No Snapshot Yet
              </span>
            )}
          </div>
          <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 truncate">
            {hasLiveSummary
              ? `Active signed-in sessions across website & mobile apps (${totals.users} users · ${totals.owners} owners registered)`
              : error
              ? `Activity refresh failed: ${error}`
              : "Waiting for live signed-in user and owner snapshot"}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 tabular-nums">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-[#0F172A]/70 border border-slate-200/80 dark:border-slate-700/70 text-xs">
          <Users className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          <span className="font-bold text-slate-900 dark:text-white">{activeSessions.users}</span>
          <span className="text-slate-500 dark:text-slate-400">Logged-in Users</span>
        </div>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-[#0F172A]/70 border border-slate-200/80 dark:border-slate-700/70 text-xs">
          <Building2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          <span className="font-bold text-slate-900 dark:text-white">{activeSessions.owners}</span>
          <span className="text-slate-500 dark:text-slate-400">Logged-in Owners</span>
        </div>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-[#0F172A]/70 border border-slate-200/80 dark:border-slate-700/70 text-xs">
          <Globe className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          <span className="font-bold text-slate-900 dark:text-white">
            {activeSessions.webUsers + activeSessions.webOwners}
          </span>
          <span className="text-slate-500 dark:text-slate-400">Web</span>
          <span className="text-slate-300 dark:text-slate-600">·</span>
          <Smartphone className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          <span className="font-bold text-slate-900 dark:text-white">
            {activeSessions.appUsers + activeSessions.appOwners}
          </span>
          <span className="text-slate-500 dark:text-slate-400">App</span>
        </div>

        <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 dark:bg-[#0F172A]/70 border border-slate-200/80 dark:border-slate-700/70 text-[0.6875rem] text-slate-600 dark:text-slate-300">
          <span className="font-bold text-slate-900 dark:text-white">{loginsToday.total}</span>
          <span>logins today</span>
        </div>

        <Link
          href="/activity"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white text-xs font-semibold transition-colors"
        >
          <span>View Activity</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
