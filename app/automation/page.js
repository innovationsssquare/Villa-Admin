"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  History,
  Loader2,
  Mail,
  Play,
  RefreshCw,
  Save,
  Settings2,
  ShieldCheck,
  Workflow,
  XCircle,
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { TablePaginationBar } from "@/components/ui/data-table-controls";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast-provider";
import {
  getAutomationRules,
  updateAutomationRule,
  previewAutomationRule,
  runAutomationRuleNow,
  getAutomationHistory,
  getAutomationPreferences,
  updateAutomationPreferences,
} from "@/lib/API/Automation/Automation";

const CATEGORY_LABELS = {
  inquiries: "Host Inquiries",
  properties: "Properties & Owner KYC",
  bookings: "Bookings",
  support: "Support Tickets",
  disputes_payouts: "Disputes & Payouts",
  briefing: "Daily Briefing",
};

const MUTE_OPTIONS = [
  { key: "inquiries", label: "Host Inquiries" },
  { key: "properties", label: "Properties & KYC" },
  { key: "bookings", label: "Bookings" },
  { key: "support", label: "Support Tickets" },
  { key: "disputes_payouts", label: "Disputes & Payouts" },
  { key: "briefing", label: "Daily Briefing" },
];

function formatDateTime(val) {
  if (!val) return "Never";
  try {
    return new Date(val).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "Never";
  }
}

function formatMinutesLabel(min) {
  const m = Number(min || 0);
  if (m === 0) return "Immediate";
  if (m < 60) return `${m} min`;
  const h = Math.round((m / 60) * 10) / 10;
  return `${h} hr${h === 1 ? "" : "s"}`;
}

