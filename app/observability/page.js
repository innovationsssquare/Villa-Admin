"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bell,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  Database,
  Globe,
  Loader2,
  Mail,
  RefreshCw,
  Save,
  Search,
  Send,
  ServerCog,
  ShieldAlert,
  Sparkles,
  Trash2,
  Webhook,
  XCircle,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast-provider";
import {
  getAlertConfig,
  getAlertHistory,
  getObservabilityLogs,
  getObservabilityOverview,
  getObservabilityTraffic,
  runObservabilityAiAnalysis,
  sendTestAlert,
  updateAlertConfig,
} from "@/lib/API/Observability/Observability";

function formatUptime(seconds) {
  const s = Math.max(0, Number(seconds || 0));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function formatTime(val) {
  if (!val) return "—";
  try {
    return new Date(val).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "—";
  }
}

function StatusChip({ label, state }) {
  const isOk = state === "connected" || state === "configured" || state === true;
  const isErr = state === "error" || state === "disconnected";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
        isOk
          ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
          : isErr
            ? "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300"
            : "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          isOk ? "bg-emerald-500" : isErr ? "bg-red-500" : "bg-slate-400"
        }`}
      />
      {label}
    </span>
  );
}

const RISK_STYLES = {
  healthy: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
  watch: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  degraded: "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-800 dark:bg-orange-950/50 dark:text-orange-300",
  critical: "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300",
};

const LEVEL_STYLES = {
  error: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800",
  warn: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
  info: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

export default function ObservabilityPage() {
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");
  const [trafficRange, setTrafficRange] = useState("24h");
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Overview state
  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState("");

  // Logs state
  const [logSource, setLogSource] = useState("app");
  const [logLevel, setLogLevel] = useState("all");
  const [logSearch, setLogSearch] = useState("");
  const [logMinutes, setLogMinutes] = useState(60);
  const [logsData, setLogsData] = useState({ status: "connected", events: [], total: 0 });
  const [logsLoading, setLogsLoading] = useState(false);
  const [selectedLog, setSelectedLog] = useState(null);

  // Traffic state
  const [trafficData, setTrafficData] = useState(null);
  const [trafficLoading, setTrafficLoading] = useState(false);

  // AI Analyzer state
  const [aiResult, setAiResult] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  // Alerts state
  const [alertConfig, setAlertConfig] = useState(null);
  const [alertForm, setAlertForm] = useState({
    enabled: true,
    emailEnabled: true,
    emailRecipientsText: "",
    webhookEnabled: false,
    webhookFormat: "generic",
    webhookUrl: "",
    webhookSecret: "",
    error5xxPer5Min: 5,
    rateLimit429Per5Min: 30,
    avgLatencyMs: 2500,
    dbDisconnectAlert: true,
    cooldownMinutes: 15,
  });
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [savingAlerts, setSavingAlerts] = useState(false);
  const [testingChannel, setTestingChannel] = useState("");
  const [alertHistory, setAlertHistory] = useState([]);
  const [historyPagination, setHistoryPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [historyPage, setHistoryPage] = useState(1);

  const notify = useCallback(
    (msg, type = "success") => {
      if (typeof addToast === "function") {
        addToast(msg, type);
      }
    },
    [addToast]
  );

  const loadOverview = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setOverviewLoading(true);
    setOverviewError("");
    const res = await getObservabilityOverview();
    if (res?.success && res?.data) {
      setOverview(res.data);
    } else {
      setOverviewError(res?.message || "Failed to load system health metrics.");
    }
    if (!silent) setOverviewLoading(false);
  }, []);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    const res = await getObservabilityLogs({
      source: logSource,
      level: logLevel,
      search: logSearch,
      minutes: logMinutes,
      limit: 120,
    });
    if (res?.success && res?.data) {
      setLogsData(res.data);
    } else {
      setLogsData({
        status: "error",
        message: res?.message || "Failed to load logs.",
        events: [],
        total: 0,
      });
    }
    setLogsLoading(false);
  }, [logSource, logLevel, logSearch, logMinutes]);

  const loadTraffic = useCallback(async () => {
    setTrafficLoading(true);
    const res = await getObservabilityTraffic({ range: trafficRange });
    if (res?.success && res?.data) {
      setTrafficData(res.data);
    }
    setTrafficLoading(false);
  }, [trafficRange]);

  const loadAlerts = useCallback(async (page = historyPage) => {
    setAlertsLoading(true);
    const [cfgRes, histRes] = await Promise.all([
      getAlertConfig(),
      getAlertHistory({ page, limit: 15 }),
    ]);
    if (cfgRes?.success && cfgRes?.data) {
      const c = cfgRes.data;
      setAlertConfig(c);
      setAlertForm({
        enabled: Boolean(c.enabled),
        emailEnabled: Boolean(c.emailEnabled),
        emailRecipientsText: Array.isArray(c.emailRecipients) ? c.emailRecipients.join(", ") : "",
        webhookEnabled: Boolean(c.webhookEnabled),
        webhookFormat: c.webhookFormat || "generic",
        webhookUrl: "",
        webhookSecret: "",
        error5xxPer5Min: c.thresholds?.error5xxPer5Min ?? 5,
        rateLimit429Per5Min: c.thresholds?.rateLimit429Per5Min ?? 30,
        avgLatencyMs: c.thresholds?.avgLatencyMs ?? 2500,
        dbDisconnectAlert: c.thresholds?.dbDisconnectAlert ?? true,
        cooldownMinutes: c.thresholds?.cooldownMinutes ?? 15,
      });
    }
    if (histRes?.success) {
      setAlertHistory(Array.isArray(histRes.data) ? histRes.data : []);
      if (histRes.pagination) setHistoryPagination(histRes.pagination);
    }
    setAlertsLoading(false);
  }, [historyPage]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadOverview();
    }, 0);
    return () => clearTimeout(t);
  }, [loadOverview]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      loadOverview({ silent: true });
    }, 30000);
    return () => clearInterval(interval);
  }, [autoRefresh, loadOverview]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (activeTab === "logs") loadLogs();
      if (activeTab === "traffic") loadTraffic();
      if (activeTab === "alerts") loadAlerts(historyPage);
    }, 0);
    return () => clearTimeout(t);
  }, [activeTab, loadLogs, loadTraffic, loadAlerts, historyPage]);

  const handleAnalyzeWithAi = async () => {
    setAiLoading(true);
    setAiError("");
    const res = await runObservabilityAiAnalysis({ range: trafficRange });
    if (res?.success && res?.data) {
      setAiResult(res.data);
      notify("AI observability analysis complete.", "success");
    } else {
      setAiError(res?.message || "Gemini analysis unavailable.");
      notify(res?.message || "AI analysis failed.", "error");
    }
    setAiLoading(false);
  };

  const handleSaveAlertConfig = async (e) => {
    e.preventDefault();
    setSavingAlerts(true);
    const recipients = alertForm.emailRecipientsText
      .split(/[,;\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      enabled: alertForm.enabled,
      emailEnabled: alertForm.emailEnabled,
      emailRecipients: recipients,
      webhookEnabled: alertForm.webhookEnabled,
      webhookFormat: alertForm.webhookFormat,
      thresholds: {
        error5xxPer5Min: Number(alertForm.error5xxPer5Min),
        rateLimit429Per5Min: Number(alertForm.rateLimit429Per5Min),
        avgLatencyMs: Number(alertForm.avgLatencyMs),
        dbDisconnectAlert: alertForm.dbDisconnectAlert,
        cooldownMinutes: Number(alertForm.cooldownMinutes),
      },
    };
    if (alertForm.webhookUrl.trim()) payload.webhookUrl = alertForm.webhookUrl.trim();
    if (alertForm.webhookSecret.trim()) payload.webhookSecret = alertForm.webhookSecret.trim();

    const res = await updateAlertConfig(payload);
    if (res?.success && res?.data) {
      setAlertConfig(res.data);
      setAlertForm((prev) => ({ ...prev, webhookUrl: "", webhookSecret: "" }));
      notify("Alert settings saved.", "success");
    } else {
      notify(res?.message || "Failed to save alert settings.", "error");
    }
    setSavingAlerts(false);
  };

  const handleClearWebhook = async () => {
    setSavingAlerts(true);
    const res = await updateAlertConfig({ clearWebhookUrl: true, webhookEnabled: false });
    if (res?.success && res?.data) {
      setAlertConfig(res.data);
      setAlertForm((prev) => ({ ...prev, webhookEnabled: false, webhookUrl: "" }));
      notify("Stored webhook URL cleared.", "success");
    } else {
      notify(res?.message || "Could not clear webhook URL.", "error");
    }
    setSavingAlerts(false);
  };

  const handleTestAlert = async (channel) => {
    setTestingChannel(channel);
    const res = await sendTestAlert(channel);
    if (res?.success && res?.data) {
      const parts = [];
      if (res.data.email && res.data.email.status !== "skipped") {
        parts.push(`Email: ${res.data.email.status}${res.data.email.error ? ` (${res.data.email.error})` : ""}`);
      }
      if (res.data.webhook && res.data.webhook.status !== "skipped") {
        parts.push(`Webhook: ${res.data.webhook.status}${res.data.webhook.error ? ` (${res.data.webhook.error})` : ""}`);
      }
      notify(parts.join(" • ") || "Test alert dispatched.", "success");
      loadAlerts(1);
      setHistoryPage(1);
    } else {
      notify(res?.message || "Failed to trigger test alert.", "error");
    }
    setTestingChannel("");
  };

  const tel = overview?.telemetry;
  const integrations = overview?.integrations;
  const cwMetrics = overview?.cloudWatchMetrics;
  const cf = trafficData?.cloudflare;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 flex items-center justify-center">
              <ServerCog className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight">System Health & Logs</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Backend telemetry, AWS CloudWatch, Cloudflare traffic, Gemini AI analysis & alerts
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <StatusChip label="Backend API" state={overview ? "connected" : "idle"} />
            <StatusChip label="MongoDB" state={overview?.health?.database} />
            <StatusChip label="Redis" state={overview?.health?.redis} />
            <StatusChip label="CloudWatch" state={integrations?.cloudwatch?.status} />
            <StatusChip label="Cloudflare" state={integrations?.cloudflare?.configured ? "configured" : "not_configured"} />
            <StatusChip label="Gemini AI" state={integrations?.gemini?.configured ? "configured" : "not_configured"} />
            <StatusChip label="Email (SMTP)" state={integrations?.email?.configured ? "configured" : "not_configured"} />
            <StatusChip label="Webhook" state={integrations?.webhook?.configured ? "configured" : "not_configured"} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70">
            <span className="text-xs text-slate-600 dark:text-slate-300">Auto-refresh</span>
            <Switch checked={autoRefresh} onCheckedChange={setAutoRefresh} />
          </div>
          <button
            type="button"
            onClick={() => {
              loadOverview();
              if (activeTab === "logs") loadLogs();
              if (activeTab === "traffic") loadTraffic();
              if (activeTab === "alerts") loadAlerts(historyPage);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${overviewLoading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "overview", label: "Overview & AI", icon: Activity },
          { key: "logs", label: "Backend Logs", icon: Search },
          { key: "traffic", label: "Traffic & Cloudflare", icon: Globe },
          { key: "alerts", label: "Alerts & Webhooks", icon: Bell },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                active
                  ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {overviewError && (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {overviewError}
        </div>
      )}

      {/* TAB 1: OVERVIEW & AI */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          {/* KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Requests (5m / 60m)</span>
                <Activity className="w-4 h-4 text-slate-400" />
              </div>
              <div className="mt-2 text-2xl font-semibold">
                {tel ? `${tel.last5m.requests} / ${tel.last60m.requests}` : "—"}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Uptime: {tel ? formatUptime(tel.uptimeSeconds) : "—"} • Memory: {tel ? `${tel.runtime.memoryRssMb} MB` : "—"}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>5xx Server Errors (5m)</span>
                <AlertTriangle className="w-4 h-4 text-red-500" />
              </div>
              <div className="mt-2 text-2xl font-semibold text-red-600 dark:text-red-400">
                {tel ? tel.last5m.s5xx : "—"}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Error rate: {tel ? `${tel.last5m.errorRatePct}%` : "—"} • 60m total: {tel ? tel.last60m.s5xx : "—"}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Rate Limited 429 (5m)</span>
                <ShieldAlert className="w-4 h-4 text-amber-500" />
              </div>
              <div className="mt-2 text-2xl font-semibold text-amber-600 dark:text-amber-400">
                {tel ? tel.last5m.s429 : "—"}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                60m total: {tel ? tel.last60m.s429 : "—"} • Alerts (24h): {overview?.alerts24h ?? 0}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Latency (Avg / P95)</span>
                <Clock className="w-4 h-4 text-slate-400" />
              </div>
              <div className="mt-2 text-2xl font-semibold">
                {tel ? `${tel.latency.avgMs} / ${tel.latency.p95Ms} ms` : "—"}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                P99: {tel ? `${tel.latency.p99Ms} ms` : "—"} • Heap: {tel ? `${tel.runtime.heapUsedMb}/${tel.runtime.heapTotalMb} MB` : "—"}
              </div>
            </div>
          </div>

          {/* Live Telemetry Chart + CloudWatch ECS Card */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold">Live API Requests & Errors (Last 60 min)</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Real in-app telemetry collected directly from backend middleware
                  </p>
                </div>
              </div>
              <div className="h-64 w-full">
                {tel?.timeline?.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={tel.timeline}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={9} />
                      <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                      <Tooltip />
                      <Area type="monotone" dataKey="requests" name="Requests" stroke="#2563eb" fill="#2563eb" fillOpacity={0.14} strokeWidth={2} />
                      <Area type="monotone" dataKey="s429" name="HTTP 429" stroke="#d97706" fill="#d97706" fillOpacity={0.18} strokeWidth={1.5} />
                      <Area type="monotone" dataKey="s5xx" name="HTTP 5xx" stroke="#dc2626" fill="#dc2626" fillOpacity={0.22} strokeWidth={1.5} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    {overviewLoading ? "Loading telemetry..." : "No request telemetry recorded yet."}
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Cloud className="w-4 h-4 text-sky-500" />
                    <h2 className="text-sm font-semibold">AWS CloudWatch (ECS)</h2>
                  </div>
                  <StatusChip label={cwMetrics?.status || "idle"} state={cwMetrics?.status} />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Log group: <code className="text-[11px]">{integrations?.cloudwatch?.logGroup || "/ecs/villa-backend"}</code> ({integrations?.cloudwatch?.region || "ap-south-1"})
                </p>

                {cwMetrics?.status === "connected" ? (
                  <div className="grid grid-cols-2 gap-3 mt-4">
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3 border border-slate-200 dark:border-slate-700">
                      <div className="text-[11px] text-slate-500">ECS CPU</div>
                      <div className="text-xl font-semibold mt-1">
                        {cwMetrics.latestCpuPct !== null ? `${cwMetrics.latestCpuPct}%` : "—"}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3 border border-slate-200 dark:border-slate-700">
                      <div className="text-[11px] text-slate-500">ECS Memory</div>
                      <div className="text-xl font-semibold mt-1">
                        {cwMetrics.latestMemoryPct !== null ? `${cwMetrics.latestMemoryPct}%` : "—"}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-dashed border-slate-300 dark:border-slate-700 p-3.5 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
                    <p className="font-medium">
                      {cwMetrics?.status === "error" ? "CloudWatch access error" : "Not connected yet"}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      {cwMetrics?.message ||
                        "Grant the ECS Task Role CloudWatch Logs & Metrics read permissions (or set AWS_REGION + credentials)."}
                    </p>
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3 text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-2">
                <Database className="w-4 h-4 shrink-0 text-slate-400" />
                <span>
                  Runtime: Node {tel?.runtime?.nodeVersion || "—"} • Load 1m: {tel?.runtime?.loadAvg1m ?? "—"}
                </span>
              </div>
            </div>
          </div>

          {/* AI Observability Analyzer */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center">
                  <Bot className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold">AI Observability Analyzer (Gemini)</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Read-only root-cause summary grounded strictly in live metrics, logs, CloudWatch & Cloudflare data
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={aiLoading}
                onClick={handleAnalyzeWithAi}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 dark:text-slate-900 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
              >
                {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                {aiLoading ? "Analyzing..." : "Analyze with AI"}
              </button>
            </div>

            {aiError && (
              <div className="rounded-xl border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
                {aiError}
              </div>
            )}

            {aiResult ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase border ${RISK_STYLES[aiResult.riskLevel] || RISK_STYLES.watch}`}>
                    Risk: {aiResult.riskLevel}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Sources: {aiResult.dataSourcesUsed?.join(", ") || "in_app_telemetry"}
                  </span>
                  {aiResult.missingSources?.length > 0 && (
                    <span className="text-[11px] text-amber-600 dark:text-amber-400">
                      Unavailable: {aiResult.missingSources.join(", ")}
                    </span>
                  )}
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {aiResult.healthSummary}
                </p>

                {Array.isArray(aiResult.keyFindings) && aiResult.keyFindings.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {aiResult.keyFindings.map((f, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold">{f.title}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                            f.severity === "critical" ? LEVEL_STYLES.error : f.severity === "warning" ? LEVEL_STYLES.warn : LEVEL_STYLES.info
                          }`}>
                            {f.severity}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{f.evidence}</p>
                      </div>
                    ))}
                  </div>
                )}

                {Array.isArray(aiResult.recommendedActions) && aiResult.recommendedActions.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Recommended Actions</h3>
                    <div className="space-y-2">
                      {aiResult.recommendedActions.map((a, idx) => (
                        <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs">
                          <div>
                            <span className="font-semibold">{a.action}</span>
                            <span className="text-slate-500 dark:text-slate-400"> — {a.reason}</span>
                          </div>
                          <span className="text-[10px] uppercase font-semibold text-slate-500 shrink-0">{a.priority}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="text-[11px] text-slate-400 flex flex-wrap gap-3">
                  <span>Generated: {formatTime(aiResult.generatedAt)}</span>
                  {aiResult.usage?.totalTokens ? <span>Tokens: {aiResult.usage.totalTokens}</span> : null}
                  {aiResult.durationMs ? <span>Latency: {aiResult.durationMs}ms</span> : null}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                Click <strong>Analyze with AI</strong> to summarize recent backend errors, latency spikes, rate limits, and connected CloudWatch/Cloudflare metrics.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: BACKEND LOGS */}
      {activeTab === "logs" && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="flex rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shrink-0">
              <button
                type="button"
                onClick={() => setLogSource("app")}
                className={`px-3 py-2 text-xs font-medium cursor-pointer ${
                  logSource === "app"
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                }`}
              >
                Live App Buffer
              </button>
              <button
                type="button"
                onClick={() => setLogSource("cloudwatch")}
                className={`px-3 py-2 text-xs font-medium cursor-pointer ${
                  logSource === "cloudwatch"
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                }`}
              >
                AWS CloudWatch
              </button>
            </div>

            <select
              value={logLevel}
              onChange={(e) => setLogLevel(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
            >
              <option value="all">All Levels</option>
              <option value="error">Errors</option>
              <option value="warn">Warnings</option>
              <option value="info">Info</option>
            </select>

            {logSource === "cloudwatch" && (
              <select
                value={logMinutes}
                onChange={(e) => setLogMinutes(Number(e.target.value))}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
              >
                <option value={15}>Last 15m</option>
                <option value={60}>Last 1h</option>
                <option value={360}>Last 6h</option>
                <option value={1440}>Last 24h</option>
              </select>
            )}

            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") loadLogs();
                }}
                placeholder={logSource === "cloudwatch" ? "CloudWatch filter pattern..." : "Search path, status, or error..."}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-3 py-2 text-xs"
              />
            </div>

            <button
              type="button"
              onClick={loadLogs}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-medium cursor-pointer"
            >
              {logsLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Load Logs
            </button>
          </div>

          {logsData?.status === "not_configured" || logsData?.status === "error" ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-600 dark:text-slate-300">
              {logsData.message || "Log source unavailable."}
            </div>
          ) : logsData?.events?.length ? (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2.5">Time</th>
                    <th className="px-3 py-2.5">Level</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Message</th>
                    <th className="px-3 py-2.5 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {logsData.events.map((ev) => (
                    <tr key={ev.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-500">{formatTime(ev.timestamp)}</td>
                      <td className="px-3 py-2.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${LEVEL_STYLES[ev.level] || LEVEL_STYLES.info}`}>
                          {ev.level}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px]">{ev.statusCode ?? "—"}</td>
                      <td className="px-3 py-2.5 max-w-xl truncate font-mono text-[11px]">{ev.message}</td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(ev)}
                          className="text-slate-600 dark:text-slate-300 hover:underline font-medium cursor-pointer"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
              {logsLoading ? "Fetching logs..." : "No matching log events found."}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: TRAFFIC & CLOUDFLARE */}
      {activeTab === "traffic" && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Cloudflare Edge Traffic</h2>
            <div className="flex gap-2">
              {["24h", "7d"].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setTrafficRange(r)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                    trafficRange === r
                      ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900"
                      : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  Last {r}
                </button>
              ))}
            </div>
          </div>

          {cf?.status === "connected" && cf.summary ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4">
                  <div className="text-xs text-slate-500">Total Requests</div>
                  <div className="text-2xl font-semibold mt-1">{cf.summary.requests.toLocaleString("en-IN")}</div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4">
                  <div className="text-xs text-slate-500">Unique Visitors*</div>
                  <div className="text-2xl font-semibold mt-1">{cf.summary.uniqueVisitors.toLocaleString("en-IN")}</div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4">
                  <div className="text-xs text-slate-500">Cache Hit Ratio</div>
                  <div className="text-2xl font-semibold mt-1">{cf.summary.cacheHitRatioPct}%</div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4">
                  <div className="text-xs text-slate-500">Bandwidth</div>
                  <div className="text-2xl font-semibold mt-1">{cf.summary.bandwidthMb} MB</div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4">
                  <div className="text-xs text-slate-500">Threats Blocked</div>
                  <div className="text-2xl font-semibold mt-1 text-red-600 dark:text-red-400">
                    {cf.summary.threats.toLocaleString("en-IN")}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5">
                  <h3 className="text-sm font-semibold mb-3">Cloudflare Requests & Cached Traffic</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={cf.timeline}>
                        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                        <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Bar dataKey="requests" name="Requests" fill="#2563eb" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="cachedRequests" name="Cached" fill="#10b981" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5">
                  <h3 className="text-sm font-semibold mb-3">Top Countries</h3>
                  <div className="space-y-2 text-xs">
                    {cf.countries?.length ? (
                      cf.countries.map((c) => (
                        <div key={c.country} className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800 last:border-0">
                          <span className="font-medium">{c.country}</span>
                          <span className="text-slate-500">
                            {c.requests.toLocaleString("en-IN")} req{c.threats ? ` • ${c.threats} threats` : ""}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-slate-400">No country data returned.</p>
                    )}
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-slate-400">
                * Summed across Cloudflare {trafficRange === "7d" ? "daily" : "hourly"} buckets for {cf.domain}.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-2">
              <Globe className="w-7 h-7 mx-auto text-slate-400" />
              <div className="text-sm font-medium">
                {trafficLoading
                  ? "Loading Cloudflare Analytics..."
                  : cf?.status === "error"
                    ? "Cloudflare Analytics error"
                    : "Cloudflare Analytics not connected yet"}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
                {cf?.message ||
                  "Add CLOUDFLARE_API_TOKEN (read-only Zone → Analytics:Read) and CLOUDFLARE_ZONE_ID to backend environment variables to view edge traffic, cache ratio, threats blocked, and top countries."}
              </p>
            </div>
          )}

          {/* Always show real in-app top routes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5">
              <h3 className="text-sm font-semibold mb-3">Top Backend Endpoints (In-App Live)</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] uppercase text-slate-500 border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="py-2 pr-3">Route</th>
                      <th className="py-2 px-2 text-right">Hits</th>
                      <th className="py-2 px-2 text-right">Avg ms</th>
                      <th className="py-2 pl-2 text-right">5xx</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(trafficData?.inApp?.topRoutes || tel?.topRoutes || []).map((r) => (
                      <tr key={r.route}>
                        <td className="py-2 pr-3 font-mono text-[11px] truncate max-w-xs">{r.route}</td>
                        <td className="py-2 px-2 text-right">{r.count}</td>
                        <td className="py-2 px-2 text-right">{r.avgLatencyMs}</td>
                        <td className="py-2 pl-2 text-right text-red-600 dark:text-red-400">{r.s5xx || 0}</td>
                      </tr>
                    ))}
                    {!(trafficData?.inApp?.topRoutes?.length || tel?.topRoutes?.length) && (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-slate-400">
                          No route hits recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5">
              <h3 className="text-sm font-semibold mb-3">Routes With Errors / Rate Limits</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] uppercase text-slate-500 border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="py-2 pr-3">Route</th>
                      <th className="py-2 px-2 text-right">4xx</th>
                      <th className="py-2 px-2 text-right">429</th>
                      <th className="py-2 pl-2 text-right">5xx</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(trafficData?.inApp?.errorRoutes || tel?.errorRoutes || []).map((r) => (
                      <tr key={r.route}>
                        <td className="py-2 pr-3 font-mono text-[11px] truncate max-w-xs">{r.route}</td>
                        <td className="py-2 px-2 text-right">{r.s4xx}</td>
                        <td className="py-2 px-2 text-right text-amber-600 dark:text-amber-400">{r.s429}</td>
                        <td className="py-2 pl-2 text-right text-red-600 dark:text-red-400">{r.s5xx}</td>
                      </tr>
                    ))}
                    {!(trafficData?.inApp?.errorRoutes?.length || tel?.errorRoutes?.length) && (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-emerald-600 dark:text-emerald-400">
                          No error or rate-limit events recorded in this session.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ALERTS & WEBHOOKS */}
      {activeTab === "alerts" && (
        <div className="space-y-5">
          <form onSubmit={handleSaveAlertConfig} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-700 pb-4">
              <div>
                <h2 className="text-sm font-semibold">Alert Routing & Thresholds</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Receive automatic notifications via Nodemailer email and/or Slack, Discord, or signed JSON webhook
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-medium">Master Alerts Enabled</span>
                <Switch
                  checked={alertForm.enabled}
                  onCheckedChange={(v) => setAlertForm((p) => ({ ...p, enabled: v }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Email Card */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-slate-500" />
                    <span className="text-xs font-semibold">Email Alerts (Nodemailer SMTP)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusChip
                      label={alertConfig?.smtpConfigured ? "SMTP Ready" : "SMTP Not Set"}
                      state={alertConfig?.smtpConfigured ? "configured" : "not_configured"}
                    />
                    <Switch
                      checked={alertForm.emailEnabled}
                      onCheckedChange={(v) => setAlertForm((p) => ({ ...p, emailEnabled: v }))}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Alert Recipients (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={alertForm.emailRecipientsText}
                    onChange={(e) => setAlertForm((p) => ({ ...p, emailRecipientsText: e.target.value }))}
                    placeholder="ops@thevillacamp.in, founder@thevillacamp.in"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                  />
                  <p className="text-[11px] text-slate-500">
                    Requires <code>SMTP_HOST</code>, <code>SMTP_USER</code>, and <code>SMTP_PASS</code> on backend.
                    {alertConfig?.envFallbackRecipientsCount
                      ? ` Env fallback has ${alertConfig.envFallbackRecipientsCount} recipient(s).`
                      : ""}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={Boolean(testingChannel)}
                  onClick={() => handleTestAlert("email")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
                >
                  {testingChannel === "email" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  Send Test Email
                </button>
              </div>

              {/* Webhook Card */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Webhook className="w-4 h-4 text-slate-500" />
                    <span className="text-xs font-semibold">Outgoing Webhook (Slack / Discord / JSON)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusChip
                      label={alertConfig?.webhookConfigured ? alertConfig.webhookSource : "Not Set"}
                      state={alertConfig?.webhookConfigured ? "configured" : "not_configured"}
                    />
                    <Switch
                      checked={alertForm.webhookEnabled}
                      onCheckedChange={(v) => setAlertForm((p) => ({ ...p, webhookEnabled: v }))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Format</label>
                    <select
                      value={alertForm.webhookFormat}
                      onChange={(e) => setAlertForm((p) => ({ ...p, webhookFormat: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                    >
                      <option value="generic">Generic JSON</option>
                      <option value="slack">Slack Webhook</option>
                      <option value="discord">Discord Webhook</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      Webhook URL {alertConfig?.webhookUrlMasked ? `(Current: ${alertConfig.webhookUrlMasked})` : ""}
                    </label>
                    <input
                      type="url"
                      value={alertForm.webhookUrl}
                      onChange={(e) => setAlertForm((p) => ({ ...p, webhookUrl: e.target.value }))}
                      placeholder="https://hooks.slack.com/services/..."
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Optional HMAC Signing Secret {alertConfig?.hasWebhookSecret ? "(Configured)" : ""}
                  </label>
                  <input
                    type="password"
                    value={alertForm.webhookSecret}
                    onChange={(e) => setAlertForm((p) => ({ ...p, webhookSecret: e.target.value }))}
                    placeholder="Leave blank to keep existing secret"
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={Boolean(testingChannel)}
                    onClick={() => handleTestAlert("webhook")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
                  >
                    {testingChannel === "webhook" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    Send Test Webhook
                  </button>
                  {alertConfig?.webhookSource === "dashboard" && (
                    <button
                      type="button"
                      disabled={savingAlerts}
                      onClick={handleClearWebhook}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Clear URL
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Thresholds */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-2">
              <div>
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">5xx Errors / 5 min</label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={alertForm.error5xxPer5Min}
                  onChange={(e) => setAlertForm((p) => ({ ...p, error5xxPer5Min: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">429 Limits / 5 min</label>
                <input
                  type="number"
                  min={5}
                  max={5000}
                  value={alertForm.rateLimit429Per5Min}
                  onChange={(e) => setAlertForm((p) => ({ ...p, rateLimit429Per5Min: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Avg Latency (ms)</label>
                <input
                  type="number"
                  min={200}
                  max={30000}
                  value={alertForm.avgLatencyMs}
                  onChange={(e) => setAlertForm((p) => ({ ...p, avgLatencyMs: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Cooldown (minutes)</label>
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={alertForm.cooldownMinutes}
                  onChange={(e) => setAlertForm((p) => ({ ...p, cooldownMinutes: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>
              <div className="flex flex-col justify-end">
                <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2">
                  <span className="text-xs">DB Disconnect</span>
                  <Switch
                    checked={alertForm.dbDisconnectAlert}
                    onCheckedChange={(v) => setAlertForm((p) => ({ ...p, dbDisconnectAlert: v }))}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="submit"
                disabled={savingAlerts || alertsLoading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 dark:text-slate-900 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
              >
                {savingAlerts ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Save Alert Settings
              </button>
            </div>
          </form>

          {/* Alert History */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <h3 className="text-sm font-semibold">Alert Dispatch History</h3>
            {alertHistory.length ? (
              <>
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 uppercase text-[10px]">
                      <tr>
                        <th className="px-3 py-2.5">Time</th>
                        <th className="px-3 py-2.5">Severity</th>
                        <th className="px-3 py-2.5">Title</th>
                        <th className="px-3 py-2.5">Email</th>
                        <th className="px-3 py-2.5">Webhook</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      {alertHistory.map((item) => (
                        <tr key={item._id}>
                          <td className="px-3 py-2.5 whitespace-nowrap text-slate-500">{formatTime(item.createdAt)}</td>
                          <td className="px-3 py-2.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${
                              item.severity === "critical" ? LEVEL_STYLES.error : item.severity === "warning" ? LEVEL_STYLES.warn : LEVEL_STYLES.info
                            }`}>
                              {item.severity}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-medium">{item.title}</td>
                          <td className="px-3 py-2.5">
                            <span className="inline-flex items-center gap-1 text-[11px]">
                              {item.channels?.email?.status === "sent" ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                              ) : item.channels?.email?.status === "failed" ? (
                                <XCircle className="w-3.5 h-3.5 text-red-500" />
                              ) : null}
                              {item.channels?.email?.status || "skipped"}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="inline-flex items-center gap-1 text-[11px]">
                              {item.channels?.webhook?.status === "sent" ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                              ) : item.channels?.webhook?.status === "failed" ? (
                                <XCircle className="w-3.5 h-3.5 text-red-500" />
                              ) : null}
                              {item.channels?.webhook?.status || "skipped"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {historyPagination.totalPages > 1 && (
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>
                      Page {historyPagination.page} of {historyPagination.totalPages} ({historyPagination.total} total)
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={historyPage <= 1}
                        onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" /> Prev
                      </button>
                      <button
                        type="button"
                        disabled={historyPage >= historyPagination.totalPages}
                        onClick={() => setHistoryPage((p) => p + 1)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                      >
                        Next <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
                No alerts dispatched yet. Use the test buttons above to verify email or webhook delivery.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Log Event Detail Modal (Dialog) */}
      <Dialog open={Boolean(selectedLog)} onOpenChange={(open) => !open && setSelectedLog(null)}>
        <DialogContent className="max-w-lg bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Log Event Details</DialogTitle>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-2.5">
                  <div className="text-[10px] text-slate-500 uppercase">Time</div>
                  <div className="font-medium mt-0.5">{formatTime(selectedLog.timestamp)}</div>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-2.5">
                  <div className="text-[10px] text-slate-500 uppercase">Level / Source</div>
                  <div className="font-medium mt-0.5 uppercase">{selectedLog.level} • {selectedLog.source}</div>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-2.5">
                  <div className="text-[10px] text-slate-500 uppercase">Status / Latency</div>
                  <div className="font-medium mt-0.5">
                    {selectedLog.statusCode ?? "—"} {selectedLog.durationMs !== null && selectedLog.durationMs !== undefined ? `• ${selectedLog.durationMs}ms` : ""}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-2.5">
                  <div className="text-[10px] text-slate-500 uppercase">Masked IP</div>
                  <div className="font-mono mt-0.5">{selectedLog.ip || "—"}</div>
                </div>
              </div>
              {selectedLog.path && (
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-2.5">
                  <div className="text-[10px] text-slate-500 uppercase">Path</div>
                  <div className="font-mono text-[11px] break-all mt-0.5">{selectedLog.method} {selectedLog.path}</div>
                </div>
              )}
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-2.5">
                <div className="text-[10px] text-slate-500 uppercase">Sanitized Message</div>
                <pre className="font-mono text-[11px] whitespace-pre-wrap break-all mt-1">{selectedLog.message}</pre>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
