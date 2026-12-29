"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { buildWhatsAppInboxHref } from "@/lib/whatsappLink";
import {
  MessageSquare,
  Search,
  RefreshCw,
  Clock,
  Home,
  MapPin,
  Bed,
  ChevronLeft,
  ChevronRight,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Trash2,
  Edit3,
  UserCheck,
  PhoneCall,
  Phone,
  Flame,
  X,
  MoreVertical,
  CalendarClock,
  History,
  AlertTriangle,
  RotateCcw,
  Loader2,
  User,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast-provider";
import { TablePaginationBar } from "@/components/ui/data-table-controls";
import {
  getAllHostInquiries,
  updateHostInquiryStatus,
  deleteHostInquiry,
  getAdminStaffList,
} from "@/lib/API/HostInquiry/HostInquiry";
import { assistHostInquiry } from "@/lib/API/Ai/AiAssistant";
import InlineAiDraftBox from "@/components/AiComponents/InlineAiDraftBox";
import { subscribeAdminEvents } from "@/lib/Socket/socketClient";

const STATUS_CONFIG = {
  new: {
    label: "New Lead",
    badgeClass:
      "bg-slate-100 dark:bg-slate-800 text-[#1E293B] dark:text-slate-100 border-slate-300 dark:border-slate-600",
  },
  contacted: {
    label: "Contacted",
    badgeClass:
      "bg-blue-500/15 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-500/30 dark:border-blue-500/40",
  },
  in_discussion: {
    label: "In Discussion",
    badgeClass:
      "bg-amber-500/15 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/30 dark:border-amber-500/40",
  },
  onboarded: {
    label: "Onboarded",
    badgeClass:
      "bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 dark:border-emerald-500/40",
  },
  rejected: {
    label: "Rejected",
    badgeClass:
      "bg-neutral-500/15 dark:bg-neutral-500/20 text-neutral-700 dark:text-neutral-300 border-neutral-500/30 dark:border-neutral-500/40",
  },
};

function toDateInputValue(dateVal) {
  if (!dateVal) return "";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function getFollowUpBadge(item) {
  if (!item?.followUpDate) return null;
  const d = new Date(item.followUpDate);
  if (Number.isNaN(d.getTime())) return null;
  const isClosed = item.status === "onboarded" || item.status === "rejected";
  const todayStr = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const targetStr = d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const label = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });

  if (!isClosed && targetStr < todayStr) {
    return {
      text: `Overdue · ${label}`,
      cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70",
    };
  }
  if (!isClosed && targetStr === todayStr) {
    return {
      text: `Due Today`,
      cls: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70",
    };
  }
  return {
    text: label,
    cls: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  };
}

