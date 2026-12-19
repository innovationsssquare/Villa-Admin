"use client";

import React, { useState, useEffect } from "react";
import {
  Mail,
  Phone,
  MessageSquare,
  Search,
  RefreshCw,
  Clock,
  CheckCircle2,
  AlertCircle,
  Home,
  MapPin,
  Bed,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Filter,
  Trash2,
  Edit3,
  UserCheck,
  Send,
  PhoneCall,
  Flame,
  Sparkles,
  Check,
  X,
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
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast-provider";
import {
  getAllHostInquiries,
  updateHostInquiryStatus,
  deleteHostInquiry,
} from "@/lib/API/HostInquiry/HostInquiry";
import { subscribeAdminEvents } from "@/lib/Socket/socketClient";

const STATUS_CONFIG = {
  new: {
    label: "New Lead",
    badgeClass:
      "bg-slate-100 dark:bg-slate-800 text-[#1E293B] dark:text-slate-100 border-slate-300 dark:border-slate-600",
    dotClass: "bg-[#1E293B] dark:bg-[#334155] animate-pulse",
  },
  contacted: {
    label: "Contacted",
    badgeClass:
      "bg-blue-500/15 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-500/30 dark:border-blue-500/40",
    dotClass: "bg-blue-500",
  },
  in_discussion: {
    label: "In Discussion",
    badgeClass:
      "bg-amber-500/15 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/30 dark:border-amber-500/40",
    dotClass: "bg-amber-500",
  },
  onboarded: {
    label: "Onboarded",
    badgeClass:
      "bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 dark:border-emerald-500/40",
    dotClass: "bg-emerald-500",
  },
  rejected: {
    label: "Rejected",
    badgeClass:
      "bg-neutral-500/15 dark:bg-neutral-500/20 text-neutral-700 dark:text-neutral-300 border-neutral-500/30 dark:border-neutral-500/40",
    dotClass: "bg-neutral-400",
  },
};

export default function HostInquiriesPage() {
  const [inquiries, setInquiries] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    newCount: 0,
    contactedCount: 0,
    inDiscussionCount: 0,
    onboardedCount: 0,
    rejectedCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [propertyTypeFilter, setPropertyTypeFilter] = useState("all");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, search, propertyTypeFilter]);

  // Notes Modal state
  const [selectedInquiry, setSelectedInquiry] = useState(null);
  const [isNotesModalOpen, setIsNotesModalOpen] = useState(false);
  const [adminNotes, setAdminNotes] = useState("");
  const [updatingNotes, setUpdatingNotes] = useState(false);

  const { addToast } = useToast();

  const loadInquiries = async () => {
    try {
      setLoading(true);
      const res = await getAllHostInquiries({
        status: statusFilter,
        search,
        propertyType: propertyTypeFilter,
      });

      if (res?.success) {
        setInquiries(res.data || []);
        if (res.stats) setStats(res.stats);
      }
    } catch (err) {
      console.error("Failed to load host inquiries:", err);
      addToast({
        title: "Error",
        description: "Failed to load host inquiries.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadInquiries();

    // Listen for live new inquiry via socket
    const unsubscribe = subscribeAdminEvents((event, data) => {
      if (event === "new_host_inquiry") {
        addToast({
          title: "New Host Inquiry!",
          description: `${data?.fullName || "A host"} submitted an inquiry for ${data?.propertyType || "Property"}.`,
          variant: "success",
        });
        loadInquiries();
      }
    });

    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [statusFilter, search, propertyTypeFilter]);

  const handleStatusChange = async (id, newStatus) => {
    try {
      const res = await updateHostInquiryStatus(id, { status: newStatus });
      if (res?.success) {
        addToast({
          title: "Status Updated",
          description: `Inquiry marked as ${STATUS_CONFIG[newStatus]?.label || newStatus}.`,
          variant: "success",
        });
        // Optimistic update
        setInquiries((prev) =>
          prev.map((item) =>
            item._id === id ? { ...item, status: newStatus } : item
          )
        );
        // Refresh stats
        loadInquiries();
      }
    } catch (err) {
      addToast({
        title: "Update Failed",
        description: err.message || "Could not update status.",
        variant: "destructive",
      });
    }
  };

  const openNotesModal = (inquiry) => {
    setSelectedInquiry(inquiry);
    setAdminNotes(inquiry.adminNotes || "");
    setIsNotesModalOpen(true);
  };

  const handleSaveNotes = async () => {
    if (!selectedInquiry) return;
    setUpdatingNotes(true);
    try {
      const res = await updateHostInquiryStatus(selectedInquiry._id, {
        adminNotes: adminNotes.trim(),
      });
      if (res?.success) {
        addToast({
          title: "Notes Saved",
          description: "Internal notes updated successfully.",
          variant: "success",
        });
        setInquiries((prev) =>
          prev.map((item) =>
            item._id === selectedInquiry._id
              ? { ...item, adminNotes: adminNotes.trim() }
              : item
          )
        );
        setIsNotesModalOpen(false);
      }
    } catch (err) {
      addToast({
        title: "Error",
        description: err.message || "Failed to save notes.",
        variant: "destructive",
      });
    } finally {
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
        loadInquiries();
      }
    } catch (err) {
      addToast({
        title: "Delete Failed",
        description: err.message || "Could not delete inquiry.",
        variant: "destructive",
      });
    }
  };

  const formatCleanPhone = (phone) => {
    if (!phone) return "";
    return phone.replace(/[^0-9]/g, "");
  };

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

  const totalPages = Math.max(1, Math.ceil(inquiries.length / itemsPerPage));
  const paginatedInquiries = inquiries.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <ScrollArea className="bg-[#F8FAFC] dark:bg-[#0F172A] h-[calc(100vh-44px)] pb-4 text-slate-900 dark:text-slate-100 transition-colors">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-4 py-2.5 space-y-2.5">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700/80">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Host Inquiries & Leads
              </h1>
              {stats.newCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#1E293B] dark:bg-[#334155] text-white text-[0.6875rem] font-semibold">
                  {stats.newCount} New
                </span>
              )}
            </div>
            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
              Prospective property owners submitting properties via Become a Host
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setIsRefreshing(true);
                loadInquiries();
              }}
              disabled={isRefreshing}
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              />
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
            <p className="text-lg font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {stats.total}
            </p>
            <p className="text-[0.625rem] text-slate-400 dark:text-slate-500">All prospective hosts</p>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400">New Uncontacted</span>
              <div className="w-6 h-6 rounded-md bg-slate-100 dark:bg-[#0F172A]/80 flex items-center justify-center text-[#1E293B] dark:text-slate-200">
                <Flame className="w-3.5 h-3.5" />
              </div>
            </div>
            <p className="text-lg font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {stats.newCount}
            </p>
            <p className="text-[0.625rem] text-slate-500 dark:text-slate-400">Needs callback</p>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400">In Discussion</span>
              <div className="w-6 h-6 rounded-md bg-slate-100 dark:bg-[#0F172A]/80 flex items-center justify-center text-[#1E293B] dark:text-slate-200">
                <PhoneCall className="w-3.5 h-3.5" />
              </div>
            </div>
            <p className="text-lg font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {(stats.contactedCount || 0) + (stats.inDiscussionCount || 0)}
            </p>
            <p className="text-[0.625rem] text-slate-400 dark:text-slate-500">Pipeline active leads</p>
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
            <p className="text-[0.625rem] text-slate-400 dark:text-slate-500">Successfully registered</p>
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
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  statusFilter === tab.id
                    ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white shadow-2xs"
                    : "bg-slate-100 dark:bg-[#0F172A]/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === "number" && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] ${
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

          {/* Search and Property Type Filter */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1">
            <div className="sm:col-span-8 relative">
              <Search className="w-4 h-4 text-neutral-400 dark:text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by owner name, phone number, or location..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:bg-white dark:focus:bg-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#1E293B]/25 focus:border-[#1E293B] dark:focus:border-slate-400 transition-all"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="sm:col-span-4">
              <select
                value={propertyTypeFilter}
                onChange={(e) => setPropertyTypeFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#1E293B]/25 cursor-pointer transition-colors"
              >
                <option value="all" className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100">
                  All Stay Types
                </option>
                <option value="Luxury Villa" className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100">
                  Luxury Villa
                </option>
                <option value="Glamping Tent" className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100">
                  Glamping Tent
                </option>
                <option value="Cottage" className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100">
                  Cottage
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* Inquiries Table Container */}
        <div className="rounded-2xl overflow-hidden border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] shadow-xs transition-all">
          {loading ? (
            <div className="py-16 text-center space-y-3">
              <RefreshCw className="w-6 h-6 text-[#1E293B] dark:text-slate-200 animate-spin mx-auto" />
              <p className="text-xs text-neutral-500 dark:text-neutral-400">Loading inquiries...</p>
            </div>
          ) : inquiries.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mx-auto text-neutral-400 dark:text-neutral-500">
                <Home className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-200">
                No inquiries found
              </h3>
              <p className="text-xs text-neutral-400 dark:text-neutral-500 max-w-sm mx-auto">
                {statusFilter !== "all" || search
                  ? "Try adjusting your search query or filter tab."
                  : "When property owners submit the Become a Host form, their submissions will appear here."}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50/90 dark:bg-neutral-900/90 border-b border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 font-semibold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3.5 px-4">Host Details</th>
                    <th className="py-3.5 px-4">Stay Type & Config</th>
                    <th className="py-3.5 px-4">Location</th>
                    <th className="py-3.5 px-4">Date Submitted</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right w-14">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/60">
                  {paginatedInquiries.map((item) => {
                    const statusCfg = STATUS_CONFIG[item.status] || STATUS_CONFIG.new;
                    const cleanPhone = formatCleanPhone(item.phone);

                    return (
                      <tr
                        key={item._id}
                        className="hover:bg-neutral-50/60 dark:hover:bg-neutral-900/40 border-b border-neutral-100 dark:border-neutral-800/60 transition-colors"
                      >
                        {/* Host Details & Quick Contact */}
                        <td className="py-3.5 px-4">
                          <div className="space-y-1">
                            <p className="font-bold text-sm text-neutral-900 dark:text-white">
                              {item.fullName}
                            </p>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs text-neutral-500 dark:text-neutral-400 font-mono">
                                {item.phone}
                              </span>
                            </div>
                            {item.adminNotes && (
                              <p className="text-[11px] text-neutral-600 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800/80 px-2 py-1 rounded-md mt-1 inline-block max-w-xs truncate border border-neutral-200/60 dark:border-neutral-700/60">
                                <strong>Note:</strong> {item.adminNotes}
                              </p>
                            )}
                          </div>
                        </td>

                        {/* Stay Type & Configuration */}
                        <td className="py-3.5 px-4">
                          <div className="space-y-1">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 border border-neutral-200/60 dark:border-neutral-700/50">
                              <Home className="w-3 h-3 text-[#1E293B] dark:text-slate-200" />
                              <span>{item.propertyType}</span>
                            </div>
                            <div className="text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
                              <Bed className="w-3 h-3" />
                              <span>{item.bedrooms}</span>
                            </div>
                          </div>
                        </td>

                        {/* Location */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5 text-xs text-neutral-700 dark:text-neutral-300 font-medium">
                            <MapPin className="w-3.5 h-3.5 text-[#1E293B] dark:text-slate-200 shrink-0" />
                            <span>{item.location}</span>
                          </div>
                        </td>

                        {/* Date */}
                        <td className="py-3.5 px-4 text-xs text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                          {formatDate(item.createdAt)}
                        </td>

                        {/* Status Dropdown */}
                        <td className="py-3.5 px-4">
                          <select
                            value={item.status}
                            onChange={(e) => handleStatusChange(item._id, e.target.value)}
                            className={`text-xs font-bold px-2.5 py-1 rounded-lg border focus:outline-none focus:ring-2 focus:ring-[#1E293B]/25 cursor-pointer transition-all ${statusCfg.badgeClass}`}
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

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                aria-label={`Actions for ${item.fullName || "inquiry"}`}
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
                                {item.fullName || "Host Inquiry"}
                              </DropdownMenuLabel>
                              <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                              {cleanPhone && (
                                <DropdownMenuItem asChild className="cursor-pointer focus:bg-slate-100 dark:focus:bg-slate-800">
                                  <a
                                    href={`https://wa.me/${cleanPhone.startsWith("91") ? cleanPhone : "91" + cleanPhone}?text=${encodeURIComponent(
                                      `Hello ${item.fullName}, thank you for your hosting inquiry for ${item.propertyType} on ThevillaCamp. How can we assist you with onboarding?`
                                    )}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                    <span>Chat on WhatsApp</span>
                                  </a>
                                </DropdownMenuItem>
                              )}
                              {item.phone && (
                                <DropdownMenuItem asChild className="cursor-pointer focus:bg-slate-100 dark:focus:bg-slate-800">
                                  <a
                                    href={`tel:${item.phone}`}
                                    className="flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400"
                                  >
                                    <Phone className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                                    <span>Call Host</span>
                                  </a>
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem
                                onSelect={() => openNotesModal(item)}
                                className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                <span>Add / View Notes</span>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                              <DropdownMenuItem
                                onSelect={() => handleDelete(item._id, item.fullName)}
                                className="cursor-pointer text-xs font-medium text-rose-600 dark:text-rose-400 focus:text-rose-600 dark:focus:text-rose-400 focus:bg-rose-50 dark:focus:bg-rose-950/40"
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
            {inquiries.length > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-6 py-4 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Showing <span className="font-semibold text-neutral-700 dark:text-neutral-300">{(currentPage - 1) * itemsPerPage + 1}</span> to{" "}
                  <span className="font-semibold text-neutral-700 dark:text-neutral-300">{Math.min(currentPage * itemsPerPage, inquiries.length)}</span> of{" "}
                  <span className="font-semibold text-neutral-700 dark:text-neutral-300">{inquiries.length}</span> leads
                </p>
                {totalPages > 1 && (
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage <= 1}
                      className="h-8 text-xs border-neutral-200 dark:border-neutral-800 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5 mr-1" /> Previous
                    </Button>
                    <span className="text-xs font-semibold px-2 text-neutral-600 dark:text-neutral-300">
                      Page {currentPage} of {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage >= totalPages}
                      className="h-8 text-xs border-neutral-200 dark:border-neutral-800 cursor-pointer"
                    >
                      Next <ChevronRight className="w-3.5 h-3.5 ml-1" />
                    </Button>
                  </div>
                )}
              </div>
            )}
            </>
          )}
        </div>
      </div>

      {/* Internal Admin Notes Dialog */}
      <Dialog open={isNotesModalOpen} onOpenChange={setIsNotesModalOpen}>
        <DialogContent className="sm:max-w-md bg-white dark:bg-[#1E293B] border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-neutral-900 dark:text-white">
              Host Notes: {selectedInquiry?.fullName}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Record details from your call or WhatsApp discussion with this host (e.g. expected pricing, property amenities, onboarding progress).
            </p>
            <Textarea
              placeholder="e.g. Host is ready for photoshoot on Saturday; requested commission details..."
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              rows={4}
              className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:bg-white dark:focus:bg-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#1E293B]/25"
            />
          </div>

          <DialogFooter className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsNotesModalOpen(false)}
              className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={updatingNotes}
              onClick={handleSaveNotes}
              className="text-xs font-bold rounded-xl bg-[#1E293B] hover:bg-[#0F172A] dark:bg-[#334155] dark:hover:bg-slate-600 text-white cursor-pointer shadow-sm shadow-slate-900/15"
            >
              {updatingNotes ? "Saving..." : "Save Notes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ScrollArea>
  );
}
