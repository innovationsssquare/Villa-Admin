"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  WalletCards,
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
  RefreshCw,
  Send,
  Building,
  Receipt,
  FileText,
  BadgeCheck,
  ShieldAlert,
  ExternalLink,
  Link as LinkIcon,
  ChevronLeft,
  ChevronRight,
  X,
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
  getAdminPendingHosts,
  adminExecutePayout,
  getAdminPayoutLedger,
  triggerAutoSettlement,
  getAdminRazorpayXBalance,
  adminCreatePayoutLink,
  getAdminEarningsTotal,
  getAdminTaxExport,
} from "@/lib/API/Payout/AdminPayout";
import { escapeCsvCell } from "@/lib/urlUtils";
import { Download } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast-provider";
import { toast } from "sonner";

export default function HostPayoutsPage() {
  const [activeTab, setActiveTab] = useState("hosts"); // "hosts" | "ledger"
  const [loading, setLoading] = useState(true);
  const [hosts, setHosts] = useState([]);
  const [stats, setStats] = useState(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [hostPage, setHostPage] = useState(1);
  const [hostLimit, setHostLimit] = useState(20);
  const [hostSortBy, setHostSortBy] = useState("createdAt");
  const [hostSortOrder, setHostSortOrder] = useState("desc");
  const [hostPagination, setHostPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });

  // RazorpayX Live Balance state
  const [razorpayBalance, setRazorpayBalance] = useState(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [statutoryLiab, setStatutoryLiab] = useState(null);
  const [exportMonth, setExportMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [exportingCsv, setExportingCsv] = useState(false);

  // Auto settlement state
  const [settling, setSettling] = useState(false);

  // Ledger state
  const [ledger, setLedger] = useState([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [debouncedLedgerSearch, setDebouncedLedgerSearch] = useState("");
  const [ledgerStatusFilter, setLedgerStatusFilter] = useState("all");
  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerLimit, setLedgerLimit] = useState(20);
  const [ledgerSortBy, setLedgerSortBy] = useState("createdAt");
  const [ledgerSortOrder, setLedgerSortOrder] = useState("desc");
  const [ledgerPagination, setLedgerPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });

  // Initialize filter/search from URL query params (e.g. ?filter=ready or ?search=BK-...)
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const sp = new URLSearchParams(window.location.search);
        const f = sp.get("filter");
        const q = sp.get("search");
        if (f && ["all", "ready", "unverified", "dispute_held", "settled"].includes(f)) {
          setStatusFilter(f);
        }
        if (q) {
          setLedgerSearch(q);
          setDebouncedLedgerSearch(q.trim());
          setActiveTab("ledger");
        }
      } catch {}
    });
    return () => {
      active = false;
    };
  }, []);

  // Debounce search inputs by 400ms to avoid firing requests on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedLedgerSearch(ledgerSearch), 400);
    return () => clearTimeout(timer);
  }, [ledgerSearch]);

  // Payout Execution Modal state
  const [selectedHost, setSelectedHost] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [disbursementType, setDisbursementType] = useState("direct"); // "direct" | "link"
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutMode, setPayoutMode] = useState("IMPS");
  const [narration, setNarration] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [allowEarlyPendingPayout, setAllowEarlyPendingPayout] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const settlingRef = useRef(false);
  const submittingRef = useRef(false);

  const { addToast } = useToast();

  const loadBalanceData = async () => {
    try {
      setBalanceLoading(true);
      const [res, earnRes] = await Promise.allSettled([
        getAdminRazorpayXBalance(),
        getAdminEarningsTotal(),
      ]);
      if (res.status === "fulfilled" && res.value?.success && typeof res.value.balance === "number") {
        setRazorpayBalance(res.value.balance);
      } else {
        setRazorpayBalance(null);
      }
      if (earnRes.status === "fulfilled" && earnRes.value?.success && earnRes.value.statutoryLiabilities) {
        setStatutoryLiab(earnRes.value.statutoryLiabilities);
      }
    } catch (err) {
      console.warn("Failed to load RazorpayX balance:", err);
      setRazorpayBalance(null);
    } finally {
      setBalanceLoading(false);
    }
  };

  const handleExportCaCsv = async () => {
    if (exportingCsv) return;
    setExportingCsv(true);
    try {
      const res = await getAdminTaxExport({ month: exportMonth, type: "all" });
      if (!res?.success || !Array.isArray(res.data)) {
        addToast({
          title: "Export Failed",
          description: res?.message || "Could not load monthly CA tax register.",
          variant: "destructive",
        });
        return;
      }
      if (res.data.length === 0) {
        addToast({
          title: "No Records",
          description: `No non-cancelled payouts found for ${exportMonth}.`,
        });
        return;
      }
      const headers = [
        "Booking Ref", "Check-Out", "Host Name", "Tax Profile", "Tax Regime", "Entity Type",
        "GSTIN", "PAN (Masked)", "Supply Type", "Taxable Stay Value", "Accomm GST %",
        "GST Withheld (Sec 9(5))", "GST Passed to Host (Sec 52)", "CGST", "SGST", "IGST",
        "Commission", "Commission GST 18%", "TCS 0.5% (Sec 52)", "TDS %", "TDS Amount",
        "TDS Reason", "FY Threshold Crossed", "PG Fee", "Net Payout", "Total Remittable", "Status",
      ];
      const csvLines = [
        headers.map(escapeCsvCell).join(","),
        ...res.data.map((r) =>
          [
            r.bookingReference, r.checkOut, r.hostName, r.hostTaxProfile, r.taxRegime, r.entityType,
            r.gstin, r.panMasked, r.supplyType, r.taxableStayValue, r.accommGstRate,
            r.accommGstWithheldSec95, r.accommGstPassedToHostSec52, r.accommCgst, r.accommSgst, r.accommIgst,
            r.commissionAmount, r.commissionGst18, r.tcsSec52Amount, r.tdsRate, r.tdsAmount,
            r.tdsReason, r.fyThresholdCrossed ? "YES" : "NO", r.pgFeeAmount, r.netPayout,
            r.totalStatutoryRemittable, r.payoutStatus,
          ].map(escapeCsvCell).join(",")
        ),
      ];
      const blob = new Blob([csvLines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `thevillacamp-tax-register-${exportMonth}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      addToast({
        title: "CA Tax CSV Downloaded",
        description: `Exported ${res.data.length} booking row(s) for ${exportMonth}.`,
        variant: "success",
      });
    } catch (err) {
      addToast({
        title: "Export Error",
        description: err.message || "Failed to export CSV.",
        variant: "destructive",
      });
    } finally {
      setExportingCsv(false);
    }
  };

  const loadHostsData = async () => {
    try {
      loadBalanceData();
      setLoading(true);
      const res = await getAdminPendingHosts({
        search: debouncedSearch,
        statusFilter,
        page: hostPage,
        limit: hostLimit,
        sortBy: hostSortBy,
        sortOrder: hostSortOrder,
      });
      if (res?.success) {
        setHosts(res.data || []);
        setStats(res.stats || null);
        if (res.pagination) setHostPagination(res.pagination);
      }
    } catch (err) {
      console.error("Failed to load host payouts:", err);
    } finally {
      setLoading(false);
    }
  };

  const loadLedgerData = async () => {
    try {
      setLedgerLoading(true);
      const res = await getAdminPayoutLedger({
        search: debouncedLedgerSearch,
        status: ledgerStatusFilter,
        page: ledgerPage,
        limit: ledgerLimit,
        sortBy: ledgerSortBy,
        sortOrder: ledgerSortOrder,
      });
      if (res?.success) {
        setLedger(res.data || []);
        setLedgerPagination({
          total: res.total ?? (res.data || []).length,
          page: res.page ?? ledgerPage,
          limit: ledgerLimit,
          totalPages: Math.max(1, res.totalPages || 1),
        });
      }
    } catch (err) {
      console.error("Failed to load ledger:", err);
    } finally {
      setLedgerLoading(false);
    }
  };

  const handleRunAutoSettlement = async () => {
    if (settlingRef.current || settling) return;
    settlingRef.current = true;
    try {
      setSettling(true);
      const res = await triggerAutoSettlement();
      if (res?.success) {
        const d = res.data || {};
        addToast({
          title: "Checkout Settlement Completed",
          description: `Scanned ${d.totalChecked || 0} stays: ${d.payoutsCreated || 0} payouts created, ${d.payoutsMarkedEligible || 0} eligible, ${d.payoutsHeldInDispute || 0} held in dispute.`,
          variant: "success",
        });
        await loadHostsData();
        if (activeTab === "ledger") await loadLedgerData();
      } else {
        addToast({
          title: "Settlement Failed",
          description: res?.message || "Failed to execute checkout settlement.",
          variant: "destructive",
        });
      }
    } catch (err) {
      addToast({
        title: "Settlement Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      settlingRef.current = false;
      setSettling(false);
    }
  };

  useEffect(() => {
    setHostPage(1);
  }, [debouncedSearch, statusFilter]);

  useEffect(() => {
    setLedgerPage(1);
  }, [debouncedLedgerSearch, ledgerStatusFilter]);

  useEffect(() => {
    if (activeTab === "hosts") {
      loadHostsData();
    } else {
      loadLedgerData();
    }
  }, [
    activeTab,
    debouncedSearch,
    statusFilter,
    hostPage,
    hostLimit,
    hostSortBy,
    hostSortOrder,
    debouncedLedgerSearch,
    ledgerStatusFilter,
    ledgerPage,
    ledgerLimit,
    ledgerSortBy,
    ledgerSortOrder,
  ]);

  const paginatedHosts = hosts;
  const totalHostPages = Math.max(1, hostPagination.totalPages || 1);

  const paginatedLedger = ledger;
  const totalLedgerPages = Math.max(1, ledgerPagination.totalPages || 1);

  const openPayoutModal = (host, initialType = "direct") => {
    setSelectedHost(host);
    const rawDisbursable =
      typeof host.disbursableBalance === "number"
        ? host.disbursableBalance
        : Math.max(0, (host.pendingBalance || 0) - (host.disputedHold || 0));
    const disbursable = Math.floor(rawDisbursable);
    const rawEligible =
      typeof host.eligibleBalance === "number"
        ? host.eligibleBalance
        : Math.max(0, disbursable - (host.preCheckoutPendingBalance || 0));
    const eligible = Math.floor(rawEligible);
    const hasVerifiedBank = Boolean(
      host.bankDetails?.isVerified && (host.bankDetails?.accountNumber || host.bankDetails?.upiId)
    );
    const defaultAmt = eligible > 0 ? eligible : disbursable;
    setPayoutAmount(defaultAmt > 0 ? defaultAmt.toString() : "0");
    setAllowEarlyPendingPayout(false);
    setNarration(`Host Settlement - ${host.name?.slice(0, 15) || "Host"}`);
    setAdminNotes("");
    setPayoutMode("IMPS");
    setDisbursementType(initialType === "link" || !hasVerifiedBank ? "link" : "direct");
    setIsModalOpen(true);
  };

  const handleExecutePayout = async (e) => {
    e.preventDefault();
    if (!selectedHost || submittingRef.current || submitting) return;

    const amt = Math.round(Number(payoutAmount));
    if (!amt || amt <= 0) {
      addToast({
        title: "Invalid Amount",
        description: "Please enter a valid disbursement amount greater than 0.",
        variant: "destructive",
      });
      return;
    }

    const rawDisbursable = typeof selectedHost.disbursableBalance === "number"
      ? selectedHost.disbursableBalance
      : Math.max(0, (selectedHost.pendingBalance || 0) - (selectedHost.disputedHold || 0));
    const disbursable = Math.floor(rawDisbursable);
    const preCheckoutPending = Math.floor(selectedHost.preCheckoutPendingBalance || 0);
    const eligible = Math.floor(
      typeof selectedHost.eligibleBalance === "number"
        ? selectedHost.eligibleBalance
        : Math.max(0, disbursable - preCheckoutPending)
    );
    const effectiveLimit = allowEarlyPendingPayout ? disbursable : eligible;

    if (disbursable <= 0) {
      if ((selectedHost.pendingBalance || 0) <= 0) {
        addToast({
          title: "Disbursement Blocked",
          description: "Cannot disburse arbitrary amount. Host has no pending booking earnings.",
          variant: "destructive",
        });
      } else {
        addToast({
          title: "Disbursement Blocked by Dispute",
          description: `All pending funds (₹${Math.round(selectedHost.pendingBalance || 0).toLocaleString("en-IN")}) are currently frozen on hold due to active guest disputes.`,
          variant: "destructive",
        });
      }
      return;
    }

    if (amt > effectiveLimit) {
      addToast({
        title: allowEarlyPendingPayout ? "Amount Exceeds Disbursable Balance" : "Pre-Checkout Early Payout Opt-In Required",
        description: allowEarlyPendingPayout
          ? `Cannot disburse ₹${amt.toLocaleString("en-IN")}. Maximum allowable disbursement backed by non-disputed bookings is ₹${disbursable.toLocaleString("en-IN")}${selectedHost.disputedHold > 0 ? ` (₹${Math.round(selectedHost.disputedHold).toLocaleString("en-IN")} frozen in dispute)` : ""}.`
          : `Only ₹${eligible.toLocaleString("en-IN")} is post-checkout eligible. Enable "Allow early payout of pre-checkout pending bookings" to include ₹${preCheckoutPending.toLocaleString("en-IN")} in pending stays.`,
        variant: "destructive",
      });
      return;
    }

    if (
      disbursementType === "direct" &&
      typeof razorpayBalance === "number" &&
      amt > razorpayBalance
    ) {
      addToast({
        title: "Insufficient RazorpayX Balance",
        description: `Requested ₹${amt.toLocaleString("en-IN")} exceeds live RazorpayX balance (₹${razorpayBalance.toLocaleString("en-IN")}). Top up your RazorpayX account first or switch mode.`,
        variant: "destructive",
      });
      return;
    }

    submittingRef.current = true;
    let toastId = null;
    try {
      setSubmitting(true);
      if (disbursementType === "link") {
        const res = await adminCreatePayoutLink({
          ownerId: selectedHost._id,
          amount: amt,
          description: narration || `Host Settlement - ${selectedHost.name}`,
          sendSms: true,
          sendEmail: true,
          allowEarlyPendingPayout: Boolean(allowEarlyPendingPayout && amt > eligible),
        });

        if (res?.success) {
          addToast({
            title: "Payout Link Dispatched",
            description: `Payout link generated for ${selectedHost.name}. Link: ${res.data?.shortUrl || res.data?.payoutLinkId}. Host can claim funds directly.`,
            variant: "success",
          });
          setIsModalOpen(false);
          setSelectedHost(null);
          loadHostsData();
        } else {
          addToast({
            title: "Payout Link Failed",
            description: res?.message || "Failed to generate payout link.",
            variant: "destructive",
          });
        }
      } else {
        toastId = toast.loading(`Processing transfer of ₹${amt.toLocaleString("en-IN")}...`, {
          description: `Disbursing to ${selectedHost.name} via RazorpayX...`,
        });

        const res = await adminExecutePayout({
          ownerId: selectedHost._id,
          amount: amt,
          mode: payoutMode,
          narration,
          adminNotes,
          allowEarlyPendingPayout: Boolean(allowEarlyPendingPayout && amt > eligible),
        });

        if (res?.success) {
          const ref = res.data?.utr || res.data?.payoutId || "Pending";
          const isCompleted = res.data?.status === "completed";
          toast.success(isCompleted ? "Payout Disbursed Successfully" : "Payout Initiated (Processing)", {
            id: toastId,
            description: isCompleted
              ? `₹${amt.toLocaleString("en-IN")} credited to ${selectedHost.name} (UTR: ${ref})`
              : `₹${amt.toLocaleString("en-IN")} queued/processing for ${selectedHost.name} (Ref: ${ref})`,
            duration: 6000,
          });
          setIsModalOpen(false);
          setSelectedHost(null);
          loadHostsData();
        } else {
          toast.error(res?.message || "Failed to process RazorpayX transfer.", {
            id: toastId,
          });
        }
      }
    } catch (err) {
      if (toastId) {
        toast.error(err.message || "Disbursement Error", { id: toastId });
      } else {
        addToast({
          title: "Disbursement Error",
          description: err.message,
          variant: "destructive",
        });
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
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
                RazorpayX Host Payout Console
              </h1>
              <span className="text-[0.6875rem] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1E293B] text-[#1E293B] dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-semibold">
                Automated Gateway
              </span>
            </div>
            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
              Direct host settlements via IMPS, NEFT & UPI with UTR ledger tracking
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] px-1.5 py-0.5">
              <input
                type="month"
                value={exportMonth}
                onChange={(e) => setExportMonth(e.target.value)}
                aria-label="CA tax export month"
                className="bg-transparent text-xs text-slate-700 dark:text-slate-200 outline-none px-1 py-0.5"
              />
              <button
                type="button"
                onClick={handleExportCaCsv}
                disabled={exportingCsv}
                className="flex items-center gap-1 px-2 py-1 rounded bg-slate-100 dark:bg-[#0F172A] hover:bg-slate-200 dark:hover:bg-slate-800 text-[0.6875rem] font-semibold text-slate-800 dark:text-slate-200 cursor-pointer disabled:opacity-50"
                title="Download monthly CA tax register CSV (Sec 9(5), Sec 52 TCS, Commission GST, TDS)"
              >
                <Download className="w-3 h-3" />
                <span>{exportingCsv ? "Exporting..." : "CA Tax CSV"}</span>
              </button>
            </div>
            <button
              onClick={handleRunAutoSettlement}
              disabled={settling}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1E293B] dark:bg-[#334155] border border-slate-700 dark:border-slate-600 hover:bg-[#0F172A] dark:hover:bg-slate-600 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
              title="Automatically scan finished bookings, create payouts, withhold dispute funds, and mark eligible"
            >
              <Clock className={`w-3.5 h-3.5 ${settling ? "animate-spin text-slate-200" : "text-slate-200"}`} />
              <span>{settling ? "Settling..." : "Run Settlement"}</span>
            </button>

            <div className="flex bg-slate-100 dark:bg-[#0F172A]/80 border border-slate-200 dark:border-slate-700 p-0.5 rounded-lg text-xs font-semibold">
              <button
                onClick={() => setActiveTab("hosts")}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                  activeTab === "hosts"
                    ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white shadow-2xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Host Balances
              </button>
              <button
                onClick={() => setActiveTab("ledger")}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                  activeTab === "ledger"
                    ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white shadow-2xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Disbursement Ledger
              </button>
            </div>

            <button
              onClick={() => (activeTab === "hosts" ? loadHostsData() : loadLedgerData())}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] hover:border-slate-400 text-slate-600 dark:text-slate-300 hover:text-[#1E293B] dark:hover:text-white transition-colors cursor-pointer"
              title="Refresh Data"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading || ledgerLoading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                RazorpayX Bal
              </span>
              <span className={`text-[0.625rem] px-1.5 py-0.5 rounded font-semibold ${
                typeof razorpayBalance === "number"
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
              }`}>
                {typeof razorpayBalance === "number" ? "Live" : "Unavailable"}
              </span>
            </div>
            <span className="text-base font-bold text-slate-900 dark:text-white tracking-tight block tabular-nums">
              {balanceLoading ? (
                <span className="text-xs font-normal text-slate-400">Fetching...</span>
              ) : typeof razorpayBalance === "number" ? (
                formatCurrency(razorpayBalance)
              ) : (
                <button
                  type="button"
                  onClick={loadBalanceData}
                  className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  Retry balance
                </button>
              )}
            </span>
            <span className="text-[0.625rem] text-slate-400 dark:text-slate-500 mt-0.5 block truncate">
              Available for payouts
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
              Pending Balance
            </span>
            <span className="text-base font-bold text-slate-900 dark:text-white tracking-tight block tabular-nums">
              {formatCurrency(stats?.totalPendingAmount)}
            </span>
            <span className="text-[0.625rem] text-slate-400 dark:text-slate-500 mt-0.5 block truncate">
              Gross stays pending
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Dispute Hold
              </span>
              <ShieldAlert className={`w-3.5 h-3.5 ${(stats?.totalDisputedHold || 0) > 0 ? "text-rose-500" : "text-slate-400 dark:text-slate-600"}`} />
            </div>
            <span className={`text-base font-bold tracking-tight block tabular-nums ${(stats?.totalDisputedHold || 0) > 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-700 dark:text-slate-300"}`}>
              {formatCurrency(stats?.totalDisputedHold || 0)}
            </span>
            <span className="text-[0.625rem] text-slate-400 dark:text-slate-500 mt-0.5 block truncate">
              {stats?.disputeHeldHostsCount || 0} host(s) held
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Net Disbursable
              </span>
              <BadgeCheck className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 tracking-tight block tabular-nums">
              {formatCurrency(stats?.totalDisbursable ?? stats?.totalPendingAmount)}
            </span>
            <span className="text-[0.625rem] text-emerald-600/80 dark:text-emerald-400/80 mt-0.5 block font-medium truncate">
              Verified stays
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
              Ready for Payout
            </span>
            <span className="text-base font-bold text-slate-900 dark:text-white tracking-tight block tabular-nums">
              {stats?.readyHostsCount || 0}{" "}
              <span className="text-[0.6875rem] font-normal text-slate-500 dark:text-slate-400">hosts</span>
            </span>
            <span className="text-[0.625rem] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5 flex items-center gap-1 truncate">
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              Bank verified
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs">
            <span className="text-[0.625rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
              Settled Total
            </span>
            <span className="text-base font-bold text-slate-900 dark:text-white tracking-tight block tabular-nums">
              {formatCurrency(stats?.totalSettledAmount)}
            </span>
            <span className="text-[0.625rem] text-slate-400 dark:text-slate-500 mt-0.5 block truncate">
              Via RazorpayX
            </span>
          </div>
        </div>

        {/* Statutory Tax Liabilities Strip (Separate from Platform Revenue) */}
        {statutoryLiab && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 px-3 py-2 rounded-xl bg-slate-100/80 dark:bg-[#1E293B]/70 border border-slate-200 dark:border-slate-700/80 text-xs">
            <div>
              <span className="text-[0.625rem] uppercase font-semibold text-slate-500 dark:text-slate-400 block">Sec 9(5) GST</span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">{formatCurrency(statutoryLiab.accommodationGst)}</span>
            </div>
            <div>
              <span className="text-[0.625rem] uppercase font-semibold text-slate-500 dark:text-slate-400 block">Comm GST (18%)</span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">{formatCurrency(statutoryLiab.commissionGst)}</span>
            </div>
            <div>
              <span className="text-[0.625rem] uppercase font-semibold text-slate-500 dark:text-slate-400 block">TCS (Sec 52)</span>
              <span className="font-bold text-sky-700 dark:text-sky-300 tabular-nums">{formatCurrency(statutoryLiab.tcs)}</span>
            </div>
            <div>
              <span className="text-[0.625rem] uppercase font-semibold text-slate-500 dark:text-slate-400 block">TDS (194-O / 393)</span>
              <span className="font-bold text-amber-700 dark:text-amber-300 tabular-nums">{formatCurrency(statutoryLiab.tds)}</span>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <span className="text-[0.625rem] uppercase font-semibold text-slate-500 dark:text-slate-400 block">Total Remittable</span>
              <span className="font-black text-rose-700 dark:text-rose-400 tabular-nums">{formatCurrency(statutoryLiab.totalRemittable)}</span>
            </div>
          </div>
        )}

        {/* TAB 1: HOSTS BALANCES */}
        {activeTab === "hosts" && (
          <div className="space-y-2.5">
            {/* Filter Bar */}
            <div className="flex flex-col sm:flex-row gap-2 items-center justify-between bg-white dark:bg-[#1E293B] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700/80">
              <div className="relative w-full sm:w-80">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  placeholder="Search host by name, email, or phone..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 h-8 bg-slate-50 dark:bg-[#0F172A]/80 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-lg"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Status:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-8 bg-slate-50 dark:bg-[#0F172A]/80 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 text-xs text-slate-700 dark:text-slate-200 font-medium outline-none cursor-pointer"
                >
                  <option value="all">All Hosts</option>
                  <option value="ready">Ready for Payout</option>
                  <option value="unverified">Unverified Bank Details</option>
                  <option value="dispute_held">Held by Dispute</option>
                  <option value="settled">Settled / Zero Balance</option>
                </select>
              </div>
            </div>

            {/* Hosts Table */}
            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50/80 dark:bg-neutral-900/80 border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400 font-semibold uppercase tracking-wider">
                    <tr>
                      <th className="py-3.5 px-4">
                        <button type="button" onClick={() => { setHostSortBy("name"); setHostSortOrder(hostSortBy === "name" && hostSortOrder === "asc" ? "desc" : "asc"); setHostPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                          Host Profile {hostSortBy === "name" ? (hostSortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                        </button>
                      </th>
                      <th className="py-3.5 px-4">Bank / VPA Details</th>
                      <th className="py-3.5 px-4">
                        <button type="button" onClick={() => { setHostSortBy("payoutState"); setHostSortOrder(hostSortBy === "payoutState" && hostSortOrder === "asc" ? "desc" : "asc"); setHostPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                          Verification {hostSortBy === "payoutState" ? (hostSortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                        </button>
                      </th>
                      <th className="py-3.5 px-4">
                        <button type="button" onClick={() => { setHostSortBy("pendingBalance"); setHostSortOrder(hostSortBy === "pendingBalance" && hostSortOrder === "desc" ? "asc" : "desc"); setHostPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                          Gross Balance {hostSortBy === "pendingBalance" ? (hostSortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                        </button>
                      </th>
                      <th className="py-3.5 px-4">Dispute Hold</th>
                      <th className="py-3.5 px-4">
                        <button type="button" onClick={() => { setHostSortBy("disbursableBalance"); setHostSortOrder(hostSortBy === "disbursableBalance" && hostSortOrder === "desc" ? "asc" : "desc"); setHostPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                          Net Disbursable {hostSortBy === "disbursableBalance" ? (hostSortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                        </button>
                      </th>
                      <th className="py-3.5 px-4 text-right w-14">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/60">
                    {loading ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-neutral-400">
                          <RefreshCw className="w-6 h-6 animate-spin text-[#1E293B] dark:text-slate-200 mx-auto mb-2" />
                          Loading host payout records...
                        </td>
                      </tr>
                    ) : hosts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-neutral-400">
                          No matching hosts found.
                        </td>
                      </tr>
                    ) : (
                      paginatedHosts.map((host) => (
                        <tr key={host._id} className="hover:bg-neutral-50/60 dark:hover:bg-neutral-800/30 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-neutral-900 dark:text-white text-sm">{host.name}</div>
                            <div className="text-neutral-400 dark:text-neutral-500 text-[11px]">{host.email}</div>
                            {host.phone && host.phone !== "N/A" && (
                              <div className="text-neutral-500 dark:text-neutral-400 text-[11px]">{host.phone}</div>
                            )}
                            <div className="mt-1 flex items-center gap-1 flex-wrap">
                              {host.hostTaxProfile === "GST_REGISTERED" ? (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                                  Sec 52 · Reg{host.gstin ? ` (${host.gstin.slice(0, 6)}…)` : ""}
                                </span>
                              ) : host.hostTaxProfile === "GST_UNREGISTERED" ? (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                  Sec 9(5) · Unreg
                                </span>
                              ) : (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                  GST Profile Not Set
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            {host.bankDetails?.accountNumber ? (
                              <div>
                                <div className="font-mono text-neutral-900 dark:text-white font-semibold">
                                  {host.bankDetails.accountNumber}
                                </div>
                                <div className="text-neutral-500 dark:text-neutral-400 text-[11px]">
                                  {host.bankDetails.bankName || "Bank"} • {host.bankDetails.ifscCode}
                                </div>
                                {host.bankDetails.razorpayFundAccountId && (
                                  <div className="text-[10px] text-[#1E293B] dark:text-slate-300 font-mono mt-0.5">
                                    FA: {host.bankDetails.razorpayFundAccountId}
                                  </div>
                                )}
                              </div>
                            ) : host.bankDetails?.upiId ? (
                              <div className="font-mono text-neutral-900 dark:text-white">
                                UPI: {host.bankDetails.upiId}
                              </div>
                            ) : (
                              <span className="text-neutral-400 italic">No bank info</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            {host.bankDetails?.isVerified || host.bankDetails?.razorpayFundAccountId ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
                                <BadgeCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                Verified
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60">
                                <AlertCircle className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                                Unverified
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-sm text-neutral-900 dark:text-white">
                              {formatCurrency(host.pendingBalance)}
                            </span>
                            {host.pendingCount > 0 && (
                              <div className="text-[10px] text-neutral-400 dark:text-neutral-500">
                                {host.pendingCount} booking{host.pendingCount > 1 ? "s" : ""}
                              </div>
                            )}
                            {(host.failedCount || 0) > 0 && (
                              <div className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 mt-0.5">
                                {host.failedCount} failed (reset in Revenue)
                              </div>
                            )}
                            {(host.reviewRequiredCount || 0) > 0 && (
                              <a
                                href="/revenue?status=on_hold"
                                className="inline-block text-[10px] font-semibold text-amber-600 dark:text-amber-400 hover:underline mt-0.5"
                              >
                                {host.reviewRequiredCount} tax review →
                              </a>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            {(host.disputedHold || 0) > 0 ? (
                              <div>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60">
                                  <ShieldAlert className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                                  {formatCurrency(host.disputedHold)}
                                </span>
                                <div className="text-[10px] text-rose-500 dark:text-rose-400 mt-0.5 font-medium">
                                  {host.activeDisputes?.length || 1} claim(s) held
                                </div>
                              </div>
                            ) : (
                              <span className="text-neutral-400 dark:text-neutral-500 text-xs">₹0</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-black text-sm text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(host.eligibleBalance ?? host.disbursableBalance ?? host.pendingBalance)}
                            </span>
                            <div className="text-[10px] text-neutral-400 dark:text-neutral-500">
                              Eligible (post-checkout)
                            </div>
                            {(host.preCheckoutPendingBalance || 0) > 0 && (
                              <div className="text-[10px] font-medium text-amber-600 dark:text-amber-400 mt-0.5">
                                +{formatCurrency(host.preCheckoutPendingBalance)} pre-checkout
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button
                                  type="button"
                                  aria-label={`Actions for ${host.name || "host"}`}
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
                                  {host.name || "Host Actions"}
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                                {(() => {
                                  const hostDisbursable =
                                    typeof host.disbursableBalance === "number"
                                      ? host.disbursableBalance
                                      : Math.max(0, (host.pendingBalance || 0) - (host.disputedHold || 0));
                                  const hasBankInfo = Boolean(
                                    host.bankDetails?.accountNumber || host.bankDetails?.upiId
                                  );
                                  const isBankVerified = Boolean(host.bankDetails?.isVerified);
                                  const directDisabled = !hasBankInfo || !isBankVerified || hostDisbursable <= 0;
                                  const linkDisabled = hostDisbursable <= 0;
                                  const reason =
                                    hostDisbursable <= 0
                                      ? (host.pendingBalance || 0) > 0 && (host.disputedHold || 0) > 0
                                        ? "Blocked: Dispute hold"
                                        : "No pending balance"
                                      : !hasBankInfo
                                      ? "No bank/UPI (use Payout Link)"
                                      : !isBankVerified
                                      ? "Bank unverified (use Payout Link)"
                                      : null;

                                  return (
                                    <>
                                      <DropdownMenuItem
                                        disabled={directDisabled}
                                        onSelect={() => openPayoutModal(host, "direct")}
                                        className="cursor-pointer text-xs font-medium text-emerald-700 dark:text-emerald-400 focus:bg-slate-100 dark:focus:bg-slate-800 data-[disabled]:opacity-40 data-[disabled]:pointer-events-none"
                                      >
                                        <Send className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                        <span>Disburse Payout</span>
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        disabled={linkDisabled}
                                        onSelect={() => openPayoutModal(host, "link")}
                                        className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800 data-[disabled]:opacity-40 data-[disabled]:pointer-events-none"
                                      >
                                        <LinkIcon className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                        <span>Send Payout Link</span>
                                      </DropdownMenuItem>
                                      {reason && (
                                        <div className="px-2 py-1 text-[0.625rem] text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-700 mt-1">
                                          {reason}
                                        </div>
                                      )}
                                    </>
                                  );
                                })()}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Hosts Pagination */}
              <div className="p-2.5 border-t border-slate-200 dark:border-slate-700/80">
                <TablePaginationBar
                  page={hostPage}
                  limit={hostLimit}
                  total={hostPagination.total || hosts.length}
                  totalPages={totalHostPages}
                  itemLabel="hosts"
                  onPageChange={(p) => setHostPage(p)}
                  onLimitChange={(l) => { setHostLimit(l); setHostPage(1); }}
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DISBURSEMENT LEDGER (UTR HISTORY) */}
        {activeTab === "ledger" && (
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white dark:bg-[#1E293B] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700/80">
              <div className="relative w-full sm:w-96">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  placeholder="Search ledger by UTR, Host Name, or Booking Reference..."
                  value={ledgerSearch}
                  onChange={(e) => setLedgerSearch(e.target.value)}
                  className="pl-8 pr-8 h-8 bg-slate-50 dark:bg-[#0F172A]/80 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-lg"
                />
                {ledgerSearch && (
                  <button
                    type="button"
                    onClick={() => setLedgerSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Status:</label>
                <select
                  value={ledgerStatusFilter}
                  onChange={(e) => setLedgerStatusFilter(e.target.value)}
                  className="h-8 bg-slate-50 dark:bg-[#0F172A]/80 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 text-xs text-slate-700 dark:text-slate-200 font-medium outline-none cursor-pointer"
                >
                  <option value="all">All Statuses</option>
                  <option value="completed">Completed / Disbursed</option>
                  <option value="processing">Processing</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
            </div>

            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50/80 dark:bg-neutral-900/80 border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400 font-semibold uppercase tracking-wider">
                    <tr>
                      <th className="py-3.5 px-4">
                        <button type="button" onClick={() => { setLedgerSortBy("bookingReference"); setLedgerSortOrder(ledgerSortBy === "bookingReference" && ledgerSortOrder === "asc" ? "desc" : "asc"); setLedgerPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                          UTR / Transaction ID {ledgerSortBy === "bookingReference" ? (ledgerSortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                        </button>
                      </th>
                      <th className="py-3.5 px-4">
                        <button type="button" onClick={() => { setLedgerSortBy("ownerName"); setLedgerSortOrder(ledgerSortBy === "ownerName" && ledgerSortOrder === "asc" ? "desc" : "asc"); setLedgerPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                          Beneficiary Host {ledgerSortBy === "ownerName" ? (ledgerSortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                        </button>
                      </th>
                      <th className="py-3.5 px-4">
                        <button type="button" onClick={() => { setLedgerSortBy("amount"); setLedgerSortOrder(ledgerSortBy === "amount" && ledgerSortOrder === "desc" ? "asc" : "desc"); setLedgerPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                          Amount {ledgerSortBy === "amount" ? (ledgerSortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                        </button>
                      </th>
                      <th className="py-3.5 px-4">
                        <button type="button" onClick={() => { setLedgerSortBy("paymentMethod"); setLedgerSortOrder(ledgerSortBy === "paymentMethod" && ledgerSortOrder === "asc" ? "desc" : "asc"); setLedgerPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                          Method / Mode {ledgerSortBy === "paymentMethod" ? (ledgerSortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                        </button>
                      </th>
                      <th className="py-3.5 px-4">
                        <button type="button" onClick={() => { setLedgerSortBy("status"); setLedgerSortOrder(ledgerSortBy === "status" && ledgerSortOrder === "asc" ? "desc" : "asc"); setLedgerPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                          Status {ledgerSortBy === "status" ? (ledgerSortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                        </button>
                      </th>
                      <th className="py-3.5 px-4">
                        <button type="button" onClick={() => { setLedgerSortBy("createdAt"); setLedgerSortOrder(ledgerSortBy === "createdAt" && ledgerSortOrder === "desc" ? "asc" : "desc"); setLedgerPage(1); }} className="inline-flex items-center gap-1 uppercase cursor-pointer hover:text-neutral-900 dark:hover:text-white">
                          Timestamp {ledgerSortBy === "createdAt" ? (ledgerSortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/60">
                    {ledgerLoading ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-neutral-400">
                          <RefreshCw className="w-6 h-6 animate-spin text-[#1E293B] dark:text-slate-200 mx-auto mb-2" />
                          Loading ledger transactions...
                        </td>
                      </tr>
                    ) : ledger.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-neutral-400">
                          No payout transactions recorded in ledger yet.
                        </td>
                      </tr>
                    ) : (
                      paginatedLedger.map((txn, idx) => (
                        <tr key={`${txn.payoutDocId || "p"}-${txn.transactionId || "t"}-${idx}`} className="hover:bg-neutral-50/60 dark:hover:bg-neutral-800/30 transition-colors">
                          <td className="py-3.5 px-4 font-mono font-bold text-[#1E293B] dark:text-slate-200">
                            {txn.transactionId}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-neutral-900 dark:text-white">{txn.ownerName}</div>
                            <div className="text-neutral-400 dark:text-neutral-500 text-[10px]">{txn.bookingReference}</div>
                          </td>
                          <td className="py-3.5 px-4 font-black text-neutral-900 dark:text-white">
                            {formatCurrency(txn.amount)}
                          </td>
                          <td className="py-3.5 px-4 uppercase font-semibold text-neutral-600 dark:text-neutral-300">
                            {txn.paymentMethod || "IMPS"}
                          </td>
                          <td className="py-3.5 px-4">
                            {txn.status === "completed" ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
                                <CheckCircle2 className="w-3 h-3" />
                                Completed
                              </span>
                            ) : txn.status === "failed" ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60">
                                <AlertCircle className="w-3 h-3" />
                                Failed
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60">
                                <Clock className="w-3 h-3" />
                                Processing
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-neutral-500 dark:text-neutral-400">
                            {new Date(txn.createdAt).toLocaleString("en-IN", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Ledger Pagination */}
              <div className="p-2.5 border-t border-slate-200 dark:border-slate-700/80">
                <TablePaginationBar
                  page={ledgerPage}
                  limit={ledgerLimit}
                  total={ledgerPagination.total || ledger.length}
                  totalPages={totalLedgerPages}
                  itemLabel="transactions"
                  onPageChange={(p) => setLedgerPage(p)}
                  onLimitChange={(l) => { setLedgerLimit(l); setLedgerPage(1); }}
                />
              </div>
            </div>
          </div>
        )}

        {/* PAYOUT EXECUTION MODAL */}
        <Dialog
          open={isModalOpen}
          onOpenChange={(open) => {
            if (!submitting) {
              setIsModalOpen(open);
              if (!open) {
                setSelectedHost(null);
                setAllowEarlyPendingPayout(false);
              }
            }
          }}
        >
          <DialogContent className="max-w-[96vw] sm:max-w-3xl md:max-w-4xl lg:max-w-5xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 shadow-2xl rounded-2xl">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between shrink-0 bg-slate-50/70 dark:bg-slate-900/40 pr-12">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[#1E293B] dark:text-slate-100 border border-slate-200 dark:border-slate-700 shrink-0">
                  <WalletCards className="w-5 h-5" />
                </div>
                <div>
                  <DialogTitle className="text-base sm:text-lg font-bold text-neutral-900 dark:text-white leading-tight">
                    Execute Host Payout
                  </DialogTitle>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Automated RazorpayX settlement backed by verified completed stays
                  </p>
                </div>
              </div>
              <div className="hidden sm:flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5">
                  <BadgeCheck className="w-3.5 h-3.5" /> RazorpayX Live
                </span>
              </div>
            </div>

            {selectedHost && (() => {
              const rawDisbursable = typeof selectedHost.disbursableBalance === "number"
                ? selectedHost.disbursableBalance
                : Math.max(0, (selectedHost.pendingBalance || 0) - (selectedHost.disputedHold || 0));
              const disbursable = Math.floor(rawDisbursable);
              const preCheckoutPending = Math.floor(selectedHost.preCheckoutPendingBalance || 0);
              const eligible = Math.floor(
                typeof selectedHost.eligibleBalance === "number"
                  ? selectedHost.eligibleBalance
                  : Math.max(0, disbursable - preCheckoutPending)
              );
              const effectiveMax = allowEarlyPendingPayout ? disbursable : eligible;
              const numAmt = Math.round(Number(payoutAmount || 0));
              const isAmountExceeded = numAmt > effectiveMax;
              const needsEarlyOverride = numAmt > eligible && preCheckoutPending > 0 && !allowEarlyPendingPayout;
              const isDisburseDisabled = submitting || disbursable <= 0 || numAmt <= 0 || isAmountExceeded;

              return (
                <form onSubmit={handleExecutePayout} className="flex flex-col flex-1 overflow-hidden">
                  <div className="flex-1 overflow-y-auto p-5 sm:p-6">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

                      {/* LEFT COLUMN: Host & Financial Breakdown (5 cols) */}
                      <div className="lg:col-span-5 space-y-4">
                        {/* Host Identity Card */}
                        <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-800 space-y-3">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-[#1E293B] dark:text-slate-100 font-black text-sm shrink-0">
                              {selectedHost.name ? selectedHost.name.slice(0, 2).toUpperCase() : "HO"}
                            </div>
                            <div className="min-w-0 flex-1">
                              <h4 className="font-bold text-sm text-neutral-900 dark:text-white truncate">
                                {selectedHost.name}
                              </h4>
                              <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                                {selectedHost.email || "No email"}
                              </p>
                              {selectedHost.phone && (
                                <p className="text-[11px] text-neutral-400 font-mono">
                                  {selectedHost.phone}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Prominent Disbursable Box */}
                          <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                                {allowEarlyPendingPayout ? "Net Allowable (incl. Early)" : "Post-Checkout Eligible Balance"}
                              </span>
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-200/60 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200">
                                {allowEarlyPendingPayout ? "Early Override" : "Verified"}
                              </span>
                            </div>
                            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                              {formatCurrency(effectiveMax)}
                            </div>
                            <p className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 mt-0.5">
                              {preCheckoutPending > 0 && !allowEarlyPendingPayout
                                ? `Plus ${formatCurrency(preCheckoutPending)} pre-checkout pending (opt-in required)`
                                : "Available for immediate on-demand settlement"}
                            </p>
                          </div>

                          {/* Financial Breakdown Table */}
                          <div className="space-y-1.5 pt-1 text-xs">
                            <div className="flex justify-between items-center text-neutral-600 dark:text-neutral-400">
                              <span>Gross Pending Stays:</span>
                              <span className="font-semibold text-neutral-900 dark:text-neutral-200">
                                {formatCurrency(Math.round(selectedHost.pendingBalance || 0))}
                              </span>
                            </div>
                            <div className="flex justify-between items-center text-neutral-600 dark:text-neutral-400">
                              <span>Eligible (Post-Checkout):</span>
                              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                {formatCurrency(eligible)}
                              </span>
                            </div>
                            {preCheckoutPending > 0 && (
                              <div className="flex justify-between items-center text-neutral-600 dark:text-neutral-400">
                                <span>Pre-Checkout Pending:</span>
                                <span className="font-semibold text-amber-600 dark:text-amber-400">
                                  {formatCurrency(preCheckoutPending)}
                                </span>
                              </div>
                            )}
                            <div className="flex justify-between items-center text-neutral-600 dark:text-neutral-400">
                              <span>Dispute Frozen Hold:</span>
                              <span className={`font-semibold ${(selectedHost.disputedHold || 0) > 0 ? "text-rose-600 dark:text-rose-400" : "text-neutral-500"}`}>
                                - {formatCurrency(Math.round(selectedHost.disputedHold || 0))}
                              </span>
                            </div>
                            <div className="border-t border-neutral-200 dark:border-neutral-800 pt-1.5 flex justify-between items-center font-bold text-neutral-900 dark:text-white">
                              <span>Net Allowable ({allowEarlyPendingPayout ? "incl. Early" : "Eligible"}):</span>
                              <span className="text-emerald-600 dark:text-emerald-400 font-black">
                                {formatCurrency(effectiveMax)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Settlement Destination Bank / UPI Details */}
                        <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-800 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                              <Building className="w-3.5 h-3.5 text-neutral-500" />
                              Settlement Destination
                            </span>
                            {selectedHost.bankDetails?.isVerified && (
                              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> Bank Verified
                              </span>
                            )}
                          </div>
                          
                          <div className="space-y-1 text-xs">
                            {selectedHost.bankDetails?.accountNumber ? (
                              <>
                                <div className="font-mono text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                                  {selectedHost.bankDetails.accountNumber}
                                </div>
                                <div className="text-neutral-500 dark:text-neutral-400 text-xs">
                                  {selectedHost.bankDetails.bankName || "Bank Account"} • IFSC: {selectedHost.bankDetails.ifscCode || "N/A"}
                                </div>
                                <div className="text-[11px] text-neutral-400">
                                  Beneficiary: {selectedHost.bankDetails.accountHolderName || selectedHost.name}
                                </div>
                              </>
                            ) : selectedHost.bankDetails?.upiId ? (
                              <>
                                <div className="font-mono text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                                  {selectedHost.bankDetails.upiId}
                                </div>
                                <div className="text-neutral-500 dark:text-neutral-400 text-xs">
                                  UPI Virtual Payment Address (VPA)
                                </div>
                              </>
                            ) : (
                              <div className="text-amber-600 dark:text-amber-400 text-xs font-medium">
                                No bank account or UPI ID registered. Direct transfer will require host bank details.
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Dispute Warning Banner (if any) */}
                        {(selectedHost.disputedHold || 0) > 0 && (
                          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2.5">
                            <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                            <div>
                              <div className="font-bold text-rose-900 dark:text-rose-200">Active Dispute Hold</div>
                              <p className="text-[11px] text-rose-700 dark:text-rose-300 mt-0.5 leading-relaxed">
                                ₹{Math.round(selectedHost.disputedHold || 0).toLocaleString()} is frozen under active dispute investigations. Payout cannot exceed verified net balance of ₹{disbursable.toLocaleString()}.
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Disbursable Zero Warning */}
                        {disbursable <= 0 && (
                          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2.5">
                            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                            <div>
                              <div className="font-bold text-amber-900 dark:text-amber-200">Disbursement Blocked</div>
                              <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-0.5 leading-relaxed">
                                {(selectedHost.pendingBalance || 0) <= 0
                                  ? "Host has no pending booking earnings. Arbitrary or random disbursements are strictly blocked."
                                  : "All pending booking funds are frozen under active dispute investigations. Resolve disputes before disbursing."}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* RIGHT COLUMN: Payout Configuration & Controls (7 cols) */}
                      <div className="lg:col-span-7 space-y-4">
                        {/* Amount Input Card */}
                        <div className="p-4 rounded-xl bg-neutral-50/60 dark:bg-neutral-900/40 border border-neutral-200 dark:border-neutral-800 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-bold text-neutral-800 dark:text-neutral-200">
                              Disbursement Amount (₹ - Round Figure)
                            </label>
                            {effectiveMax > 0 && (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setPayoutAmount(String(effectiveMax))}
                                  className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-[#1E293B] dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                                >
                                  Full (₹{effectiveMax.toLocaleString()})
                                </button>
                                {effectiveMax >= 200 && (
                                  <button
                                    type="button"
                                    onClick={() => setPayoutAmount(String(Math.round(effectiveMax / 2)))}
                                    className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-300 dark:hover:bg-neutral-700 transition-colors cursor-pointer"
                                  >
                                    50% (₹{Math.round(effectiveMax / 2).toLocaleString()})
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="relative">
                            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-neutral-400">
                              ₹
                            </span>
                            <Input
                              type="number"
                              step="1"
                              value={payoutAmount}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPayoutAmount(val);
                              }}
                              onBlur={() => {
                                if (payoutAmount && !isNaN(Number(payoutAmount))) {
                                  setPayoutAmount(String(Math.round(Number(payoutAmount))));
                                }
                              }}
                              placeholder="Enter rounded whole rupee amount"
                              className={`pl-8 h-11 font-bold text-base bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white ${
                                isAmountExceeded ? "border-rose-500 focus-visible:ring-rose-500 text-rose-600" : ""
                              }`}
                              max={effectiveMax}
                              min={1}
                              disabled={disbursable <= 0}
                              required
                            />
                          </div>

                          {needsEarlyOverride ? (
                            <p className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              Only {formatCurrency(eligible)} is post-checkout eligible. Check the early pre-checkout override below to disburse {formatCurrency(numAmt)}.
                            </p>
                          ) : isAmountExceeded ? (
                            <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              Amount exceeds allowable limit of {formatCurrency(effectiveMax)}. Random/arbitrary payouts are blocked.
                            </p>
                          ) : (
                            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                              Maximum allowable round-figure disbursement ({allowEarlyPendingPayout ? "incl. pre-checkout override" : "post-checkout eligible"}) is <strong className="text-neutral-800 dark:text-neutral-200">{formatCurrency(effectiveMax)}</strong>.
                            </p>
                          )}

                          {preCheckoutPending > 0 && (
                            <label className="mt-2 flex items-start gap-2.5 p-2.5 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={allowEarlyPendingPayout}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setAllowEarlyPendingPayout(checked);
                                  if (!checked && numAmt > eligible) {
                                    setPayoutAmount(eligible > 0 ? String(eligible) : "0");
                                  } else if (checked && eligible === 0 && numAmt <= 0) {
                                    setPayoutAmount(String(disbursable));
                                  }
                                }}
                                className="mt-0.5 h-4 w-4 accent-amber-600 rounded cursor-pointer"
                              />
                              <span className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-200">
                                <strong className="font-semibold">Allow early payout of pre-checkout pending bookings</strong>{" "}
                                (includes up to {formatCurrency(preCheckoutPending)} from stays that have not finished checkout hold period yet).
                              </span>
                            </label>
                          )}
                        </div>

                        {/* Transfer Rail Selection */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-neutral-800 dark:text-neutral-200 block">
                            Disbursement Method
                          </label>
                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() => setDisbursementType("direct")}
                              className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                                disbursementType === "direct"
                                  ? "border-[#1E293B] dark:border-slate-300 bg-slate-100/80 dark:bg-slate-800 text-slate-900 dark:text-white ring-1 ring-[#1E293B]/20 dark:ring-slate-300/20 shadow-sm"
                                  : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600"
                              }`}
                            >
                              <div className={`p-2 rounded-lg shrink-0 ${disbursementType === "direct" ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-500"}`}>
                                <Building className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold">Direct Transfer</div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Instant transfer via IMPS/NEFT/UPI</div>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => setDisbursementType("link")}
                              className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                                disbursementType === "link"
                                  ? "border-[#1E293B] dark:border-slate-300 bg-slate-100/80 dark:bg-slate-800 text-slate-900 dark:text-white ring-1 ring-[#1E293B]/20 dark:ring-slate-300/20 shadow-sm"
                                  : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600"
                              }`}
                            >
                              <div className={`p-2 rounded-lg shrink-0 ${disbursementType === "link" ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-500"}`}>
                                <LinkIcon className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold">Payout Link</div>
                                <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">Send link via SMS & WhatsApp</div>
                              </div>
                            </button>
                          </div>
                        </div>

                        {/* Transfer Rail options or Link details */}
                        {disbursementType === "direct" ? (
                          <div className="space-y-1.5">
                            <label className="text-xs font-bold text-neutral-800 dark:text-neutral-200 block">
                              Transfer Rail (RazorpayX)
                            </label>
                            <div className="grid grid-cols-4 gap-2">
                              {["IMPS", "NEFT", "RTGS", "UPI"].map((m) => (
                                <button
                                  type="button"
                                  key={m}
                                  onClick={() => setPayoutMode(m)}
                                  className={`py-2 text-center rounded-xl font-bold text-xs transition-all cursor-pointer ${
                                    payoutMode === m
                                      ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white shadow-sm ring-2 ring-[#1E293B]/20 dark:ring-slate-300/20"
                                      : "bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-700"
                                  }`}
                                >
                                  {m}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-start gap-2.5">
                            <ExternalLink className="w-4 h-4 text-[#1E293B] dark:text-slate-200 shrink-0 mt-0.5" />
                            <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                              <span className="font-bold text-[#1E293B] dark:text-white">Payout Link Dispatch:</span> A secure claiming link will be dispatched to host contact (<span className="font-mono">{selectedHost?.phone || selectedHost?.email || "on file"}</span>). The host selects their preferred bank or UPI ID to receive funds.
                            </div>
                          </div>
                        )}

                        {/* Narration & Admin Audit Notes */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-xs font-bold text-neutral-800 dark:text-neutral-200 block">
                              Statement Narration
                            </label>
                            <Input
                              value={narration}
                              onChange={(e) => setNarration(e.target.value)}
                              placeholder="e.g., Host Settlement"
                              className="h-9 text-xs bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-xs font-bold text-neutral-800 dark:text-neutral-200 block">
                              Audit Remark / Ledger Note
                            </label>
                            <Input
                              value={adminNotes}
                              onChange={(e) => setAdminNotes(e.target.value)}
                              placeholder="Optional notes for internal ledger"
                              className="h-9 text-xs bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* MODAL FOOTER */}
                  <div className="px-6 py-3.5 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-neutral-900/80 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
                    <div className="text-xs text-neutral-600 dark:text-neutral-400">
                      Disbursing <strong className="text-slate-900 dark:text-white font-bold">₹{Math.round(numAmt).toLocaleString()}</strong> to <strong className="text-slate-900 dark:text-white font-bold">{selectedHost.name}</strong> via <strong className="text-[#1E293B] dark:text-slate-100">{disbursementType === "link" ? "Payout Link" : payoutMode}</strong>
                    </div>

                    <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsModalOpen(false)}
                        disabled={submitting}
                        className="h-9 px-4 text-xs font-semibold border-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={isDisburseDisabled}
                        className="h-9 px-5 text-xs font-bold bg-[#1E293B] hover:bg-[#0F172A] dark:bg-[#334155] dark:hover:bg-slate-600 text-white shadow-sm disabled:opacity-40 cursor-pointer"
                      >
                        {submitting
                          ? "Processing..."
                          : disbursementType === "link"
                          ? `Dispatch Link (₹${Math.round(numAmt).toLocaleString()})`
                          : `Disburse ₹${Math.round(numAmt).toLocaleString()}`}
                      </Button>
                    </div>
                  </div>
                </form>
              );
            })()}
          </DialogContent>
        </Dialog>
      </div>
    </ScrollArea>
  );
}