export default function HostInquiriesPage() {
  const [inquiries, setInquiries] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    newCount: 0,
    contactedCount: 0,
    inDiscussionCount: 0,
    onboardedCount: 0,
    rejectedCount: 0,
    unassignedCount: 0,
    dueTodayCount: 0,
    overdueCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filters
  const [urlBootstrapped, setUrlBootstrapped] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [propertyTypeFilter, setPropertyTypeFilter] = useState("all");
  const [assignedToFilter, setAssignedToFilter] = useState("all");
  const [followUpFilter, setFollowUpFilter] = useState("all");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });

  // Edit / Manage Lead Modal state
  const [selectedInquiry, setSelectedInquiry] = useState(null);
  const [isNotesModalOpen, setIsNotesModalOpen] = useState(false);
  const [draftStatus, setDraftStatus] = useState("new");
  const [draftAssignedTo, setDraftAssignedTo] = useState("unassigned");
  const [draftFollowUpDate, setDraftFollowUpDate] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [updatingNotes, setUpdatingNotes] = useState(false);
  const [modalError, setModalError] = useState(null);
  const [conflictLatest, setConflictLatest] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiDraft, setAiDraft] = useState(null);
  const savingRef = useRef(false);
  const statusBusyRef = useRef(new Set());

  const { addToast } = useToast();

  // Read URL query params once on mount (avoids Next.js useSearchParams Suspense bailout)
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const sp = new URLSearchParams(window.location.search);
        const s = sp.get("status");
        const q = sp.get("search");
        const a = sp.get("assignedTo");
        const f = sp.get("followUp");
        if (s && STATUS_CONFIG[s]) setStatusFilter(s);
        if (q) {
          setSearch(q);
          setDebouncedSearch(q.trim());
        }
        if (a) setAssignedToFilter(a);
        if (f) setFollowUpFilter(f);
      } catch {}
      setUrlBootstrapped(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load admin staff list once for assignment dropdowns
  useEffect(() => {
    let active = true;
    getAdminStaffList()
      .then((list) => {
        if (active) setStaffList(Array.isArray(list) ? list : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const loadInquiries = useCallback(
    async (targetPage = currentPage) => {
      try {
        setLoading(true);
        const res = await getAllHostInquiries({
          page: targetPage,
          limit: itemsPerPage,
          status: statusFilter,
          search: debouncedSearch,
          propertyType: propertyTypeFilter,
          assignedTo: assignedToFilter,
          followUp: followUpFilter,
          sortBy,
          sortOrder,
        });

        if (res?.success) {
          setInquiries(res.data || []);
          if (res.stats) setStats(res.stats);
          if (res.pagination) {
            setPagination(res.pagination);
          } else {
            const count = (res.data || []).length;
            setPagination({
              total: count,
              page: targetPage,
              limit: itemsPerPage,
              totalPages: Math.max(1, Math.ceil(count / itemsPerPage)),
            });
          }
        }
      } catch (err) {
        console.error("Failed to load host inquiries:", err);
        addToast({
          title: "Error",
          description: err.message || "Failed to load host inquiries.",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [
      currentPage,
      itemsPerPage,
      statusFilter,
      debouncedSearch,
      propertyTypeFilter,
      assignedToFilter,
      followUpFilter,
      sortBy,
      sortOrder,
      addToast,
    ]
  );

  useEffect(() => {
    if (!urlBootstrapped) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadInquiries(currentPage);
    });
    return () => {
      active = false;
    };
  }, [urlBootstrapped, loadInquiries, currentPage]);

  useEffect(() => {
    const unsubscribe = subscribeAdminEvents(({ event, data }) => {
      if (event === "new_host_inquiry") {
        addToast({
          title: "New Host Inquiry!",
          description: `${data?.fullName || "A host"} submitted an inquiry for ${data?.propertyType || "Property"}.`,
          variant: "success",
        });
        loadInquiries(1);
      }
    });

    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [addToast, loadInquiries]);

  const handleStatusChange = async (item, newStatus) => {
    if (!item?._id || item.status === newStatus) return;
    if (statusBusyRef.current.has(item._id)) return;
    statusBusyRef.current.add(item._id);
    try {
      const res = await updateHostInquiryStatus(item._id, {
        status: newStatus,
        expectedUpdatedAt: item.updatedAt,
      });
      if (res?.success) {
        addToast({
          title: "Status Updated",
          description: `Inquiry marked as ${STATUS_CONFIG[newStatus]?.label || newStatus}.`,
          variant: "success",
        });
        setInquiries((prev) =>
          prev.map((row) => (row._id === item._id ? res.data || { ...row, status: newStatus } : row))
        );
        loadInquiries(currentPage);
      }
    } catch (err) {
      if (err?.status === 409 || err?.code === "CONCURRENT_UPDATE") {
        addToast({
          title: "Updated Elsewhere",
          description: "Another admin modified this inquiry. Reloaded the latest version.",
          variant: "destructive",
        });
        loadInquiries(currentPage);
      } else {
        addToast({
          title: "Update Failed",
          description: err.message || "Could not update status.",
          variant: "destructive",
        });
      }
    } finally {
      statusBusyRef.current.delete(item._id);
    }
  };

  const applyInquiryToModal = (inquiry) => {
    setSelectedInquiry(inquiry);
    setDraftStatus(inquiry.status || "new");
    const assignedId =
      inquiry.assignedTo?._id ||
      (typeof inquiry.assignedTo === "string" ? inquiry.assignedTo : "");
    setDraftAssignedTo(assignedId || "unassigned");
    setDraftFollowUpDate(toDateInputValue(inquiry.followUpDate));
    setAdminNotes(inquiry.adminNotes || "");
    setModalError(null);
    setConflictLatest(null);
    setAiDraft(null);
  };

  const handleInquiryAi = async (action, title) => {
    if (!selectedInquiry?._id || aiBusy) return;
    setAiBusy(true);
    const res = await assistHostInquiry(selectedInquiry._id, { action });
    if (res?.success && res?.data?.draft) {
      setAiDraft({ title, text: res.data.draft, model: res.data.model, usage: res.data.usage });
    } else {
      addToast({
        title: "AI Draft Unavailable",
        description: res?.message || "AI assistant is currently unavailable.",
        variant: "destructive",
      });
    }
    setAiBusy(false);
  };

  const openNotesModal = (inquiry) => {
    applyInquiryToModal(inquiry);
    setIsNotesModalOpen(true);
  };

  const handleSaveLead = async () => {
    if (!selectedInquiry || savingRef.current) return;
    savingRef.current = true;
    setUpdatingNotes(true);
    setModalError(null);
    setConflictLatest(null);
    try {
      const res = await updateHostInquiryStatus(selectedInquiry._id, {
        status: draftStatus,
        assignedTo: draftAssignedTo === "unassigned" ? null : draftAssignedTo,
        followUpDate: draftFollowUpDate || null,
        adminNotes: adminNotes.trim(),
        expectedUpdatedAt: selectedInquiry.updatedAt,
      });
      if (res?.success) {
        const updated = res.data || {
          ...selectedInquiry,
          status: draftStatus,
          adminNotes: adminNotes.trim(),
          followUpDate: draftFollowUpDate || null,
        };
        addToast({
          title: "Lead Updated",
          description: "Status, assignment, follow-up date & notes saved.",
          variant: "success",
        });
        setInquiries((prev) =>
          prev.map((item) => (item._id === selectedInquiry._id ? updated : item))
        );
        setIsNotesModalOpen(false);
        loadInquiries(currentPage);
      }
    } catch (err) {
      // Preserve unsaved notes & draft fields on failure
      if (err?.status === 409 || err?.code === "CONCURRENT_UPDATE") {
        setConflictLatest(err.latest || null);
        setModalError(
          "This inquiry was updated by another admin while you were editing. Your draft notes are preserved — reload latest before saving."
        );
      } else {
        setModalError(err.message || "Failed to save changes. Your draft notes are preserved.");
      }
      addToast({
        title: err?.status === 409 ? "Conflict Detected" : "Save Failed",
        description: err.message || "Failed to save changes.",
        variant: "destructive",
      });
    } finally {
      savingRef.current = false;
      setUpdatingNotes(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete inquiry from ${name}?`)) {
      return;
    }
    try {
      const res = await deleteHostInquiry(id);
      if (res?.success) {
        addToast({
          title: "Deleted",
          description: "Inquiry removed successfully.",
          variant: "default",
        });
        setInquiries((prev) => prev.filter((item) => item._id !== id));
        loadInquiries(currentPage);
      }
    } catch (err) {
      addToast({
        title: "Delete Failed",
        description: err.message || "Could not delete inquiry.",
        variant: "destructive",
      });
    }
  };

  const hasActiveFilters =
    statusFilter !== "all" ||
    search.trim().length > 0 ||
    propertyTypeFilter !== "all" ||
    assignedToFilter !== "all" ||
    followUpFilter !== "all" ||
    sortBy !== "createdAt";

  const clearAllFilters = () => {
    setStatusFilter("all");
    setSearch("");
    setDebouncedSearch("");
    setPropertyTypeFilter("all");
    setAssignedToFilter("all");
    setFollowUpFilter("all");
    setSortBy("createdAt");
    setCurrentPage(1);
  };

  const formatCleanPhone = (phone) => (phone ? phone.replace(/[^0-9]/g, "") : "");

  const formatDate = (dateStr) => {
    if (!dateStr) return "N/A";
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const totalPages = Math.max(1, pagination?.totalPages || 1);
  const totalLeads = pagination?.total ?? inquiries.length;

  return (
    <ScrollArea className="bg-[#F8FAFC] dark:bg-[#0F172A] h-[calc(100vh-44px)] pb-4 text-slate-900 dark:text-slate-100 transition-colors">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-4 py-2.5 space-y-2.5">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700/80">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Host Inquiries &amp; Leads
              </h1>
              {stats.newCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#1E293B] dark:bg-[#334155] text-white text-[0.6875rem] font-semibold tabular-nums">
                  {stats.newCount} New
                </span>
              )}
              {(stats.overdueCount || 0) > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setFollowUpFilter("overdue");
                    setCurrentPage(1);
                  }}
                  className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[0.6875rem] font-semibold tabular-nums cursor-pointer"
                >
                  {stats.overdueCount} Overdue Follow-up
                </button>
              )}
            </div>
            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
              Assign leads, schedule follow-ups &amp; track onboarding status history
            </p>
          </div>

          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setIsRefreshing(true);
                loadInquiries(currentPage);
              }}
              disabled={isRefreshing}
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              {isRefreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>

        {/* 4 Top KPI Stat Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400">Total Leads</span>
              <div className="w-6 h-6 rounded-md bg-slate-100 dark:bg-[#0F172A]/80 flex items-center justify-center text-slate-600 dark:text-slate-300">
                <Home className="w-3.5 h-3.5" />
              </div>
            </div>
            <p className="text-lg font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{stats.total}</p>
            <p className="text-[0.625rem] text-slate-400 dark:text-slate-500">
              {stats.unassignedCount || 0} unassigned open
            </p>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400">New Uncontacted</span>
              <div className="w-6 h-6 rounded-md bg-slate-100 dark:bg-[#0F172A]/80 flex items-center justify-center text-[#1E293B] dark:text-slate-200">
                <Flame className="w-3.5 h-3.5" />
              </div>
            </div>
            <p className="text-lg font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{stats.newCount}</p>
            <p className="text-[0.625rem] text-slate-500 dark:text-slate-400">Needs callback</p>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400">Follow-ups Due</span>
              <div className="w-6 h-6 rounded-md bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-amber-600 dark:text-amber-400">
                <CalendarClock className="w-3.5 h-3.5" />
              </div>
            </div>
            <p className="text-lg font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {stats.dueTodayCount || 0}
            </p>
            <p className="text-[0.625rem] text-rose-600 dark:text-rose-400 font-medium">
              {stats.overdueCount || 0} overdue
            </p>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[0.6875rem] font-semibold text-emerald-600 dark:text-emerald-400">Onboarded</span>
              <div className="w-6 h-6 rounded-md bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <UserCheck className="w-3.5 h-3.5" />
              </div>
            </div>
            <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
              {stats.onboardedCount || 0}
            </p>
            <p className="text-[0.625rem] text-slate-400 dark:text-slate-500">
              {(stats.contactedCount || 0) + (stats.inDiscussionCount || 0)} active pipeline
            </p>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs space-y-2.5">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
            {[
              { id: "all", label: "All Leads", count: stats.total },
              { id: "new", label: "New", count: stats.newCount },
              { id: "contacted", label: "Contacted", count: stats.contactedCount },
              { id: "in_discussion", label: "In Discussion", count: stats.inDiscussionCount },
              { id: "onboarded", label: "Onboarded", count: stats.onboardedCount },
              { id: "rejected", label: "Rejected", count: stats.rejectedCount },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.id);
                  setCurrentPage(1);
                }}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  statusFilter === tab.id
                    ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white shadow-2xs"
                    : "bg-slate-100 dark:bg-[#0F172A]/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === "number" && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                      statusFilter === tab.id
                        ? "bg-white/20 text-white font-bold"
                        : "bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Search, Assignment, Follow-up, Stay Type & Sort */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-0.5">
            <div className="sm:col-span-4 relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search name, phone, or location..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:bg-white dark:focus:bg-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#1E293B]/25"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="sm:col-span-2">
              <select
                aria-label="Filter by assigned admin"
                value={assignedToFilter}
                onChange={(e) => {
                  setAssignedToFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">All Assignees</option>
                <option value="me">Assigned to me</option>
                <option value="unassigned">Unassigned ({stats.unassignedCount || 0})</option>
                {staffList.map((admin) => (
                  <option key={admin._id} value={admin._id}>
                    {admin.fullName || admin.email}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <select
                aria-label="Filter by follow-up schedule"
                value={followUpFilter}
                onChange={(e) => {
                  setFollowUpFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">All Follow-ups</option>
                <option value="today">Due today ({stats.dueTodayCount || 0})</option>
                <option value="overdue">Overdue ({stats.overdueCount || 0})</option>
                <option value="scheduled">Any scheduled</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <select
                aria-label="Filter by stay type"
                value={propertyTypeFilter}
                onChange={(e) => {
                  setPropertyTypeFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">All Stay Types</option>
                <option value="Luxury Villa">Luxury Villa</option>
                <option value="Glamping Tent">Glamping Tent</option>
                <option value="Cottage">Cottage</option>
                <option value="Hotel">Hotel</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <select
                aria-label="Sort inquiries"
                value={`${sortBy}:${sortOrder}`}
                onChange={(e) => {
                  const [k, o] = e.target.value.split(":");
                  setSortBy(k);
                  setSortOrder(o);
                  setCurrentPage(1);
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="createdAt:desc">Sort: Newest First</option>
                <option value="createdAt:asc">Sort: Oldest First</option>
                <option value="followUpDate:asc">Sort: Follow-up Soonest</option>
                <option value="updatedAt:desc">Sort: Recently Updated</option>
                <option value="fullName:asc">Sort: Name (A–Z)</option>
                <option value="status:asc">Sort: Status</option>
              </select>
            </div>
          </div>
        </div>

        {/* Inquiries Table Container */}
        <div className="rounded-xl overflow-hidden border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] shadow-2xs">
          {loading ? (
            <div className="py-16 text-center space-y-3">
              <RefreshCw className="w-6 h-6 text-[#1E293B] dark:text-slate-200 animate-spin mx-auto" />
              <p className="text-xs text-neutral-500 dark:text-neutral-400">Loading inquiries...</p>
            </div>
          ) : inquiries.length === 0 ? (
            <div className="py-14 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mx-auto text-neutral-400">
                <Home className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-200">
                No inquiries found
              </h3>
              <p className="text-xs text-neutral-400 max-w-sm mx-auto">
                {hasActiveFilters
                  ? "Try adjusting your search query or filters."
                  : "When property owners submit the Become a Host form, their submissions will appear here."}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-xs font-semibold text-[#1E293B] dark:text-slate-200 underline cursor-pointer"
                >
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50/90 dark:bg-neutral-900/90 border-b border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 font-semibold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="py-3 px-4">
                        <button type="button" onClick={() => { setSortBy("fullName"); setSortOrder(sortBy === "fullName" && sortOrder === "asc" ? "desc" : "asc"); setCurrentPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                          Host Details {sortBy === "fullName" ? (sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                        </button>
                      </th>
                      <th className="py-3 px-4">
                        <button type="button" onClick={() => { setSortBy("propertyType"); setSortOrder(sortBy === "propertyType" && sortOrder === "asc" ? "desc" : "asc"); setCurrentPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                          Stay Type &amp; Location {sortBy === "propertyType" ? (sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                        </button>
                      </th>
                      <th className="py-3 px-4">
                        <button type="button" onClick={() => { setSortBy("followUpDate"); setSortOrder(sortBy === "followUpDate" && sortOrder === "asc" ? "desc" : "asc"); setCurrentPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                          Assignment &amp; Follow-up {sortBy === "followUpDate" ? (sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                        </button>
                      </th>
                      <th className="py-3 px-4">
                        <button type="button" onClick={() => { setSortBy("createdAt"); setSortOrder(sortBy === "createdAt" && sortOrder === "desc" ? "asc" : "desc"); setCurrentPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                          Submitted / Updated {sortBy === "createdAt" ? (sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                        </button>
                      </th>
                      <th className="py-3 px-4">
                        <button type="button" onClick={() => { setSortBy("status"); setSortOrder(sortBy === "status" && sortOrder === "asc" ? "desc" : "asc"); setCurrentPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                          Status {sortBy === "status" ? (sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                        </button>
                      </th>
                      <th className="py-3 px-4 text-right w-14">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/60">
                    {inquiries.map((item) => {
                      const statusCfg = STATUS_CONFIG[item.status] || STATUS_CONFIG.new;
                      const cleanPhone = formatCleanPhone(item.phone);
                      const followBadge = getFollowUpBadge(item);
                      const assigneeName =
                        item.assignedTo?.fullName ||
                        item.assignedTo?.name ||
                        item.assignedTo?.email ||
                        null;
                      const historyCount = Array.isArray(item.statusHistory)
                        ? item.statusHistory.length
                        : 0;

                      return (
                        <tr
                          key={item._id}
                          className="hover:bg-neutral-50/60 dark:hover:bg-neutral-900/40 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="space-y-1">
                              <button
                                type="button"
                                onClick={() => openNotesModal(item)}
                                className="font-bold text-sm text-neutral-900 dark:text-white hover:underline text-left cursor-pointer"
                              >
                                {item.fullName}
                              </button>
                              <div className="text-xs text-neutral-500 dark:text-neutral-400 font-mono">
                                {item.phone}
                              </div>
                              {item.adminNotes && (
                                <p className="text-[11px] text-neutral-600 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800/80 px-2 py-0.5 rounded-md inline-block max-w-xs truncate border border-neutral-200/60 dark:border-neutral-700/60">
                                  <strong>Note:</strong> {item.adminNotes}
                                </p>
                              )}
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <div className="space-y-1">
                              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 border border-neutral-200/60 dark:border-neutral-700/50">
                                <Home className="w-3 h-3" />
                                <span>{item.propertyType}</span>
                                <span className="text-neutral-400">·</span>
                                <Bed className="w-3 h-3" />
                                <span>{item.bedrooms}</span>
                              </div>
                              <div className="flex items-center gap-1 text-[11px] text-neutral-600 dark:text-neutral-300">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span>{item.location}</span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <div className="space-y-1">
                              <div className="flex items-center gap-1 text-[11px] text-slate-700 dark:text-slate-300">
                                <User className="w-3 h-3 text-slate-400 shrink-0" />
                                <span className={assigneeName ? "font-semibold" : "text-slate-400 italic"}>
                                  {assigneeName || "Unassigned"}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {followBadge ? (
                                  <span
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold ${followBadge.cls}`}
                                  >
                                    <CalendarClock className="w-2.5 h-2.5" />
                                    {followBadge.text}
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-400">No follow-up set</span>
                                )}
                                {historyCount > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => openNotesModal(item)}
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] text-slate-600 dark:text-slate-300 font-medium cursor-pointer"
                                    title="View status history"
                                  >
                                    <History className="w-2.5 h-2.5" />
                                    {historyCount}
                                  </button>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4 text-[11px] text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                            <div>{formatDate(item.createdAt)}</div>
                            {item.updatedAt && item.updatedAt !== item.createdAt && (
                              <div className="flex items-center gap-1 text-[10px] text-slate-400 mt-0.5">
                                <Clock className="w-2.5 h-2.5" />
                                Upd {formatDate(item.updatedAt)}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-4">
                            <select
                              aria-label={`Status for ${item.fullName}`}
                              value={item.status}
                              onChange={(e) => handleStatusChange(item, e.target.value)}
                              className={`text-xs font-bold px-2.5 py-1 rounded-lg border focus:outline-none focus:ring-2 focus:ring-[#1E293B]/25 cursor-pointer ${statusCfg.badgeClass}`}
                            >
                              <option value="new" className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100">
                                New Lead
                              </option>
                              <option value="contacted" className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100">
                                Contacted
                              </option>
                              <option value="in_discussion" className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100">
                                In Discussion
                              </option>
                              <option value="onboarded" className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100">
                                Onboarded
                              </option>
                              <option value="rejected" className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100">
                                Rejected
                              </option>
                            </select>
                          </td>

                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button
                                  type="button"
                                  aria-label={`Actions for ${item.fullName || "inquiry"}`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A]/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <MoreVertical className="w-3.5 h-3.5" />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                className="w-52 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 shadow-lg"
                              >
                                <DropdownMenuLabel className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 truncate">
                                  {item.fullName || "Host Inquiry"}
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                                <DropdownMenuItem
                                  onSelect={() => openNotesModal(item)}
                                  className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                                  <span>Manage / Assign / Notes</span>
                                </DropdownMenuItem>
                                {cleanPhone && (
                                  <DropdownMenuItem asChild className="cursor-pointer">
                                    <Link
                                      href={
                                        buildWhatsAppInboxHref({
                                          phone: cleanPhone,
                                          name: item.fullName,
                                          draft: `Hello ${item.fullName}, thank you for your hosting inquiry for ${item.propertyType} on ThevillaCamp. How can we assist you with onboarding?`,
                                        }) || "/whatsapp"
                                      }
                                      className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400"
                                    >
                                      <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                                      <span>Chat in WhatsApp Inbox</span>
                                    </Link>
                                  </DropdownMenuItem>
                                )}
                                {item.phone && (
                                  <DropdownMenuItem asChild className="cursor-pointer">
                                    <a
                                      href={`tel:${item.phone}`}
                                      className="flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400"
                                    >
                                      <Phone className="w-3.5 h-3.5 text-blue-600" />
                                      <span>Call Host</span>
                                    </a>
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                                <DropdownMenuItem
                                  onSelect={() => handleDelete(item._id, item.fullName)}
                                  className="cursor-pointer text-xs font-medium text-rose-600 dark:text-rose-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete Inquiry</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination Controls */}
              <div className="p-2.5 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30">
                <TablePaginationBar
                  page={currentPage}
                  limit={itemsPerPage}
                  total={totalLeads}
                  totalPages={totalPages}
                  itemLabel="leads"
                  onPageChange={(p) => setCurrentPage(p)}
                  onLimitChange={(l) => { setItemsPerPage(l); setCurrentPage(1); }}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Manage Lead Modal (Centered Dialog — NOT Sheet) */}
      <Dialog
        open={isNotesModalOpen}
        onOpenChange={(open) => {
          setIsNotesModalOpen(open);
          if (!open) {
            setModalError(null);
            setConflictLatest(null);
          }
        }}
      >
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-lg max-h-[85vh] overflow-y-auto bg-white dark:bg-[#1E293B] border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-neutral-900 dark:text-white">
              Manage Lead: {selectedInquiry?.fullName}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-1 text-xs">
            {modalError && (
              <div className="p-2.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 space-y-1.5">
                <div className="flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{modalError}</span>
                </div>
                {conflictLatest && (
                  <button
                    type="button"
                    onClick={() => {
                      applyInquiryToModal(conflictLatest);
                      loadInquiries(currentPage);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reload Latest Server Version
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Workflow Status
                </label>
                <select
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="new">New Lead</option>
                  <option value="contacted">Contacted</option>
                  <option value="in_discussion">In Discussion</option>
                  <option value="onboarded">Onboarded</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Assigned Admin
                </label>
                <select
                  value={draftAssignedTo}
                  onChange={(e) => setDraftAssignedTo(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="unassigned">Unassigned</option>
                  {staffList.map((admin) => (
                    <option key={admin._id} value={admin._id}>
                      {admin.fullName || admin.email}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Follow-up Date
                </label>
                {draftFollowUpDate && (
                  <button
                    type="button"
                    onClick={() => setDraftFollowUpDate("")}
                    className="text-[10px] text-slate-500 hover:underline cursor-pointer"
                  >
                    Clear date
                  </button>
                )}
              </div>
              <input
                type="date"
                value={draftFollowUpDate}
                onChange={(e) => setDraftFollowUpDate(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Internal Notes
              </label>
              <Textarea
                placeholder="Record call/WhatsApp notes, pricing expectations, onboarding progress..."
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                rows={4}
                className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:bg-white dark:focus:bg-[#1E293B]"
              />
            </div>

            <div className="space-y-2 pt-1 border-t border-slate-200 dark:border-slate-700/80">
              <div className="flex flex-wrap gap-1.5">
                {[
                  ["summarize", "Summarize"],
                  ["draft_reply", "Draft Reply"],
                  ["draft_followup", "Draft Follow-up"],
                  ["suggest_next_step", "Suggest Next Step"],
                ].map(([act, lbl]) => (
                  <button
                    key={act}
                    type="button"
                    disabled={aiBusy}
                    onClick={() => handleInquiryAi(act, lbl)}
                    className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/70 hover:border-slate-400 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {aiBusy ? "Working..." : lbl}
                  </button>
                ))}
              </div>
              {aiDraft && (
                <InlineAiDraftBox
                  title={aiDraft.title}
                  value={aiDraft.text}
                  model={aiDraft.model}
                  usage={aiDraft.usage}
                  applyLabel="Use as Internal Note"
                  onChange={(val) => setAiDraft((p) => (p ? { ...p, text: val } : p))}
                  onApply={(val) => setAdminNotes((prev) => (prev ? `${prev}\n${val}` : val))}
                  onClose={() => setAiDraft(null)}
                />
              )}
            </div>

            {Array.isArray(selectedInquiry?.statusHistory) && selectedInquiry.statusHistory.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-slate-200 dark:border-slate-700/80">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  <History className="w-3.5 h-3.5" />
                  <span>Status History ({selectedInquiry.statusHistory.length})</span>
                </div>
                <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
                  {[...selectedInquiry.statusHistory].reverse().map((entry, idx) => (
                    <div
                      key={`${entry.changedAt || idx}-${idx}`}
                      className="p-2 rounded-md bg-slate-50 dark:bg-[#0F172A]/70 border border-slate-200/80 dark:border-slate-700/70 text-[11px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 capitalize">
                          {String(entry.status || "").replace(/_/g, " ")}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {entry.changedAt ? formatDate(entry.changedAt) : ""}
                        </span>
                      </div>
                      <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                        {entry.changedByName || "Admin"}
                        {entry.note ? ` — ${entry.note}` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              disabled={updatingNotes}
              onClick={() => setIsNotesModalOpen(false)}
              className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={updatingNotes}
              onClick={handleSaveLead}
              className="text-xs font-bold rounded-xl bg-[#1E293B] hover:bg-[#0F172A] dark:bg-[#334155] dark:hover:bg-slate-600 text-white cursor-pointer"
            >
              {updatingNotes ? (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Saving...
                </span>
              ) : (
                "Save Changes"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ScrollArea>
  );
}
