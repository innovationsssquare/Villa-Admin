"use client";

import React, { useEffect, useState, useMemo } from "react";
import Image from "next/image";
import {
  Film,
  Sparkles,
  Flame,
  Pin,
  ArrowUp,
  ArrowDown,
  Play,
  RotateCcw,
  Save,
  Search,
  CheckCircle2,
  TrendingUp,
  Calendar,
  Zap,
  MoreVertical,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  FetchAdminReels,
  ReorderAdminReels,
  BoostVacantWeekendReels,
} from "@/lib/API/Reels/Reels";
import { Badge } from "@/components/ui/badge";
import { TablePaginationBar, sortRows } from "@/components/ui/data-table-controls";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

export default function ReelsYieldEnginePage() {
  const [reels, setReels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [boosting, setBoosting] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [weekendRange, setWeekendRange] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // "all", "vacant", "booked", "pinned", "promoted"
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  // Video preview modal
  const [previewVideo, setPreviewVideo] = useState(null);

  // Boost confirmation dialog
  const [boostDialogOpen, setBoostDialogOpen] = useState(false);
  const [boostPriority, setBoostPriority] = useState(50);
  const [boostBadge, setBoostBadge] = useState("Weekend Deal");

  // Load all reels from Admin API
  const loadReels = async () => {
    setLoading(true);
    try {
      const res = await FetchAdminReels();
      if (res && res.success) {
        setReels(res.data || []);
        if (res.weekendRange) {
          setWeekendRange(res.weekendRange);
        }
        setHasUnsavedChanges(false);
      }
    } catch (err) {
      console.error("Failed to load reels:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReels();
  }, []);

  // Compute live stats
  const stats = useMemo(() => {
    const total = reels.length;
    const vacant = reels.filter((r) => r.isWeekendVacant).length;
    const booked = reels.filter((r) => !r.isWeekendVacant).length;
    const pinned = reels.filter((r) => r.isReelPinned).length;
    const promoted = reels.filter((r) => r.isPromoted).length;
    return { total, vacant, booked, pinned, promoted };
  }, [reels]);

  // Handle reordering up/down
  const handleMove = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= reels.length) return;

    const newReels = [...reels];
    const [movedItem] = newReels.splice(index, 1);
    newReels.splice(targetIndex, 0, movedItem);

    const highestScore = (newReels.length + 10) * 10;
    const updated = newReels.map((item, idx) => ({
      ...item,
      reelPriority: item.isReelPinned ? item.reelPriority : highestScore - idx * 10,
    }));

    setReels(updated);
    setHasUnsavedChanges(true);
  };

  const handleMoveToTop = (index) => {
    if (index === 0) return;
    const newReels = [...reels];
    const [movedItem] = newReels.splice(index, 1);
    newReels.unshift(movedItem);

    const highestScore = (newReels.length + 20) * 10;
    const updated = newReels.map((item, idx) => ({
      ...item,
      reelPriority: item.isReelPinned ? item.reelPriority : highestScore - idx * 10,
    }));

    setReels(updated);
    setHasUnsavedChanges(true);
  };

  // Toggle pin
  const handleTogglePin = (id) => {
    setReels((prev) =>
      prev.map((r) => (r.id === id ? { ...r, isReelPinned: !r.isReelPinned } : r))
    );
    setHasUnsavedChanges(true);
  };

  // Update priority number
  const handlePriorityChange = (id, value) => {
    const num = Number(value) || 0;
    setReels((prev) =>
      prev.map((r) => (r.id === id ? { ...r, reelPriority: num } : r))
    );
    setHasUnsavedChanges(true);
  };

  // Update badge text
  const handleBadgeChange = (id, badge) => {
    setReels((prev) =>
      prev.map((r) => (r.id === id ? { ...r, reelBadge: badge } : r))
    );
    setHasUnsavedChanges(true);
  };

  // Save changes to backend
  const handleSaveChanges = async () => {
    setSaving(true);
    try {
      const payload = reels.map((r) => ({
        id: r.id,
        propertyType: r.propertyType,
        reelPriority: r.reelPriority,
        isReelPinned: r.isReelPinned,
        reelBadge: r.reelBadge || "",
      }));

      const res = await ReorderAdminReels(payload);
      if (res && res.success) {
        setHasUnsavedChanges(false);
        await loadReels();
      } else {
        alert(res?.message || "Failed to update reel rankings");
      }
    } catch (err) {
      console.error("Save reels error:", err);
      alert("Error saving reel rankings");
    } finally {
      setSaving(false);
    }
  };

  // 1-Click Boost Vacant Weekends Action
  const handleExecuteBoost = async () => {
    setBoosting(true);
    try {
      const res = await BoostVacantWeekendReels({
        boostPriority: Number(boostPriority) || 50,
        customBadge: boostBadge,
      });
      if (res && res.success) {
        setBoostDialogOpen(false);
        await loadReels();
        alert(res.message);
      } else {
        alert(res?.message || "Failed to apply weekend vacancy boost");
      }
    } catch (err) {
      console.error("Boost error:", err);
      alert("Failed to apply weekend boost");
    } finally {
      setBoosting(false);
    }
  };

  // Filtered & sorted reels for presentation (newest DB entry first by default)
  const filteredReels = useMemo(() => {
    const base = reels.filter((r) => {
      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        r.name?.toLowerCase().includes(query) ||
        r.location?.toLowerCase().includes(query) ||
        r.propertyType?.toLowerCase().includes(query);

      if (!matchesSearch) return false;

      if (statusFilter === "vacant") return r.isWeekendVacant;
      if (statusFilter === "booked") return !r.isWeekendVacant;
      if (statusFilter === "pinned") return r.isReelPinned;
      if (statusFilter === "promoted") return r.isPromoted;

      return true;
    });
    return sortRows(base, sortBy, sortOrder, {
      createdAt: (r) => r?.createdAt || "",
      name: (r) => r?.name || "",
      totalBookingsCount: (r) => Number(r?.totalBookingsCount || 0),
      effectiveScore: (r) => Number(r?.effectiveScore || 0),
      reelPriority: (r) => Number(r?.reelPriority || 0),
    });
  }, [reels, searchQuery, statusFilter, sortBy, sortOrder]);

  const totalReelPages = Math.max(1, Math.ceil(filteredReels.length / limit));
  const safeReelPage = Math.min(page, totalReelPages);
  const paginatedReels = useMemo(
    () => filteredReels.slice((safeReelPage - 1) * limit, safeReelPage * limit),
    [filteredReels, safeReelPage, limit]
  );

  const formattedWeekendDates = useMemo(() => {
    if (!weekendRange || !weekendRange.start || !weekendRange.end) {
      return "Upcoming Weekend (Fri – Sun)";
    }
    const s = new Date(weekendRange.start).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });
    const e = new Date(weekendRange.end).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    return `${s} – ${e}`;
  }, [weekendRange]);

  return (
    <ScrollArea className="w-full h-[calc(100vh-44px)] bg-[#F8FAFC] dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 transition-colors">
      <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-4 py-2.5 pb-6 space-y-2.5">
      {/* 1. Header & Yield Title */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-3 border-b border-neutral-200 dark:border-neutral-800">
        <div className="min-w-0">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-[#1E293B] dark:text-slate-100 shrink-0">
              <Film className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Reels &amp; Yield Engine
                </h1>
                <Badge className="bg-slate-100 dark:bg-slate-800 text-[#1E293B] dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold px-2 py-0.5 whitespace-normal text-left">
                  Airbnb &amp; Booking.com Algorithmic Yield
                </Badge>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Unified Property &amp; Reel Promotion with Weekend Vacancy Intelligence. Unsold inventory is automatically boosted to maximize revenue.
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons (wrap cleanly on tablet/mobile) */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setBoostDialogOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#0F172A] dark:bg-[#334155] dark:hover:bg-slate-600 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 fill-current shrink-0" />
            <span>1-Click Boost</span>
          </button>

          <button
            type="button"
            onClick={loadReels}
            disabled={loading}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleSaveChanges}
            disabled={saving || !hasUnsavedChanges}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors shadow-2xs cursor-pointer ${
              hasUnsavedChanges
                ? "bg-[#1E293B] hover:bg-[#0F172A] dark:bg-[#334155] dark:hover:bg-slate-600 text-white"
                : "bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed"
            }`}
          >
            <Save className="w-3.5 h-3.5 shrink-0" />
            <span>{saving ? "Saving..." : hasUnsavedChanges ? "Save Order*" : "Saved"}</span>
          </button>
        </div>
      </div>

      {/* 2. Yield KPI Analytics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2.5">
        <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 truncate">Active Reels</span>
            <Film className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </div>
          <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {stats.total}
            </span>
            <span className="text-[0.625rem] text-slate-500 dark:text-slate-400">with video</span>
          </div>
        </div>

        {/* Weekend Vacant */}
        <div className="p-2.5 rounded-xl bg-red-50/70 dark:bg-red-950/20 border border-red-200/60 dark:border-red-900/40 shadow-2xs min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[0.6875rem] font-bold text-red-600 dark:text-red-400 flex items-center gap-1.5 truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping inline-block shrink-0" />
              <span className="truncate">Vacant Weekend</span>
            </span>
            <Calendar className="w-3.5 h-3.5 text-red-500 shrink-0" />
          </div>
          <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-lg font-bold text-red-600 dark:text-red-400 tabular-nums">
              {stats.vacant}
            </span>
            <span className="text-[0.625rem] text-red-600/80 dark:text-red-400/80 font-medium">unreserved</span>
          </div>
          <div className="text-[0.625rem] text-slate-500 dark:text-slate-400 truncate">
            {formattedWeekendDates}
          </div>
        </div>

        {/* Weekend Booked */}
        <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 shadow-2xs min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[0.6875rem] font-bold text-emerald-600 dark:text-emerald-400 truncate">
              Booked Weekend
            </span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          </div>
          <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {stats.booked}
            </span>
            <span className="text-[0.625rem] text-emerald-600/80 dark:text-emerald-400/80 font-medium">sold out</span>
          </div>
          <div className="text-[0.625rem] text-slate-500 dark:text-slate-400 truncate">
            Verified occupancy
          </div>
        </div>

        {/* Pinned Overrides */}
        <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 truncate">Pinned to Top</span>
            <Pin className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300 shrink-0" />
          </div>
          <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {stats.pinned}
            </span>
            <span className="text-[0.625rem] text-slate-500 dark:text-slate-400">top override</span>
          </div>
          <div className="text-[0.625rem] text-slate-500 dark:text-slate-400 truncate">Priority #1 slots</div>
        </div>

        {/* Promoted Stays */}
        <div className="col-span-2 sm:col-span-1 p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[0.6875rem] font-bold text-slate-700 dark:text-slate-200 truncate">
              Spotlight
            </span>
            <Sparkles className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
          </div>
          <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {stats.promoted}
            </span>
            <span className="text-[0.625rem] text-slate-500 dark:text-slate-400 font-medium">promoted</span>
          </div>
          <div className="text-[0.625rem] text-slate-500 dark:text-slate-400 truncate">Inherited into reels</div>
        </div>
      </div>

      {/* 3. Search and Status Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
        <ScrollArea className="w-full min-w-0 flex-1">
          <div className="flex items-center gap-1 pb-1.5 w-max">
            {[
              { id: "all", label: `All (${reels.length})` },
              { id: "vacant", label: `Vacant Weekend (${stats.vacant})` },
              { id: "booked", label: `Booked Weekend (${stats.booked})` },
              { id: "pinned", label: `Pinned (${stats.pinned})` },
              { id: "promoted", label: `Promoted (${stats.promoted})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer shrink-0 ${
                  statusFilter === tab.id
                    ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white shadow-2xs"
                    : "bg-slate-100 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>

        <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
          <select
            aria-label="Sort reels"
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [k, o] = e.target.value.split(":");
              setSortBy(k);
              setSortOrder(o);
              setPage(1);
            }}
            className="h-8 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <option value="createdAt:desc">Sort: Newest First</option>
            <option value="createdAt:asc">Sort: Oldest First</option>
            <option value="effectiveScore:desc">Sort: Yield Score</option>
            <option value="reelPriority:desc">Sort: Priority Pts</option>
            <option value="totalBookingsCount:desc">Sort: Most Booked</option>
            <option value="name:asc">Sort: Name (A–Z)</option>
          </select>
          <div className="relative w-full md:w-64 shrink-0">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
              placeholder="Search stay..."
              className="pl-8 h-8 text-xs rounded-lg border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
            />
          </div>
        </div>
      </div>

      {/* 4. Main Interactive Reel Ranking Section (Responsive Cards on Mobile + Scrollable Table on Desktop) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] overflow-hidden shadow-sm w-full">
        {loading ? (
          <div className="p-16 flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-[#1E293B] dark:border-t-slate-100 animate-spin" />
            <span className="text-xs text-neutral-500 dark:text-neutral-400 font-medium text-center">
              Loading dynamic reels &amp; weekend yield occupancy...
            </span>
          </div>
        ) : filteredReels.length === 0 ? (
          <div className="p-16 text-center text-neutral-500 dark:text-neutral-400">
            <Film className="w-10 h-10 mx-auto text-neutral-300 dark:text-neutral-700 mb-2" />
            <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-200">No reels matched your filters</p>
            <p className="text-xs text-neutral-400 mt-1">
              Try searching a different keyword or resetting your filter.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card Layout (< md) */}
            <div className="md:hidden divide-y divide-neutral-200 dark:divide-neutral-800">
              {paginatedReels.map((reel, pageIdx) => {
                const index = reels.findIndex((r) => r.id === reel.id);
                const rankDisplay = (safeReelPage - 1) * limit + pageIdx + 1;
                const isTopRanked = rankDisplay === 1;
                return (
                  <div
                    key={reel.id}
                    className={`p-3.5 space-y-3 transition-colors ${
                      reel.isReelPinned
                        ? "bg-blue-50/40 dark:bg-blue-950/20"
                        : reel.isWeekendVacant
                        ? "bg-slate-100/70 dark:bg-slate-800/40"
                        : ""
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-xl font-black text-xs shrink-0 mt-1 ${
                          reel.isReelPinned
                            ? "bg-blue-600 text-white shadow-xs"
                            : isTopRanked
                            ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white shadow-xs"
                            : "bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                        }`}
                      >
                        {reel.isReelPinned ? <Pin className="w-3.5 h-3.5 fill-white" /> : rankDisplay}
                      </span>

                      <div
                        onClick={() => setPreviewVideo(reel)}
                        className="relative w-12 h-16 rounded-lg overflow-hidden bg-neutral-900 border border-neutral-200 dark:border-neutral-700 cursor-pointer shrink-0"
                      >
                        {reel.thumbnail ? (
                          <Image
                            src={reel.thumbnail}
                            alt={reel.name}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-neutral-500">
                            <Film className="w-4 h-4" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                          <div className="w-5 h-5 rounded-full bg-white/90 flex items-center justify-center">
                            <Play className="w-2.5 h-2.5 fill-neutral-900 text-neutral-900 translate-x-0.5" />
                          </div>
                        </div>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-neutral-900 dark:text-white text-sm leading-tight truncate">
                            {reel.name}
                          </span>
                          <Badge className="bg-[#1E293B] text-white dark:bg-slate-900 dark:text-slate-100 border border-transparent dark:border-slate-700 font-mono font-bold text-[10px] px-2 py-0.5 shrink-0">
                            {reel.effectiveScore} pts
                          </Badge>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Badge className="text-[9px] uppercase tracking-wider font-extrabold px-1.5 py-0.2 bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
                            {reel.propertyType}
                          </Badge>
                          <span className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                            {reel.location}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap pt-0.5">
                          {reel.isWeekendVacant ? (
                            <Badge className="bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/30 text-[10px] font-bold px-2 py-0.5 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                              Vacant Next Weekend
                            </Badge>
                          ) : (
                            <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-[10px] font-bold px-2 py-0.5 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                              Booked
                            </Badge>
                          )}
                          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                            {reel.totalBookingsCount} bookings · {reel.averageRating || 4.5} ⭐
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Controls row on mobile */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800/80 items-center">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={Boolean(reel.isReelPinned)}
                          onCheckedChange={() => handleTogglePin(reel.id)}
                          className="scale-90"
                        />
                        <span className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300">
                          {reel.isReelPinned ? "Pinned" : "Normal"}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-semibold">Pts:</span>
                        <Input
                          type="number"
                          value={reel.reelPriority ?? 0}
                          onChange={(e) => handlePriorityChange(reel.id, e.target.value)}
                          className="w-full h-7 text-xs font-mono font-bold rounded-lg border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white"
                        />
                      </div>

                      <Input
                        type="text"
                        value={reel.reelBadge ?? reel.customBadge ?? ""}
                        onChange={(e) => handleBadgeChange(reel.id, e.target.value)}
                        placeholder="Badge..."
                        className="h-7 text-[11px] rounded-lg border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white"
                      />

                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleMoveToTop(index)}
                          disabled={index === 0}
                          title="Move to top"
                          className="p-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 disabled:opacity-30 cursor-pointer"
                        >
                          <TrendingUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMove(index, -1)}
                          disabled={index === 0}
                          title="Move up"
                          className="p-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMove(index, 1)}
                          disabled={index === reels.length - 1}
                          title="Move down"
                          className="p-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Horizontal-Scrollable Table (>= md) with shadcn ScrollArea */}
            <ScrollArea className="hidden md:block w-full">
              <table className="w-full min-w-[1040px] text-left text-xs">
                <thead className="bg-neutral-100/90 dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="py-3 px-3.5 w-12 text-center">Rank</th>
                    <th className="py-3 px-3 w-16">Preview</th>
                    <th className="py-3 px-3.5">
                      <button type="button" onClick={() => { setSortBy("name"); setSortOrder(sortBy === "name" && sortOrder === "asc" ? "desc" : "asc"); setPage(1); }} className="uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                        Stay &amp; Category {sortBy === "name" ? (sortOrder === "asc" ? "↑" : "↓") : "↕"}
                      </button>
                    </th>
                    <th className="py-3 px-3.5">Upcoming Weekend Status</th>
                    <th className="py-3 px-3.5">
                      <button type="button" onClick={() => { setSortBy("totalBookingsCount"); setSortOrder(sortBy === "totalBookingsCount" && sortOrder === "desc" ? "asc" : "desc"); setPage(1); }} className="uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                        Bookings Performance {sortBy === "totalBookingsCount" ? (sortOrder === "asc" ? "↑" : "↓") : "↕"}
                      </button>
                    </th>
                    <th className="py-3 px-3.5">
                      <button type="button" onClick={() => { setSortBy("effectiveScore"); setSortOrder(sortBy === "effectiveScore" && sortOrder === "desc" ? "asc" : "desc"); setPage(1); }} className="uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                        Yield Score {sortBy === "effectiveScore" ? (sortOrder === "asc" ? "↑" : "↓") : "↕"}
                      </button>
                    </th>
                    <th className="py-3 px-3 w-24">Pin to Top</th>
                    <th className="py-3 px-3 w-24">
                      <button type="button" onClick={() => { setSortBy("reelPriority"); setSortOrder(sortBy === "reelPriority" && sortOrder === "desc" ? "asc" : "desc"); setPage(1); }} className="uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                        Priority Pts {sortBy === "reelPriority" ? (sortOrder === "asc" ? "↑" : "↓") : "↕"}
                      </button>
                    </th>
                    <th className="py-3 px-3 w-32">Display Badge</th>
                    <th className="py-3 px-3.5 w-14 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {paginatedReels.map((reel, pageIdx) => {
                    const index = reels.findIndex((r) => r.id === reel.id);
                    const rankDisplay = (safeReelPage - 1) * limit + pageIdx + 1;
                    const isTopRanked = rankDisplay === 1;

                    return (
                      <tr
                        key={reel.id}
                        className={`hover:bg-neutral-50 dark:hover:bg-neutral-800/60 transition-colors ${
                          reel.isReelPinned
                            ? "bg-blue-50/30 dark:bg-blue-950/20"
                            : reel.isWeekendVacant
                            ? "bg-slate-100/60 dark:bg-slate-800/40"
                            : ""
                        }`}
                      >
                        {/* Rank Position */}
                        <td className="py-3.5 px-3.5 text-center">
                          <span
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-xl font-black text-xs ${
                              reel.isReelPinned
                                ? "bg-blue-600 text-white shadow-xs"
                                : isTopRanked
                                ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white shadow-xs"
                                : "bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                            }`}
                          >
                            {reel.isReelPinned ? <Pin className="w-3.5 h-3.5 fill-white" /> : rankDisplay}
                          </span>
                        </td>

                        {/* Video Thumbnail */}
                        <td className="py-3.5 px-3">
                          <div
                            onClick={() => setPreviewVideo(reel)}
                            className="relative w-11 h-16 rounded-lg overflow-hidden bg-neutral-900 border border-neutral-200 dark:border-neutral-700 cursor-pointer group shadow-2xs"
                          >
                            {reel.thumbnail ? (
                              <Image
                                src={reel.thumbnail}
                                alt={reel.name}
                                fill
                                unoptimized
                                className="object-cover group-hover:scale-110 transition-transform duration-300"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-neutral-600">
                                <Film className="w-4 h-4" />
                              </div>
                            )}
                            <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 flex items-center justify-center transition-colors">
                              <div className="w-5 h-5 rounded-full bg-white/90 flex items-center justify-center shadow-xs">
                                <Play className="w-2.5 h-2.5 fill-neutral-900 text-neutral-900 translate-x-0.5" />
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Stay & Category */}
                        <td className="py-3.5 px-3.5">
                          <div className="flex flex-col gap-1 max-w-[210px]">
                            <span className="font-bold text-slate-900 dark:text-white line-clamp-1 leading-tight text-xs hover:text-[#1E293B] dark:hover:text-slate-200 transition-colors">
                              {reel.name}
                            </span>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <Badge className="text-[9px] uppercase tracking-wider font-extrabold px-1.5 py-0.2 bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
                                {reel.propertyType}
                              </Badge>
                              <span className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                                {reel.location}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Weekend Status */}
                        <td className="py-3.5 px-3.5">
                          {reel.isWeekendVacant ? (
                            <div className="flex flex-col gap-1">
                              <Badge className="bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/30 text-[10px] font-bold px-2 py-0.5 w-fit flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                                Vacant Next Weekend
                              </Badge>
                              <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-medium">
                                +50 pts automatic yield boost
                              </span>
                            </div>
                          ) : (
                            <div className="flex flex-col gap-0.5">
                              <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-[10px] font-bold px-2 py-0.5 w-fit flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                                Booked for Weekend
                              </Badge>
                              <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
                                Reserved by guest
                              </span>
                            </div>
                          )}
                        </td>

                        {/* Bookings & Popularity */}
                        <td className="py-3.5 px-3.5">
                          <div className="flex flex-col gap-0.5">
                            <div className="flex items-center gap-1">
                              <span className="font-bold text-neutral-900 dark:text-white">
                                {reel.totalBookingsCount} bookings
                              </span>
                              {reel.totalBookingsCount >= 3 && (
                                <Flame className="w-3.5 h-3.5 text-[#1E293B] dark:text-slate-200 fill-current" />
                              )}
                            </div>
                            <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
                              {reel.recentBookings30Days} in last 30 days · {reel.averageRating || 4.5} ⭐ ({reel.totalReviews || 0})
                            </span>
                          </div>
                        </td>

                        {/* Yield Score */}
                        <td className="py-3.5 px-3.5">
                          <div className="flex flex-col gap-0.5">
                            <Badge className="bg-[#1E293B] text-white dark:bg-slate-900 dark:text-slate-100 border border-transparent dark:border-slate-700 font-mono font-bold text-xs px-2 py-0.5 w-fit shadow-2xs">
                              {reel.effectiveScore} pts
                            </Badge>
                            <span className="text-[9px] text-neutral-500 dark:text-neutral-400">
                              {reel.isReelPinned
                                ? "Pinned (10,000)"
                                : `${reel.reelPriority || 0} prio + ${reel.isPromoted ? 100 : 0} promo + ${reel.isWeekendVacant ? 50 : 0} yield`}
                            </span>
                          </div>
                        </td>

                        {/* Pin to Top Switch */}
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={Boolean(reel.isReelPinned)}
                              onCheckedChange={() => handleTogglePin(reel.id)}
                              className="scale-90"
                            />
                            <span className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400">
                              {reel.isReelPinned ? "Pinned" : "Normal"}
                            </span>
                          </div>
                        </td>

                        {/* Priority Pts Input */}
                        <td className="py-3.5 px-3">
                          <Input
                            type="number"
                            value={reel.reelPriority ?? 0}
                            onChange={(e) => handlePriorityChange(reel.id, e.target.value)}
                            className="w-18 h-7 text-xs font-mono font-bold rounded-lg border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white"
                          />
                        </td>

                        {/* Display Badge Input */}
                        <td className="py-3.5 px-3">
                          <Input
                            type="text"
                            value={reel.reelBadge ?? reel.customBadge ?? ""}
                            onChange={(e) => handleBadgeChange(reel.id, e.target.value)}
                            placeholder="e.g. Weekend Open"
                            className="w-28 h-7 text-[11px] rounded-lg border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white"
                          />
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-3.5 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                aria-label={`Actions for ${reel.name || "reel"}`}
                                title="Actions"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A]/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 transition-colors cursor-pointer"
                              >
                                <MoreVertical className="w-3.5 h-3.5" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              className="w-48 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 shadow-lg"
                            >
                              <DropdownMenuLabel className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 truncate">
                                {reel.name || "Reel Actions"}
                              </DropdownMenuLabel>
                              <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                              <DropdownMenuItem
                                onSelect={() => setPreviewVideo(reel)}
                                className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800"
                              >
                                <Play className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                <span>Preview Video</span>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                              <DropdownMenuItem
                                disabled={index === 0}
                                onSelect={() => handleMoveToTop(index)}
                                className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800 data-[disabled]:opacity-40 data-[disabled]:pointer-events-none"
                              >
                                <TrendingUp className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                <span>Move to Top</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={index === 0}
                                onSelect={() => handleMove(index, -1)}
                                className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800 data-[disabled]:opacity-40 data-[disabled]:pointer-events-none"
                              >
                                <ArrowUp className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                <span>Move Up</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={index === reels.length - 1}
                                onSelect={() => handleMove(index, 1)}
                                className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800 data-[disabled]:opacity-40 data-[disabled]:pointer-events-none"
                              >
                                <ArrowDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                <span>Move Down</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>
            <div className="p-2.5 border-t border-slate-200 dark:border-slate-700/80">
              <TablePaginationBar
                page={safeReelPage}
                limit={limit}
                total={filteredReels.length}
                totalPages={totalReelPages}
                itemLabel="reels"
                pageSizeOptions={[10, 15, 25, 50, 100]}
                onPageChange={(p) => setPage(p)}
                onLimitChange={(l) => { setLimit(l); setPage(1); }}
              />
            </div>
          </>
        )}
      </div>

      {/* 5. 1-Click Boost Confirmation Dialog */}
      <Dialog open={boostDialogOpen} onOpenChange={setBoostDialogOpen}>
        <DialogContent className="sm:max-w-md bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-neutral-900 dark:text-white">
              <Zap className="w-5 h-5 text-[#1E293B] dark:text-slate-200 fill-current" />
              1-Click Weekend Vacancy Boost
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
              Apply a dynamic priority surge to all properties with reels that currently have zero confirmed reservations for the upcoming weekend ({formattedWeekendDates}).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs">
            <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
              <span className="font-bold">Yield Management Principle:</span> Every unsold weekend night is perishable revenue. Boosting vacant stays ensures potential travelers scrolling reels discover and book them first.
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-neutral-700 dark:text-neutral-300">
                Priority Boost Points
              </label>
              <Input
                type="number"
                value={boostPriority}
                onChange={(e) => setBoostPriority(e.target.value)}
                placeholder="50"
                className="text-xs rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white border-neutral-200 dark:border-neutral-700"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-neutral-700 dark:text-neutral-300">
                Display Badge on Reel
              </label>
              <Input
                type="text"
                value={boostBadge}
                onChange={(e) => setBoostBadge(e.target.value)}
                placeholder="Weekend Deal"
                className="text-xs rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white border-neutral-200 dark:border-neutral-700"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <button
              type="button"
              onClick={() => setBoostDialogOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleExecuteBoost}
              disabled={boosting}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#1E293B] hover:bg-[#0F172A] dark:bg-[#334155] dark:hover:bg-slate-600 text-white shadow-md shadow-slate-900/15 flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>{boosting ? "Applying Boost..." : "Apply Boost to Vacant Stays"}</span>
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 6. Video Preview Dialog */}
      <Dialog open={Boolean(previewVideo)} onOpenChange={() => setPreviewVideo(null)}>
        <DialogContent className="sm:max-w-sm bg-neutral-950 border border-neutral-800 text-white rounded-3xl p-4 overflow-hidden">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-white truncate">
              {previewVideo?.name}
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              {previewVideo?.location} · {previewVideo?.propertyType}
            </DialogDescription>
          </DialogHeader>

          {previewVideo && (
            <div className="relative aspect-[9/16] rounded-2xl overflow-hidden bg-black mt-2">
              <video
                src={previewVideo.reelVideo}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
      </div>
    </ScrollArea>
  );
}
