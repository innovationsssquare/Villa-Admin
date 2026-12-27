"use client";

import React, { useState } from "react";
import { Check, Copy, Sparkles, X } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";

export default function InlineAiDraftBox({
  title = "AI Draft",
  value = "",
  onChange,
  onApply = null,
  applyLabel = "Insert into Field",
  onClose = null,
  usage = null,
  model = "",
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div className="p-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50/90 dark:bg-[#0F172A]/80 space-y-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Sparkles className="w-3.5 h-3.5 text-[#1E293B] dark:text-slate-200" />
          <span className="font-bold text-slate-800 dark:text-slate-100">{title}</span>
          <span className="px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950/60 border border-amber-300/70 dark:border-amber-800 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
            Draft · Review Before Use
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-[10px] font-semibold cursor-pointer"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
            {copied ? "Copied" : "Copy"}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI draft"
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      <Textarea
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        rows={4}
        className="text-xs bg-white dark:bg-[#1E293B] border-slate-200 dark:border-slate-700"
      />

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[10px] text-slate-400">
          Advisory only — does not send messages or change status automatically.
          {model ? ` · ${model}` : ""}
          {usage?.totalTokens ? ` · ${usage.totalTokens} tok` : ""}
        </span>
        {onApply && (
          <button
            type="button"
            onClick={() => onApply(value)}
            className="px-2.5 py-1 rounded-md bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white text-[11px] font-semibold cursor-pointer"
          >
            {applyLabel}
          </button>
        )}
      </div>
    </div>
  );
}