export default function AutomationPage() {
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState("rules"); // "rules" | "history" | "preferences"

  // Rules state
  const [rules, setRules] = useState([]);
  const [scheduler, setScheduler] = useState(null);
  const [loadingRules, setLoadingRules] = useState(true);
  const [rulesError, setRulesError] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [busyRule, setBusyRule] = useState(null);
  const busyRuleRef = useRef(null);

  // Preview Modal (Dialog — NOT Sheet)
  const [previewData, setPreviewData] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  // History state
  const [history, setHistory] = useState([]);
  const [historyPagination, setHistoryPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [historyLimit, setHistoryLimit] = useState(20);
  const [historySortBy, setHistorySortBy] = useState("startedAt");
  const [historySortOrder, setHistorySortOrder] = useState("desc");
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyRuleFilter, setHistoryRuleFilter] = useState("all");
  const [historyStatusFilter, setHistoryStatusFilter] = useState("all");
  const [historyTriggerFilter, setHistoryTriggerFilter] = useState("all");
  const [historyPage, setHistoryPage] = useState(1);
  const [inspectRun, setInspectRun] = useState(null);

  // Preferences state
  const [prefs, setPrefs] = useState({
    inAppEnabled: true,
    dailyBriefingEnabled: true,
    briefingHourIST: 9,
    soundEnabled: false,
    mutedCategories: [],
    emailDigestStatus: "not_configured",
  });
  const [savingPrefs, setSavingPrefs] = useState(false);

  const loadRules = useCallback(async () => {
    setLoadingRules(true);
    setRulesError(null);
    const res = await getAutomationRules();
    if (res?.success && res?.data) {
      const list = Array.isArray(res.data.rules) ? res.data.rules : [];
      setRules(list);
      setScheduler(res.data.scheduler || null);
      const nextDrafts = {};
      for (const r of list) {
        nextDrafts[r.ruleKey] = {
          thresholdMinutes: r.thresholdMinutes,
          repeatIntervalMinutes: r.repeatIntervalMinutes,
          scheduleHourIST: r.scheduleHourIST ?? 9,
          priority: r.priority || "medium",
        };
      }
      setDrafts(nextDrafts);
    } else {
      setRulesError(res?.message || "Failed to load automation rules");
    }
    setLoadingRules(false);
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    const res = await getAutomationHistory({
      ruleKey: historyRuleFilter,
      status: historyStatusFilter,
      trigger: historyTriggerFilter,
      page: historyPage,
      limit: historyLimit,
      sortBy: historySortBy,
      sortOrder: historySortOrder,
    });
    if (res?.success) {
      setHistory(Array.isArray(res.data) ? res.data : []);
      if (res.pagination) setHistoryPagination(res.pagination);
    }
    setHistoryLoading(false);
  }, [historyRuleFilter, historyStatusFilter, historyTriggerFilter, historyPage, historyLimit, historySortBy, historySortOrder]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      loadRules();
      getAutomationPreferences().then((res) => {
        if (active && res?.success && res?.data) {
          setPrefs((prev) => ({ ...prev, ...res.data }));
        }
      });
    });
    return () => {
      active = false;
    };
  }, [loadRules]);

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

  const handleToggleRule = async (rule, nextEnabled) => {
    if (busyRuleRef.current) return;
    busyRuleRef.current = rule.ruleKey;
    setBusyRule(rule.ruleKey);
    const res = await updateAutomationRule(rule.ruleKey, { enabled: nextEnabled });
    if (res?.success && res?.data) {
      setRules((prev) => prev.map((r) => (r.ruleKey === rule.ruleKey ? res.data : r)));
      addToast({
        title: nextEnabled ? "Rule Enabled" : "Rule Disabled",
        description: `${rule.name} is now ${nextEnabled ? "active" : "paused"}.`,
        variant: "success",
      });
    } else {
      addToast({
        title: "Update Failed",
        description: res?.message || "Could not toggle rule.",
        variant: "destructive",
      });
    }
    busyRuleRef.current = null;
    setBusyRule(null);
  };

  const handleSaveRuleConfig = async (rule) => {
    if (busyRuleRef.current) return;
    const d = drafts[rule.ruleKey];
    if (!d) return;
    busyRuleRef.current = rule.ruleKey;
    setBusyRule(rule.ruleKey);
    const payload = {
      thresholdMinutes: Number(d.thresholdMinutes),
      repeatIntervalMinutes: Number(d.repeatIntervalMinutes),
      priority: d.priority,
    };
    if (rule.ruleKey === "daily_operations_briefing") {
      payload.scheduleHourIST = Number(d.scheduleHourIST);
    }
    const res = await updateAutomationRule(rule.ruleKey, payload);
    if (res?.success && res?.data) {
      setRules((prev) => prev.map((r) => (r.ruleKey === rule.ruleKey ? res.data : r)));
      addToast({
        title: "Rule Saved",
        description: `Updated settings for ${rule.name}.`,
        variant: "success",
      });
    } else {
      addToast({
        title: "Validation Error",
        description: res?.message || "Could not save rule configuration.",
        variant: "destructive",
      });
    }
    busyRuleRef.current = null;
    setBusyRule(null);
  };

  const handlePreviewRule = async (rule) => {
    if (busyRuleRef.current) return;
    busyRuleRef.current = rule.ruleKey;
    setBusyRule(rule.ruleKey);
    const res = await previewAutomationRule(rule.ruleKey);
    if (res?.success && res?.data) {
      setPreviewData(res.data);
      setPreviewOpen(true);
    } else {
      addToast({
        title: "Preview Failed",
        description: res?.message || "Could not run dry-run preview.",
        variant: "destructive",
      });
    }
    busyRuleRef.current = null;
    setBusyRule(null);
  };

  const handleRunNow = async (rule) => {
    if (busyRuleRef.current) return;
    busyRuleRef.current = rule.ruleKey;
    setBusyRule(rule.ruleKey);
    const res = await runAutomationRuleNow(rule.ruleKey);
    if (res?.success) {
      addToast({
        title: `${rule.name} Ran`,
        description: res.message || "Completed execution.",
        variant: res.data?.status === "failed" ? "destructive" : "success",
      });
      loadRules();
      if (activeTab === "history") loadHistory();
    } else {
      addToast({
        title: "Run Skipped / Failed",
        description: res?.message || "Could not execute rule.",
        variant: "destructive",
      });
    }
    busyRuleRef.current = null;
    setBusyRule(null);
  };

  const handleSavePrefs = async () => {
    if (savingPrefs) return;
    setSavingPrefs(true);
    const res = await updateAutomationPreferences({
      inAppEnabled: prefs.inAppEnabled,
      dailyBriefingEnabled: prefs.dailyBriefingEnabled,
      briefingHourIST: Number(prefs.briefingHourIST),
      soundEnabled: prefs.soundEnabled,
      mutedCategories: prefs.mutedCategories,
    });
    if (res?.success && res?.data) {
      setPrefs((prev) => ({ ...prev, ...res.data }));
      addToast({
        title: "Preferences Saved",
        description: "Your notification preferences have been updated.",
        variant: "success",
      });
    } else {
      addToast({
        title: "Save Failed",
        description: res?.message || "Could not update preferences.",
        variant: "destructive",
      });
    }
    setSavingPrefs(false);
  };

  const toggleMuteCategory = (key) => {
    setPrefs((prev) => {
      const list = Array.isArray(prev.mutedCategories) ? prev.mutedCategories : [];
      const exists = list.includes(key);
      return {
        ...prev,
        mutedCategories: exists ? list.filter((c) => c !== key) : [...list, key],
      };
    });
  };

  return (
    <ScrollArea className="bg-[#F8FAFC] dark:bg-[#0F172A] h-[calc(100vh-44px)] pb-6 text-slate-900 dark:text-slate-100">
      <div className="max-w-[1500px] mx-auto px-3 sm:px-4 py-2.5 space-y-3">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700/80">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Workflow className="w-4 h-4 text-[#1E293B] dark:text-slate-200" />
              <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Workflow Automation
              </h1>
              {scheduler && (
                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-[0.6875rem] font-semibold text-slate-700 dark:text-slate-300">
                  Every {scheduler.intervalMinutes}m · {scheduler.timezone}
                </span>
              )}
            </div>
            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
              Deterministic reminders, SLA deadlines, dry-run previews &amp; execution history (financial actions remain strictly manual)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/operations"
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 hover:border-slate-400"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Operations Hub
            </Link>
            <button
              type="button"
              onClick={() => {
                loadRules();
                if (activeTab === "history") loadHistory();
              }}
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer hover:border-slate-400"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {/* Status Summary Strip */}
        {scheduler && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80">
              <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">Enabled Rules</p>
              <p className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                {rules.filter((r) => r.enabled).length} / {rules.length}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80">
              <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">Active Reminders</p>
              <p className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                {scheduler.activeReminders || 0}
                {(scheduler.escalatedReminders || 0) > 0 && (
                  <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 ml-1.5">
                    ({scheduler.escalatedReminders} escalated)
                  </span>
                )}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80">
              <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">Failed Runs (24h)</p>
              <p className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                {scheduler.recentFailedRuns || 0}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80">
              <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">Email Digest</p>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-0.5">
                {scheduler.emailDigestStatus === "configured"
                  ? "SMTP Configured"
                  : "Not configured (In-App only)"}
              </p>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-700/80 pb-2 text-xs">
          {[
            { id: "rules", label: "Rules & Settings", icon: Settings2 },
            { id: "history", label: "Automation History", icon: History },
            { id: "preferences", label: "Notification Preferences", icon: Mail },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                  active
                    ? "bg-[#1E293B] text-white dark:bg-[#334155]"
                    : "bg-white dark:bg-[#1E293B] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Rules & Settings */}
        {activeTab === "rules" && (
          <div className="space-y-2.5">
            {loadingRules ? (
              <div className="py-12 text-center text-xs text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                Loading automation rules...
              </div>
            ) : rulesError ? (
              <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
                <span>{rulesError}</span>
                <button type="button" onClick={loadRules} className="font-semibold underline cursor-pointer">
                  Retry
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                {rules.map((rule) => {
                  const d = drafts[rule.ruleKey] || {};
                  const isBusy = busyRule === rule.ruleKey;
                  const isBriefing = rule.ruleKey === "daily_operations_briefing";
                  return (
                    <div
                      key={rule.ruleKey}
                      className="p-3.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[0.625rem] font-bold uppercase tracking-wider text-slate-400">
                              {CATEGORY_LABELS[rule.category] || rule.category}
                            </span>
                            <span
                              className={`px-1.5 py-0.2 rounded text-[0.625rem] font-semibold capitalize ${
                                rule.lastRunStatus === "failed"
                                  ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                                  : rule.lastRunStatus === "success"
                                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                              }`}
                            >
                              Last: {rule.lastRunStatus || "idle"}
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                            {rule.name}
                          </h3>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                            {rule.description}
                          </p>
                        </div>
                        <Switch
                          checked={Boolean(rule.enabled)}
                          disabled={isBusy}
                          onCheckedChange={(val) => handleToggleRule(rule, val)}
                          aria-label={`Toggle ${rule.name}`}
                        />
                      </div>

                      <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#0F172A]/60 border border-slate-200/80 dark:border-slate-700/70 text-[11px] space-y-0.5">
                        <p>
                          <strong className="text-slate-700 dark:text-slate-300">Trigger:</strong>{" "}
                          {rule.triggerCondition}
                        </p>
                        <p>
                          <strong className="text-slate-700 dark:text-slate-300">Result:</strong>{" "}
                          {rule.actionSummary}
                        </p>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        {isBriefing ? (
                          <div className="space-y-0.5">
                            <label className="text-[10px] font-semibold text-slate-500">
                              Run Hour (IST 0-23)
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={23}
                              value={d.scheduleHourIST ?? 9}
                              onChange={(e) =>
                                setDrafts((prev) => ({
                                  ...prev,
                                  [rule.ruleKey]: { ...prev[rule.ruleKey], scheduleHourIST: e.target.value },
                                }))
                              }
                              className="w-full h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                            />
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <label className="text-[10px] font-semibold text-slate-500">
                              Deadline (min)
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={43200}
                              value={d.thresholdMinutes ?? 0}
                              onChange={(e) =>
                                setDrafts((prev) => ({
                                  ...prev,
                                  [rule.ruleKey]: { ...prev[rule.ruleKey], thresholdMinutes: e.target.value },
                                }))
                              }
                              className="w-full h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                            />
                            <span className="text-[10px] text-slate-400">
                              {formatMinutesLabel(d.thresholdMinutes)}
                            </span>
                          </div>
                        )}

                        <div className="space-y-0.5">
                          <label className="text-[10px] font-semibold text-slate-500">
                            Repeat (min)
                          </label>
                          <input
                            type="number"
                            min={60}
                            max={10080}
                            value={d.repeatIntervalMinutes ?? 720}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [rule.ruleKey]: {
                                  ...prev[rule.ruleKey],
                                  repeatIntervalMinutes: e.target.value,
                                },
                              }))
                            }
                            className="w-full h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                          />
                          <span className="text-[10px] text-slate-400">
                            {formatMinutesLabel(d.repeatIntervalMinutes)}
                          </span>
                        </div>

                        <div className="space-y-0.5">
                          <label className="text-[10px] font-semibold text-slate-500">Priority</label>
                          <select
                            value={d.priority || "medium"}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [rule.ruleKey]: { ...prev[rule.ruleKey], priority: e.target.value },
                              }))
                            }
                            className="w-full h-7 px-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                          >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="urgent">Urgent</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" />
                          Last: {formatDateTime(rule.lastRunAt)} ({rule.lastMatchCount || 0} matched)
                        </span>
                        <span className="tabular-nums">
                          Next: {rule.enabled ? formatDateTime(rule.nextRunAt) : "Paused"}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handlePreviewRule(rule)}
                          className="flex-1 inline-flex items-center justify-center gap-1 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A]/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <Eye className="w-3 h-3" />
                          Preview (Dry Run)
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSaveRuleConfig(rule)}
                          className="inline-flex items-center justify-center gap-1 px-2.5 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <Save className="w-3 h-3" />
                          Save
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRunNow(rule)}
                          className="inline-flex items-center justify-center gap-1 px-2.5 h-7 rounded-md bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                          Run
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: History */}
        {activeTab === "history" && (
          <div className="space-y-2.5">
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center gap-2 text-xs">
              <select
                value={historyRuleFilter}
                onChange={(e) => {
                  setHistoryRuleFilter(e.target.value);
                  setHistoryPage(1);
                }}
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                <option value="all">All Rules</option>
                {rules.map((r) => (
                  <option key={r.ruleKey} value={r.ruleKey}>
                    {r.name}
                  </option>
                ))}
              </select>
              <select
                value={historyStatusFilter}
                onChange={(e) => {
                  setHistoryStatusFilter(e.target.value);
                  setHistoryPage(1);
                }}
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                <option value="all">All Outcomes</option>
                <option value="success">Success</option>
                <option value="failed">Failed</option>
                <option value="skipped">Skipped</option>
              </select>
              <select
                value={historyTriggerFilter}
                onChange={(e) => {
                  setHistoryTriggerFilter(e.target.value);
                  setHistoryPage(1);
                }}
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                <option value="all">All Triggers</option>
                <option value="scheduled">Scheduled</option>
                <option value="manual">Manual</option>
              </select>
            </div>

            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B]">
              {historyLoading ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                  Loading execution history...
                </div>
              ) : history.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No automation runs recorded yet. Run or preview any rule to inspect outcomes.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="py-2.5 px-3">
                          <button type="button" onClick={() => { setHistorySortBy("ruleKey"); setHistorySortOrder(historySortBy === "ruleKey" && historySortOrder === "asc" ? "desc" : "asc"); setHistoryPage(1); }} className="uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                            Rule {historySortBy === "ruleKey" ? (historySortOrder === "asc" ? "↑" : "↓") : "↕"}
                          </button>
                        </th>
                        <th className="py-2.5 px-3">
                          <button type="button" onClick={() => { setHistorySortBy("startedAt"); setHistorySortOrder(historySortBy === "startedAt" && historySortOrder === "desc" ? "asc" : "desc"); setHistoryPage(1); }} className="uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                            Executed {historySortBy === "startedAt" ? (historySortOrder === "asc" ? "↑" : "↓") : "↕"}
                          </button>
                        </th>
                        <th className="py-2.5 px-3">Trigger</th>
                        <th className="py-2.5 px-3">Counts</th>
                        <th className="py-2.5 px-3">
                          <button type="button" onClick={() => { setHistorySortBy("status"); setHistorySortOrder(historySortBy === "status" && historySortOrder === "asc" ? "desc" : "asc"); setHistoryPage(1); }} className="uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                            Outcome {historySortBy === "status" ? (historySortOrder === "asc" ? "↑" : "↓") : "↕"}
                          </button>
                        </th>
                        <th className="py-2.5 px-3 text-right">Records</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {history.map((run) => (
                        <tr key={run._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                          <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                            {run.ruleName || run.ruleKey}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500 tabular-nums whitespace-nowrap">
                            {formatDateTime(run.startedAt)}
                            <span className="block text-[10px] text-slate-400">
                              {run.durationMs || 0}ms · {run.attempts || 1} attempt(s)
                            </span>
                          </td>
                          <td className="py-2.5 px-3 capitalize text-slate-600 dark:text-slate-300">
                            {run.trigger}
                            <span className="block text-[10px] text-slate-400">{run.triggeredByName}</span>
                          </td>
                          <td className="py-2.5 px-3 text-[11px] tabular-nums text-slate-700 dark:text-slate-300">
                            {run.matchedCount} matched · {run.createdCount} new · {run.escalatedCount} esc ·{" "}
                            {run.resolvedCount} resolved
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                                run.status === "success"
                                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                  : run.status === "failed"
                                  ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                              }`}
                            >
                              {run.status === "success" ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : run.status === "failed" ? (
                                <XCircle className="w-3 h-3" />
                              ) : null}
                              {run.status}
                            </span>
                            {run.errorSummary && (
                              <span className="block text-[10px] text-rose-600 mt-0.5 max-w-xs truncate">
                                {run.errorSummary}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => setInspectRun(run)}
                              className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-semibold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Inspect ({run.affectedRecords?.length || 0})
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="p-2.5 border-t border-slate-200 dark:border-slate-800">
                <TablePaginationBar
                  page={historyPage}
                  limit={historyLimit}
                  total={historyPagination.total || 0}
                  totalPages={historyPagination.totalPages || 1}
                  itemLabel="runs"
                  onPageChange={(p) => setHistoryPage(p)}
                  onLimitChange={(l) => { setHistoryLimit(l); setHistoryPage(1); }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Notification Preferences */}
        {activeTab === "preferences" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="p-4 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <CalendarCheck className="w-4 h-4" />
                In-App Reminder Preferences
              </h2>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <p className="font-semibold">In-App Automation Alerts</p>
                  <p className="text-[11px] text-slate-500">Receive reminders in Notification Bell &amp; Operations Hub</p>
                </div>
                <Switch
                  checked={Boolean(prefs.inAppEnabled)}
                  onCheckedChange={(val) => setPrefs((p) => ({ ...p, inAppEnabled: val }))}
                />
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <p className="font-semibold">Daily Operations Briefing</p>
                  <p className="text-[11px] text-slate-500">Receive once-daily IST summary</p>
                </div>
                <Switch
                  checked={Boolean(prefs.dailyBriefingEnabled)}
                  onCheckedChange={(val) => setPrefs((p) => ({ ...p, dailyBriefingEnabled: val }))}
                />
              </div>
              <div className="space-y-1.5">
                <p className="font-semibold">Muted Categories</p>
                <div className="flex flex-wrap gap-1.5">
                  {MUTE_OPTIONS.map((opt) => {
                    const muted = Array.isArray(prefs.mutedCategories) && prefs.mutedCategories.includes(opt.key);
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => toggleMuteCategory(opt.key)}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                          muted
                            ? "bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300"
                            : "bg-slate-50 dark:bg-[#0F172A]/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        {muted ? `Muted: ${opt.label}` : opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                disabled={savingPrefs}
                onClick={handleSavePrefs}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white font-semibold cursor-pointer disabled:opacity-60"
              >
                {savingPrefs && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Preferences
              </button>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Scheduler &amp; Delivery Status
              </h2>
              <div className="space-y-2 text-[11px] text-slate-600 dark:text-slate-300">
                <p>
                  <strong>Runner:</strong> Backend <code>node-cron</code> every 15 minutes (<code>Asia/Kolkata</code>), protected by Redis <code>withDistributedLock</code> so multiple ECS workers never duplicate work.
                </p>
                <p>
                  <strong>Retries &amp; Recovery:</strong> Bounded exponential backoff retries (up to 2 retries per rule) with persistent <code>AutomationRun</code> logs and automatic recovery when reminders complete.
                </p>
                <p>
                  <strong>Email Digest:</strong>{" "}
                  {prefs.emailDigestStatus === "configured" ? (
                    <span className="font-semibold text-emerald-600">SMTP configured</span>
                  ) : (
                    <span className="font-semibold text-amber-700 dark:text-amber-400">
                      Not configured — no active email delivery transport exists in backend env vars (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `ADMIN_DIGEST_EMAILS`). Daily briefing runs in-app.
                    </span>
                  )}
                </p>
                <p>
                  <strong>Safety Guardrail:</strong> Automation never contacts hosts/guests externally and never approves properties, executes payouts, or issues refunds.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Dry-Run Preview Modal (Centered Dialog — NOT Sheet) */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-lg max-h-[85vh] overflow-y-auto bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Dry-Run Preview: {previewData?.rule?.name || "Rule"}
            </DialogTitle>
          </DialogHeader>
          {previewData && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#0F172A]/70 border border-slate-200 dark:border-slate-700 text-center">
                  <p className="text-base font-bold tabular-nums">{previewData.matchedCount}</p>
                  <p className="text-[10px] text-slate-500">Matching Now</p>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#0F172A]/70 border border-slate-200 dark:border-slate-700 text-center">
                  <p className="text-base font-bold tabular-nums">{previewData.wouldCreateCount}</p>
                  <p className="text-[10px] text-slate-500">Would Create</p>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#0F172A]/70 border border-slate-200 dark:border-slate-700 text-center">
                  <p className="text-base font-bold tabular-nums">{previewData.wouldEscalateCount}</p>
                  <p className="text-[10px] text-slate-500">Would Escalate</p>
                </div>
              </div>

              {previewData.affectedRecords?.length > 0 ? (
                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                  {previewData.affectedRecords.map((rec, i) => (
                    <div
                      key={`${rec.entityId}-${i}`}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0F172A]/60 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{rec.label}</p>
                        <p className="text-[11px] text-slate-500 truncate">{rec.reason}</p>
                      </div>
                      <Link
                        href={rec.href || "/operations"}
                        className="shrink-0 p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-slate-400">
                  Zero records currently match this rule. No reminders would be created.
                </p>
              )}
              <p className="text-[10px] text-slate-400 text-center">
                Dry-run mode only — no reminders or notifications were created.
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Run History Inspection Modal (Centered Dialog — NOT Sheet) */}
      <Dialog open={Boolean(inspectRun)} onOpenChange={(o) => !o && setInspectRun(null)}>
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-lg max-h-[85vh] overflow-y-auto bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Run Records: {inspectRun?.ruleName || inspectRun?.ruleKey}
            </DialogTitle>
          </DialogHeader>
          {inspectRun && (
            <div className="space-y-2.5 text-xs">
              <p className="text-[11px] text-slate-500">
                Executed {formatDateTime(inspectRun.startedAt)} • Status:{" "}
                <strong className="capitalize">{inspectRun.status}</strong>
              </p>
              {inspectRun.errorSummary && (
                <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300">
                  {inspectRun.errorSummary}
                </div>
              )}
              {inspectRun.affectedRecords?.length > 0 ? (
                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                  {inspectRun.affectedRecords.map((rec, i) => (
                    <div
                      key={`${rec.entityId}-${i}`}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0F172A]/60 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{rec.label}</p>
                        <p className="text-[11px] text-slate-500 truncate">{rec.reason}</p>
                      </div>
                      <Link
                        href={rec.href || "/operations"}
                        className="shrink-0 p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-slate-400">No affected records logged for this run.</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </ScrollArea>
  );
}
