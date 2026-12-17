"use client";

import React, { useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { TrendingUp, Calendar, Layers } from "lucide-react";

const RevenueCustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const d = payload[0]?.payload;
    return (
      <div className="rounded-xl bg-[#0F172A] p-3 text-white shadow-xl border border-slate-700 text-xs min-w-[140px]">
        <p className="font-semibold text-slate-300 mb-1 border-b border-slate-800 pb-1">
          {d?.name || label || ""}
        </p>
        <div className="flex items-center justify-between gap-3 my-1">
          <span className="text-slate-300 font-medium">Revenue:</span>
          <span className="font-bold">{d?.formattedRevenue || "₹0"}</span>
        </div>
        <div className="flex items-center justify-between gap-3 text-neutral-400">
          <span>Bookings:</span>
          <span className="font-semibold text-white">{d?.bookings || 0}</span>
        </div>
      </div>
    );
  }
  return null;
};

export default function RevenueVelocityChart({ data = [], onPeriodChange, period = "month", loading = false }) {
  const [activeMetric, setActiveMetric] = useState("revenue"); // "revenue" | "bookings"

  if (loading) {
    return (
      <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3.5 shadow-2xs animate-pulse h-full">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div className="space-y-1.5">
            <div className="h-4 w-40 bg-slate-200 dark:bg-slate-700 rounded" />
            <div className="h-3 w-56 bg-slate-100 dark:bg-slate-800 rounded" />
          </div>
          <div className="flex gap-2">
            <div className="h-7 w-28 bg-slate-200 dark:bg-slate-700 rounded-lg" />
            <div className="h-7 w-24 bg-slate-200 dark:bg-slate-700 rounded-lg" />
          </div>
        </div>
        <div className="h-[205px] w-full bg-slate-100 dark:bg-[#0F172A]/50 rounded-lg mb-3" />
        <div className="pt-2.5 border-t border-slate-200 dark:border-slate-700/80 grid grid-cols-3 gap-2">
          <div className="space-y-1 flex flex-col items-center">
            <div className="h-2.5 w-20 bg-slate-100 dark:bg-slate-800 rounded" />
            <div className="h-4 w-16 bg-slate-200 dark:bg-slate-700 rounded" />
          </div>
          <div className="space-y-1 flex flex-col items-center">
            <div className="h-2.5 w-20 bg-slate-100 dark:bg-slate-800 rounded" />
            <div className="h-4 w-12 bg-slate-200 dark:bg-slate-700 rounded" />
          </div>
          <div className="space-y-1 flex flex-col items-center">
            <div className="h-2.5 w-20 bg-slate-100 dark:bg-slate-800 rounded" />
            <div className="h-4 w-16 bg-slate-200 dark:bg-slate-700 rounded" />
          </div>
        </div>
      </div>
    );
  }

  const formatCurrency = (val) => {
    if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
    if (val >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
    return `₹${val}`;
  };

  const safeData = Array.isArray(data) ? data : [];
  const chartData = safeData.map((item) => ({
    name: item?._id || "",
    revenue: item?.revenue || 0,
    bookings: item?.bookings || 0,
    formattedRevenue: `₹${(item?.revenue || 0).toLocaleString()}`,
  }));

  const totalRev = chartData.reduce((acc, curr) => acc + (curr?.revenue || 0), 0);
  const totalBk = chartData.reduce((acc, curr) => acc + (curr?.bookings || 0), 0);
  const avgOrderValue = totalBk > 0 ? Math.round(totalRev / totalBk) : 0;

  return (
    <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3.5 shadow-2xs flex flex-col justify-between h-full">
      {/* Top Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
              Revenue & Velocity
            </h3>
            <span className="text-[0.625rem] px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-200 dark:border-emerald-800">
              Live
            </span>
          </div>
          <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
            Verified property booking volume
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Metric Selector */}
          <div className="flex bg-slate-100 dark:bg-[#0F172A]/80 p-0.5 rounded-lg border border-slate-200/80 dark:border-slate-700 text-[0.6875rem] font-medium">
            <button
              type="button"
              onClick={() => setActiveMetric("revenue")}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                activeMetric === "revenue"
                  ? "bg-white dark:bg-[#334155] text-slate-900 dark:text-white shadow-2xs font-semibold"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Revenue
            </button>
            <button
              type="button"
              onClick={() => setActiveMetric("bookings")}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                activeMetric === "bookings"
                  ? "bg-white dark:bg-[#334155] text-slate-900 dark:text-white shadow-2xs font-semibold"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Bookings
            </button>
          </div>

          {/* Timeframe Selector */}
          <div className="flex bg-slate-100 dark:bg-[#0F172A]/80 p-0.5 rounded-lg border border-slate-200/80 dark:border-slate-700 text-[0.6875rem] font-medium">
            <button
              type="button"
              onClick={() => onPeriodChange && onPeriodChange("month")}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                period === "month"
                  ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white font-semibold"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => onPeriodChange && onPeriodChange("daily")}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                period === "daily"
                  ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white font-semibold"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Daily
            </button>
          </div>
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="h-[205px] w-full">
        {chartData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-slate-400 text-xs">
            No trajectory data found for selected period
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="bookingGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#64748B" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#64748B" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94A3B8" strokeOpacity={0.16} />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: "#94A3B8" }}
                dy={6}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: "#94A3B8" }}
                tickFormatter={activeMetric === "revenue" ? formatCurrency : (val) => val}
              />
              <Tooltip content={<RevenueCustomTooltip />} />
              {activeMetric === "revenue" ? (
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="var(--chart-1)"
                  strokeWidth={2}
                  fill="url(#revenueGrad)"
                />
              ) : (
                <Area
                  type="monotone"
                  dataKey="bookings"
                  stroke="#64748B"
                  strokeWidth={2}
                  fill="url(#bookingGrad)"
                />
              )}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Trajectory Highlights Footer */}
      <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-700/80 grid grid-cols-3 gap-2 text-center">
        <div>
          <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
            Horizon Total
          </span>
          <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
            ₹{totalRev.toLocaleString()}
          </span>
        </div>
        <div>
          <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
            Reservations
          </span>
          <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
            {totalBk}
          </span>
        </div>
        <div>
          <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
            Avg Booking (ABV)
          </span>
          <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
            ₹{avgOrderValue.toLocaleString()}
          </span>
        </div>
      </div>
    </div>
  );
}
