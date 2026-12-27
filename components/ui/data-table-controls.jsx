"use client";

import { Button } from "@/components/ui/button";
import { TableHead } from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Reusable accessible sortable table column header.
 * Defaults to descending (latest/highest first) on first click for a new column.
 */
export function SortableTableHead({
  label,
  sortKey,
  activeSortBy,
  activeSortOrder = "desc",
  onSort,
  align = "left",
  className = "",
  defaultOrder = "desc",
}) {
  const isActive = activeSortBy === sortKey;
  const ariaSort = isActive
    ? activeSortOrder === "asc"
      ? "ascending"
      : "descending"
    : "none";

  const handleClick = () => {
    if (!onSort || !sortKey) return;
    if (isActive) {
      onSort(sortKey, activeSortOrder === "desc" ? "asc" : "desc");
    } else {
      onSort(sortKey, defaultOrder);
    }
  };

  return (
    <TableHead aria-sort={ariaSort} className={className}>
      <button
        type="button"
        onClick={handleClick}
        className={cn(
          "inline-flex items-center gap-1 uppercase tracking-wider font-semibold text-inherit hover:text-slate-900 dark:hover:text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 rounded-sm cursor-pointer",
          align === "right" && "ml-auto flex-row-reverse",
          align === "center" && "mx-auto",
          isActive && "text-slate-900 dark:text-white"
        )}
      >
        <span>{label}</span>
        {isActive ? (
          activeSortOrder === "asc" ? (
            <ArrowUp className="h-3 w-3 shrink-0" />
          ) : (
            <ArrowDown className="h-3 w-3 shrink-0" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 shrink-0 opacity-45" />
        )}
      </button>
    </TableHead>
  );
}

/**
 * Reusable pagination + page-size bar for all Villa-admin tables.
 * Always displays item range, rows-per-page selector, and first/prev/next/last controls.
 */
export function TablePaginationBar({
  page = 1,
  limit = 10,
  total = 0,
  totalPages = 1,
  itemLabel = "records",
  pageSizeOptions = [10, 20, 50, 100],
  onPageChange,
  onLimitChange,
  className = "",
}) {
  const safeTotal = Math.max(0, Number(total) || 0);
  const safeLimit = Math.max(1, Number(limit) || 10);
  const safeTotalPages = Math.max(1, Number(totalPages) || Math.ceil(safeTotal / safeLimit) || 1);
  const safePage = Math.min(Math.max(1, Number(page) || 1), safeTotalPages);
  const start = safeTotal === 0 ? 0 : (safePage - 1) * safeLimit + 1;
  const end = safeTotal === 0 ? 0 : Math.min(safePage * safeLimit, safeTotal);

  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] text-xs",
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-3 text-slate-500 dark:text-slate-400">
        <span>
          Showing{" "}
          <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
            {start}-{end}
          </span>{" "}
          of{" "}
          <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
            {safeTotal.toLocaleString("en-IN")}
          </span>{" "}
          {itemLabel}
        </span>

        {onLimitChange && (
          <div className="flex items-center gap-1.5">
            <span className="text-[0.6875rem] uppercase tracking-wider">Rows</span>
            <Select
              value={String(safeLimit)}
              onValueChange={(val) => onLimitChange(Number(val))}
            >
              <SelectTrigger className="h-7 w-[68px] text-xs bg-slate-50 dark:bg-[#0F172A] border-slate-200 dark:border-slate-700">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizeOptions.map((opt) => (
                  <SelectItem key={opt} value={String(opt)} className="text-xs">
                    {opt}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-7 w-7 border-slate-200 dark:border-slate-700"
          onClick={() => onPageChange?.(1)}
          disabled={safePage <= 1}
          aria-label="First page"
        >
          <ChevronsLeft className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-7 w-7 border-slate-200 dark:border-slate-700"
          onClick={() => onPageChange?.(safePage - 1)}
          disabled={safePage <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        <span className="px-2 text-xs font-medium text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap">
          Page {safePage} / {safeTotalPages}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-7 w-7 border-slate-200 dark:border-slate-700"
          onClick={() => onPageChange?.(safePage + 1)}
          disabled={safePage >= safeTotalPages}
          aria-label="Next page"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-7 w-7 border-slate-200 dark:border-slate-700"
          onClick={() => onPageChange?.(safeTotalPages)}
          disabled={safePage >= safeTotalPages}
          aria-label="Last page"
        >
          <ChevronsRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

/**
 * Helper to sort an array safely in memory (used only for small master lists or client fallbacks).
 * Default direction is descending ("desc"), matching MongoDB newest-first order.
 */
export function sortRows(rows = [], sortBy = "createdAt", sortOrder = "desc", getterMap = {}) {
  const list = Array.isArray(rows) ? [...rows] : [];
  const dir = sortOrder === "asc" ? 1 : -1;
  const getter =
    getterMap[sortBy] ||
    ((item) => item?.[sortBy]);

  return list.sort((a, b) => {
    const av = getter(a);
    const bv = getter(b);

    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;

    if (typeof av === "number" && typeof bv === "number") {
      return dir * (av - bv);
    }
    if (typeof av === "boolean" && typeof bv === "boolean") {
      return dir * (Number(av) - Number(bv));
    }
    const ta = Date.parse(av);
    const tb = Date.parse(bv);
    if (sortBy.toLowerCase().includes("date") || sortBy.toLowerCase().includes("at")) {
      if (!Number.isNaN(ta) && !Number.isNaN(tb)) return dir * (ta - tb);
    }
    return dir * String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: "base" });
  });
}
