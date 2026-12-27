"use client";
import { useState, useMemo, useEffect, useCallback } from "react";
import {
  CalendarDays,
  CreditCard,
  IndianRupee,
  TrendingUp,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BookingsPagination } from "@/components/Bookingcomponents/BookingsPagination";
import { BookingsTable } from "@/components/Bookingcomponents/BookingsTable";
import { BookingsFilters } from "@/components/Bookingcomponents/BookingsFilters";
import { StatsCard } from "@/components/Bookingcomponents/StatsCard";
import { ScrollArea } from "@/components/ui/scroll-area";
import { BookingDetailsModal } from "@/components/Bookingcomponents/BookingDetailsModal";
import { useDispatch, useSelector } from "react-redux";
import { fetchAllBookings } from "@/lib/Redux/Slices/bookingSlice";

const defaultFilters = {
  page: 1,
  limit: 20,
  sortBy: "createdAt",
  sortOrder: "desc",
};

export default function AdminBookings() {
  const [filters, setFilters] = useState(defaultFilters);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const dispatch = useDispatch();
  const { bookings, loading, error, pagination, stats: serverStats } = useSelector(
    (state) => state.booking
  );

  // Initialize filters from URL query params (e.g. ?status=cancellation_requested&search=...)
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const sp = new URLSearchParams(window.location.search);
        const s = sp.get("status");
        const q = sp.get("search");
        if (s || q) {
          setFilters((prev) => ({
            ...prev,
            ...(s ? { status: s } : {}),
            ...(q ? { search: q } : {}),
            page: 1,
          }));
          if (q) setDebouncedSearch(q.trim());
        }
      } catch {}
    });
    return () => {
      active = false;
    };
  }, []);

  // Debounce backend search input so typing doesn't hammer the API
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch((filters.search || "").trim());
    }, 300);
    return () => clearTimeout(t);
  }, [filters.search]);

  const queryPayload = useMemo(
    () => ({
      page: filters.page || 1,
      limit: filters.limit || 20,
      sortBy: filters.sortBy || "createdAt",
      sortOrder: filters.sortOrder || "desc",
      search: debouncedSearch,
      status: filters.status,
      paymentStatus: filters.paymentStatus,
      propertyType: filters.propertyType,
      startDate: filters.startDate,
      endDate: filters.endDate,
    }),
    [
      filters.page,
      filters.limit,
      filters.sortBy,
      filters.sortOrder,
      debouncedSearch,
      filters.status,
      filters.paymentStatus,
      filters.propertyType,
      filters.startDate,
      filters.endDate,
    ]
  );

  useEffect(() => {
    dispatch(fetchAllBookings(queryPayload));
  }, [queryPayload, dispatch]);

  const safeBookings = useMemo(
    () => (Array.isArray(bookings) ? bookings : []),
    [bookings]
  );

  // Use authoritative backend aggregate stats when provided; fallback clearly to current page only if unavailable
  const stats = useMemo(() => {
    if (serverStats && typeof serverStats === "object") {
      return {
        totalBookings: serverStats.totalBookings ?? pagination?.total ?? safeBookings.length,
        totalRevenue: serverStats.totalRevenue ?? 0,
        completedBookings: serverStats.completedBookings ?? 0,
        paidBookings: serverStats.paidBookings ?? 0,
        pendingCancellationCount: serverStats.pendingCancellationCount ?? 0,
        isAuthoritative: true,
      };
    }

    const confirmedOrCompletedBookings = safeBookings.filter(
      (b) =>
        (b?.status === "confirmed" || b?.status === "completed") &&
        b?.paymentStatus !== "unpaid" &&
        b?.bookingMode !== "offline" &&
        !b?.isOffline
    );

    return {
      totalBookings: pagination?.total ?? safeBookings.length,
      totalRevenue: confirmedOrCompletedBookings.reduce(
        (sum, b) => sum + (b?.pricing?.totalAmount || 0),
        0
      ),
      completedBookings: safeBookings.filter((b) => b?.status === "completed").length,
      paidBookings: safeBookings.filter(
        (b) => b?.paymentStatus === "fully_paid" || b?.paymentStatus === "paid"
      ).length,
      pendingCancellationCount: safeBookings.filter(
        (b) => b?.status === "cancellation_requested" || b?.cancellation?.requested
      ).length,
      isAuthoritative: false,
    };
  }, [serverStats, pagination?.total, safeBookings]);

  const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount || 0);

  const handleFilterChange = useCallback((newFilters) => {
    setFilters((prev) => ({
      ...newFilters,
      page: newFilters.page ?? (newFilters.search !== prev.search ? 1 : 1),
    }));
  }, []);

  const handleReset = useCallback(() => {
    setDebouncedSearch("");
    setFilters(defaultFilters);
  }, []);

  const handlePageChange = useCallback((page) => {
    setFilters((prev) => ({ ...prev, page }));
  }, []);

  const handleLimitChange = useCallback((limit) => {
    setFilters((prev) => ({ ...prev, limit, page: 1 }));
  }, []);

  const handleViewBooking = useCallback((booking) => {
    setSelectedBooking(booking);
    setIsModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
    setSelectedBooking(null);
  }, []);

  const handleRefresh = useCallback(() => {
    dispatch(fetchAllBookings(queryPayload));
  }, [dispatch, queryPayload]);

  return (
    <ScrollArea className="pb-4 bg-[#F8FAFC] dark:bg-[#0F172A] h-[calc(100vh-44px)] text-slate-900 dark:text-slate-100 transition-colors">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-4 py-2.5 space-y-2.5">
        {/* Stats Grid (authoritative backend counts — hardcoded trend % removed) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <StatsCard
            title={stats.isAuthoritative ? "Total Bookings" : "Total Bookings (Page)"}
            value={stats.totalBookings}
            icon={CalendarDays}
          />
          <StatsCard
            title={stats.isAuthoritative ? "Total Revenue" : "Revenue (Page)"}
            value={formatCurrency(stats.totalRevenue)}
            icon={IndianRupee}
          />
          <StatsCard
            title="Completed"
            value={stats.completedBookings}
            icon={TrendingUp}
          />
          <StatsCard
            title="Paid"
            value={stats.paidBookings}
            icon={CreditCard}
          />
        </div>

        {/* Non-destructive error state preserving last loaded rows */}
        {error && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 flex items-center justify-between gap-2 text-xs text-rose-800 dark:text-rose-200">
            <span>Failed to refresh bookings: {String(error)}</span>
            <Button
              size="sm"
              variant="outline"
              onClick={handleRefresh}
              className="h-7 text-xs border-rose-300 dark:border-rose-700 hover:bg-rose-100 dark:hover:bg-rose-900/40"
            >
              <RefreshCw className="w-3 h-3 mr-1" /> Retry
            </Button>
          </div>
        )}

        {/* Cancellation Requests Alert Banner */}
        {stats.pendingCancellationCount > 0 && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 bg-amber-500/20 rounded-md text-amber-600 dark:text-amber-400 shrink-0">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div>
                <p className="font-semibold text-xs">
                  {stats.pendingCancellationCount} Cancellation Request{stats.pendingCancellationCount > 1 ? "s" : ""} Awaiting Admin Decision
                </p>
                <p className="text-[0.6875rem] text-amber-800/80 dark:text-amber-300/80">
                  Guest cancellation requests halted pending review &amp; manual refund authorization.
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="border-amber-500/50 hover:bg-amber-500/20 h-7 text-xs shrink-0 font-semibold"
              onClick={() => handleFilterChange({ ...filters, status: "cancellation_requested", page: 1 })}
            >
              Filter ({stats.pendingCancellationCount})
            </Button>
          </div>
        )}

        {/* Filters */}
        <BookingsFilters
          filters={filters}
          onFilterChange={handleFilterChange}
          onReset={handleReset}
        />

        {/* Table */}
        <BookingsTable
          bookings={safeBookings}
          onViewBooking={handleViewBooking}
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
        <BookingsPagination
          page={pagination?.page || 1}
          totalPages={pagination?.totalPages || 1}
          total={pagination?.total || 0}
          limit={pagination?.limit || 20}
          onPageChange={handlePageChange}
          onLimitChange={handleLimitChange}
        />

        <BookingDetailsModal
          booking={selectedBooking}
          open={isModalOpen}
          onClose={handleCloseModal}
          onRefresh={handleRefresh}
        />
      </div>
    </ScrollArea>
  );
}
