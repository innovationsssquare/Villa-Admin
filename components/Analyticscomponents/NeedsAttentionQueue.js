"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  CalendarX2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  History,
  LifeBuoy,
  Loader2,
  PhoneCall,
  RefreshCw,
  RotateCcw,
  Scale,
  UserCheck,
  WalletCards,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast-provider";
import {
  updateHostInquiryStatus,
  getAdminStaffList,
} from "@/lib/API/HostInquiry/HostInquiry";
import { updateSupportTicketStatus } from "@/lib/API/Support/AdminSupport";
import { addAdminNote } from "@/lib/API/Dispute/Dispute";
import {
  buildOperationsQueue,
  filterOperationsQueue,
  DEFAULT_SLA_CONFIG,
  PRIORITY_LABELS,
} from "@/lib/operationsQueue";

const TASK_META = {
  host_inquiry: { label: "Host Inquiries", icon: PhoneCall, href: "/host-inquiries" },
  property_approval: { label: "Property Approvals", icon: Building2, href: "/manage-property" },
  owner_verification: { label: "Owner Verification", icon: UserCheck, href: "/property-owner" },
  cancellation_request: { label: "Cancellations", icon: CalendarX2, href: "/booking" },
  dispute: { label: "Disputes", icon: Scale, href: "/disputes" },
  support_ticket: { label: "Overdue / Support", icon: LifeBuoy, href: "/support" },
  payout_review: { label: "Payout Reviews", icon: WalletCards, href: "/payouts" },
};

