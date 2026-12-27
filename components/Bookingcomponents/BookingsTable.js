import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SortableTableHead } from "@/components/ui/data-table-controls";
import { StatusBadge } from "./StatusBadge";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Building2, Tent, Home, Hotel, Users, Eye, MoreVertical } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const propertyIcons = {
  Villa: <Home className="h-4 w-4" />,
  Hotels: <Hotel className="h-4 w-4" />,
  Cottages: <Building2 className="h-4 w-4" />,
  Camping: <Tent className="h-4 w-4" />,
};

const formatCurrency = (amount, currency = "INR") => {
  if (!amount) return "₹0";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

export function BookingsTable({
  bookings,
  isLoading,
  onViewBooking,
  sortBy = "createdAt",
  sortOrder = "desc",
  onSort,
}) {
  const safeBookings = Array.isArray(bookings) ? bookings : [];

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden h-[45vh] flex justify-center items-center">
        <div className="p-6 text-center text-slate-500 dark:text-slate-400">
          <span className="loader2"></span>
        </div>
      </div>
    );
  }

  if (safeBookings.length === 0) {
    return (
      <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden">
        <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          No bookings found matching your filters.
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden shadow-2xs">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50 dark:bg-[#0F172A]/70 hover:bg-slate-50 dark:hover:bg-[#0F172A]/70 border-b border-slate-200 dark:border-slate-700/80">
              <SortableTableHead
                label="Booking ID"
                sortKey="createdAt"
                activeSortBy={sortBy}
                activeSortOrder={sortOrder}
                onSort={onSort}
              />
              <TableHead className="font-semibold">Property</TableHead>
              <TableHead className="font-semibold">Customer</TableHead>
              <SortableTableHead
                label="Dates"
                sortKey="checkIn"
                activeSortBy={sortBy}
                activeSortOrder={sortOrder}
                onSort={onSort}
              />
              <TableHead className="font-semibold">Guests</TableHead>
              <SortableTableHead
                label="Amount"
                sortKey="totalAmount"
                activeSortBy={sortBy}
                activeSortOrder={sortOrder}
                onSort={onSort}
              />
              <SortableTableHead
                label="Status"
                sortKey="status"
                activeSortBy={sortBy}
                activeSortOrder={sortOrder}
                onSort={onSort}
              />
              <SortableTableHead
                label="Payment"
                sortKey="paymentStatus"
                activeSortBy={sortBy}
                activeSortOrder={sortOrder}
                onSort={onSort}
              />
              <TableHead className="font-semibold">Mode</TableHead>
              <TableHead className="font-semibold text-right w-14">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {safeBookings.map((booking, idx) => {
              const idStr = booking?._id ? String(booking._id).slice(-8).toUpperCase() : "N/A";
              const unitsCount = booking?.items?.length || 0;
              const checkInDate = booking?.checkIn ? new Date(booking.checkIn) : null;
              const checkOutDate = booking?.checkOut ? new Date(booking.checkOut) : null;

              return (
                <TableRow
                  key={booking?._id || `booking-${idx}`}
                  className="group hover:bg-slate-50/80 dark:hover:bg-slate-800/60 border-b border-slate-100 dark:border-slate-700/60"
                >
                  <TableCell className="font-mono text-xs text-slate-700 dark:text-slate-300">
                    {idStr}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-md bg-slate-100 dark:bg-[#0F172A]/80 text-[#1E293B] dark:text-slate-200 border border-slate-200/70 dark:border-slate-700/70">
                        {propertyIcons[booking?.propertyType] || (
                          <Building2 className="h-3.5 w-3.5" />
                        )}
                      </div>
                      <div>
                        <div className="font-semibold text-xs text-slate-900 dark:text-white leading-tight">
                          {booking?.propertyType || "Property"}
                        </div>
                        <div className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                          {unitsCount} {unitsCount === 1 ? "unit" : "units"}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <div className="font-medium text-xs text-slate-900 dark:text-white leading-tight">
                        {booking?.customerDetails?.firstName || ""}{" "}
                        {booking?.customerDetails?.lastName || "Guest"}
                      </div>
                      <div className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                        {booking?.customerDetails?.email || ""}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-xs leading-tight tabular-nums">
                      <div className="text-slate-800 dark:text-slate-200">
                        {checkInDate && !isNaN(checkInDate) ? format(checkInDate, "MMM dd, yyyy") : "-"}
                      </div>
                      <div className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                        to {checkOutDate && !isNaN(checkOutDate) ? format(checkOutDate, "MMM dd, yyyy") : "-"}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1 text-xs">
                      <Users className="h-3 w-3 text-slate-400" />
                      <span className="tabular-nums">
                        {booking?.guests?.adults || 0}A
                        {(booking?.guests?.children || 0) > 0 &&
                          `, ${booking.guests.children}C`}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="tabular-nums">
                      <div className="font-semibold text-xs text-slate-900 dark:text-white">
                        {formatCurrency(
                          booking?.pricing?.totalAmount || 0,
                          booking?.pricing?.currency || "INR"
                        )}
                      </div>
                      {booking?.coupon?.applied && (
                        <div className="text-[0.6875rem] text-emerald-600 dark:text-emerald-400">
                          -{formatCurrency(booking?.coupon?.discountAmount || 0)}
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={booking?.status || "pending"} type="booking" />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={booking?.paymentStatus || "pending"} type="payment" />
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        booking?.bookingMode === "online"
                          ? "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-600 text-[0.6875rem]"
                          : "bg-slate-50 dark:bg-[#0F172A] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 text-[0.6875rem]"
                      }
                    >
                      {booking?.bookingMode || "standard"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Actions for booking ${idStr}`}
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
                          onSelect={() => onViewBooking && onViewBooking(booking)}
                          className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800"
                        >
                          <Eye className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                          <span>View Booking Details</span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
