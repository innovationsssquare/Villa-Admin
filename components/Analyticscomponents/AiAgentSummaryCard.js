"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bot, CheckCircle2, Sparkles } from "lucide-react";
import { getAgentOverview } from "@/lib/API/AiAgent/AiAgent";

export default function AiAgentSummaryCard() {
  const [overview, setOverview] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      getAgentOverview()
        .then((res) => {
          if (active && res?.success && res?.data) setOverview(res.data);
        })
        .catch(() => {});
    });
    return () => {
      active = false;
    };
  }, []);

  const counts = overview?.counts || {};

  return (
    <section className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
      <div className="space-y-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Bot className="w-4 h-4 text-[#1E293B] dark:text-slate-200 shrink-0" />
          <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            Supervised AI Agent
          </h2>
          <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
            Manual Approval Required
          </span>
        </div>
        <div className="flex items-center gap-3 flex-wrap text-xs text-slate-600 dark:text-slate-300 tabular-nums">
          <span>
            Pending AI approvals:{" "}
            <strong className={counts.pendingApprovals > 0 ? "text-amber-700 dark:text-amber-400" : "text-slate-900 dark:text-white"}>
              {counts.pendingApprovals ?? 0}
            </strong>
          </span>
          <span>
            Active workflows: <strong>{counts.activeWorkflows ?? 0}</strong>
          </span>
          <span>
            Today&apos;s AI runs: <strong>{counts.todayRequests ?? 0}</strong>
          </span>
          {overview?.latestBriefing?.narrative && (
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 truncate max-w-md">
              <Sparkles className="w-3 h-3 shrink-0" />
              {overview.latestBriefing.narrative}
            </span>
          )}
        </div>
      </div>

      <Link
        href="/agent"
        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white text-xs font-semibold shrink-0 transition-colors"
      >
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>Open AI Agent Workspace</span>
        <ArrowRight className="w-3 h-3" />
      </Link>
    </section>
  );
}
