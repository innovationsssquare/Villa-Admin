"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw, Sparkles } from "lucide-react";
import { generateDailyAiBriefing } from "@/lib/API/Ai/AiAssistant";

export default function DailyAiBriefingCard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadBriefing = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    const res = await generateDailyAiBriefing({ forceRefresh });
    if (res?.success && res?.data) {
      setData(res.data);
    } else {
      setError(res?.message || "Briefing unavailable.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadBriefing(false);
    });
    return () => {
      active = false;
    };
  }, [loadBriefing]);

  return (
    <section className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3 shadow-2xs space-y-1.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#1E293B] dark:text-slate-200" />
          <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            Daily AI Briefing
          </h2>
          {data?.aiGenerated ? (
            <span className="px-1.5 py-0.2 rounded bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
              Gemini{data.cacheHit ? " (Cached)" : ""}
            </span>
          ) : data ? (
            <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
              {data.aiStatus === "not_configured" ? "Deterministic Summary (Set GEMINI_API_KEY)" : "Fallback Summary"}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => loadBriefing(true)}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
          Regenerate
        </button>
      </div>

      {error ? (
        <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
      ) : data?.narrative ? (
        <div className="space-y-1">
          <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
            {data.narrative}
          </p>
          <p className="text-[10px] text-slate-400">
            Counts computed deterministically ({data.timePeriod}).
            {data.firstPriority ? ` Priority: ${data.firstPriority}` : ""}
            {data.usage?.totalTokens ? ` · ${data.usage.totalTokens} tok` : ""}
          </p>
        </div>
      ) : (
        <p className="text-xs text-slate-400 animate-pulse">Preparing today&apos;s briefing...</p>
      )}
    </section>
  );
}
