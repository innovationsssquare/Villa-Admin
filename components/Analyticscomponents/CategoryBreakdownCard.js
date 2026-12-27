"use client";

import React from "react";
import { Home, Tent, Building2, Trees, ArrowRight } from "lucide-react";
import Link from "next/link";

const categoryIcons = {
  Villa: Home,
  Camping: Tent,
  Cottages: Trees,
  Hotels: Building2,
};

const categoryColors = {
  Villa: "bg-[#1E293B] dark:bg-slate-600",
  Camping: "bg-slate-700 dark:bg-slate-500",
  Cottages: "bg-slate-600 dark:bg-slate-400",
  Hotels: "bg-slate-500 dark:bg-slate-300",
};

export default function CategoryBreakdownCard({ data = [], loading = false, error = null, onRetry = null }) {
  const safeData = Array.isArray(data) ? data : [];
  const totalRevAll = safeData.reduce((acc, c) => acc + (c?.totalRevenue || 0), 0);
  const totalBookingsAll = safeData.reduce((acc, c) => acc + (c?.totalBookings || 0), 0);

  const formatCurrency = (val) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val || 0);
  };

  if (loading) {
    return (
      <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3.5 shadow-2xs animate-pulse flex flex-col justify-between h-full">
        <div className="flex items-center justify-between mb-3">
          <div className="space-y-1.5">
            <div className="h-4 w-36 bg-slate-200 dark:bg-slate-700 rounded" />
            <div className="h-3 w-48 bg-slate-100 dark:bg-slate-800 rounded" />
          </div>
          <div className="h-3 w-16 bg-slate-200 dark:bg-slate-700 rounded" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 my-1">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/70 bg-slate-50/70 dark:bg-[#0F172A]/60 space-y-2"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-slate-200 dark:bg-slate-700" />
                  <div className="space-y-1">
                    <div className="h-3 w-14 bg-slate-200 dark:bg-slate-700 rounded" />
                    <div className="h-2.5 w-16 bg-slate-100 dark:bg-slate-800 rounded" />
                  </div>
                </div>
                <div className="h-4 w-8 bg-slate-200 dark:bg-slate-700 rounded-full" />
              </div>
              <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full" />
            </div>
          ))}
        </div>

        <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
          <div className="h-3 w-32 bg-slate-100 dark:bg-slate-800 rounded" />
          <div className="h-4 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3.5 shadow-2xs flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
              Category Distribution
            </h3>
            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
              Portfolio split across property verticals
            </p>
          </div>
          <Link
            href="/categories"
            className="text-xs font-semibold text-[#1E293B] dark:text-slate-200 hover:underline flex items-center gap-1"
          >
            Manage
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {error && safeData.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
            <button
              type="button"
              onClick={() => onRetry?.()}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : safeData.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400 dark:text-slate-500">
            No category distribution metrics recorded yet
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {safeData.map((cat, idx) => {
              const catName = cat?._id || `Category-${idx + 1}`;
              const IconComponent = categoryIcons[catName] || Home;
              const colorClass = categoryColors[catName] || "bg-[#1E293B] dark:bg-slate-500";
              const bookingsCount = cat?.totalBookings || 0;
              const rev = cat?.totalRevenue || 0;
              const pct =
                totalRevAll > 0
                  ? Math.round((rev / totalRevAll) * 100)
                  : 0;

              return (
                <div
                  key={cat?._id || idx}
                  className="p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0F172A]/60 hover:border-slate-300 dark:hover:border-slate-600 transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={`p-1.5 rounded-md ${colorClass} text-white shrink-0`}>
                        <IconComponent className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <span className="font-semibold text-xs text-slate-900 dark:text-white block truncate leading-tight">
                          {catName}
                        </span>
                        <span className="text-[0.625rem] text-slate-500 dark:text-slate-400 leading-tight block">
                          {bookingsCount} booking{bookingsCount === 1 ? "" : "s"}
                        </span>
                      </div>
                    </div>
                    <span className="text-[0.6875rem] font-semibold px-1.5 py-0.5 rounded bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
                      {pct}%
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between items-center text-[0.6875rem]">
                      <span className="text-slate-500 dark:text-slate-400 font-medium">
                        GMV
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                        {formatCurrency(rev)}
                      </span>
                    </div>
                    <div className="w-full bg-slate-200/80 dark:bg-slate-800 rounded-full h-1 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${colorClass}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span className="flex items-center gap-1">
          Combined GMV
          <span className="font-medium text-slate-700 dark:text-slate-300">
            ({totalBookingsAll} stays)
          </span>
        </span>
        <span className="font-bold text-slate-900 dark:text-white text-sm tabular-nums">
          {formatCurrency(totalRevAll)}
        </span>
      </div>
    </div>
  );
}
