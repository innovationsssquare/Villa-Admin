"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ExternalLink,
  Loader2,
  RefreshCw,
  Save,
  Smartphone,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast-provider";
import {
  getAllAppVersions,
  upsertAppVersion,
} from "@/lib/API/AppVersion/AppVersion";

const APP_LABELS = {
  "guest:android": {
    name: "Thevillacamp (Guest App)",
    platformLabel: "Android • com.thevillacamp.app",
  },
  "guest:ios": {
    name: "Thevillacamp (Guest App)",
    platformLabel: "iOS • com.thevillacamp.app",
  },
  "host:android": {
    name: "Villacamp Hosts",
    platformLabel: "Android • com.thevillacamp.host",
  },
  "host:ios": {
    name: "Villacamp Hosts",
    platformLabel: "iOS • com.thevillacamp.host",
  },
};

const SEMVER_REGEX = /^\d+\.\d+\.\d+$/;

export default function AppVersionsPage() {
  const { addToast } = useToast();
  const [configs, setConfigs] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");
  const [error, setError] = useState("");

  const notify = useCallback(
    (msg, type = "success") => {
      if (typeof addToast === "function") addToast(msg, type);
    },
    [addToast]
  );

  const loadConfigs = useCallback(async () => {
    setLoading(true);
    setError("");
    const res = await getAllAppVersions();
    if (res?.success && Array.isArray(res.data)) {
      setConfigs(res.data);
      const nextDrafts = {};
      for (const item of res.data) {
        const key = `${item.appKey}:${item.platform}`;
        nextDrafts[key] = {
          appKey: item.appKey,
          platform: item.platform,
          latestVersion: item.latestVersion || "1.0.0",
          minSupportedVersion: item.minSupportedVersion || "1.0.0",
          forceUpdate: Boolean(item.forceUpdate),
          isActive: item.isActive !== false,
          title: item.title || "Update Available",
          releaseNotes:
            item.releaseNotes ||
            "A newer version is ready with improvements and security updates.",
          storeUrl: item.storeUrl || "",
        };
      }
      setDrafts(nextDrafts);
    } else {
      setError(res?.message || "Failed to load app version configs.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      loadConfigs();
    }, 0);
    return () => clearTimeout(t);
  }, [loadConfigs]);

  const updateField = (key, field, value) => {
    setDrafts((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        [field]: value,
      },
    }));
  };

  const handleSave = async (key) => {
    const d = drafts[key];
    if (!d) return;

    if (!SEMVER_REGEX.test(d.latestVersion.trim()) || !SEMVER_REGEX.test(d.minSupportedVersion.trim())) {
      notify("Use semantic format MAJOR.MINOR.PATCH (e.g. 1.1.0).", "error");
      return;
    }

    setSavingKey(key);
    const res = await upsertAppVersion({
      ...d,
      latestVersion: d.latestVersion.trim(),
      minSupportedVersion: d.minSupportedVersion.trim(),
      title: d.title.trim(),
      releaseNotes: d.releaseNotes.trim(),
      storeUrl: d.storeUrl.trim(),
    });
    if (res?.success) {
      notify(`Saved ${APP_LABELS[key]?.name || key} (${d.platform}).`, "success");
      await loadConfigs();
    } else {
      notify(res?.message || "Failed to save version config.", "error");
    }
    setSavingKey("");
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 p-4 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 flex items-center justify-center">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">App Versions & Forced Updates</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Trigger soft or strict Play Store / App Store update popups without redeploying the backend
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadConfigs}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          Always wait until the new app version is <strong>Live</strong> on Google Play Store / App Store before enabling{" "}
          <strong>Force Update</strong> or raising <strong>Minimum Supported Version</strong>. Setting it early will lock out users on the older installed version.
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading && !configs.length ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-12 flex items-center justify-center text-xs text-slate-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading app version configurations...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {configs.map((item) => {
            const key = `${item.appKey}:${item.platform}`;
            const meta = APP_LABELS[key] || { name: key, platformLabel: item.platform };
            const d = drafts[key];
            if (!d) return null;

            return (
              <div
                key={key}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-700 pb-3">
                  <div>
                    <h2 className="text-sm font-semibold">{meta.name}</h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {meta.platformLabel}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      <span>Active</span>
                      <Switch
                        checked={d.isActive}
                        onCheckedChange={(v) => updateField(key, "isActive", v)}
                      />
                    </label>
                    <label className="flex items-center gap-1.5 text-[11px] font-medium text-red-600 dark:text-red-400">
                      <span>Force</span>
                      <Switch
                        checked={d.forceUpdate}
                        onCheckedChange={(v) => updateField(key, "forceUpdate", v)}
                      />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      Latest Version
                    </label>
                    <input
                      type="text"
                      value={d.latestVersion}
                      onChange={(e) => updateField(key, "latestVersion", e.target.value)}
                      placeholder="1.1.0"
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      Min Supported Version
                    </label>
                    <input
                      type="text"
                      value={d.minSupportedVersion}
                      onChange={(e) => updateField(key, "minSupportedVersion", e.target.value)}
                      placeholder="1.1.0"
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Popup Title
                  </label>
                  <input
                    type="text"
                    value={d.title}
                    onChange={(e) => updateField(key, "title", e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Release Notes
                  </label>
                  <textarea
                    rows={2}
                    value={d.releaseNotes}
                    onChange={(e) => updateField(key, "releaseNotes", e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Store URL
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      type="url"
                      value={d.storeUrl}
                      onChange={(e) => updateField(key, "storeUrl", e.target.value)}
                      placeholder="https://play.google.com/store/apps/details?id=..."
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                    />
                    {d.storeUrl ? (
                      <a
                        href={d.storeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                        title="Open Store Link"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ) : null}
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    disabled={savingKey === key}
                    onClick={() => handleSave(key)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 dark:text-slate-900 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                  >
                    {savingKey === key ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    Save Config
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
