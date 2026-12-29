"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { buildWhatsAppInboxHref } from "@/lib/whatsappLink";
import { escapeCsvCell } from "@/lib/urlUtils";
import {
  CalendarDays,
  CreditCard,
  IndianRupee,
  Users,
  Search,
  RefreshCw,
  Copy,
  Building2,
  Home,
  Hotel,
  Tent,
  CheckCircle2,
  Eye,
  Megaphone,
  Phone,
  Mail,
  MapPin,
  MessageSquare,
  Sparkles,
  ShieldCheck,
  FileSpreadsheet,
  X,
  Radio,
  ExternalLink,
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
import { SortableTableHead, TablePaginationBar } from "@/components/ui/data-table-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/Bookingcomponents/StatusBadge";
import {
  GetOfflineBookingsAdmin,
  GetOfflinePromotionalUsers,
} from "@/lib/API/Booking/Booking";

const propertyIcons = {
  Villa: <Home className="h-4 w-4" />,
  Hotels: <Hotel className="h-4 w-4" />,
  Cottages: <Building2 className="h-4 w-4" />,
  Camping: <Tent className="h-4 w-4" />,
};

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount || 0);
};

export default function OfflineBookingsPage() {
  const [activeTab, setActiveTab] = useState("bookings"); // "bookings" | "audience"
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState([]);
  const [promotionalAudience, setPromotionalAudience] = useState([]);
  const [stats, setStats] = useState({
    totalOfflineBookings: 0,
    uniqueAudienceCount: 0,
    totalDirectAmount: 0,
    fullyPaidCount: 0,
    partiallyPaidCount: 0,
    unpaidCount: 0,
  });

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [propertyTypeFilter, setPropertyTypeFilter] = useState("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Server-side sorting & pagination (Bookings tab)
  const [bookingPage, setBookingPage] = useState(1);
  const [bookingLimit, setBookingLimit] = useState(20);
  const [bookingSortBy, setBookingSortBy] = useState("createdAt");
  const [bookingSortOrder, setBookingSortOrder] = useState("desc");
  const [bookingPagination, setBookingPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });

  // Server-side sorting & pagination (Audience tab)
  const [audiencePage, setAudiencePage] = useState(1);
  const [audienceLimit, setAudienceLimit] = useState(20);
  const [audienceSortBy, setAudienceSortBy] = useState("lastStayDate");
  const [audienceSortOrder, setAudienceSortOrder] = useState("desc");
  const [audiencePagination, setAudiencePagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });

  const [selectedBooking, setSelectedBooking] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [copiedNotification, setCopiedNotification] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setBookingPage(1);
      setAudiencePage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setBookingPage(1);
    setAudiencePage(1);
  }, [propertyTypeFilter, paymentStatusFilter, statusFilter]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [bookingsRes, audienceRes] = await Promise.all([
        GetOfflineBookingsAdmin({
          page: bookingPage,
          limit: bookingLimit,
          sortBy: bookingSortBy,
          sortOrder: bookingSortOrder,
          propertyType: propertyTypeFilter !== "all" ? propertyTypeFilter : undefined,
          paymentStatus: paymentStatusFilter !== "all" ? paymentStatusFilter : undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
          search: debouncedSearch || undefined,
        }),
        GetOfflinePromotionalUsers({
          page: audiencePage,
          limit: audienceLimit,
          sortBy: audienceSortBy,
          sortOrder: audienceSortOrder,
          propertyType: propertyTypeFilter !== "all" ? propertyTypeFilter : undefined,
          search: debouncedSearch || undefined,
        }),
      ]);

      if (bookingsRes?.success) {
        setBookings(bookingsRes.data || []);
        if (bookingsRes.pagination) setBookingPagination(bookingsRes.pagination);
        if (bookingsRes.stats) {
          setStats((prev) => ({
            ...prev,
            ...bookingsRes.stats,
          }));
        }
      }

      if (audienceRes?.success) {
        setPromotionalAudience(audienceRes.data || []);
        if (audienceRes.pagination) setAudiencePagination(audienceRes.pagination);
        setStats((prev) => ({
          ...prev,
          uniqueAudienceCount:
            audienceRes.pagination?.total ?? audienceRes.totalCount ?? audienceRes.data?.length ?? 0,
        }));
      }
    } catch (err) {
      console.warn("Failed to load offline bookings:", err?.message || err);
    } finally {
      setLoading(false);
    }
  }, [
    propertyTypeFilter,
    paymentStatusFilter,
    statusFilter,
    debouncedSearch,
    bookingPage,
    bookingLimit,
    bookingSortBy,
    bookingSortOrder,
    audiencePage,
    audienceLimit,
    audienceSortBy,
    audienceSortOrder,
  ]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredBookings = bookings;
  const filteredAudience = promotionalAudience;

  const handleResetFilters = () => {
    setSearch("");
    setPropertyTypeFilter("all");
    setPaymentStatusFilter("all");
    setStatusFilter("all");
  };

  const handleCopyPhoneNumbers = () => {
    const numbers = (activeTab === "bookings" ? filteredBookings : filteredAudience)
      .map((item) => (activeTab === "bookings" ? item.customerDetails?.mobile : item.mobile))
      .filter(Boolean);
    const unique = Array.from(new Set(numbers));
    if (unique.length > 0) {
      navigator.clipboard.writeText(unique.join(", "));
      setCopiedNotification(`Copied ${unique.length} phone numbers to clipboard!`);
      setTimeout(() => setCopiedNotification(""), 3500);
    }
  };

  const handleExportCSV = () => {
    const list = activeTab === "bookings" ? filteredBookings : filteredAudience;
    if (list.length === 0) return;

    const lines = [];
    if (activeTab === "bookings") {
      lines.push(
        "Booking ID,Guest Name,Mobile,Email,City,Property,Property Type,Check-In,Check-Out,Total Amount,Payment Status,Status"
      );
      list.forEach((b) => {
        const guest = b.customerDetails || {};
        const row = [
          escapeCsvCell(b._id),
          escapeCsvCell(`${guest.firstName || ""} ${guest.lastName || ""}`.trim()),
          escapeCsvCell(guest.mobile || ""),
          escapeCsvCell(guest.email || ""),
          escapeCsvCell(guest.city || ""),
          escapeCsvCell(b.propertySnapshot?.name || "Direct Host"),
          escapeCsvCell(b.propertyType || "Villa"),
          escapeCsvCell(b.checkIn ? new Date(b.checkIn).toLocaleDateString("en-IN") : ""),
          escapeCsvCell(b.checkOut ? new Date(b.checkOut).toLocaleDateString("en-IN") : ""),
          escapeCsvCell(b.pricing?.totalAmount || 0),
          escapeCsvCell(b.paymentStatus || "fully_paid"),
          escapeCsvCell(b.status || "confirmed"),
        ].join(",");
        lines.push(row);
      });
    } else {
      lines.push("First Name,Last Name,Mobile,Email,City,Total Visits,Last Booking Date");
      list.forEach((u) => {
        const row = [
          escapeCsvCell(u.firstName || ""),
          escapeCsvCell(u.lastName || ""),
          escapeCsvCell(u.mobile || ""),
          escapeCsvCell(u.email || ""),
          escapeCsvCell(u.city || ""),
          escapeCsvCell(u.bookingCount || 1),
          escapeCsvCell(
            u.lastBookingDate ? new Date(u.lastBookingDate).toLocaleDateString("en-IN") : ""
          ),
        ].join(",");
        lines.push(row);
      });
    }

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", objectUrl);
    link.setAttribute(
      "download",
      `offline_${activeTab}_export_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  };

  const handleOpenBookingDetails = (booking) => {
    setSelectedBooking(booking);
    setIsModalOpen(true);
  };

  return (
    <ScrollArea className="bg-[#F8FAFC] dark:bg-[#0F172A] h-[calc(100vh-44px)] pb-4 text-slate-900 dark:text-slate-100">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-4 py-2.5 space-y-2.5">
        {/* Compact Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-700/80">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Offline Bookings
              </h1>
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-[#1E293B] dark:text-slate-200 text-[0.6875rem] font-semibold">
                <Megaphone className="w-3 h-3" />
                Promotional Engine
              </div>
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[0.6875rem] font-semibold">
                <Radio className="w-2.5 h-2.5 text-emerald-500 animate-pulse" />
                Live Host Sync
              </div>
            </div>
            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
              Walk-in bookings registered by hosts • Isolated from platform online revenue
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={handleCopyPhoneNumbers}
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy ({promotionalAudience.length})
            </button>
            <button
              onClick={handleExportCSV}
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              Export CSV
            </button>
            <button
              onClick={fetchData}
              disabled={loading}
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              {loading ? "Syncing..." : "Sync"}
            </button>
          </div>
        </div>

        {copiedNotification && (
          <div className="px-3 py-2 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-lg text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            {copiedNotification}
          </div>
        )}

        {/* Executive KPI Deck */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {/* 1. Offline Bookings Card */}
          <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3 shadow-2xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Total Offline Stays
              </span>
              <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 text-[#1E293B] dark:text-slate-200">
                <CalendarDays className="w-4 h-4" />
              </div>
            </div>
            <div className="text-lg font-bold text-slate-900 dark:text-white tracking-tight tabular-nums">
              {stats.totalOfflineBookings}{" "}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">reservations</span>
            </div>
            <div className="text-[0.6875rem] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5 flex items-center">
              <CheckCircle2 className="w-3 h-3 mr-1" />
              Direct Host Walk-ins
            </div>
          </div>

          {/* 2. Promotional Audience Card */}
          <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3 shadow-2xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Audience
              </span>
              <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 text-[#1E293B] dark:text-slate-200">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="text-lg font-bold text-slate-900 dark:text-white tracking-tight tabular-nums">
              {stats.uniqueAudienceCount}{" "}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">verified</span>
            </div>
            <div className="text-[0.6875rem] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5 flex items-center">
              <Sparkles className="w-3 h-3 mr-1" />
              Marketing Targetable
            </div>
          </div>

          {/* 3. Host Direct Volume Card */}
          <div className="relative overflow-hidden rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-5 shadow-sm hover:shadow-md transition-all group">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Direct Host Volume
              </span>
              <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 text-[#1E293B] dark:text-slate-200">
                <IndianRupee className="w-4 h-4" />
              </div>
            </div>
            <div className="text-lg font-bold text-slate-900 dark:text-white tracking-tight tabular-nums">
              {formatCurrency(stats.totalDirectAmount)}
            </div>
            <div className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5">
              Isolated from Online Revenue
            </div>
          </div>

          {/* 4. Payment Settlement Card */}
          <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 p-3 shadow-2xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Host Settlement
              </span>
              <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 text-[#1E293B] dark:text-slate-200">
                <CreditCard className="w-4 h-4" />
              </div>
            </div>
            <div className="text-lg font-bold text-slate-900 dark:text-white tracking-tight tabular-nums">
              {stats.fullyPaidCount}{" "}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">fully paid</span>
            </div>
            <div className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5">
              {stats.partiallyPaidCount} partial • {stats.unpaidCount} unpaid
            </div>
          </div>
        </div>

        {/* Business Rule Banner */}
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-700/80 dark:bg-[#1E293B] px-3 py-2.5 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 text-[#1E293B] dark:text-slate-200 shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  Offline Direct Reservations & Revenue Isolation
                </h4>
                <Badge variant="outline" className="text-[0.625rem] bg-slate-50 dark:bg-[#0F172A] text-[#1E293B] dark:text-slate-200 border-slate-200 dark:border-slate-700">
                  Zero Platform Commission
                </Badge>
              </div>
              <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5">
                Walk-in dates block online calendar automatically while keeping finances separate from gateway revenue.
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyPhoneNumbers}
            className="h-7 px-2.5 text-xs bg-slate-50 dark:bg-[#0F172A]/80 border-slate-200 dark:border-slate-700 text-[#1E293B] dark:text-slate-200 shrink-0"
          >
            <Copy className="w-3 h-3 mr-1" />
            Copy Contacts
          </Button>
        </div>

        {/* Navigation Tabs & Filter Bar */}
        <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700/80 p-3 shadow-2xs space-y-2.5">
          {/* Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-slate-700/80">
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-[#0F172A]/80 border border-slate-200 dark:border-slate-700 rounded-lg w-fit">
              <button
                onClick={() => setActiveTab("bookings")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  activeTab === "bookings"
                    ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white shadow-2xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                All Offline Bookings ({bookings.length})
              </button>
              <button
                onClick={() => setActiveTab("audience")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
                  activeTab === "audience"
                    ? "bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white shadow-2xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Targetable Guests ({promotionalAudience.length})
              </button>
            </div>

            <div className="text-xs text-neutral-500 dark:text-neutral-400">
              Showing {activeTab === "bookings" ? filteredBookings.length : filteredAudience.length} records
            </div>
          </div>

          {/* Filters Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Guest, mobile, email, city..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 pr-8 h-10 text-sm bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Property Type Select */}
            <Select
              value={propertyTypeFilter}
              onValueChange={(val) => setPropertyTypeFilter(val)}
            >
              <SelectTrigger className="h-10 bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-sm">
                <SelectValue placeholder="Property Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Property Types</SelectItem>
                <SelectItem value="Villa">Villa</SelectItem>
                <SelectItem value="Camping">Camping</SelectItem>
                <SelectItem value="Cottages">Cottages</SelectItem>
                <SelectItem value="Hotels">Hotels</SelectItem>
              </SelectContent>
            </Select>

            {/* Payment Status Select */}
            <Select
              value={paymentStatusFilter}
              onValueChange={(val) => setPaymentStatusFilter(val)}
            >
              <SelectTrigger className="h-10 bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-sm">
                <SelectValue placeholder="Payment Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Payment Statuses</SelectItem>
                <SelectItem value="fully_paid">Fully Paid</SelectItem>
                <SelectItem value="partially_paid">Partially Paid</SelectItem>
                <SelectItem value="unpaid">Unpaid Direct</SelectItem>
              </SelectContent>
            </Select>

            {/* Booking Status Select */}
            <div className="flex items-center gap-2">
              <Select
                value={statusFilter}
                onValueChange={(val) => setStatusFilter(val)}
              >
                <SelectTrigger className="h-10 flex-1 bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-sm">
                  <SelectValue placeholder="Booking Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="confirmed">Confirmed</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                </SelectContent>
              </Select>

              {(search || propertyTypeFilter !== "all" || paymentStatusFilter !== "all" || statusFilter !== "all") && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleResetFilters}
                  className="h-10 px-3 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Reset
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Tables Section matching BookingsTable.js */}
        {activeTab === "bookings" ? (
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-neutral-200/80 dark:border-neutral-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-neutral-50/70 dark:bg-neutral-900/60 border-b border-neutral-200/80 dark:border-neutral-800">
                    <SortableTableHead
                      label="Ref ID"
                      sortKey="createdAt"
                      activeSortBy={bookingSortBy}
                      activeSortOrder={bookingSortOrder}
                      onSort={(k, o) => { setBookingSortBy(k); setBookingSortOrder(o); setBookingPage(1); }}
                      className="font-semibold text-xs"
                    />
                    <TableHead className="font-semibold text-xs">Guest Information (Promotion)</TableHead>
                    <TableHead className="font-semibold text-xs">Property</TableHead>
                    <SortableTableHead
                      label="Stay Dates"
                      sortKey="checkIn"
                      activeSortBy={bookingSortBy}
                      activeSortOrder={bookingSortOrder}
                      onSort={(k, o) => { setBookingSortBy(k); setBookingSortOrder(o); setBookingPage(1); }}
                      className="font-semibold text-xs"
                    />
                    <SortableTableHead
                      label="Direct Collection"
                      sortKey="totalAmount"
                      activeSortBy={bookingSortBy}
                      activeSortOrder={bookingSortOrder}
                      onSort={(k, o) => { setBookingSortBy(k); setBookingSortOrder(o); setBookingPage(1); }}
                      className="font-semibold text-xs"
                    />
                    <SortableTableHead
                      label="Payment"
                      sortKey="paymentStatus"
                      activeSortBy={bookingSortBy}
                      activeSortOrder={bookingSortOrder}
                      onSort={(k, o) => { setBookingSortBy(k); setBookingSortOrder(o); setBookingPage(1); }}
                      className="font-semibold text-xs"
                    />
                    <SortableTableHead
                      label="Status"
                      sortKey="status"
                      activeSortBy={bookingSortBy}
                      activeSortOrder={bookingSortOrder}
                      onSort={(k, o) => { setBookingSortBy(k); setBookingSortOrder(o); setBookingPage(1); }}
                      className="font-semibold text-xs"
                    />
                    <TableHead className="font-semibold text-xs text-right w-14">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-16 text-muted-foreground">
                        <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-[#1E293B] dark:text-slate-200" />
                        Loading offline bookings...
                      </TableCell>
                    </TableRow>
                  ) : filteredBookings.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-16 text-muted-foreground">
                        <Megaphone className="h-8 w-8 mx-auto mb-2 text-neutral-300 dark:text-neutral-700" />
                        No offline bookings found matching your filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredBookings.map((b) => {
                      const guest = b.customerDetails || {};
                      const checkIn = b.checkIn ? new Date(b.checkIn).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "-";
                      const checkOut = b.checkOut ? new Date(b.checkOut).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "-";
                      const idStr = b._id ? String(b._id).slice(-8).toUpperCase() : "N/A";

                      return (
                        <TableRow
                          key={b._id}
                          className="hover:bg-neutral-50/60 dark:hover:bg-neutral-900/40 border-b border-neutral-200/60 dark:border-neutral-800/60 transition-colors"
                        >
                          <TableCell className="font-mono text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                            #{idStr}
                          </TableCell>

                          <TableCell>
                            <div>
                              <div className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-1.5">
                                {guest.firstName || "Walk-in"} {guest.lastName || ""}
                                <span className="inline-block px-1.5 py-0.2 rounded text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800">
                                  Offline
                                </span>
                              </div>
                              <div className="text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-2 mt-0.5">
                                {guest.mobile && (
                                  <span className="flex items-center gap-1">
                                    <Phone className="w-3 h-3 text-neutral-400" />
                                    {guest.mobile}
                                  </span>
                                )}
                                {guest.city && (
                                  <span className="flex items-center gap-1">
                                    <MapPin className="w-3 h-3 text-neutral-400" />
                                    {guest.city}
                                  </span>
                                )}
                              </div>
                            </div>
                          </TableCell>

                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#1E293B] dark:text-slate-200">
                                {propertyIcons[b.propertyType] || <Building2 className="h-4 w-4" />}
                              </div>
                              <div>
                                <div className="font-semibold text-xs text-neutral-900 dark:text-white">
                                  {b.propertySnapshot?.name || "Direct Property"}
                                </div>
                                <div className="text-[11px] text-neutral-500">
                                  {b.propertyType || "Villa"}
                                </div>
                              </div>
                            </div>
                          </TableCell>

                          <TableCell>
                            <div className="text-xs">
                              <div className="font-semibold text-neutral-800 dark:text-neutral-200">{checkIn}</div>
                              <div className="text-neutral-500 text-[11px]">to {checkOut}</div>
                            </div>
                          </TableCell>

                          <TableCell>
                            <div>
                              <div className="font-bold text-sm text-neutral-900 dark:text-white">
                                {formatCurrency(b.pricing?.totalAmount || 0)}
                              </div>
                              <div className="text-[10px] text-neutral-400 font-medium">
                                Direct Host Walk-in
                              </div>
                            </div>
                          </TableCell>

                          <TableCell>
                            <StatusBadge status={b.paymentStatus || "fully_paid"} type="payment" />
                          </TableCell>

                          <TableCell>
                            <StatusBadge status={b.status || "confirmed"} type="booking" />
                          </TableCell>

                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button
                                  type="button"
                                  aria-label={`Actions for offline booking ${idStr}`}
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
                                  Booking #{idStr}
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                                <DropdownMenuItem
                                  onSelect={() => handleOpenBookingDetails(b)}
                                  className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800"
                                >
                                  <Eye className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                  <span>View Details</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
            <div className="p-2.5 border-t border-neutral-200/80 dark:border-neutral-800">
              <TablePaginationBar
                page={bookingPagination.page || bookingPage}
                limit={bookingPagination.limit || bookingLimit}
                total={bookingPagination.total || 0}
                totalPages={bookingPagination.totalPages || 1}
                itemLabel="offline bookings"
                onPageChange={(p) => setBookingPage(p)}
                onLimitChange={(l) => { setBookingLimit(l); setBookingPage(1); }}
              />
            </div>
          </div>
        ) : (
          <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden shadow-2xs">
            <div className="px-3 py-2.5 bg-slate-50/70 dark:bg-[#0F172A]/60 border-b border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#1E293B] dark:text-slate-200" />
                  Direct Walk-in Guests (Promotional Audience)
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Curated customer registry collected from offline bookings across all properties for WhatsApp and SMS discount broadcasting.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyPhoneNumbers}
                className="text-xs border-slate-200 dark:border-slate-700 hover:border-slate-400 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 mr-1" />
                Copy Numbers
              </Button>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-neutral-50/40 dark:bg-neutral-900/40 border-b border-neutral-200/80 dark:border-neutral-800">
                    <SortableTableHead
                      label="Customer Name"
                      sortKey="firstName"
                      activeSortBy={audienceSortBy}
                      activeSortOrder={audienceSortOrder}
                      onSort={(k, o) => { setAudienceSortBy(k); setAudienceSortOrder(o); setAudiencePage(1); }}
                      defaultOrder="asc"
                      className="font-semibold text-xs"
                    />
                    <SortableTableHead
                      label="Mobile Number (WhatsApp Target)"
                      sortKey="mobile"
                      activeSortBy={audienceSortBy}
                      activeSortOrder={audienceSortOrder}
                      onSort={(k, o) => { setAudienceSortBy(k); setAudienceSortOrder(o); setAudiencePage(1); }}
                      defaultOrder="asc"
                      className="font-semibold text-xs"
                    />
                    <SortableTableHead
                      label="Email"
                      sortKey="email"
                      activeSortBy={audienceSortBy}
                      activeSortOrder={audienceSortOrder}
                      onSort={(k, o) => { setAudienceSortBy(k); setAudienceSortOrder(o); setAudiencePage(1); }}
                      defaultOrder="asc"
                      className="font-semibold text-xs"
                    />
                    <SortableTableHead
                      label="Home City"
                      sortKey="city"
                      activeSortBy={audienceSortBy}
                      activeSortOrder={audienceSortOrder}
                      onSort={(k, o) => { setAudienceSortBy(k); setAudienceSortOrder(o); setAudiencePage(1); }}
                      defaultOrder="asc"
                      className="font-semibold text-xs"
                    />
                    <SortableTableHead
                      label="Offline Stays"
                      sortKey="totalStays"
                      activeSortBy={audienceSortBy}
                      activeSortOrder={audienceSortOrder}
                      onSort={(k, o) => { setAudienceSortBy(k); setAudienceSortOrder(o); setAudiencePage(1); }}
                      className="font-semibold text-xs"
                    />
                    <SortableTableHead
                      label="Recent Visit"
                      sortKey="lastStayDate"
                      activeSortBy={audienceSortBy}
                      activeSortOrder={audienceSortOrder}
                      onSort={(k, o) => { setAudienceSortBy(k); setAudienceSortOrder(o); setAudiencePage(1); }}
                      className="font-semibold text-xs"
                    />
                    <TableHead className="font-semibold text-xs text-right w-14">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-16 text-muted-foreground">
                        <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-[#1E293B] dark:text-slate-200" />
                        Loading promotional audience...
                      </TableCell>
                    </TableRow>
                  ) : filteredAudience.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-16 text-muted-foreground">
                        <Users className="h-8 w-8 mx-auto mb-2 text-neutral-300 dark:text-neutral-700" />
                        No promotional audience contacts found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredAudience.map((user, idx) => {
                      const cleanPhone = (user.mobile || "").replace(/\D/g, "");
                      const formattedPhone = cleanPhone.startsWith("91") ? cleanPhone : `91${cleanPhone}`;

                      return (
                        <TableRow
                          key={user._id || `${user.mobile}-${idx}`}
                          className="hover:bg-neutral-50/60 dark:hover:bg-neutral-900/40 border-b border-neutral-200/60 dark:border-neutral-800/60 transition-colors"
                        >
                          <TableCell>
                            <div className="font-bold text-sm text-neutral-900 dark:text-white">
                              {user.firstName || "Walk-in"} {user.lastName || ""}
                            </div>
                            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              Promotional Consent
                            </div>
                          </TableCell>

                          <TableCell>
                            <div className="font-mono text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                              {user.mobile || "-"}
                            </div>
                          </TableCell>

                          <TableCell>
                            <div className="text-xs text-neutral-600 dark:text-neutral-400">
                              {user.email || "-"}
                            </div>
                          </TableCell>

                          <TableCell>
                            <div className="text-xs text-neutral-600 dark:text-neutral-400 flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-neutral-400" />
                              {user.city || "Not Provided"}
                            </div>
                          </TableCell>

                          <TableCell>
                            <Badge variant="secondary" className="font-semibold text-xs bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300">
                              {user.bookingCount || 1} stays
                            </Badge>
                          </TableCell>

                          <TableCell>
                            <div className="text-xs text-neutral-500">
                              {user.lastBookingDate ? new Date(user.lastBookingDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "-"}
                            </div>
                          </TableCell>

                          <TableCell className="text-right">
                            {user.mobile ? (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <button
                                    type="button"
                                    aria-label={`Actions for ${user.firstName || "guest"}`}
                                    title="Actions"
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A]/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 transition-colors cursor-pointer"
                                  >
                                    <MoreVertical className="w-3.5 h-3.5" />
                                  </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                  align="end"
                                  className="w-52 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 shadow-lg"
                                >
                                  <DropdownMenuLabel className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 truncate">
                                    {user.firstName || "Walk-in"} {user.lastName || ""}
                                  </DropdownMenuLabel>
                                  <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                                  <DropdownMenuItem asChild className="cursor-pointer focus:bg-slate-100 dark:focus:bg-slate-800">
                                    <Link
                                      href={
                                        buildWhatsAppInboxHref({
                                          phone: formattedPhone,
                                          name: `${user.firstName || ""} ${user.lastName || ""}`.trim(),
                                          draft: `Hello ${user.firstName || "Guest"}, we have an exclusive seasonal discount for your next stay!`,
                                        }) || "/whatsapp"
                                      }
                                      className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400"
                                    >
                                      <MessageSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                      <span>Open in WhatsApp Inbox</span>
                                    </Link>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem asChild className="cursor-pointer focus:bg-slate-100 dark:focus:bg-slate-800">
                                    <a
                                      href={`tel:${user.mobile}`}
                                      className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                                    >
                                      <Phone className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                      <span>Call Guest</span>
                                    </a>
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
            <div className="p-2.5 border-t border-neutral-200/80 dark:border-neutral-800">
              <TablePaginationBar
                page={audiencePagination.page || audiencePage}
                limit={audiencePagination.limit || audienceLimit}
                total={audiencePagination.total || 0}
                totalPages={audiencePagination.totalPages || 1}
                itemLabel="guests"
                onPageChange={(p) => setAudiencePage(p)}
                onLimitChange={(l) => { setAudienceLimit(l); setAudiencePage(1); }}
              />
            </div>
          </div>
        )}

        {/* Offline Booking Details Dialog */}
        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogContent className="max-w-lg bg-white dark:bg-[#1E293B] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6 shadow-xl">
            <DialogHeader className="pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <DialogTitle className="text-lg font-bold flex items-center justify-between">
                <span>Offline Booking Details</span>
                <span className="text-xs font-mono text-neutral-400">
                  #{selectedBooking?._id?.slice(-8).toUpperCase()}
                </span>
              </DialogTitle>
            </DialogHeader>

            {selectedBooking && (
              <div className="space-y-4 pt-2">
                {/* Guest Profile Card */}
                <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800">
                  <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2">
                    Guest Information
                  </div>
                  <div className="text-base font-bold text-neutral-900 dark:text-white">
                    {selectedBooking.customerDetails?.firstName} {selectedBooking.customerDetails?.lastName}
                  </div>
                  <div className="grid grid-cols-2 gap-2 mt-2 text-xs text-neutral-600 dark:text-neutral-400">
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-neutral-400" />
                      {selectedBooking.customerDetails?.mobile || "N/A"}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-neutral-400" />
                      {selectedBooking.customerDetails?.email || "N/A"}
                    </div>
                    <div className="flex items-center gap-1.5 col-span-2">
                      <MapPin className="w-3.5 h-3.5 text-neutral-400" />
                      {selectedBooking.customerDetails?.city || "No City"}
                      {selectedBooking.customerDetails?.address ? `, ${selectedBooking.customerDetails?.address}` : ""}
                    </div>
                  </div>
                </div>

                {/* Stay Info */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800">
                    <span className="text-neutral-400 block mb-1">Check-In Date</span>
                    <span className="font-bold text-neutral-800 dark:text-neutral-200">
                      {selectedBooking.checkIn ? new Date(selectedBooking.checkIn).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "-"}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800">
                    <span className="text-neutral-400 block mb-1">Check-Out Date</span>
                    <span className="font-bold text-neutral-800 dark:text-neutral-200">
                      {selectedBooking.checkOut ? new Date(selectedBooking.checkOut).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "-"}
                    </span>
                  </div>
                </div>

                {/* Financial Details */}
                <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs text-slate-600 dark:text-slate-300 font-semibold block">
                        Direct Host Collection
                      </span>
                      <span className="text-lg font-black text-[#0F172A] dark:text-white">
                        {formatCurrency(selectedBooking.pricing?.totalAmount || 0)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-slate-500 block mb-1">Payment Status</span>
                      <StatusBadge status={selectedBooking.paymentStatus || "fully_paid"} type="payment" />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-2">
                    * This amount was paid directly to the host and is not counted toward platform gross revenue.
                  </p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-2">
                  {selectedBooking.customerDetails?.mobile && (
                    <Button
                      asChild
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Link
                        href={
                          buildWhatsAppInboxHref({
                            phone: selectedBooking.customerDetails.mobile,
                            name: `${selectedBooking.customerDetails?.firstName || ""} ${selectedBooking.customerDetails?.lastName || ""}`.trim(),
                            draft: `Hello ${selectedBooking.customerDetails?.firstName || "Guest"}, we are reaching out regarding your stay!`,
                          }) || "/whatsapp"
                        }
                      >
                        <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
                        WhatsApp Inbox
                      </Link>
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    className="flex-1 text-xs font-semibold cursor-pointer"
                    onClick={() => setIsModalOpen(false)}
                  >
                    Close
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </ScrollArea>
  );
}