const PRIORITY_BADGE = {
  critical:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70",
  high:
    "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70",
  medium:
    "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/70",
  normal:
    "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

function toDateInputValue(dateVal) {
  if (!dateVal) return "";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function renderRawDetails(item) {
  const r = item?.raw;
  if (!r || typeof r !== "object") return [];
  const rows = [];
  if (r.phone) rows.push(["Phone", r.phone]);
  if (r.location) {
    rows.push([
      "Location",
      typeof r.location === "string" ? r.location : r.location?.area || r.location?.city || "",
    ]);
  }
  if (r.propertyType) rows.push(["Property Type", r.propertyType]);
  if (r.propertyName) rows.push(["Property", r.propertyName]);
  if (r.customerDetails?.email) rows.push(["Guest Email", r.customerDetails.email]);
  if (r.guestDetails?.email) rows.push(["Email", r.guestDetails.email]);
  if (r.raisedByName) rows.push(["Raised By", r.raisedByName]);
  if (r.disputedAmount) rows.push(["Disputed Amount", `₹${Number(r.disputedAmount).toLocaleString("en-IN")}`]);
  if (r.netPayout) rows.push(["Net Payout", `₹${Number(r.netPayout).toLocaleString("en-IN")}`]);
  if (r.pricing?.totalAmount) rows.push(["Booking Total", `₹${Number(r.pricing.totalAmount).toLocaleString("en-IN")}`]);
  if (r.cancellation?.reason) rows.push(["Cancel Reason", r.cancellation.reason]);
  if (r.overallStatus) rows.push(["Verification Stage", String(r.overallStatus).replace(/_/g, " ")]);
  if (r.payoutStatus) rows.push(["Payout Status", r.payoutStatus]);
  if (r.status) rows.push(["Status", String(r.status).replace(/_/g, " ")]);
  if (r.source) rows.push(["Channel", r.source === "owner_app" ? "Host App" : "Website"]);
  return rows.filter(([, v]) => Boolean(v));
}

export default function NeedsAttentionQueue({
  sources,
  authoritativeCounts = null,
  loading = false,
  error = null,
  failedSources = [],
  onRetry = null,
  onTaskUpdated = null,
}) {
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [taskTypeFilter, setTaskTypeFilter] = useState("all");
  const [assignmentFilter, setAssignmentFilter] = useState("all");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [reviewItem, setReviewItem] = useState(null);

  // Lazy staff directory for host inquiry assignment
  const [staffList, setStaffList] = useState([]);
  const staffLoadedRef = useRef(false);

  // In-place modal workflow state
  const [inqStatus, setInqStatus] = useState("new");
  const [inqAssignedTo, setInqAssignedTo] = useState("unassigned");
  const [inqFollowUpDate, setInqFollowUpDate] = useState("");
  const [inqNotes, setInqNotes] = useState("");
  const [ticketStatus, setTicketStatus] = useState("open");
  const [ticketNote, setTicketNote] = useState("");
  const [disputeNote, setDisputeNote] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [conflictLatest, setConflictLatest] = useState(null);
  const actionBusyRef = useRef(false);

  const { addToast } = useToast();

  const ensureStaffList = () => {
    if (staffLoadedRef.current) return;
    staffLoadedRef.current = true;
    getAdminStaffList()
      .then((list) => setStaffList(Array.isArray(list) ? list : []))
      .catch(() => {
        staffLoadedRef.current = false;
      });
  };

  const openReviewModal = (item) => {
    setReviewItem(item);
    setActionError(null);
    setConflictLatest(null);
    if (item.taskType === "host_inquiry") {
      ensureStaffList();
      const r = item.raw || {};
      const assignedId =
        r.assignedTo?._id || (typeof r.assignedTo === "string" ? r.assignedTo : "");
      setInqStatus(r.status || "new");
      setInqAssignedTo(assignedId || "unassigned");
      setInqFollowUpDate(toDateInputValue(r.followUpDate));
      setInqNotes(r.adminNotes || "");
    } else if (item.taskType === "support_ticket") {
      setTicketStatus(item.raw?.status || "open");
      setTicketNote(item.raw?.resolutionNotes || "");
    } else if (item.taskType === "dispute") {
      setDisputeNote("");
    }
  };

  const handleSaveInquiry = async () => {
    const id = reviewItem?.raw?._id;
    if (!id || actionBusyRef.current) return;
    actionBusyRef.current = true;
    setActionBusy(true);
    setActionError(null);
    setConflictLatest(null);
    try {
      const res = await updateHostInquiryStatus(id, {
        status: inqStatus,
        assignedTo: inqAssignedTo === "unassigned" ? null : inqAssignedTo,
        followUpDate: inqFollowUpDate || null,
        adminNotes: inqNotes.trim(),
        expectedUpdatedAt: reviewItem.raw?.updatedAt,
      });
      if (res?.success) {
        addToast({
          title: "Inquiry Updated",
          description: "Lead status, assignment, follow-up & notes saved.",
          variant: "success",
        });
        setReviewItem(null);
        onTaskUpdated?.();
      }
    } catch (err) {
      if (err?.status === 409 || err?.code === "CONCURRENT_UPDATE") {
        setConflictLatest(err.latest || null);
        setActionError("Updated by another admin. Your draft is preserved — reload latest first.");
      } else {
        setActionError(err.message || "Failed to save inquiry. Your draft is preserved.");
      }
    } finally {
      actionBusyRef.current = false;
      setActionBusy(false);
    }
  };

  const handleUpdateTicket = async () => {
    const id = reviewItem?.raw?._id;
    if (!id || actionBusyRef.current) return;
    actionBusyRef.current = true;
    setActionBusy(true);
    setActionError(null);
    try {
      const res = await updateSupportTicketStatus(id, {
        status: ticketStatus,
        resolutionNotes: ticketNote.trim() || undefined,
      });
      if (res?.status === "success" || res?.success) {
        addToast({
          title: "Ticket Updated",
          description: `Moved to ${ticketStatus.replace(/_/g, " ")}.`,
          variant: "success",
        });
        setReviewItem(null);
        onTaskUpdated?.();
      } else {
        setActionError(res?.message || "Could not update support ticket.");
      }
    } catch (err) {
      setActionError(err.message || "Could not update support ticket.");
    } finally {
      actionBusyRef.current = false;
      setActionBusy(false);
    }
  };

  const handleAddDisputeInternalNote = async () => {
    const id = reviewItem?.raw?._id;
    if (!id || !disputeNote.trim() || actionBusyRef.current) return;
    actionBusyRef.current = true;
    setActionBusy(true);
    setActionError(null);
    try {
      const res = await addAdminNote(id, {
        note: disputeNote.trim(),
        isInternal: true,
      });
      if (res?.success) {
        addToast({
          title: "Note Added",
          description: "Internal dispute note saved.",
          variant: "success",
        });
        setDisputeNote("");
        setReviewItem(null);
        onTaskUpdated?.();
      } else {
        setActionError(res?.message || "Failed to add dispute note.");
      }
    } catch (err) {
      setActionError(err.message || "Failed to add dispute note.");
    } finally {
      actionBusyRef.current = false;
      setActionBusy(false);
    }
  };

  const allItems = useMemo(
    () =>
      buildOperationsQueue({
        inquiries: sources?.inquiries || [],
        pendingProperties: sources?.pendingProperties || [],
        verifications: sources?.verifications || [],
        cancellations: sources?.cancellations || [],
        disputes: sources?.disputes || [],
        tickets: sources?.tickets || [],
        payoutReviews: sources?.payoutReviews || [],
        pendingHosts: sources?.pendingHosts || [],
        slaConfig: DEFAULT_SLA_CONFIG,
      }),
    [sources]
  );

  const filteredItems = useMemo(
    () =>
      filterOperationsQueue(allItems, {
        priority: priorityFilter,
        taskType: taskTypeFilter,
        assignment: assignmentFilter,
        overdueOnly,
      }),
    [allItems, priorityFilter, taskTypeFilter, assignmentFilter, overdueOnly]
  );

  const totalAuthoritativeOpen = useMemo(() => {
    if (!authoritativeCounts) return allItems.length;
    return (
      Number(authoritativeCounts.hostInquiries || 0) +
      Number(authoritativeCounts.propertyApprovals || 0) +
      Number(authoritativeCounts.ownerVerifications || 0) +
      Number(authoritativeCounts.cancellationRequests || 0) +
      Number(authoritativeCounts.openDisputes || 0) +
      Number(authoritativeCounts.openTickets || 0) +
      Number(authoritativeCounts.payoutReviews || 0)
    );
  }, [authoritativeCounts, allItems.length]);

  const criticalCount = allItems.filter((i) => i.priority === "critical").length;
  const overdueCount = allItems.filter((i) => i.isOverdue).length;
  const visibleItems = showAll ? filteredItems : filteredItems.slice(0, 8);

  const countForType = (typeKey) => {
    if (authoritativeCounts) {
      if (typeKey === "host_inquiry") return authoritativeCounts.hostInquiries;
      if (typeKey === "property_approval") return authoritativeCounts.propertyApprovals;
      if (typeKey === "owner_verification") return authoritativeCounts.ownerVerifications;
      if (typeKey === "cancellation_request") return authoritativeCounts.cancellationRequests;
      if (typeKey === "dispute") return authoritativeCounts.openDisputes;
      if (typeKey === "support_ticket") return authoritativeCounts.openTickets;
      if (typeKey === "payout_review") return authoritativeCounts.payoutReviews;
    }
    return allItems.filter((i) => i.taskType === typeKey).length;
  };

  return (
    <section className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs p-3 sm:p-3.5 space-y-2.5">
      {/* Header & Summary */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-700/80">
        <div className="flex items-start gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 border border-slate-200/70 dark:border-slate-700/70 text-[#1E293B] dark:text-slate-200 shrink-0 mt-0.5">
            <AlertTriangle className={`w-3.5 h-3.5 ${criticalCount > 0 ? "text-rose-600 dark:text-rose-400" : ""}`} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                Needs Attention
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[0.6875rem] font-semibold bg-slate-100 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 tabular-nums">
                {totalAuthoritativeOpen} open
              </span>
              {criticalCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[0.6875rem] font-semibold bg-rose-600 text-white tabular-nums">
                  {criticalCount} Critical
                </span>
              )}
              {overdueCount > 0 && (
                <button
                  type="button"
                  onClick={() => setOverdueOnly((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.6875rem] font-semibold border cursor-pointer tabular-nums transition-colors ${
                    overdueOnly
                      ? "bg-amber-600 text-white border-amber-600"
                      : "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70"
                  }`}
                >
                  <Flame className="w-3 h-3" />
                  {overdueCount} Overdue
                </button>
              )}
              {(failedSources.length > 0 || error) && (
                <button
                  type="button"
                  onClick={() => onRetry?.()}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.6875rem] font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 cursor-pointer"
                >
                  <RefreshCw className="w-2.5 h-2.5" />
                  {failedSources.length > 0 ? `Partial (${failedSources.join(", ")}) · Retry` : "Retry"}
                </button>
              )}
            </div>
            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
              Authoritative totals across inquiries, approvals, KYC, cancellations, disputes, support &amp; payout reviews
            </p>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/80 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="all">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="normal">Normal</option>
          </select>

          <select
            aria-label="Filter by assignment"
            value={assignmentFilter}
            onChange={(e) => setAssignmentFilter(e.target.value)}
            className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/80 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="all">All Assignments</option>
            <option value="assigned">Assigned</option>
            <option value="unassigned">Unassigned</option>
          </select>

          <select
            aria-label="Filter by task type"
            value={taskTypeFilter}
            onChange={(e) => setTaskTypeFilter(e.target.value)}
            className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/80 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="all">All Task Types</option>
            {Object.entries(TASK_META).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label} ({countForType(key)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Category Count Chips (Quick Filter) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        {Object.entries(TASK_META).map(([key, meta]) => {
          const count = countForType(key);
          const active = taskTypeFilter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTaskTypeFilter(active ? "all" : key)}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[0.6875rem] font-semibold whitespace-nowrap cursor-pointer transition-colors tabular-nums ${
                active
                  ? "bg-[#1E293B] text-white border-[#1E293B] dark:bg-[#334155] dark:border-slate-500"
                  : count > 0
                  ? "bg-slate-50 dark:bg-[#0F172A]/70 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-400"
                  : "bg-slate-50/50 dark:bg-[#0F172A]/30 text-slate-400 dark:text-slate-500 border-slate-200/70 dark:border-slate-800"
              }`}
            >
              <span>{meta.label}</span>
              <span
                className={`px-1 rounded text-[0.625rem] ${
                  active ? "bg-white/20 text-white" : "bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Loading / Error / Empty / Queue Rows */}
      {loading && allItems.length === 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-16 rounded-lg bg-slate-100 dark:bg-[#0F172A]/60 animate-pulse border border-slate-200/70 dark:border-slate-800"
            />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="py-5 text-center rounded-lg bg-slate-50/70 dark:bg-[#0F172A]/40 border border-dashed border-slate-200 dark:border-slate-700/80">
          <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto mb-1" />
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            {allItems.length === 0
              ? "All clear — no pending operational tasks require action right now."
              : "No tasks match the selected filters."}
          </p>
          {allItems.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setPriorityFilter("all");
                setTaskTypeFilter("all");
                setAssignmentFilter("all");
                setOverdueOnly(false);
              }}
              className="mt-1.5 text-xs font-semibold text-[#1E293B] dark:text-slate-200 underline cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            {visibleItems.map((item) => {
              const meta = TASK_META[item.taskType] || { label: item.taskLabel, icon: AlertTriangle };
              const Icon = meta.icon;
              return (
                <div
                  key={item.id}
                  className={`p-2.5 rounded-lg border transition-colors flex items-start justify-between gap-2.5 ${
                    item.isOverdue
                      ? "border-rose-200/90 dark:border-rose-900/70 bg-rose-50/30 dark:bg-rose-950/15"
                      : "border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0F172A]/60"
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div className="p-1.5 rounded-md bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-[#1E293B] dark:text-slate-200 shrink-0 mt-0.5">
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[0.625rem] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {item.taskLabel}
                        </span>
                        <span
                          className={`px-1.5 py-0.2 rounded text-[0.625rem] font-semibold border ${PRIORITY_BADGE[item.priority] || PRIORITY_BADGE.normal}`}
                        >
                          {PRIORITY_LABELS[item.priority] || "Normal"}
                        </span>
                        {item.isOverdue && (
                          <span className="px-1.5 py-0.2 rounded text-[0.625rem] font-bold bg-rose-600 text-white">
                            Overdue
                          </span>
                        )}
                        <span className="inline-flex items-center gap-0.5 text-[0.625rem] text-slate-500 dark:text-slate-400 tabular-nums">
                          <Clock className="w-2.5 h-2.5" />
                          {item.ageLabel}
                        </span>
                        {item.assignedTo && (
                          <span className="px-1.5 py-0.2 rounded text-[0.625rem] bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {item.assignedTo}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {item.recordRef}
                      </p>
                      <p className="text-[0.6875rem] text-slate-600 dark:text-slate-400 truncate">
                        {item.reason}
                      </p>
                      <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 truncate">
                        Next: <span className="font-medium text-slate-700 dark:text-slate-300">{item.nextAction}</span>
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 flex flex-col items-end justify-center gap-1.5 self-center">
                    <button
                      type="button"
                      onClick={() => openReviewModal(item)}
                      className="px-2.5 py-1 rounded-md bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Review
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredItems.length > 8 && (
            <div className="pt-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                Showing {visibleItems.length} of {filteredItems.length} queued items
                {totalAuthoritativeOpen > allItems.length ? ` (${totalAuthoritativeOpen} total open)` : ""}
              </span>
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="font-semibold text-[#1E293B] dark:text-slate-200 hover:underline cursor-pointer"
              >
                {showAll ? "Show top 8" : `Show all ${filteredItems.length}`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Contextual Review Modal (Centered Dialog — NOT Sheet) */}
      <Dialog
        open={Boolean(reviewItem)}
        onOpenChange={(open) => {
          if (!open) {
            setReviewItem(null);
            setActionError(null);
            setConflictLatest(null);
          }
        }}
      >
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-lg max-h-[85vh] overflow-y-auto bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-slate-100">
          {reviewItem && (
            <>
              <DialogHeader className="border-b border-slate-200 dark:border-slate-700/80 pb-3 text-left">
                <div className="flex items-center gap-1.5 flex-wrap mb-1 pr-6">
                  <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {reviewItem.taskLabel}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[0.625rem] font-semibold border ${PRIORITY_BADGE[reviewItem.priority] || PRIORITY_BADGE.normal}`}
                  >
                    {PRIORITY_LABELS[reviewItem.priority] || "Normal"}
                  </span>
                  {reviewItem.isOverdue && (
                    <span className="px-1.5 py-0.5 rounded text-[0.625rem] font-bold bg-rose-600 text-white">
                      Overdue (SLA {reviewItem.deadlineHours}h)
                    </span>
                  )}
                </div>
                <DialogTitle className="text-base font-bold text-slate-900 dark:text-white">
                  {reviewItem.recordRef}
                </DialogTitle>
              </DialogHeader>

              <div className="pt-2 space-y-3 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F172A]/70 border border-slate-200 dark:border-slate-700 space-y-1">
                  <p className="font-semibold text-slate-700 dark:text-slate-300">Why it needs attention</p>
                  <p className="text-slate-600 dark:text-slate-400">{reviewItem.reason}</p>
                </div>

                {renderRawDetails(reviewItem).length > 0 && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800">
                    {renderRawDetails(reviewItem).map(([label, val]) => (
                      <div key={label} className="px-3 py-1.5 flex items-center justify-between gap-3">
                        <span className="text-slate-500 dark:text-slate-400">{label}</span>
                        <span className="font-semibold text-slate-900 dark:text-white text-right truncate max-w-[60%]">
                          {val}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {actionError && (
                  <div className="p-2.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 space-y-1.5">
                    <div className="flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{actionError}</span>
                    </div>
                    {conflictLatest && (
                      <button
                        type="button"
                        onClick={() => {
                          openReviewModal({ ...reviewItem, raw: conflictLatest });
                          onTaskUpdated?.();
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reload Latest
                      </button>
                    )}
                  </div>
                )}

                {/* In-Place Workflow: Host Inquiry */}
                {reviewItem.taskType === "host_inquiry" && (
                  <div className="p-3 rounded-lg bg-slate-50/90 dark:bg-[#0F172A]/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                    <p className="font-bold text-slate-800 dark:text-slate-200">Quick Lead Action</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-slate-500">Status</label>
                        <select
                          value={inqStatus}
                          onChange={(e) => setInqStatus(e.target.value)}
                          className="w-full h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-xs"
                        >
                          <option value="new">New Lead</option>
                          <option value="contacted">Contacted</option>
                          <option value="in_discussion">In Discussion</option>
                          <option value="onboarded">Onboarded</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-slate-500">Assigned Admin</label>
                        <select
                          value={inqAssignedTo}
                          onChange={(e) => setInqAssignedTo(e.target.value)}
                          className="w-full h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-xs"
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
                      <label className="text-[11px] font-semibold text-slate-500">Follow-up Date</label>
                      <input
                        type="date"
                        value={inqFollowUpDate}
                        onChange={(e) => setInqFollowUpDate(e.target.value)}
                        className="w-full h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-500">Internal Note</label>
                      <Textarea
                        rows={3}
                        value={inqNotes}
                        onChange={(e) => setInqNotes(e.target.value)}
                        placeholder="Add call or onboarding note..."
                        className="text-xs bg-white dark:bg-[#1E293B] border-slate-200 dark:border-slate-700"
                      />
                    </div>
                    {Array.isArray(reviewItem.raw?.statusHistory) &&
                      reviewItem.raw.statusHistory.length > 0 && (
                        <div className="pt-1 space-y-1">
                          <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                            <History className="w-3 h-3" />
                            <span>Recent History</span>
                          </div>
                          {reviewItem.raw.statusHistory.slice(-3).reverse().map((h, i) => (
                            <div
                              key={`${h.changedAt || i}-${i}`}
                              className="text-[10px] text-slate-500 dark:text-slate-400"
                            >
                              <strong className="capitalize">{String(h.status || "").replace(/_/g, " ")}</strong>{" "}
                              by {h.changedByName || "Admin"}
                              {h.note ? ` — ${h.note}` : ""}
                            </div>
                          ))}
                        </div>
                      )}
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleSaveInquiry}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {actionBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Save Inquiry Update
                    </button>
                  </div>
                )}

                {/* In-Place Workflow: Support Ticket */}
                {reviewItem.taskType === "support_ticket" && (
                  <div className="p-3 rounded-lg bg-slate-50/90 dark:bg-[#0F172A]/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                    <p className="font-bold text-slate-800 dark:text-slate-200">Quick Ticket Update</p>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-500">Status</label>
                      <select
                        value={ticketStatus}
                        onChange={(e) => setTicketStatus(e.target.value)}
                        className="w-full h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-xs"
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-500">Resolution Note</label>
                      <Textarea
                        rows={3}
                        value={ticketNote}
                        onChange={(e) => setTicketNote(e.target.value)}
                        placeholder="Document action taken..."
                        className="text-xs bg-white dark:bg-[#1E293B] border-slate-200 dark:border-slate-700"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleUpdateTicket}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {actionBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Update Ticket
                    </button>
                  </div>
                )}

                {/* In-Place Workflow: Dispute Internal Note (financial resolution stays manual) */}
                {reviewItem.taskType === "dispute" && (
                  <div className="p-3 rounded-lg bg-slate-50/90 dark:bg-[#0F172A]/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                    <p className="font-bold text-slate-800 dark:text-slate-200">Add Internal Dispute Note</p>
                    <Textarea
                      rows={3}
                      value={disputeNote}
                      onChange={(e) => setDisputeNote(e.target.value)}
                      placeholder="Log investigation notes (refunds/payouts stay manual in Disputes)..."
                      className="text-xs bg-white dark:bg-[#1E293B] border-slate-200 dark:border-slate-700"
                    />
                    <button
                      type="button"
                      disabled={actionBusy || !disputeNote.trim()}
                      onClick={handleAddDisputeInternalNote}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {actionBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Save Internal Note
                    </button>
                  </div>
                )}

                <div className="pt-1 flex items-center gap-2">
                  <Link
                    href={reviewItem.href}
                    onClick={() => setReviewItem(null)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A]/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-white font-semibold transition-colors"
                  >
                    <span>Open Full Queue</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setReviewItem(null)}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                <p className="text-[0.6875rem] text-slate-400 text-center">
                  All financial approvals, refunds &amp; payout releases remain strictly manual inside the dedicated queue.
                </p>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
