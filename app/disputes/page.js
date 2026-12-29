"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { buildWhatsAppInboxHref } from "@/lib/whatsappLink";
import {
  Scale,
  Search,
  AlertTriangle,
  CheckCircle2,
  Clock,
  MessageSquare,
  FileText,
  DollarSign,
  User,
  Building,
  RefreshCw,
  Plus,
  ShieldAlert,
  ArrowRight,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Radio,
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
  getAllDisputes,
  getDisputeById,
  updateDisputeStatus,
  addAdminNote,
  resolveDispute,
  createDispute,
} from "@/lib/API/Dispute/Dispute";
import { summarizeDisputeCase } from "@/lib/API/Ai/AiAssistant";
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
import { getSafeDocumentUrl } from "@/lib/urlUtils";
import { useToast } from "@/components/ui/toast-provider";
import { subscribeAdminEvents } from "@/lib/Socket/socketClient";

export default function DisputesPage() {
  const [loading, setLoading] = useState(true);
  const [disputes, setDisputes] = useState([]);
  const [stats, setStats] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [urlBootstrapped, setUrlBootstrapped] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1, limit: 10 });

  // Drawer / Detail Modal
  const [selectedDispute, setSelectedDispute] = useState(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  // Resolution Form
  const [resolutionAction, setResolutionAction] = useState("REFUNDED");
  const [amountRefunded, setAmountRefunded] = useState("");
  const [amountPaidToOwner, setAmountPaidToOwner] = useState("");
  const [resolutionSummary, setResolutionSummary] = useState("");
  const [resolving, setResolving] = useState(false);

  // New Note State
  const [newNote, setNewNote] = useState("");
  const [addingNote, setAddingNote] = useState(false);

  // Status Change
  const [newStatus, setNewStatus] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [aiSummary, setAiSummary] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);

  // Create Dispute Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newDisputeForm, setNewDisputeForm] = useState({
    bookingId: "",
    raisedBy: "customer",
    raisedByName: "",
    raisedByEmail: "",
    raisedByPhone: "",
    title: "",
    category: "cleanliness",
    description: "",
    disputedAmount: "",
    priority: "MEDIUM",
  });
  const [creating, setCreating] = useState(false);

  const { addToast } = useToast();

  const loadDisputes = async () => {
    try {
      setLoading(true);
      const res = await getAllDisputes({
        search,
        status: statusFilter,
        priority: priorityFilter,
        page,
        limit,
        sortBy,
        sortOrder,
      });

      if (res?.success) {
        setDisputes(res.data || []);
        setStats(res.stats || null);
        if (res.pagination) {
          setPagination(res.pagination);
        }
      }
    } catch (err) {
      console.error("Failed to fetch disputes:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const sp = new URLSearchParams(window.location.search);
        const s = sp.get("status");
        const p = sp.get("priority");
        const q = sp.get("search");
        if (s) setStatusFilter(s);
        if (p) setPriorityFilter(p);
        if (q) setSearch(q);
      } catch {}
      setUrlBootstrapped(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, priorityFilter]);

  useEffect(() => {
    if (!urlBootstrapped) return;
    loadDisputes();

    const unsubscribe = subscribeAdminEvents(({ event }) => {
      if (
        event === "admin_new_dispute" ||
        event === "admin_dispute_resolved" ||
        event === "admin_dispute_status_changed"
      ) {
        loadDisputes();
      }
    });

    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [urlBootstrapped, search, statusFilter, priorityFilter, page, limit, sortBy, sortOrder]);

  const openDisputeDetails = async (dispute) => {
    setSelectedDispute(dispute);
    setDetailModalOpen(true);
    setResolutionAction("RESOLVED_PAYOUT_OWNER");
    setAmountRefunded((dispute.disputedAmount || 0).toString());
    setAmountPaidToOwner("0");
    setResolutionSummary("");
    setNewNote("");
    setAiSummary(null);
    setNewStatus(dispute.status);

    // Fetch fresh detailed record
    try {
      setDetailLoading(true);
      const res = await getDisputeById(dispute._id);
      if (res?.success && res.data) {
        setSelectedDispute(res.data);
        setNewStatus(res.data.status);
      }
    } catch (err) {
      console.error("Failed to load dispute details:", err);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSummarizeDispute = async () => {
    if (!selectedDispute?._id || aiBusy) return;
    setAiBusy(true);
    const res = await summarizeDisputeCase(selectedDispute._id);
    if (res?.success && res?.data?.summary) {
      setAiSummary(res.data.summary);
    } else {
      addToast({
        title: "Case Summary Unavailable",
        description: res?.message || "AI assistant is currently unavailable.",
        variant: "destructive",
      });
    }
    setAiBusy(false);
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!newNote.trim() || !selectedDispute) return;

    try {
      setAddingNote(true);
      const res = await addAdminNote(selectedDispute._id, {
        note: newNote.trim(),
        isInternal: true,
      });

      if (res?.success) {
        addToast({
          title: "Note Added",
          description: "Internal administrative note recorded.",
          variant: "success",
        });
        setNewNote("");
        setSelectedDispute((prev) =>
          prev ? { ...prev, adminNotes: Array.isArray(res.data) ? res.data : prev.adminNotes } : prev
        );
        loadDisputes();
      }
    } catch (err) {
      addToast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setAddingNote(false);
    }
  };

  const handleStatusChange = async (status) => {
    if (!selectedDispute || status === selectedDispute.status) return;

    try {
      setUpdatingStatus(true);
      const res = await updateDisputeStatus(selectedDispute._id, {
        status,
        note: `Status updated to ${status} by administrator.`,
      });

      if (res?.success) {
        addToast({
          title: "Status Updated",
          description: `Dispute is now ${status}.`,
          variant: "success",
        });
        setSelectedDispute(res.data);
        setNewStatus(status);
        loadDisputes();
      }
    } catch (err) {
      addToast({
        title: "Status Update Failed",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleResolveDispute = async (e) => {
    e.preventDefault();
    if (!selectedDispute) return;

    try {
      setResolving(true);
      const res = await resolveDispute(selectedDispute._id, {
        action: resolutionAction,
        amountRefunded: Number(amountRefunded) || 0,
        amountPaidToOwner: Number(amountPaidToOwner) || 0,
        summary: resolutionSummary.trim() || `Resolved as ${resolutionAction}`,
      });

      if (res?.success) {
        addToast({
          title: "Dispute Resolved",
          description: `Case ${selectedDispute.disputeId} closed as ${resolutionAction}.`,
          variant: "success",
        });
        setSelectedDispute(res.data);
        loadDisputes();
      } else {
        addToast({
          title: "Resolution Failed",
          description: res?.message || "Failed to resolve dispute.",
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
      setResolving(false);
    }
  };

  const handleCreateDispute = async (e) => {
    e.preventDefault();
    try {
      setCreating(true);
      const res = await createDispute(newDisputeForm);
      if (res?.success) {
        addToast({
          title: "Dispute Created",
          description: `Case ${res.data?.disputeId} logged successfully.`,
          variant: "success",
        });
        setCreateModalOpen(false);
        setNewDisputeForm({
          bookingId: "",
          raisedBy: "customer",
          raisedByName: "",
          raisedByEmail: "",
          raisedByPhone: "",
          title: "",
          category: "cleanliness",
          description: "",
          disputedAmount: "",
          priority: "MEDIUM",
        });
        loadDisputes();
      } else {
        addToast({
          title: "Creation Failed",
          description: res?.message || "Could not log dispute.",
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
      setCreating(false);
    }
  };

  const formatCurrency = (val) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val || 0);
  };

  return (
    <ScrollArea className="bg-[#F8FAFC] dark:bg-[#0F172A] h-[calc(100vh-44px)] pb-4 text-slate-900 dark:text-slate-100 transition-colors">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-4 py-2.5 space-y-2.5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700/80">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Dispute Resolution Center
              </h1>
              <span className="text-[0.6875rem] px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-semibold border border-rose-200 dark:border-rose-900/60">
                Arbitration
              </span>
            </div>
            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
              Arbitrate guest & host claims, inspect evidence, and execute settlements
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              onClick={() => setCreateModalOpen(true)}
              className="bg-[#1E293B] hover:bg-[#0F172A] dark:bg-[#334155] dark:hover:bg-slate-600 border border-transparent dark:border-slate-600 text-white text-xs font-semibold px-3 py-1.5 h-8 rounded-lg shadow-2xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              Log Claim
            </Button>
            <button
              onClick={loadDisputes}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] hover:border-slate-400 text-slate-600 dark:text-slate-300 hover:text-[#1E293B] dark:hover:text-white transition-colors cursor-pointer"
              title="Refresh Disputes"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-0.5">
              Total Disputes
            </span>
            <span className="text-lg font-bold text-slate-900 dark:text-white block tabular-nums">
              {stats?.totalDisputes || 0}
            </span>
            <span className="text-[0.625rem] text-slate-400 dark:text-slate-500 block">Lifetime cases</span>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-0.5">
              Open & New
            </span>
            <span className="text-lg font-bold text-amber-500 dark:text-amber-400 block tabular-nums">
              {stats?.openCount || 0}
            </span>
            <span className="text-[0.625rem] text-amber-600 dark:text-amber-400 block font-medium">
              Awaiting review
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-0.5">
              Under Review
            </span>
            <span className="text-lg font-bold text-slate-900 dark:text-white block tabular-nums">
              {stats?.investigatingCount || 0}
            </span>
            <span className="text-[0.625rem] text-slate-500 dark:text-slate-400 block font-medium">
              Evidence active
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-0.5">
              Urgent
            </span>
            <span className="text-lg font-bold text-rose-600 dark:text-rose-400 block tabular-nums">
              {stats?.urgentCount || 0}
            </span>
            <span className="text-[0.625rem] text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1">
              <ShieldAlert className="w-3 h-3" />
              Immediate action
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-0.5">
              Disputed Volume
            </span>
            <span className="text-lg font-bold text-slate-900 dark:text-white block truncate tabular-nums">
              {formatCurrency(stats?.totalDisputedAmount)}
            </span>
            <span className="text-[0.625rem] text-slate-400 dark:text-slate-500 block">Under arbitration</span>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-col sm:flex-row gap-2 items-center justify-between bg-white dark:bg-[#1E293B] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700/80">
          <div className="relative w-full sm:w-80">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="Search by Dispute ID, User, or Property..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-8 h-8 bg-slate-50 dark:bg-[#0F172A]/80 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-lg"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-8 bg-slate-50 dark:bg-[#0F172A]/80 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 text-xs text-slate-700 dark:text-slate-200 font-medium outline-none cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="OPEN">Open</option>
                <option value="UNDER_INVESTIGATION">Under Investigation</option>
                <option value="AWAITING_EVIDENCE">Awaiting Evidence</option>
                <option value="RESOLVED_REFUND_CUSTOMER">Refunded Customer</option>
                <option value="RESOLVED_PAYOUT_OWNER">Paid to Host</option>
                <option value="RESOLVED_SPLIT">Split Resolution</option>
                <option value="DISMISSED">Dismissed</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Priority:</span>
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="h-8 bg-slate-50 dark:bg-[#0F172A]/80 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 text-xs text-slate-700 dark:text-slate-200 font-medium outline-none cursor-pointer"
              >
                <option value="ALL">All Priorities</option>
                <option value="URGENT">Urgent</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Disputes Table */}
        <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#0F172A]/80 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-[0.6875rem] font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-2 px-3">
                    <button type="button" onClick={() => { setSortBy("createdAt"); setSortOrder(sortBy === "createdAt" && sortOrder === "desc" ? "asc" : "desc"); setPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                      Dispute ID &amp; Case {sortBy === "createdAt" ? (sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                    </button>
                  </th>
                  <th className="py-2 px-3">Raised By</th>
                  <th className="py-2 px-3">Category</th>
                  <th className="py-2 px-3">
                    <button type="button" onClick={() => { setSortBy("disputedAmount"); setSortOrder(sortBy === "disputedAmount" && sortOrder === "desc" ? "asc" : "desc"); setPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                      Claimed Amount {sortBy === "disputedAmount" ? (sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                    </button>
                  </th>
                  <th className="py-2 px-3">
                    <button type="button" onClick={() => { setSortBy("priority"); setSortOrder(sortBy === "priority" && sortOrder === "desc" ? "asc" : "desc"); setPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                      Priority {sortBy === "priority" ? (sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                    </button>
                  </th>
                  <th className="py-2 px-3">
                    <button type="button" onClick={() => { setSortBy("status"); setSortOrder(sortBy === "status" && sortOrder === "asc" ? "desc" : "asc"); setPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-slate-900 dark:hover:text-white">
                      Status {sortBy === "status" ? (sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                    </button>
                  </th>
                  <th className="py-2 px-3 text-right w-14">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-neutral-400">
                      <RefreshCw className="w-6 h-6 animate-spin text-[#1E293B] dark:text-slate-200 mx-auto mb-2" />
                      Loading dispute claims...
                    </td>
                  </tr>
                ) : disputes.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-neutral-400">
                      No dispute claims found matching your filters.
                    </td>
                  </tr>
                ) : (
                  disputes.map((dsp) => (
                    <tr key={dsp._id} className="hover:bg-neutral-50/60 dark:hover:bg-neutral-800/30 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-bold text-[#1E293B] dark:text-slate-200 text-xs">
                          {dsp.disputeId}
                        </div>
                        <div className="font-semibold text-neutral-900 dark:text-white text-sm mt-0.5 line-clamp-1">
                          {dsp.title}
                        </div>
                        <div className="text-[11px] text-neutral-400 dark:text-neutral-500">
                          {dsp.propertyName || "Property"} • Ref: {dsp.bookingId ? dsp.bookingId.toString().slice(-6) : "N/A"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-neutral-900 dark:text-neutral-100">{dsp.raisedByName}</div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 capitalize">
                          Role: {dsp.raisedBy}
                        </div>
                        <div className="text-[10px] text-neutral-400 dark:text-neutral-500">{dsp.raisedByEmail}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="capitalize font-medium text-neutral-700 dark:text-neutral-300">
                          {dsp.category?.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-black text-sm text-neutral-900 dark:text-white">
                        {formatCurrency(dsp.disputedAmount)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            dsp.priority === "URGENT"
                              ? "bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 animate-pulse"
                              : dsp.priority === "HIGH"
                              ? "bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800"
                              : "bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                          }`}
                        >
                          {dsp.priority}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            dsp.status === "OPEN"
                              ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60"
                              : dsp.status === "UNDER_INVESTIGATION" || dsp.status === "AWAITING_EVIDENCE"
                              ? "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60"
                              : dsp.status === "RESOLVED_REFUND_CUSTOMER"
                              ? "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60"
                              : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60"
                          }`}
                        >
                          {dsp.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              aria-label={`Actions for dispute ${dsp.disputeId || dsp._id}`}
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
                              {dsp.disputeId || "Dispute Actions"}
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                            <DropdownMenuItem
                              onSelect={() => openDisputeDetails(dsp)}
                              className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800"
                            >
                              <Scale className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                              <span>Review &amp; Resolve</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Disputes Pagination */}
          {pagination.total > 0 && (
            <div className="p-2.5 bg-white dark:bg-[#1E293B] border-t border-slate-200 dark:border-slate-700/80 rounded-b-xl">
              <TablePaginationBar
                page={page}
                limit={limit}
                total={pagination.total}
                totalPages={pagination.totalPages || 1}
                itemLabel="disputes"
                onPageChange={(p) => setPage(p)}
                onLimitChange={(l) => { setLimit(l); setPage(1); }}
              />
            </div>
          )}
        </div>

        {/* DISPUTE INVESTIGATION & RESOLUTION MODAL */}
        <Dialog open={detailModalOpen} onOpenChange={setDetailModalOpen}>
          <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
            <DialogHeader className="border-b border-slate-100 dark:border-slate-700/80 pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-mono font-bold text-[#1E293B] dark:text-slate-200">
                    {selectedDispute?.disputeId}
                  </span>
                  <DialogTitle className="text-lg font-bold text-neutral-900 dark:text-white mt-0.5">
                    {selectedDispute?.title}
                  </DialogTitle>
                </div>
                {selectedDispute && (
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      selectedDispute.status === "OPEN"
                        ? "bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300"
                        : selectedDispute.status === "INVESTIGATING"
                        ? "bg-blue-100 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300"
                        : selectedDispute.status === "ESCALATED"
                        ? "bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300"
                        : "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300"
                    }`}
                  >
                    {selectedDispute.status}
                  </span>
                )}
              </div>
            </DialogHeader>

            {selectedDispute && (
              <div className="space-y-5 py-2 text-xs">
                {/* Meta Overview Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-800">
                    <span className="text-[10px] uppercase font-semibold text-neutral-400 dark:text-neutral-500 block">
                      Disputed Value
                    </span>
                    <span className="text-base font-black text-[#1E293B] dark:text-white block mt-0.5">
                      {formatCurrency(selectedDispute.disputedAmount)}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-800">
                    <span className="text-[10px] uppercase font-semibold text-neutral-400 dark:text-neutral-500 block">
                      Priority Level
                    </span>
                    <span className="text-xs font-bold text-neutral-900 dark:text-white block mt-1">
                      {selectedDispute.priority}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-800">
                    <span className="text-[10px] uppercase font-semibold text-neutral-400 dark:text-neutral-500 block">
                      Raised By
                    </span>
                    <span className="text-xs font-bold text-neutral-900 dark:text-white block mt-1 capitalize truncate">
                      {selectedDispute.raisedByName} ({selectedDispute.raisedBy})
                    </span>
                    {selectedDispute.raisedByPhone && (
                      <Link
                        href={
                          buildWhatsAppInboxHref({
                            phone: selectedDispute.raisedByPhone,
                            name: selectedDispute.raisedByName || "",
                            draft: `Hi${selectedDispute.raisedByName ? ` ${selectedDispute.raisedByName}` : ""}, regarding dispute ${selectedDispute.disputeId || ""} on The Villa Camp:`,
                          }) || "/whatsapp"
                        }
                        className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                      >
                        <MessageSquare className="w-3 h-3" />
                        Chat in WhatsApp Inbox
                      </Link>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-800">
                    <span className="text-[10px] uppercase font-semibold text-neutral-400 dark:text-neutral-500 block">
                      Category
                    </span>
                    <span className="text-xs font-bold text-neutral-900 dark:text-white block mt-1 capitalize truncate">
                      {selectedDispute.category?.replace(/_/g, " ")}
                    </span>
                  </div>
                </div>

                {/* Complaint Description */}
                <div className="p-4 rounded-xl bg-neutral-50/80 dark:bg-neutral-900/50 border border-neutral-200 dark:border-neutral-800 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-neutral-500 tracking-wider block">
                      Claim Description & Details
                    </span>
                    <button
                      type="button"
                      disabled={aiBusy}
                      onClick={handleSummarizeDispute}
                      className="px-2.5 py-1 rounded-md bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {aiBusy ? "Summarizing..." : "Summarize Case (AI)"}
                    </button>
                  </div>
                  <p className="text-neutral-800 dark:text-neutral-200 text-xs leading-relaxed whitespace-pre-wrap">
                    {selectedDispute.description}
                  </p>
                </div>

                {aiSummary && (
                  <div className="p-3.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0F172A]/70 space-y-2 text-[11px]">
                    <p className="font-bold text-slate-900 dark:text-white">
                      AI Investigator Brief (Advisory — Human Decision Required)
                    </p>
                    <p><strong>Verified Booking Record:</strong> {aiSummary.verifiedBookingSummary}</p>
                    <p><strong>Reported Issue (Claim):</strong> {aiSummary.reportedIssue}</p>
                    {aiSummary.guestOrReporterAccount && (
                      <p><strong>Reporter Account:</strong> {aiSummary.guestOrReporterAccount}</p>
                    )}
                    {aiSummary.ownerOrCounterpartyAccount && (
                      <p><strong>Counterparty Account:</strong> {aiSummary.ownerOrCounterpartyAccount}</p>
                    )}
                    <p><strong>Evidence:</strong> {aiSummary.availableEvidenceSummary}</p>
                    {aiSummary.missingInformation?.length > 0 && (
                      <p><strong>Missing Info:</strong> {aiSummary.missingInformation.join("; ")}</p>
                    )}
                    {aiSummary.investigatorQuestions?.length > 0 && (
                      <div>
                        <strong>Questions for Investigator:</strong>
                        <ul className="list-disc pl-4 mt-0.5 space-y-0.5">
                          {aiSummary.investigatorQuestions.map((q, i) => (
                            <li key={i}>{q}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* Evidence Gallery if present */}
                {selectedDispute.evidence && selectedDispute.evidence.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-neutral-500 tracking-wider block">
                      Attached Evidence Gallery ({selectedDispute.evidence.length})
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {selectedDispute.evidence.map((ev, idx) => {
                        const safeEvUrl = getSafeDocumentUrl(ev?.url);
                        if (!safeEvUrl) return null;
                        return (
                          <a
                            key={idx}
                            href={safeEvUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group relative rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900 aspect-video block"
                          >
                            <img
                              src={safeEvUrl}
                              alt={ev.caption || "Evidence"}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[11px] font-semibold">
                              Inspect
                            </div>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Status Quick Updater */}
                {!["RESOLVED_REFUND_CUSTOMER", "RESOLVED_PAYOUT_OWNER", "RESOLVED_SPLIT", "DISMISSED"].includes(selectedDispute.status) && (
                    <div className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/40 flex items-center justify-between">
                      <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                        Investigation Status:
                      </span>
                      <div className="flex gap-2">
                        {["OPEN", "UNDER_INVESTIGATION", "AWAITING_EVIDENCE"].map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleStatusChange(st)}
                            disabled={updatingStatus || selectedDispute.status === st}
                            className={`px-3 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                              selectedDispute.status === st
                                ? "bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-sm"
                                : "bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:border-neutral-400"
                            }`}
                          >
                            {st.replace(/_/g, " ")}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                {/* Internal Admin Notes */}
                <div className="space-y-2">
                  <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-neutral-500 tracking-wider block">
                    Internal Operator Notes & Audit Trail
                  </span>
                  <div className="max-h-36 overflow-y-auto space-y-2 p-3 bg-neutral-50 dark:bg-neutral-900/60 rounded-xl border border-neutral-200 dark:border-neutral-800">
                    {selectedDispute.adminNotes?.length === 0 ? (
                      <p className="text-neutral-400 dark:text-neutral-500 italic">No notes added yet.</p>
                    ) : (
                      selectedDispute.adminNotes?.map((n, i) => (
                        <div key={i} className="text-neutral-700 dark:text-neutral-300 border-b border-neutral-200/60 dark:border-neutral-800/60 pb-1.5 last:border-0">
                          <p className="font-medium">{n.note}</p>
                          <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
                            {n.addedBy || n.authorName || "Administrator"} •{" "}
                            {n.timestamp || n.createdAt
                              ? new Date(n.timestamp || n.createdAt).toLocaleString("en-IN")
                              : "-"}
                          </span>
                        </div>
                      ))
                    )}
                  </div>

                  <form onSubmit={handleAddNote} className="flex gap-2">
                    <Input
                      placeholder="Add an internal note or investigator observation..."
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white text-xs"
                    />
                    <Button
                      type="submit"
                      disabled={addingNote || !newNote.trim()}
                      className="bg-neutral-900 dark:bg-neutral-800 hover:bg-neutral-800 dark:hover:bg-neutral-700 text-white text-xs font-semibold px-4"
                    >
                      {addingNote ? "Adding..." : "Add Note"}
                    </Button>
                  </form>
                </div>

                {/* 1-Click Resolution Form */}
                {!["RESOLVED_REFUND_CUSTOMER", "RESOLVED_PAYOUT_OWNER", "RESOLVED_SPLIT", "DISMISSED"].includes(selectedDispute.status) ? (
                  <form
                    onSubmit={handleResolveDispute}
                    className="p-4 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-800/50 space-y-3"
                  >
                    <div className="flex items-center gap-2">
                      <Scale className="w-4 h-4 text-[#1E293B] dark:text-slate-200" />
                      <span className="font-bold text-slate-900 dark:text-white text-sm">
                        Execute 1-Click Resolution
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { id: "RESOLVED_REFUND_CUSTOMER", label: "Full Refund Guest" },
                        { id: "RESOLVED_PAYOUT_OWNER", label: "Disburse to Host" },
                        { id: "RESOLVED_SPLIT", label: "Split Settlement" },
                        { id: "DISMISSED", label: "Dismiss Claim" },
                      ].map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => {
                            setResolutionAction(act.id);
                            if (act.id === "RESOLVED_REFUND_CUSTOMER") {
                              setAmountRefunded(selectedDispute.disputedAmount.toString());
                              setAmountPaidToOwner("0");
                            } else if (act.id === "RESOLVED_PAYOUT_OWNER") {
                              setAmountRefunded("0");
                              setAmountPaidToOwner(selectedDispute.disputedAmount.toString());
                            } else if (act.id === "DISMISSED") {
                              setAmountRefunded("0");
                              setAmountPaidToOwner("0");
                            }
                          }}
                          className={`p-2.5 rounded-xl font-bold text-center text-xs transition-all cursor-pointer ${
                            resolutionAction === act.id
                              ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white shadow-sm"
                              : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400"
                          }`}
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>

                    {resolutionAction === "RESOLVED_SPLIT" && (
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                            Refund to Guest (₹)
                          </label>
                          <Input
                            type="number"
                            value={amountRefunded}
                            onChange={(e) => setAmountRefunded(e.target.value)}
                            placeholder="Amount"
                            className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white"
                            required
                          />
                        </div>
                        <div>
                          <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                            Disburse to Host (₹)
                          </label>
                          <Input
                            type="number"
                            value={amountPaidToOwner}
                            onChange={(e) => setAmountPaidToOwner(e.target.value)}
                            placeholder="Amount"
                            className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white"
                            required
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                        Arbitration Ruling & Summary (Visible to Parties)
                      </label>
                      <Textarea
                        value={resolutionSummary}
                        onChange={(e) => setResolutionSummary(e.target.value)}
                        placeholder="Detail the basis for this resolution decision..."
                        className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white text-xs min-h-[60px]"
                        required
                      />
                    </div>

                    <Button
                      type="submit"
                      disabled={resolving}
                      className="w-full bg-[#1E293B] hover:bg-[#0F172A] dark:bg-[#334155] dark:hover:bg-slate-600 text-white font-bold h-10 shadow-sm"
                    >
                      {resolving ? "Executing Ruling..." : `Confirm Settlement Ruling [${resolutionAction}]`}
                    </Button>
                  </form>
                ) : (
                  <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-1">
                    <span className="font-bold text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      Resolution Applied: {selectedDispute.resolution?.action}
                    </span>
                    <p className="text-emerald-700 dark:text-emerald-400 text-xs">
                      {selectedDispute.resolution?.summary}
                    </p>
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-500 font-mono mt-1">
                      Refunded: {formatCurrency(selectedDispute.resolution?.amountRefunded)} | Host
                      Paid: {formatCurrency(selectedDispute.resolution?.amountPaidToOwner)}
                    </div>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* CREATE DISPUTE MODAL */}
        <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
          <DialogContent className="sm:max-w-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#1E293B] dark:text-slate-200" />
                Log Dispute / Platform Incident
              </DialogTitle>
            </DialogHeader>

            <form onSubmit={handleCreateDispute} className="space-y-3.5 py-2 text-xs">
              <div>
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Booking ID / MongoDB ObjectId *
                </label>
                <Input
                  value={newDisputeForm.bookingId}
                  onChange={(e) =>
                    setNewDisputeForm({ ...newDisputeForm, bookingId: e.target.value })
                  }
                  placeholder="Paste Booking ObjectId"
                  className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                    Raised By Role
                  </label>
                  <select
                    value={newDisputeForm.raisedBy}
                    onChange={(e) =>
                      setNewDisputeForm({ ...newDisputeForm, raisedBy: e.target.value })
                    }
                    className="w-full bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white rounded-xl px-3 py-2 text-xs outline-none"
                  >
                    <option value="customer">Customer / Guest</option>
                    <option value="owner">Host / Property Owner</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">Priority</label>
                  <select
                    value={newDisputeForm.priority}
                    onChange={(e) =>
                      setNewDisputeForm({ ...newDisputeForm, priority: e.target.value })
                    }
                    className="w-full bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white rounded-xl px-3 py-2 text-xs outline-none"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                    Complainant Name *
                  </label>
                  <Input
                    value={newDisputeForm.raisedByName}
                    onChange={(e) =>
                      setNewDisputeForm({ ...newDisputeForm, raisedByName: e.target.value })
                    }
                    placeholder="Full name"
                    className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white"
                    required
                  />
                </div>
                <div>
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                    Complainant Email *
                  </label>
                  <Input
                    type="email"
                    value={newDisputeForm.raisedByEmail}
                    onChange={(e) =>
                      setNewDisputeForm({ ...newDisputeForm, raisedByEmail: e.target.value })
                    }
                    placeholder="Email address"
                    className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">Category</label>
                  <select
                    value={newDisputeForm.category}
                    onChange={(e) =>
                      setNewDisputeForm({ ...newDisputeForm, category: e.target.value })
                    }
                    className="w-full bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white rounded-xl px-3 py-2 text-xs outline-none"
                  >
                    <option value="cleanliness">Cleanliness</option>
                    <option value="amenities_missing">Amenities Missing</option>
                    <option value="cancellation_refund">Cancellation / Refund</option>
                    <option value="property_damage">Property Damage</option>
                    <option value="host_unreachable">Host Unreachable</option>
                    <option value="guest_misconduct">Guest Misconduct</option>
                    <option value="billing_issue">Billing Issue</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                    Disputed Amount (₹)
                  </label>
                  <Input
                    type="number"
                    value={newDisputeForm.disputedAmount}
                    onChange={(e) =>
                      setNewDisputeForm({ ...newDisputeForm, disputedAmount: e.target.value })
                    }
                    placeholder="Amount in INR"
                    className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">Issue Title *</label>
                <Input
                  value={newDisputeForm.title}
                  onChange={(e) =>
                    setNewDisputeForm({ ...newDisputeForm, title: e.target.value })
                  }
                  placeholder="e.g. Swimming pool uncleaned on arrival"
                  className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Incident Description *
                </label>
                <Textarea
                  value={newDisputeForm.description}
                  onChange={(e) =>
                    setNewDisputeForm({ ...newDisputeForm, description: e.target.value })
                  }
                  placeholder="Provide complete breakdown of the situation..."
                  rows={3}
                  className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white"
                  required
                />
              </div>

              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateModalOpen(false)}
                  disabled={creating}
                  className="border-neutral-200 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={creating}
                  className="bg-[#1E293B] hover:bg-[#0F172A] dark:bg-[#334155] dark:hover:bg-slate-600 text-white font-bold"
                >
                  {creating ? "Submitting..." : "Log Dispute"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </ScrollArea>
  );
}
