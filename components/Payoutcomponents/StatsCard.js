import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

export function StatsCard({
  title,
  value,
  icon: Icon,
  iconColor,
  trend,
  className,
}) {
  return (
    <div
      className={cn(
        "bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700/80 p-3 shadow-2xs transition-colors hover:border-slate-300 dark:hover:border-slate-600",
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
            {title}
          </p>
          <p className="mt-1 text-lg font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
            {value}
          </p>
          {trend && (
            <p
              className={cn(
                "mt-0.5 text-[0.6875rem] font-medium",
                trend.isPositive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
              )}
            >
              {trend.isPositive ? "+" : ""}
              {trend.value}% from last month
            </p>
          )}
        </div>
        <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 border border-slate-200/70 dark:border-slate-700/70 shrink-0">
          <Icon className={cn("h-4 w-4", iconColor || "text-[#1E293B] dark:text-slate-200")} />
        </div>
      </div>
    </div>
  );
}

export default StatsCard;
