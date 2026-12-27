"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  Inbox,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Settings2,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { TablePaginationBar } from "@/components/ui/data-table-controls";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast-provider";
import {
  getAgentOverview,
  listAgentWorkflows,
  runAgentWorkflow,
  controlAgentWorkflow,
  listAgentApprovals,
  reviewAgentApproval,
  saveAgentSettings,
} from "@/lib/API/AiAgent/AiAgent";
import { subscribeAdminEvents } from "@/lib/Socket/socketClient";

const STATUS_BADGE = {
  proposed: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  running: "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
  paused: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  awaiting_approval: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  completed: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  failed: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
  cancelled: "bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300",
};

function fmtDate(val) {
  if (!val) return "—";
  try {
    return new Date(val).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

export default function AiAgentWorkspacePage() {
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState("workspace"); // "workspace" | "approvals" | "history" | "settings"

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState(null);
  const busyRef = useRef(false);

  // Approvals state
  const [approvals, setApprovals] = useState([]);
  const [approvalCounts, setApprovalCounts] = useState({ pendingCount: 0, approvedCount: 0, rejectedCount: 0 });
  const [approvalFilter, setApprovalFilter] = useState("pending");
  const [approvalPage, setApprovalPage] = useState(1);
  const [approvalLimit, setApprovalLimit] = useState(20);
  const [approvalPagination, setApprovalPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [draftEdits, setDraftEdits] = useState({});
  const [reviewNotes, setReviewNotes] = useState({});
  const [dateEdits, setDateEdits] = useState({});

  // History state
  const [history, setHistory] = useState([]);
  const [historyStatus, setHistoryStatus] = useState("all");
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLimit, setHistoryLimit] = useState(20);
  const [historySortBy, setHistorySortBy] = useState("startedAt");
  const [historySortOrder, setHistorySortOrder] = useState("desc");
  const [historyPagination, setHistoryPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [inspectWorkflow, setInspectWorkflow] = useState(null);

  // Settings draft
  const [settingsDraft, setSettingsDraft] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadOverview = useCallback(async () => {
    const res = await getAgentOverview();
    if (res?.success && res?.data) {
      setOverview(res.data);
      setSettingsDraft((prev) => prev || res.data.settings || null);
    }
    setLoading(false);
  }, []);

  const loadApprovals = useCallback(async ({ preserveEdits = false } = {}) => {
    const res = await listAgentApprovals({
      status: approvalFilter,
      page: approvalPage,
      limit: approvalLimit,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
    if (res?.success) {
      const items = Array.isArray(res.data) ? res.data : [];
      setApprovals(items);
      if (res.pagination) setApprovalPagination(res.pagination);
      if (res.counts) setApprovalCounts(res.counts);
      setDraftEdits((prev) => {
        const next = {};
        for (const it of items) {
          if (preserveEdits && it.status === "pending" && Object.prototype.hasOwnProperty.call(prev, it._id)) {
            next[it._id] = prev[it._id];
          } else {
            next[it._id] = it.draftContent || "";
          }
        }
        return next;
      });
      setDateEdits((prev) => {
        const next = {};
        for (const it of items) {
          if (preserveEdits && it.status === "pending" && Object.prototype.hasOwnProperty.call(prev, it._id)) {
            next[it._id] = prev[it._id];
          } else if (it.proposedDate) {
            next[it._id] = new Date(it.proposedDate).toISOString().slice(0, 10);
          }
        }
        return next;
      });
    }
  }, [approvalFilter, approvalPage, approvalLimit]);

  const loadHistory = useCallback(async () => {
    const res = await listAgentWorkflows({
      status: historyStatus,
      page: historyPage,
      limit: historyLimit,
      sortBy: historySortBy,
      sortOrder: historySortOrder,
    });
    if (res?.success) {
      setHistory(Array.isArray(res.data) ? res.data : []);
      if (res.pagination) setHistoryPagination(res.pagination);
    }
  }, [historyStatus, historyPage, historyLimit, historySortBy, historySortOrder]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      loadOverview();
      loadApprovals();
    });
    const unsub = subscribeAdminEvents(({ event }) => {
      if (event === "ai_agent_updated") {
        loadOverview();
        loadApprovals({ preserveEdits: true });
      }
    });
    return () => {
      active = false;
      if (typeof unsub === "function") unsub();
    };
  }, [loadOverview, loadApprovals]);

  useEffect(() => {
    if (activeTab !== "history") return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadHistory();
    });
    return () => {
      active = false;
    };
  }, [activeTab, loadHistory]);

  const handleStartWorkflow = async (workflowKey, name) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyKey(workflowKey);
    const res = await runAgentWorkflow(workflowKey);
    if (res?.success && res?.data) {
      addToast({
        title: `${name} Complete`,
        description: res.data.resultSummary || `Status: ${res.data.status}`,
        variant: res.data.status === "failed" ? "destructive" : "success",
      });
      await Promise.all([loadOverview(), loadApprovals()]);
      if (res.data.proposalsCreated > 0) setActiveTab("approvals");
    } else {
      addToast({
        title: "Workflow Could Not Run",
        description: res?.message || "Failed to execute workflow.",
        variant: "destructive",
      });
    }
    busyRef.current = false;
    setBusyKey(null);
  };

  const handleControl = async (id, action) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyKey(id);
    const res = await controlAgentWorkflow(id, action);
    if (res?.success) {
      addToast({
        title: `Workflow ${action === "cancel" ? "Cancelled" : "Paused"}`,
        description: "State saved.",
        variant: "default",
      });
      loadOverview();
      loadHistory();
      setInspectWorkflow(null);
    } else {
      addToast({ title: "Action Failed", description: res?.message || "Error", variant: "destructive" });
    }
    busyRef.current = false;
    setBusyKey(null);
  };

  const handleDecision = async (item, decision) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyKey(item._id);
    const res = await reviewAgentApproval(item._id, {
      decision,
      editedContent: draftEdits[item._id],
      editedDate: dateEdits[item._id] || undefined,
      reviewNote: reviewNotes[item._id] || "",
    });
    if (res?.success) {
      addToast({
        title: decision === "approve" ? "Proposal Approved" : "Proposal Rejected",
        description: res.message || "Recorded admin decision.",
        variant: decision === "approve" ? "success" : "default",
      });
      await Promise.all([loadApprovals(), loadOverview()]);
    } else {
      addToast({
        title: res?.code === "ALREADY_REVIEWED" ? "Already Reviewed" : "Review Failed",
        description: res?.message || "Could not save decision.",
        variant: "destructive",
      });
      loadApprovals({ preserveEdits: true });
    }
    busyRef.current = false;
    setBusyKey(null);
  };

  const handleSaveSettings = async () => {
    if (!settingsDraft || savingSettings) return;
    setSavingSettings(true);
    const res = await saveAgentSettings(settingsDraft);
    if (res?.success && res?.data) {
      setSettingsDraft(res.data);
      addToast({ title: "Settings Saved", description: "AI Agent controls updated.", variant: "success" });
      loadOverview();
    } else {
      addToast({ title: "Save Failed", description: res?.message || "Error", variant: "destructive" });
    }
    setSavingSettings(false);
  };

  const counts = overview?.counts || {};
  const definitions = overview?.definitions || [];

  return (
    <ScrollArea className="bg-[#F8FAFC] dark:bg-[#0F172A] h-[calc(100vh-44px)] pb-6 text-slate-900 dark:text-slate-100">
      <div className="max-w-[1550px] mx-auto px-3 sm:px-4 py-2.5 space-y-3">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700/80">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Bot className="w-4 h-4 text-[#1E293B] dark:text-slate-200" />
              <h1 className="text-lg font-bold tracking-tight">AI Agent Workspace</h1>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[0.6875rem] font-semibold text-emerald-700 dark:text-emerald-300">
                Supervised · Human Approval Required
              </span>
            </div>
            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
              Multi-step workflows prepare drafts &amp; briefs — zero auto-sent messages, zero financial execution
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/operations"
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Operations Hub
            </Link>
            <button
              type="button"
              onClick={() => {
                loadOverview();
                loadApprovals();
                if (activeTab === "history") loadHistory();
              }}
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80">
            <p className="text-[0.6875rem] text-slate-500">Pending Approvals</p>
            <p className="text-lg font-bold tabular-nums">{counts.pendingApprovals ?? 0}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80">
            <p className="text-[0.6875rem] text-slate-500">Active Workflows</p>
            <p className="text-lg font-bold tabular-nums">{counts.activeWorkflows ?? 0}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80">
            <p className="text-[0.6875rem] text-slate-500">Completed</p>
            <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">{counts.completedWorkflows ?? 0}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80">
            <p className="text-[0.6875rem] text-slate-500">Failed</p>
            <p className="text-lg font-bold text-rose-600 dark:text-rose-400 tabular-nums">{counts.failedWorkflows ?? 0}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 col-span-2 lg:col-span-1">
            <p className="text-[0.6875rem] text-slate-500">Today&apos;s AI Usage</p>
            <p className="text-sm font-bold tabular-nums">
              {counts.todayRequests ?? 0} req · {counts.todayTokens ?? 0} tok
            </p>
            <p className="text-[10px] text-slate-400">Est. ${counts.todayEstimatedCostUsd ?? 0}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-slate-700/80 pb-2 text-xs">
          {[
            { id: "workspace", label: "Workspace & Launch", icon: Bot },
            { id: "approvals", label: `Approval Inbox (${approvalCounts.pendingCount || 0})`, icon: Inbox },
            { id: "history", label: "Workflow History", icon: History },
            { id: "settings", label: "Control Panel", icon: Settings2 },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  activeTab === t.id
                    ? "bg-[#1E293B] text-white dark:bg-[#334155]"
                    : "bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Workspace */}
        {activeTab === "workspace" && (
          <div className="space-y-3">
            {loading ? (
              <div className="py-10 text-center text-xs text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                Loading AI Agent Workspace...
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {definitions.map((def) => {
                    const enabled = overview?.settings?.enabledWorkflows?.[def.workflowKey] !== false;
                    const busy = busyKey === def.workflowKey;
                    return (
                      <div
                        key={def.workflowKey}
                        className="p-3.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              {def.requiresApproval ? "Requires Approval" : "Read-Only Briefing"}
                            </span>
                            <span className={`px-1.5 py-0.2 rounded text-[10px] font-semibold ${enabled ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"}`}>
                              {enabled ? "Enabled" : "Disabled"}
                            </span>
                          </div>
                          <h3 className="text-sm font-bold">{def.name}</h3>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                            {def.objective}
                          </p>
                          <ol className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5 pl-4 list-decimal pt-1">
                            {def.steps.map((s) => (
                              <li key={s.key}>{s.label}</li>
                            ))}
                          </ol>
                        </div>
                        <button
                          type="button"
                          disabled={!enabled || Boolean(busyKey)}
                          onClick={() => handleStartWorkflow(def.workflowKey, def.name)}
                          className="w-full h-8 rounded-lg bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                          {busy ? "Running Workflow..." : "Start Workflow"}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Recent Workflows */}
                <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3.5 space-y-2">
                  <h2 className="text-sm font-bold">Recent &amp; Active Workflows</h2>
                  {(!overview?.recentWorkflows || overview.recentWorkflows.length === 0) ? (
                    <p className="text-xs text-slate-400 py-4 text-center">No workflows executed yet. Launch any workflow above.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {overview.recentWorkflows.slice(0, 6).map((w) => (
                        <div
                          key={w._id}
                          className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0F172A]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold">{w.name}</span>
                              <span className={`px-1.5 py-0.2 rounded text-[10px] font-semibold capitalize ${STATUS_BADGE[w.status] || STATUS_BADGE.proposed}`}>
                                {String(w.status).replace(/_/g, " ")}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 truncate">
                              {w.resultSummary || `${w.recordsProcessed} processed • ${w.proposalsCreated} proposals`}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setInspectWorkflow(w)}
                              className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-semibold cursor-pointer"
                            >
                              Inspect Steps
                            </button>
                            {w.status === "awaiting_approval" && (
                              <button
                                type="button"
                                onClick={() => handleControl(w._id, "cancel")}
                                className="px-2 py-1 rounded border border-rose-200 dark:border-rose-800 text-rose-600 text-[11px] font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* Tab 2: Approval Inbox */}
        {activeTab === "approvals" && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {[
                { id: "pending", label: `Pending (${approvalCounts.pendingCount || 0})` },
                { id: "approved", label: `Approved (${approvalCounts.approvedCount || 0})` },
                { id: "rejected", label: `Rejected (${approvalCounts.rejectedCount || 0})` },
                { id: "all", label: "All" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setApprovalFilter(f.id)}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                    approvalFilter === f.id
                      ? "bg-[#1E293B] text-white dark:bg-[#334155]"
                      : "bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {approvals.length === 0 ? (
              <div className="py-10 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-400">
                No {approvalFilter !== "all" ? approvalFilter : ""} AI proposals right now. Start a workflow from Workspace.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                {approvals.map((item) => {
                  const isPending = item.status === "pending";
                  const busy = busyKey === item._id;
                  return (
                    <div
                      key={item._id}
                      className="p-3.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase text-slate-400">
                            {item.proposedActionLabel}
                          </span>
                          <h3 className="text-sm font-bold truncate">{item.recordLabel}</h3>
                          <p className="text-[11px] text-slate-500">{item.reason}</p>
                        </div>
                        <Link
                          href={item.recordHref || "/operations"}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[10px] font-semibold shrink-0"
                        >
                          Open
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>

                      {item.supportingInfo && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#0F172A]/60 px-2.5 py-1.5 rounded-lg border border-slate-200/70 dark:border-slate-700/70">
                          <strong>Supporting:</strong> {item.supportingInfo}
                        </p>
                      )}

                      {item.actionType === "host_inquiry_followup" && (
                        <div className="space-y-1">
                          <label className="text-[10px] font-semibold text-slate-500">Proposed Follow-up Date (IST)</label>
                          <input
                            type="date"
                            disabled={!isPending}
                            value={dateEdits[item._id] || ""}
                            onChange={(e) => setDateEdits((p) => ({ ...p, [item._id]: e.target.value }))}
                            className="w-full h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                          />
                        </div>
                      )}

                      <Textarea
                        rows={4}
                        disabled={!isPending}
                        value={draftEdits[item._id] ?? item.draftContent ?? ""}
                        onChange={(e) => setDraftEdits((p) => ({ ...p, [item._id]: e.target.value }))}
                        className="text-xs bg-slate-50 dark:bg-[#0F172A]/80 border-slate-200 dark:border-slate-700"
                      />

                      <p className="text-[10px] text-slate-400">
                        <strong>Expected Result:</strong> {item.expectedResult}
                      </p>

                      {isPending ? (
                        <div className="space-y-2 pt-1">
                          <input
                            type="text"
                            placeholder="Optional review note..."
                            value={reviewNotes[item._id] || ""}
                            onChange={(e) => setReviewNotes((p) => ({ ...p, [item._id]: e.target.value }))}
                            className="w-full h-7 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A]/80 text-[11px]"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDecision(item, "approve")}
                              className="flex-1 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDecision(item, "reject")}
                              className="flex-1 h-8 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <X className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-1 text-[11px] flex items-center justify-between text-slate-500">
                          <span className="capitalize font-semibold">
                            {item.status}{item.editedByAdmin ? " (edited)" : ""} by {item.reviewedByName || "Admin"}
                          </span>
                          <span>{item.executionResult}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <TablePaginationBar
              page={approvalPage}
              limit={approvalLimit}
              total={approvalPagination.total || approvals.length}
              totalPages={approvalPagination.totalPages || 1}
              itemLabel="proposals"
              onPageChange={(p) => setApprovalPage(p)}
              onLimitChange={(l) => { setApprovalLimit(l); setApprovalPage(1); }}
            />
          </div>
        )}

        {/* Tab 3: History */}
        {activeTab === "history" && (
          <div className="space-y-2.5">
            <select
              value={historyStatus}
              onChange={(e) => setHistoryStatus(e.target.value)}
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-xs"
            >
              <option value="all">All Outcomes</option>
              <option value="awaiting_approval">Awaiting Approval</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
              <option value="paused">Paused</option>
            </select>

            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3">
                        <button type="button" onClick={() => { setHistorySortBy("workflowKey"); setHistorySortOrder(historySortBy === "workflowKey" && historySortOrder === "asc" ? "desc" : "asc"); setHistoryPage(1); }} className="uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                          Workflow {historySortBy === "workflowKey" ? (historySortOrder === "asc" ? "↑" : "↓") : "↕"}
                        </button>
                      </th>
                      <th className="py-2.5 px-3">Started By</th>
                      <th className="py-2.5 px-3">
                        <button type="button" onClick={() => { setHistorySortBy("startedAt"); setHistorySortOrder(historySortBy === "startedAt" && historySortOrder === "desc" ? "asc" : "desc"); setHistoryPage(1); }} className="uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                          Start / Finish {historySortBy === "startedAt" ? (historySortOrder === "asc" ? "↑" : "↓") : "↕"}
                        </button>
                      </th>
                      <th className="py-2.5 px-3">
                        <button type="button" onClick={() => { setHistorySortBy("recordsProcessed"); setHistorySortOrder(historySortBy === "recordsProcessed" && historySortOrder === "desc" ? "asc" : "desc"); setHistoryPage(1); }} className="uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                          Records &amp; Proposals {historySortBy === "recordsProcessed" ? (historySortOrder === "asc" ? "↑" : "↓") : "↕"}
                        </button>
                      </th>
                      <th className="py-2.5 px-3">Decisions</th>
                      <th className="py-2.5 px-3">
                        <button type="button" onClick={() => { setHistorySortBy("status"); setHistorySortOrder(historySortBy === "status" && historySortOrder === "asc" ? "desc" : "asc"); setHistoryPage(1); }} className="uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                          Outcome {historySortBy === "status" ? (historySortOrder === "asc" ? "↑" : "↓") : "↕"}
                        </button>
                      </th>
                      <th className="py-2.5 px-3 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {history.map((w) => (
                      <tr key={w._id}>
                        <td className="py-2.5 px-3 font-semibold">{w.name}</td>
                        <td className="py-2.5 px-3 text-slate-500">{w.startedByName} ({w.trigger})</td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-500 tabular-nums">
                          {fmtDate(w.startedAt)} → {fmtDate(w.completedAt || w.cancelledAt)}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums">
                          {w.recordsProcessed} rec · {w.proposalsCreated} prop
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-[11px]">
                          <span className="text-emerald-600">{w.approvedCount || 0}✓</span> /{" "}
                          <span className="text-rose-600">{w.rejectedCount || 0}✗</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${STATUS_BADGE[w.status] || ""}`}>
                            {String(w.status).replace(/_/g, " ")}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => setInspectWorkflow(w)}
                            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-semibold cursor-pointer"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="p-2.5 border-t border-slate-200 dark:border-slate-800">
                <TablePaginationBar
                  page={historyPage}
                  limit={historyLimit}
                  total={historyPagination.total || 0}
                  totalPages={historyPagination.totalPages || 1}
                  itemLabel="workflows"
                  onPageChange={(p) => setHistoryPage(p)}
                  onLimitChange={(l) => { setHistoryLimit(l); setHistoryPage(1); }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Control Panel */}
        {activeTab === "settings" && settingsDraft && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
            <div className="p-4 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 space-y-3">
              <h2 className="text-sm font-bold flex items-center gap-1.5">
                <Settings2 className="w-4 h-4" />
                Enabled Workflows &amp; Limits
              </h2>
              {definitions.map((def) => (
                <div key={def.workflowKey} className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="font-medium">{def.name}</span>
                  <Switch
                    checked={settingsDraft.enabledWorkflows?.[def.workflowKey] !== false}
                    onCheckedChange={(val) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        enabledWorkflows: { ...(prev.enabledWorkflows || {}), [def.workflowKey]: val },
                      }))
                    }
                  />
                </div>
              ))}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <label className="space-y-1">
                  <span className="text-[10px] font-semibold text-slate-500">Max Records / Workflow (1-15)</span>
                  <input
                    type="number"
                    min={1}
                    max={15}
                    value={settingsDraft.maxRecordsPerWorkflow ?? 5}
                    onChange={(e) => setSettingsDraft((p) => ({ ...p, maxRecordsPerWorkflow: Number(e.target.value) }))}
                    className="w-full h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-semibold text-slate-500">Max Gemini Calls / Run (1-20)</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={settingsDraft.maxGeminiRequestsPerWorkflow ?? 8}
                    onChange={(e) => setSettingsDraft((p) => ({ ...p, maxGeminiRequestsPerWorkflow: Number(e.target.value) }))}
                    className="w-full h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </label>
              </div>
              <div className="flex items-center justify-between pt-1">
                <div>
                  <p className="font-semibold">Schedule Daily Operations Briefing (Read-Only)</p>
                  <p className="text-[10px] text-slate-500">Off by default — runs once per IST day when enabled</p>
                </div>
                <Switch
                  checked={Boolean(settingsDraft.scheduledBriefingEnabled)}
                  onCheckedChange={(val) => setSettingsDraft((p) => ({ ...p, scheduledBriefingEnabled: val }))}
                />
              </div>
              <label className="block space-y-1">
                <span className="text-[10px] font-semibold text-slate-500">Briefing Hour (IST 0-23)</span>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={settingsDraft.scheduledBriefingHourIST ?? 9}
                  onChange={(e) => setSettingsDraft((p) => ({ ...p, scheduledBriefingHourIST: Number(e.target.value) }))}
                  className="w-32 h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </label>
              <button
                type="button"
                disabled={savingSettings}
                onClick={handleSaveSettings}
                className="px-3.5 py-2 rounded-lg bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                {savingSettings ? "Saving..." : "Save Control Panel"}
              </button>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 space-y-2.5 text-[11px] text-slate-600 dark:text-slate-300">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Supervised Safety Guarantees
              </h2>
              <p><strong>Manual approval locked ON:</strong> No proposal can execute without an explicit admin click in Approval Inbox.</p>
              <p><strong>Idempotency:</strong> Unique <code>dedupeKey</code> stops duplicate proposals; atomic compare-and-swap + <code>executionId</code> prevents duplicate execution on double clicks.</p>
              <p><strong>Financial firewall:</strong> Agent has zero tools for payouts, refunds, cancellations, or property approvals/rejections.</p>
              <p><strong>Today&apos;s Usage:</strong> {counts.todayRequests ?? 0} request(s), {counts.todayTokens ?? 0} tokens (Est. ${counts.todayEstimatedCostUsd ?? 0}).</p>
            </div>
          </div>
        )}
      </div>

      {/* Inspect Workflow Steps Modal (Centered Dialog — NOT Sheet) */}
      <Dialog open={Boolean(inspectWorkflow)} onOpenChange={(o) => !o && setInspectWorkflow(null)}>
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-lg max-h-[85vh] overflow-y-auto bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">{inspectWorkflow?.name}</DialogTitle>
          </DialogHeader>
          {inspectWorkflow && (
            <div className="space-y-3 text-xs">
              <p className="text-slate-500">{inspectWorkflow.objective}</p>
              <div className="space-y-1.5">
                {(inspectWorkflow.steps || []).map((s) => (
                  <div key={s.key} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0F172A]/60 flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">
                        {s.stepNumber}. {s.label}
                      </p>
                      {s.summary && <p className="text-[11px] text-slate-500">{s.summary}</p>}
                      {s.error && <p className="text-[11px] text-rose-600">{s.error}</p>}
                    </div>
                    <span className="shrink-0">
                      {s.status === "completed" ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : s.status === "failed" ? (
                        <XCircle className="w-4 h-4 text-rose-500" />
                      ) : (
                        <Clock className="w-4 h-4 text-slate-400" />
                      )}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span>Gemini calls: {inspectWorkflow.geminiCallsUsed || 0}</span>
                <span>• Tokens: {inspectWorkflow.totalTokens || 0}</span>
                <span>• Duration: {inspectWorkflow.durationMs || 0}ms</span>
              </div>
              {(inspectWorkflow.status === "running" || inspectWorkflow.status === "awaiting_approval") && (
                <div className="flex gap-2">
                  {inspectWorkflow.status === "running" && (
                    <button
                      type="button"
                      onClick={() => handleControl(inspectWorkflow._id, "pause")}
                      className="px-3 py-1.5 rounded-lg border border-amber-300 text-amber-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      Pause
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleControl(inspectWorkflow._id, "cancel")}
                    className="px-3 py-1.5 rounded-lg border border-rose-300 text-rose-600 font-semibold cursor-pointer"
                  >
                    Cancel Workflow
                  </button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </ScrollArea>
  );
}
