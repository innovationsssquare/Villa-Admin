"use client";

import { useCallback, useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RefreshCw, ServerOff, Loader2 } from "lucide-react";
import {
  OUTAGE_RETRY_MS,
  probeBackendHealth,
  sanitizeReturnPath,
} from "@/lib/serverHealth";

function ServerIssueContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnPath = sanitizeReturnPath(searchParams.get("from"));

  const [checking, setChecking] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(Math.round(OUTAGE_RETRY_MS / 1000));
  const [statusMessage, setStatusMessage] = useState(
    "API requests are paused until backend health checks pass."
  );

  const checkHealthAndRecover = useCallback(async () => {
    setChecking(true);
    setStatusMessage("Checking backend health...");
    const healthy = await probeBackendHealth({ force: true });
    setChecking(false);

    if (healthy) {
      setStatusMessage("Backend is back online. Redirecting...");
      router.replace(returnPath);
      return;
    }

    setSecondsLeft(Math.round(OUTAGE_RETRY_MS / 1000));
    setStatusMessage("Backend is still unreachable. Retrying automatically.");
  }, [returnPath, router]);

  useEffect(() => {
    if (checking) return;
    if (secondsLeft <= 0) {
      const retryTimer = setTimeout(() => {
        checkHealthAndRecover();
      }, 0);
      return () => clearTimeout(retryTimer);
    }
    const timer = setTimeout(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [secondsLeft, checking, checkHealthAndRecover]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-sm p-8 text-center space-y-5">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex items-center justify-center">
          <ServerOff className="w-7 h-7 text-amber-600 dark:text-amber-400" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            Service Unavailable
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">
            Unable to reach backend server
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Admin actions and live API requests are temporarily paused while the backend recovers. You will return to your page automatically once service resumes.
          </p>
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
          <p>{statusMessage}</p>
          {!checking && (
            <p className="text-[11px] text-slate-400 mt-1">
              Next automatic check in {secondsLeft}s
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={checkHealthAndRecover}
          disabled={checking}
          className="w-full h-11 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 dark:text-slate-900 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          {checking ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          <span>{checking ? "Checking..." : "Retry Connection"}</span>
        </button>
      </div>
    </div>
  );
}

export default function ServerIssuePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-slate-500" />
        </div>
      }
    >
      <ServerIssueContent />
    </Suspense>
  );
}
