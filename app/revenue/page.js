"use client";
import { useState, useMemo, useEffect, useRef } from "react";
import { IndianRupee, Clock, CheckCircle2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { useToast } from "@/components/ui/toast-provider";
import StatsCard from "@/components/Payoutcomponents/StatsCard";
import PayoutsFilters from "@/components/Payoutcomponents/PayoutsFilters";
import PayoutsTable from "@/components/Payoutcomponents/PayoutsTable";
import PayoutsPagination from "@/components/Payoutcomponents/PayoutsPagination";
import PayoutDetailsModal from "@/components/Payoutcomponents/PayoutDetailsModal";
import ReconcileTaxModal from "@/components/Payoutcomponents/ReconcileTaxModal";
import RequestPayoutModal from "@/components/Payoutcomponents/RequestPayoutModal";
import PayoutSuccessModal from "@/components/Payoutcomponents/PayoutSuccessModal";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useDispatch, useSelector } from "react-redux";
import { fetchAllpayout } from "@/lib/Redux/Slices/payoutSlice";
import { adminExecutePayout, adminResetFailedPayout } from "@/lib/API/Payout/AdminPayout";

const AdminPayouts = () => {
  const dispatch = useDispatch();
  const { addToast } = useToast();
  const [filters, setFilters] = useState({
    page: 1,
    limit: 10,
    sortBy: "createdAt",
    sortOrder: "desc",
  });
  const [selectedPayout, setSelectedPayout] = useState(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [payoutToReconcile, setPayoutToReconcile] = useState(null);
  const [isReconcileModalOpen, setIsReconcileModalOpen] = useState(false);
  const [payoutToRequest, setPayoutToRequest] = useState(null);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [allowEarlyPending, setAllowEarlyPending] = useState(false);
  const [payoutResult, setPayoutResult] = useState(null);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const { payouts, loading, error, pagination, stats: serverStats } = useSelector(
    (state) => state.payout
  );

  // Apply ?status= query param safely on client (avoids SSR Suspense & cascading effect warnings)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const statusParam = params.get("status");
    if (statusParam && ["pending", "eligible", "processing", "completed", "failed", "on_hold"].includes(statusParam)) {
      const timer = setTimeout(() => {
        setFilters((prev) => ({ ...prev, payoutStatus: statusParam, page: 1 }));
      }, 0);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, []);

  // Fetch paginated data & overall platform stats on filter/page change
  useEffect(() => {
    dispatch(fetchAllpayout(filters));
  }, [dispatch, filters]);

  const safePayouts = useMemo(() => {
    return Array.isArray(payouts) ? payouts : [];
  }, [payouts]);

  // Overall database statistics (independent of current page/pagination)
  const stats = useMemo(() => {
    return {
      totalPending: serverStats?.totalPending ?? 0,
      totalCompleted: serverStats?.totalCompleted ?? 0,
      pendingAmount: serverStats?.pendingAmount ?? 0,
      totalCommission: serverStats?.totalCommission ?? 0,
      totalRevenue: serverStats?.totalRevenue ?? 0,
    };
  }, [serverStats]);

  const totalPages = pagination?.totalPages || 1;
  const totalRecords = pagination?.total ?? safePayouts.length;

  const handleViewPayout = (payout) => {
    setSelectedPayout(payout);
    setIsDetailsModalOpen(true);
  };

  const handleRequestPayout = (payout) => {
    setPayoutToRequest(payout);
    setAllowEarlyPending(false);
    setIsRequestModalOpen(true);
  };

  const handleOpenReconcileTax = (payout) => {
    setPayoutToReconcile(payout);
    setIsReconcileModalOpen(true);
  };

  const handleReconciled = async (_reconData, payoutId) => {
    const action = await dispatch(fetchAllpayout(filters));
    const refreshedRows = action?.payload?.data;
    if (Array.isArray(refreshedRows)) {
      const updated = refreshedRows.find((r) => String(r._id) === String(payoutId));
      if (updated) {
        setPayoutToReconcile(updated);
        if (selectedPayout && String(selectedPayout._id) === String(payoutId)) {
          setSelectedPayout(updated);
        }
      }
    }
  };

  const processingRef = useRef(false);
  const resettingRef = useRef(false);

  const handleResetFailedPayout = async (payout) => {
    if (!payout?._id || resettingRef.current) return;
    resettingRef.current = true;
    const refLabel = payout.bookingReference || payout._id?.slice(-8);
    const toastId = toast.loading(`Resetting failed payout #${refLabel}...`);
    try {
      const res = await adminResetFailedPayout(
        payout._id,
        "Admin reset from Revenue & Commission console"
      );
      if (res?.success) {
        toast.success(res.message || "Payout reset for retry.", { id: toastId });
        setIsDetailsModalOpen(false);
        setSelectedPayout(null);
        dispatch(fetchAllpayout(filters));
      } else {
        toast.error(res?.message || "Failed to reset payout.", { id: toastId });
      }
    } catch (err) {
      toast.error(err?.message || "Unexpected error resetting payout.", { id: toastId });
    } finally {
      resettingRef.current = false;
    }
  };

  // Live dynamic payout execution via backend & RazorpayX
  const handleConfirmPayout = async (payout) => {
    if (!payout || processingRef.current || isProcessing) return;
    processingRef.current = true;

    const netPayout = payout.financials?.netPayout || 0;
    const hostName = payout.ownerDetails?.name || "Host";
    const propertyName = payout.propertyName || "Property";
    const toastId = toast.loading(`Processing payout of ₹${Number(netPayout).toLocaleString("en-IN")}...`, {
      description: `Disbursing funds to ${hostName} via RazorpayX IMPS...`,
    });

    try {
      setIsProcessing(true);
      const res = await adminExecutePayout({
        ownerId: payout.ownerId || payout.ownerDetails?._id,
        payoutId: payout._id,
        amount: netPayout,
        mode: "IMPS",
        narration: `Payout Ref #${payout.bookingReference || payout._id?.slice(-8)}`,
        adminNotes: `Admin processed payout via RazorpayX for ${propertyName}`,
        allowEarlyPendingPayout: payout.payoutStatus === "pending" && allowEarlyPending,
      });

      if (res?.success) {
        const ref = res.data?.utr || res.data?.payoutId || "Pending";
        const isCompleted = res.data?.status === "completed";
        const bankAcc = payout.ownerDetails?.bankAccount;
        const destinationAccount = bankAcc?.accountNumber
          ? `•••• ${String(bankAcc.accountNumber).slice(-4)} (${bankAcc.bankName || "Bank"})`
          : payout.ownerDetails?.upiId || "Registered Account";

        // Store result for the confirmation success alert dialog
        setPayoutResult({
          amount: netPayout,
          utr: ref,
          payoutId: res.data?.payoutId || payout._id,
          hostName: hostName,
          propertyName: propertyName,
          destinationAccount: destinationAccount,
          mode: res.data?.mode || "IMPS",
        });

        // Toast notification with truthful status
        toast.success(isCompleted ? "Payout Disbursed Successfully" : "Payout Initiated (Processing)", {
          id: toastId,
          description: isCompleted
            ? `₹${Number(netPayout).toLocaleString("en-IN")} transferred to ${hostName} (UTR: ${ref})`
            : `₹${Number(netPayout).toLocaleString("en-IN")} queued/processing for ${hostName} (Ref: ${ref})`,
          duration: 6000,
        });

        // 3. Close the request prompt and trigger the rich Alert Modal
        setIsRequestModalOpen(false);
        setIsDetailsModalOpen(false);
        setPayoutToRequest(null);
        setSelectedPayout(null);
        setAllowEarlyPending(false);
        setIsSuccessModalOpen(true);

        // Refresh live data and overall platform statistics
        dispatch(fetchAllpayout(filters));
      } else {
        toast.error(res?.message || "Failed to initiate payout", {
          id: toastId,
        });
        if (addToast) {
          addToast({
            title: "Payout Failed",
            description: res?.message || "Failed to initiate payout via RazorpayX.",
            variant: "destructive",
          });
        }
      }
    } catch (err) {
      console.error("Payout execution error:", err);
      toast.error(err?.message || "An unexpected error occurred while executing payout", {
        id: toastId,
      });
      if (addToast) {
        addToast({
          title: "Execution Error",
          description: err?.message || "An unexpected error occurred while executing payout",
          variant: "destructive",
        });
      }
    } finally {
      processingRef.current = false;
      setIsProcessing(false);
    }
  };

  const handleResetFilters = () => {
    setFilters({ page: 1, limit: 10 });
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount || 0);
  };

  return (
    <ScrollArea className="pb-4 bg-[#F8FAFC] dark:bg-[#0F172A] h-[calc(100vh-44px)] text-slate-900 dark:text-slate-100 transition-colors">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-4 py-2.5 space-y-2.5">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <StatsCard
            title="Pending Payouts"
            value={stats.totalPending.toString()}
            icon={Clock}
            iconColor="text-warning"
          />
          <StatsCard
            title="Completed Payouts"
            value={stats.totalCompleted.toString()}
            icon={CheckCircle2}
            iconColor="text-success"
          />
          <StatsCard
            title="Pending Amount"
            value={formatCurrency(stats.pendingAmount)}
            icon={IndianRupee}
            iconColor="text-warning"
          />
          <StatsCard
            title="Total Commission"
            value={formatCurrency(stats.totalCommission)}
            icon={AlertTriangle}
            iconColor="text-info"
          />
        </div>

        {/* Filters */}
        <PayoutsFilters
          filters={filters}
          onFilterChange={setFilters}
          onReset={handleResetFilters}
        />

        {/* Table */}
        <PayoutsTable
          payouts={safePayouts}
          onViewPayout={handleViewPayout}
          onRequestPayout={handleRequestPayout}
          onResetFailedPayout={handleResetFailedPayout}
          onReconcileTax={handleOpenReconcileTax}
          isLoading={loading}
          sortBy={filters.sortBy || "createdAt"}
          sortOrder={filters.sortOrder || "desc"}
          onSort={(nextSortBy, nextSortOrder) =>
            setFilters((prev) => ({
              ...prev,
              sortBy: nextSortBy,
              sortOrder: nextSortOrder,
              page: 1,
            }))
          }
        />

        {/* Pagination */}
        <PayoutsPagination
          currentPage={filters.page || 1}
          totalPages={totalPages}
          totalRecords={totalRecords}
          limit={filters.limit || 10}
          onPageChange={(page) => setFilters({ ...filters, page })}
          onLimitChange={(limit) => setFilters({ ...filters, limit, page: 1 })}
        />

        {/* Modals */}
        <PayoutDetailsModal
          payout={selectedPayout}
          isOpen={isDetailsModalOpen}
          onClose={() => {
            setIsDetailsModalOpen(false);
            setSelectedPayout(null);
          }}
          onRequestPayout={handleRequestPayout}
          onResetFailedPayout={handleResetFailedPayout}
          onReconcileTax={handleOpenReconcileTax}
        />

        <ReconcileTaxModal
          payout={payoutToReconcile}
          isOpen={isReconcileModalOpen}
          onClose={() => {
            setIsReconcileModalOpen(false);
            setPayoutToReconcile(null);
          }}
          onReconciled={handleReconciled}
        />

        <RequestPayoutModal
          payout={payoutToRequest}
          isOpen={isRequestModalOpen}
          onClose={() => {
            setIsRequestModalOpen(false);
            setPayoutToRequest(null);
            setAllowEarlyPending(false);
          }}
          onConfirm={handleConfirmPayout}
          isLoading={isProcessing}
          allowEarlyPending={allowEarlyPending}
          onAllowEarlyPendingChange={setAllowEarlyPending}
        />

        {/* Payout Disbursed Success Alert Modal */}
        <PayoutSuccessModal
          isOpen={isSuccessModalOpen}
          onClose={() => {
            setIsSuccessModalOpen(false);
            setPayoutResult(null);
          }}
          payoutResult={payoutResult}
        />
      </div>
    </ScrollArea>
  );
};

export default AdminPayouts;
