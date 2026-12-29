"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { buildWhatsAppInboxHref } from "@/lib/whatsappLink";
import {
  LifeBuoy,
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  RefreshCw,
  Send,
  Building,
  Smartphone,
  Globe,
  User,
  Mail,
  Phone,
  MessageSquare,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Tag,
  Flame,
  Check,
  X,
  FileText,
  MoreVertical,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
} from "lucide-react";
import { TablePaginationBar } from "@/components/ui/data-table-controls";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  getAllSupportTickets,
  getSupportTicketById,
  updateSupportTicketStatus,
  postTicketReply,
} from "@/lib/API/Support/AdminSupport";
import { assistSupportTicket } from "@/lib/API/Ai/AiAssistant";
import InlineAiDraftBox from "@/components/AiComponents/InlineAiDraftBox";
import { subscribeAdminEvents } from "@/lib/Socket/socketClient";
import { ScrollArea } from "@/components/ui/scroll-area";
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
import { useToast } from "@/components/ui/toast-provider";

export default function SupportHelpdeskPage() {
  const [tickets, setTickets] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [sourceTab, setSourceTab] = useState("all"); // "all" | "owner_app" | "villa_web"
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [urlBootstrapped, setUrlBootstrapped] = useState(false);

  // Pagination & Sorting
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const sp = new URLSearchParams(window.location.search);
        const s = sp.get("status");
        const p = sp.get("priority");
        const q = sp.get("search");
        const ov = sp.get("overdue");
        if (s) setStatusFilter(s);
        if (p) setPriorityFilter(p);
        if (q) setSearch(q);
        if (ov === "true") setOverdueOnly(true);
      } catch {}
      setUrlBootstrapped(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [sourceTab, statusFilter, priorityFilter, categoryFilter, overdueOnly, search]);

  // Modal / Drawer state
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [replyMessage, setReplyMessage] = useState("");
  const [submittingReply, setSubmittingReply] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiDraft, setAiDraft] = useState(null);
  const [aiTriage, setAiTriage] = useState(null);

  const [totalTicketsCount, setTotalTicketsCount] = useState(0);
  const { addToast } = useToast();

  const loadTickets = async (targetPage = currentPage) => {
    try {
      setLoading(true);
      const res = await getAllSupportTickets({
        page: targetPage,
        limit: itemsPerPage,
        source: sourceTab,
        status: statusFilter,
        priority: priorityFilter,
        category: categoryFilter,
        overdue: overdueOnly,
        search,
        sortBy,
        sortOrder,
      });

      if (res?.status === "success") {
        const rows = res.data || [];
        setTickets(rows);
        setTotalTicketsCount(res.totalCount ?? res.stats?.total ?? rows.length);
        if (res.stats) setStats(res.stats);
      }
    } catch (err) {
      console.error("Failed to load support tickets:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!urlBootstrapped) return;
    loadTickets(currentPage);
  }, [urlBootstrapped, sourceTab, statusFilter, priorityFilter, categoryFilter, overdueOnly, search, currentPage, itemsPerPage, sortBy, sortOrder]);

  useEffect(() => {
    const unsubscribe = subscribeAdminEvents(({ event }) => {
      if (event === "admin_new_support_ticket" || event === "admin_ticket_replied") {
        loadTickets(currentPage);
      }
    });
    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [currentPage, sourceTab, statusFilter, priorityFilter, categoryFilter, search]);

  const openTicketDrawer = async (ticket) => {
    setSelectedTicket(ticket);
    setReplyMessage("");
    setResolutionNotes(ticket.resolutionNotes || "");
    setAiDraft(null);
    setAiTriage(null);
    setIsModalOpen(true);

    // Fetch freshest details
    try {
      const detailRes = await getSupportTicketById(ticket._id);
      if (detailRes?.status === "success" && detailRes.data) {
        setSelectedTicket(detailRes.data);
      }
    } catch (e) {
      console.warn("Could not refresh ticket detail:", e);
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!selectedTicket || !replyMessage.trim()) return;

    try {
      setSubmittingReply(true);
      const adminName = localStorage.getItem("fullName") || "Support Team";

      const res = await postTicketReply(selectedTicket._id, {
        message: replyMessage.trim(),
        senderName: adminName,
        status: selectedTicket.status === "open" ? "in_progress" : undefined,
      });

      if (res?.status === "success") {
        addToast({
          title: "Reply Dispatched",
          description: `Reply successfully logged and notified to the ticket creator.`,
          variant: "success",
        });
        setReplyMessage("");
        if (res.data) setSelectedTicket(res.data);
        loadTickets();
      } else {
        addToast({
          title: "Reply Failed",
          description: res?.message || "Failed to post reply.",
          variant: "destructive",
        });
      }
    } catch (err) {
      addToast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleTicketAi = async (action, label) => {
    if (!selectedTicket?._id || aiBusy) return;
    setAiBusy(true);
    const res = await assistSupportTicket(selectedTicket._id, { action });
    if (res?.success && res?.data) {
      if (action === "triage" && res.data.triage) {
        setAiTriage(res.data.triage);
      } else if (res.data.draft) {
        setAiDraft({ title: label, text: res.data.draft, model: res.data.model, usage: res.data.usage });
      }
    } else {
      addToast({
        title: "AI Assistant Unavailable",
        description: res?.message || "AI assistant is currently unavailable.",
        variant: "destructive",
      });
    }
    setAiBusy(false);
  };

  const handleUpdateStatus = async (newStatus) => {
    if (!selectedTicket) return;

    try {
      setUpdatingStatus(true);
      const res = await updateSupportTicketStatus(selectedTicket._id, {
        status: newStatus,
        resolutionNotes: resolutionNotes.trim() || undefined,
      });

      if (res?.status === "success") {
        addToast({
          title: "Status Updated",
          description: `Ticket ${selectedTicket.ticketId || ""} moved to ${newStatus.toUpperCase()}.`,
          variant: "success",
        });
        if (res.data) setSelectedTicket(res.data);
        loadTickets();
      } else {
        addToast({
          title: "Update Failed",
          description: res?.message || "Failed to change status.",
          variant: "destructive",
        });
      }
    } catch (err) {
      addToast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const getPriorityBadge = (p) => {
    switch (p) {
      case "urgent":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-rose-50 text-rose-700 border border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70 shadow-sm">
            <Flame className="w-3 h-3 text-rose-600 dark:text-rose-400 animate-pulse" />
            URGENT
          </span>
        );
      case "high":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-red-700 border border-red-200/80 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800/70 shadow-sm">
            HIGH
          </span>
        );
      case "medium":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70 shadow-sm">
            MEDIUM
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-neutral-100 text-neutral-600 border border-neutral-200/80 dark:bg-neutral-800/80 dark:text-neutral-400 dark:border-neutral-700/70 shadow-sm">
            LOW
          </span>
        );
    }
  };

  const getStatusBadge = (s) => {
    switch (s) {
      case "open":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70 shadow-sm">
            <AlertCircle className="w-3 h-3 text-amber-500 dark:text-amber-400" />
            Open
          </span>
        );
      case "in_progress":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200/80 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/70 shadow-sm">
            <Clock className="w-3 h-3 text-blue-500 dark:text-blue-400" />
            In Progress
          </span>
        );
      case "resolved":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70 shadow-sm">
            <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
            Resolved
          </span>
        );
      case "closed":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-neutral-100 text-neutral-600 border border-neutral-200/80 dark:bg-neutral-800/80 dark:text-neutral-400 dark:border-neutral-700/70 shadow-sm">
            Closed
          </span>
        );
      default:
        return <span className="text-xs text-neutral-500 dark:text-neutral-400">{s}</span>;
    }
  };

  const getSourceBadge = (source) => {
    if (source === "owner_app") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200/80 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800/70 shadow-sm">
          <Smartphone className="w-3 h-3 text-purple-600 dark:text-purple-400" />
          Owner App (Host)
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200/80 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/70 shadow-sm">
        <Globe className="w-3 h-3 text-teal-600 dark:text-teal-400" />
        Villa Web (Guest)
      </span>
    );
  };

  const totalPages = Math.max(1, Math.ceil(totalTicketsCount / itemsPerPage));
  const paginatedTickets = tickets;

  return (
    <ScrollArea className="bg-[#F8FAFC] dark:bg-[#0F172A] h-[calc(100vh-44px)] pb-4 text-slate-900 dark:text-slate-100">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-4 py-2.5 space-y-2.5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700/80">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Support & Helpdesk Console
              </h1>
              <span className="text-[0.6875rem] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1E293B] text-[#1E293B] dark:text-slate-200 font-semibold border border-slate-200 dark:border-slate-700">
                Host & Guest Inquiries
              </span>
            </div>
            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
              Centralized issue tracking for Owner App and Villa Web
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadTickets}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] hover:border-slate-400 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
              title="Refresh Tickets"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {/* Total Open */}
          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Open Tickets
              </span>
              <div className="p-1 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-500 dark:text-amber-400">
                <AlertCircle className="w-3.5 h-3.5" />
              </div>
            </div>
            <span className="text-lg font-bold text-amber-600 dark:text-amber-400 tracking-tight block tabular-nums">
              {stats?.open || 0}
            </span>
            <span className="text-[0.625rem] text-slate-400 dark:text-slate-500 block">
              Awaiting reply
            </span>
          </div>

          {/* Owner App Issues */}
          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Host Issues
              </span>
              <div className="p-1 rounded-md bg-slate-100 dark:bg-[#0F172A]/80 text-[#1E293B] dark:text-slate-200">
                <Smartphone className="w-3.5 h-3.5" />
              </div>
            </div>
            <span className="text-lg font-bold text-slate-900 dark:text-white tracking-tight block tabular-nums">
              {stats?.ownerAppCount || 0}
            </span>
            <span className="text-[0.625rem] text-slate-400 dark:text-slate-500 block">
              Owner App
            </span>
          </div>

          {/* Website Inquiries */}
          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Web Inquiries
              </span>
              <div className="p-1 rounded-md bg-slate-100 dark:bg-[#0F172A]/80 text-[#1E293B] dark:text-slate-200">
                <Globe className="w-3.5 h-3.5" />
              </div>
            </div>
            <span className="text-lg font-bold text-slate-900 dark:text-white tracking-tight block tabular-nums">
              {stats?.websiteCount || 0}
            </span>
            <span className="text-[0.625rem] text-slate-400 dark:text-slate-500 block">
              Villa Web
            </span>
          </div>

          {/* In Progress */}
          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                In Progress
              </span>
              <div className="p-1 rounded-md bg-slate-100 dark:bg-[#0F172A]/80 text-[#1E293B] dark:text-slate-200">
                <Clock className="w-3.5 h-3.5" />
              </div>
            </div>
            <span className="text-lg font-bold text-slate-900 dark:text-white tracking-tight block tabular-nums">
              {stats?.inProgress || 0}
            </span>
            <span className="text-[0.625rem] text-slate-400 dark:text-slate-500 block">
              Investigating
            </span>
          </div>

          {/* Resolved */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600 shadow-sm transition-all">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider block">
                Resolved
              </span>
              <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-500 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
            </div>
            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tracking-tight block">
              {stats?.resolved || 0}
            </span>
            <span className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-1 block">
              Closed & satisfied
            </span>
          </div>
        </div>

        {/* Source Navigation Tabs & Filter Bar */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
            {/* Origin Tabs */}
            <div className="flex bg-neutral-100 dark:bg-neutral-900/90 p-1 rounded-xl text-xs font-semibold w-full sm:w-auto border border-neutral-200/70 dark:border-neutral-800">
              <button
                onClick={() => setSourceTab("all")}
                className={`flex-1 sm:flex-none px-4 py-2 rounded-lg transition-all cursor-pointer ${
                  sourceTab === "all"
                    ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white shadow-sm font-bold shadow-slate-900/15"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50"
                }`}
              >
                All Tickets ({stats?.total || 0})
              </button>
              <button
                onClick={() => setSourceTab("owner_app")}
                className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg transition-all cursor-pointer ${
                  sourceTab === "owner_app"
                    ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white shadow-sm font-bold shadow-slate-900/15"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50"
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                Owner App ({stats?.ownerAppCount || 0})
              </button>
              <button
                onClick={() => setSourceTab("villa_web")}
                className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg transition-all cursor-pointer ${
                  sourceTab === "villa_web"
                    ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white shadow-sm font-bold shadow-slate-900/15"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50"
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                Villa Web ({stats?.websiteCount || 0})
              </button>
            </div>

            {/* Status & Priority Filters */}
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-700 dark:text-slate-200 font-medium outline-none cursor-pointer shadow-sm hover:border-slate-300 dark:hover:border-slate-600 focus:border-[#1E293B] dark:focus:border-slate-400 transition-colors"
              >
                <option value="all" className="dark:bg-neutral-900">All Statuses</option>
                <option value="open" className="dark:bg-neutral-900">Open</option>
                <option value="in_progress" className="dark:bg-neutral-900">In Progress</option>
                <option value="resolved" className="dark:bg-neutral-900">Resolved</option>
                <option value="closed" className="dark:bg-neutral-900">Closed</option>
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-700 dark:text-slate-200 font-medium outline-none cursor-pointer shadow-sm hover:border-slate-300 dark:hover:border-slate-600 focus:border-[#1E293B] dark:focus:border-slate-400 transition-colors"
              >
                <option value="all" className="dark:bg-neutral-900">All Priorities</option>
                <option value="urgent" className="dark:bg-neutral-900">Urgent</option>
                <option value="high" className="dark:bg-neutral-900">High</option>
                <option value="medium" className="dark:bg-neutral-900">Medium</option>
                <option value="low" className="dark:bg-neutral-900">Low</option>
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-700 dark:text-slate-200 font-medium outline-none cursor-pointer shadow-sm hover:border-slate-300 dark:hover:border-slate-600 focus:border-[#1E293B] dark:focus:border-slate-400 transition-colors"
              >
                <option value="all" className="dark:bg-neutral-900">All Categories</option>
                <option value="payment" className="dark:bg-neutral-900">Payment & Payouts</option>
                <option value="booking" className="dark:bg-neutral-900">Bookings</option>
                <option value="property" className="dark:bg-neutral-900">Property Listing</option>
                <option value="cancellation" className="dark:bg-neutral-900">Cancellation & Refunds</option>
                <option value="account" className="dark:bg-neutral-900">Account & KYC</option>
                <option value="technical" className="dark:bg-neutral-900">Technical Glitch</option>
                <option value="general" className="dark:bg-neutral-900">General Inquiry</option>
              </select>

              <button
                type="button"
                onClick={() => setOverdueOnly((v) => !v)}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  overdueOnly
                    ? "bg-rose-600 text-white border-rose-600"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                }`}
              >
                {overdueOnly ? "Overdue >24h ×" : "Overdue >24h"}
              </button>
            </div>
          </div>

          {/* Search Bar */}
          <div className="relative w-full">
            <Search className="w-4 h-4 text-neutral-400 dark:text-neutral-500 absolute left-3.5 top-3" />
            <Input
              placeholder="Search by Ticket ID, Subject, Name, Email, or Issue description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 pr-9 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 rounded-xl h-10 shadow-sm focus-visible:ring-1 focus-visible:ring-[#1E293B] dark:focus-visible:ring-slate-400 focus-visible:border-[#1E293B] dark:focus-visible:border-slate-400"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-3 top-3 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Tickets Table */}
        <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#0F172A]/80 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-semibold uppercase tracking-wider text-[0.6875rem]">
                <tr>
                  <th className="py-2 px-3">
                    <button type="button" onClick={() => { setSortBy("ticketId"); setSortOrder(sortBy === "ticketId" && sortOrder === "asc" ? "desc" : "asc"); setCurrentPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                      Ticket ID {sortBy === "ticketId" ? (sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                    </button>
                  </th>
                  <th className="py-2 px-3">Origin / Channel</th>
                  <th className="py-2 px-3">Sender Details</th>
                  <th className="py-2 px-3">
                    <button type="button" onClick={() => { setSortBy("subject"); setSortOrder(sortBy === "subject" && sortOrder === "asc" ? "desc" : "asc"); setCurrentPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                      Subject &amp; Category {sortBy === "subject" ? (sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                    </button>
                  </th>
                  <th className="py-2 px-3">
                    <button type="button" onClick={() => { setSortBy("priority"); setSortOrder(sortBy === "priority" && sortOrder === "desc" ? "asc" : "desc"); setCurrentPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                      Priority {sortBy === "priority" ? (sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                    </button>
                  </th>
                  <th className="py-2 px-3">
                    <button type="button" onClick={() => { setSortBy("status"); setSortOrder(sortBy === "status" && sortOrder === "asc" ? "desc" : "asc"); setCurrentPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                      Status {sortBy === "status" ? (sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                    </button>
                  </th>
                  <th className="py-2 px-3">
                    <button type="button" onClick={() => { setSortBy("createdAt"); setSortOrder(sortBy === "createdAt" && sortOrder === "desc" ? "asc" : "desc"); setCurrentPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                      Created {sortBy === "createdAt" ? (sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                    </button>
                  </th>
                  <th className="py-2 px-3 text-right w-14">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-neutral-500 dark:text-neutral-400">
                      <RefreshCw className="w-6 h-6 animate-spin text-[#1E293B] dark:text-slate-200 mx-auto mb-2" />
                      Loading support tickets...
                    </td>
                  </tr>
                ) : tickets.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-neutral-500 dark:text-neutral-400">
                      <LifeBuoy className="w-8 h-8 text-neutral-300 dark:text-neutral-600 mx-auto mb-2" />
                      No matching support tickets found.
                    </td>
                  </tr>
                ) : (
                  paginatedTickets.map((ticket) => {
                    const senderName =
                      ticket.owner?.name ||
                      ticket.user?.name ||
                      ticket.guestDetails?.name ||
                      "Anonymous User";
                    const senderEmail =
                      ticket.owner?.email ||
                      ticket.user?.email ||
                      ticket.guestDetails?.email ||
                      "N/A";
                    const senderPhone =
                      ticket.owner?.phone ||
                      ticket.user?.phone ||
                      ticket.guestDetails?.phone ||
                      null;

                    return (
                      <tr
                        key={ticket._id}
                        className="group hover:bg-neutral-100/70 dark:hover:bg-neutral-800/60 transition-colors"
                      >
                        {/* Ticket ID */}
                        <td className="py-3.5 px-4">
                          <div className="font-mono font-bold text-slate-900 dark:text-white text-xs group-hover:text-[#1E293B] dark:group-hover:text-slate-200 transition-colors">
                            {ticket.ticketId || ticket._id.slice(-8).toUpperCase()}
                          </div>
                          {ticket.replies?.length > 0 && (
                            <div className="inline-flex items-center gap-1 text-[10px] text-[#1E293B] dark:text-slate-200 font-semibold mt-1 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                              <MessageSquare className="w-2.5 h-2.5" />
                              {ticket.replies.length} repl{ticket.replies.length > 1 ? "ies" : "y"}
                            </div>
                          )}
                        </td>

                        {/* Origin Channel */}
                        <td className="py-3.5 px-4">
                          {getSourceBadge(ticket.source)}
                        </td>

                        {/* Sender */}
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-neutral-900 dark:text-white text-xs">{senderName}</div>
                          <div className="text-neutral-500 dark:text-neutral-400 text-[11px]">{senderEmail}</div>
                          {senderPhone && senderPhone !== "N/A" && (
                            <div className="text-neutral-500 dark:text-neutral-400 text-[11px] font-mono">{senderPhone}</div>
                          )}
                        </td>

                        {/* Subject & Category */}
                        <td className="py-3.5 px-4 max-w-xs">
                          <div className="font-bold text-neutral-900 dark:text-white text-xs truncate" title={ticket.subject}>
                            {ticket.subject}
                          </div>
                          <div className="inline-flex items-center gap-1 text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 mt-1 bg-neutral-100 dark:bg-neutral-800/80 px-1.5 py-0.5 rounded border border-neutral-200/50 dark:border-neutral-700/50">
                            <Tag className="w-2.5 h-2.5" />
                            {ticket.category}
                          </div>
                        </td>

                        {/* Priority */}
                        <td className="py-3.5 px-4">
                          {getPriorityBadge(ticket.priority)}
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4">
                          {getStatusBadge(ticket.status)}
                        </td>

                        {/* Created At */}
                        <td className="py-3.5 px-4 text-[11px]">
                          <div className="text-neutral-700 dark:text-neutral-300 font-medium">
                            {new Date(ticket.createdAt).toLocaleDateString("en-IN", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </div>
                          <div className="text-[10px] text-neutral-400 dark:text-neutral-500">
                            {new Date(ticket.createdAt).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        </td>

                        {/* Action */}
                        <td className="py-3.5 px-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                aria-label={`Actions for ticket ${ticket.ticketId || ticket._id.slice(-8).toUpperCase()}`}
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
                                #{ticket.ticketId || ticket._id.slice(-8).toUpperCase()}
                              </DropdownMenuLabel>
                              <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                              <DropdownMenuItem
                                onSelect={() => openTicketDrawer(ticket)}
                                className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800"
                              >
                                <MessageSquare className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                <span>Review &amp; Reply</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Table Summary & Pagination Footer */}
          <div className="p-2.5 bg-neutral-50/60 dark:bg-neutral-900/40 border-t border-neutral-200 dark:border-neutral-800">
            <TablePaginationBar
              page={currentPage}
              limit={itemsPerPage}
              total={totalTicketsCount}
              totalPages={totalPages}
              itemLabel="tickets"
              onPageChange={(p) => setCurrentPage(p)}
              onLimitChange={(l) => { setItemsPerPage(l); setCurrentPage(1); }}
            />
          </div>
        </div>

        {/* TICKET DETAIL & REPLY DIALOG */}
        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogContent className="sm:max-w-2xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 max-h-[90vh] flex flex-col p-0 overflow-hidden text-slate-900 dark:text-slate-100 shadow-2xl">
            {selectedTicket && (
              <>
                <DialogHeader className="p-5 pb-3 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-neutral-900/80">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <DialogTitle className="text-base font-bold text-neutral-900 dark:text-white">
                        Ticket #{selectedTicket.ticketId || selectedTicket._id}
                      </DialogTitle>
                      {getSourceBadge(selectedTicket.source)}
                    </div>
                    <div>{getStatusBadge(selectedTicket.status)}</div>
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-300 font-semibold mt-1">
                    {selectedTicket.subject}
                  </p>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
                  {/* Sender Profile Bar */}
                  <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 text-[#1E293B] dark:text-slate-100 border border-slate-200 dark:border-slate-700 flex items-center justify-center font-black text-sm shrink-0">
                        {(
                          selectedTicket.owner?.name?.[0] ||
                          selectedTicket.user?.name?.[0] ||
                          selectedTicket.guestDetails?.name?.[0] ||
                          "U"
                        ).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-bold text-neutral-900 dark:text-white text-sm flex items-center gap-2">
                          {selectedTicket.owner?.name ||
                            selectedTicket.user?.name ||
                            selectedTicket.guestDetails?.name ||
                            "Guest User"}
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-200/80 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-300/50 dark:border-neutral-700/50">
                            {selectedTicket.senderType === "host" ? "Host / Owner" : "Customer"}
                          </span>
                        </div>
                        <div className="text-neutral-500 dark:text-neutral-400 text-[11px] flex items-center gap-3 mt-0.5">
                          <span>{selectedTicket.owner?.email || selectedTicket.user?.email || selectedTicket.guestDetails?.email || "No Email"}</span>
                          {(selectedTicket.owner?.phone || selectedTicket.guestDetails?.phone) && (
                            <span className="font-mono">{selectedTicket.owner?.phone || selectedTicket.guestDetails?.phone}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {selectedTicket.owner?.email && (
                        <a
                          href={`mailto:${selectedTicket.owner.email}?subject=Regarding Ticket #${selectedTicket.ticketId}`}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#1E293B] dark:hover:border-slate-400 text-slate-700 dark:text-slate-200 hover:text-[#1E293B] dark:hover:text-white font-semibold text-[11px] flex items-center gap-1 transition-all"
                        >
                          <Mail className="w-3 h-3" />
                          Email
                        </a>
                      )}
                      {(selectedTicket.owner?.phone || selectedTicket.guestDetails?.phone) && (
                        <>
                          <Link
                            href={
                              buildWhatsAppInboxHref({
                                phone:
                                  selectedTicket.owner?.phone ||
                                  selectedTicket.guestDetails?.phone,
                                name:
                                  selectedTicket.owner?.name ||
                                  selectedTicket.user?.name ||
                                  selectedTicket.guestDetails?.name ||
                                  "",
                                draft: `Hi, regarding your support ticket #${selectedTicket.ticketId} on The Villa Camp:`,
                              }) || "/whatsapp"
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 font-semibold text-[11px] flex items-center gap-1 transition-all"
                          >
                            <MessageSquare className="w-3 h-3" />
                            WhatsApp
                          </Link>
                          <a
                            href={`tel:${selectedTicket.owner?.phone || selectedTicket.guestDetails?.phone}`}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#1E293B] dark:hover:border-slate-400 text-slate-700 dark:text-slate-200 hover:text-[#1E293B] dark:hover:text-white font-semibold text-[11px] flex items-center gap-1 transition-all"
                          >
                            <Phone className="w-3 h-3" />
                            Call
                          </a>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Original Description */}
                  <div className="space-y-1.5">
                    <span className="font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider text-[10px] block">
                      Issue Description
                    </span>
                    <div className="p-3.5 rounded-xl bg-neutral-50/50 dark:bg-neutral-900/40 border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 leading-relaxed text-xs">
                      {selectedTicket.description}
                    </div>
                  </div>

                  {/* Status & Resolution Controls */}
                  <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-800 space-y-2.5">
                    <span className="font-bold text-neutral-800 dark:text-neutral-200 text-[11px] block">
                      Quick Status Lifecycle
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        onClick={() => handleUpdateStatus("open")}
                        disabled={updatingStatus || selectedTicket.status === "open"}
                        className={`text-xs h-7 px-3 rounded-lg cursor-pointer transition-all ${
                          selectedTicket.status === "open"
                            ? "bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-sm"
                            : "bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700/80"
                        }`}
                      >
                        Open
                      </Button>
                      <Button
                        type="button"
                        onClick={() => handleUpdateStatus("in_progress")}
                        disabled={updatingStatus || selectedTicket.status === "in_progress"}
                        className={`text-xs h-7 px-3 rounded-lg cursor-pointer transition-all ${
                          selectedTicket.status === "in_progress"
                            ? "bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-sm"
                            : "bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700/80"
                        }`}
                      >
                        In Progress
                      </Button>
                      <Button
                        type="button"
                        onClick={() => handleUpdateStatus("resolved")}
                        disabled={updatingStatus || selectedTicket.status === "resolved"}
                        className={`text-xs h-7 px-3 rounded-lg cursor-pointer transition-all ${
                          selectedTicket.status === "resolved"
                            ? "bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm"
                            : "bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700/80"
                        }`}
                      >
                        <Check className="w-3 h-3 mr-1" />
                        Mark Resolved
                      </Button>
                      <Button
                        type="button"
                        onClick={() => handleUpdateStatus("closed")}
                        disabled={updatingStatus || selectedTicket.status === "closed"}
                        className={`text-xs h-7 px-3 rounded-lg cursor-pointer transition-all ${
                          selectedTicket.status === "closed"
                            ? "bg-neutral-900 dark:bg-neutral-700 text-white font-bold border border-neutral-900 dark:border-neutral-600 shadow-sm"
                            : "bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700/80"
                        }`}
                      >
                        Close Ticket
                      </Button>
                    </div>

                    {/* Resolution Remark Input */}
                    <div className="pt-1">
                      <Input
                        placeholder="Internal resolution note / audit remark..."
                        value={resolutionNotes}
                        onChange={(e) => setResolutionNotes(e.target.value)}
                        className="text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 h-8 rounded-lg focus-visible:ring-1 focus-visible:ring-[#1E293B] dark:focus-visible:ring-slate-400 focus-visible:border-[#1E293B] dark:focus-visible:border-slate-400"
                      />
                    </div>
                  </div>

                  {/* Advisory AI Support Actions (never auto-updates status/priority or sends replies) */}
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0F172A]/60 space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        ["summarize", "Summarize Thread"],
                        ["triage", "Suggest Category & Priority"],
                        ["draft_reply", "Draft Reply"],
                      ].map(([act, lbl]) => (
                        <button
                          key={act}
                          type="button"
                          disabled={aiBusy}
                          onClick={() => handleTicketAi(act, lbl)}
                          className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] hover:border-slate-400 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {aiBusy ? "Working..." : lbl}
                        </button>
                      ))}
                    </div>
                    {aiTriage && (
                      <div className="p-2.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 space-y-1 text-[11px]">
                        <p><strong>Issue:</strong> {aiTriage.reportedIssue}</p>
                        <p>
                          <strong>Suggested (Advisory):</strong>{" "}
                          Category <span className="capitalize font-semibold">{aiTriage.suggestedCategory}</span> ·{" "}
                          Priority <span className="uppercase font-semibold">{aiTriage.suggestedPriority}</span> — {aiTriage.priorityExplanation}
                        </p>
                        {aiTriage.missingInformation?.length > 0 && (
                          <p><strong>Missing:</strong> {aiTriage.missingInformation.join(", ")}</p>
                        )}
                        <p><strong>Next step:</strong> {aiTriage.nextStep}</p>
                      </div>
                    )}
                    {aiDraft && (
                      <InlineAiDraftBox
                        title={aiDraft.title}
                        value={aiDraft.text}
                        model={aiDraft.model}
                        usage={aiDraft.usage}
                        applyLabel="Insert into Reply Box"
                        onChange={(val) => setAiDraft((p) => (p ? { ...p, text: val } : p))}
                        onApply={(val) => setReplyMessage(val)}
                        onClose={() => setAiDraft(null)}
                      />
                    )}
                  </div>

                  {/* Conversation Thread */}
                  <div className="space-y-2 pt-2">
                    <span className="font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider text-[10px] block">
                      Conversation Thread ({selectedTicket.replies?.length || 0})
                    </span>

                    {(!selectedTicket.replies || selectedTicket.replies.length === 0) ? (
                      <div className="p-4 text-center text-neutral-500 dark:text-neutral-400 border border-dashed border-neutral-200 dark:border-neutral-800 rounded-xl">
                        No responses logged yet. Be the first to answer this inquiry below.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {selectedTicket.replies.map((reply, idx) => (
                          <div
                            key={idx}
                            className={`p-3.5 rounded-xl border text-xs leading-relaxed shadow-sm ${
                              reply.senderRole === "admin"
                                ? "bg-slate-100/90 dark:bg-slate-800/80 border-slate-300 dark:border-slate-600 ml-6"
                                : "bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 mr-6"
                            }`}
                          >
                            <div className="flex items-center justify-between font-semibold text-[11px] mb-1">
                              <span className={reply.senderRole === "admin" ? "text-[#1E293B] dark:text-white font-black" : "text-slate-900 dark:text-white"}>
                                {reply.senderName || (reply.senderRole === "admin" ? "Support Admin" : "User")}
                              </span>
                              <span className="text-neutral-400 dark:text-neutral-500 font-normal text-[10px]">
                                {new Date(reply.repliedAt).toLocaleString("en-IN", {
                                  dateStyle: "medium",
                                  timeStyle: "short",
                                })}
                              </span>
                            </div>
                            <p className="text-neutral-800 dark:text-neutral-200">{reply.message}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Reply Composer Bar */}
                <form
                  onSubmit={handleSendReply}
                  className="p-3 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] flex items-center gap-2"
                >
                  <Textarea
                    placeholder="Type your official reply to host / guest..."
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    className="min-h-[44px] max-h-[100px] text-xs resize-none bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 rounded-xl focus-visible:ring-1 focus-visible:ring-[#1E293B] dark:focus-visible:ring-slate-400 focus-visible:border-[#1E293B] dark:focus-visible:border-slate-400"
                    rows={1}
                    required
                  />
                  <Button
                    type="submit"
                    disabled={submittingReply || !replyMessage.trim()}
                    className="bg-[#1E293B] hover:bg-[#0F172A] dark:bg-[#334155] dark:hover:bg-slate-600 text-white font-bold h-11 px-4 rounded-xl cursor-pointer disabled:opacity-40 shrink-0 shadow-sm shadow-slate-900/15 transition-all"
                  >
                    <Send className="w-3.5 h-3.5 mr-1" />
                    {submittingReply ? "Sending..." : "Reply"}
                  </Button>
                </form>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </ScrollArea>
  );
}
