import { useState, useEffect } from "react";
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon, RotateCcw, Search, X } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

export function BookingsFilters({ filters, onFilterChange, onReset }) {
  const [searchTerm, setSearchTerm] = useState(filters.search || "");

  useEffect(() => {
    setSearchTerm(filters.search || "");
  }, [filters.search]);

  // Debounce search input by 400ms to avoid firing on every keystroke
  useEffect(() => {
    const handler = setTimeout(() => {
      if (searchTerm !== (filters.search || "")) {
        onFilterChange({
          ...filters,
          search: searchTerm,
          page: 1,
        });
      }
    }, 400);

    return () => clearTimeout(handler);
  }, [searchTerm]);

  const handleChange = (key, value) => {
    onFilterChange({
      ...filters,
      [key]: value === "all" ? undefined : value,
      page: 1,
    });
  };

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
  };

  const handleClearSearch = () => {
    setSearchTerm("");
    onFilterChange({
      ...filters,
      search: "",
      page: 1,
    });
  };

  const hasActiveFilters = Boolean(
    filters.search ||
    filters.status ||
    filters.paymentStatus ||
    filters.propertyType ||
    filters.startDate ||
    filters.endDate
  );

  return (
    <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700/80 p-3 shadow-2xs space-y-2.5">
      {/* Search and Filters Bar */}
      <div className="flex flex-wrap items-end gap-2">
        {/* Search Input */}
        <div className="flex flex-col gap-1 flex-1 min-w-[210px]">
          <label className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400">
            Search Bookings
          </label>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input
              type="text"
              placeholder="Guest, phone, email, ID, villa..."
              value={searchTerm}
              onChange={handleSearchChange}
              className="pl-8 pr-8 h-8 text-xs bg-slate-50 dark:bg-[#0F172A]/80 border-slate-200 dark:border-slate-700"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded-full"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Status Filter */}
        <div className="flex flex-col gap-1 min-w-[135px]">
          <label className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400">
            Booking Status
          </label>
          <Select
            value={filters.status || "all"}
            onValueChange={(value) => handleChange("status", value)}
          >
            <SelectTrigger className="h-8 text-xs bg-slate-50 dark:bg-[#0F172A]/80 border-slate-200 dark:border-slate-700">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="cancellation_requested">Cancellation Requests ⚠️</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="confirmed">Confirmed</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Payment Status Filter */}
        <div className="flex flex-col gap-1 min-w-[135px]">
          <label className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400">
            Payment Status
          </label>
          <Select
            value={filters.paymentStatus || "all"}
            onValueChange={(value) => handleChange("paymentStatus", value)}
          >
            <SelectTrigger className="h-8 text-xs bg-slate-50 dark:bg-[#0F172A]/80 border-slate-200 dark:border-slate-700">
              <SelectValue placeholder="All Payments" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Payments</SelectItem>
              <SelectItem value="unpaid">Unpaid</SelectItem>
              <SelectItem value="partially_paid">Partially Paid</SelectItem>
              <SelectItem value="fully_paid">Fully Paid</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Property Type Filter */}
        <div className="flex flex-col gap-1 min-w-[130px]">
          <label className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400">
            Property Type
          </label>
          <Select
            value={filters.propertyType || "all"}
            onValueChange={(value) => handleChange("propertyType", value)}
          >
            <SelectTrigger className="h-8 text-xs bg-slate-50 dark:bg-[#0F172A]/80 border-slate-200 dark:border-slate-700">
              <SelectValue placeholder="All Properties" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Properties</SelectItem>
              <SelectItem value="Villa">Villa</SelectItem>
              <SelectItem value="Hotels">Hotels</SelectItem>
              <SelectItem value="Cottages">Cottages</SelectItem>
              <SelectItem value="Camping">Camping</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Start Date with Calendar */}
        <div className="flex flex-col gap-1 min-w-[125px]">
          <label className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400">
            From Date
          </label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "h-8 px-2.5 text-xs justify-start text-left font-normal bg-slate-50 dark:bg-[#0F172A]/80 border-slate-200 dark:border-slate-700",
                  !filters.startDate && "text-slate-400"
                )}
              >
                <CalendarIcon className="mr-1.5 h-3.5 w-3.5" />
                {filters.startDate
                  ? format(new Date(filters.startDate), "MMM dd, yyyy")
                  : "Select date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={
                  filters.startDate ? new Date(filters.startDate) : undefined
                }
                onSelect={(date) => handleChange("startDate", date)}
                initialFocus
                className="pointer-events-auto"
              />
            </PopoverContent>
          </Popover>
        </div>

        {/* End Date with Calendar */}
        <div className="flex flex-col gap-1 min-w-[125px]">
          <label className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400">
            To Date
          </label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "h-8 px-2.5 text-xs justify-start text-left font-normal bg-slate-50 dark:bg-[#0F172A]/80 border-slate-200 dark:border-slate-700",
                  !filters.endDate && "text-slate-400"
                )}
              >
                <CalendarIcon className="mr-1.5 h-3.5 w-3.5" />
                {filters.endDate
                  ? format(new Date(filters.endDate), "MMM dd, yyyy")
                  : "Select date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={
                  filters.endDate ? new Date(filters.endDate) : undefined
                }
                onSelect={(date) => handleChange("endDate", date)}
                initialFocus
                className="pointer-events-auto"
              />
            </PopoverContent>
          </Popover>
        </div>

        {/* Reset Button */}
        {hasActiveFilters && onReset && (
          <Button
            variant="outline"
            onClick={onReset}
            className="h-8 px-2.5 text-xs gap-1.5 border-dashed border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        )}
      </div>
    </div>
  );
}
