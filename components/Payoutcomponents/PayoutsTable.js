import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SortableTableHead } from "@/components/ui/data-table-controls";
import { Eye, Send, RotateCcw, Scale, Building2, Tent, Home, Hotel, Loader2, MoreVertical } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { format } from "date-fns";
import PayoutStatusBadge from "./PayoutStatusBadge";

const PropertyIcon = ({ type = "" }) => {
  const iconProps = { className: "h-4 w-4 text-muted-foreground" };
  switch (String(type).toLowerCase()) {
    case "villa":
      return <Home {...iconProps} />;
    case "camping":
      return <Tent {...iconProps} />;
    case "cottages":
      return <Building2 {...iconProps} />;
    case "hotels":
      return <Hotel {...iconProps} />;
    default:
      return <Building2 {...iconProps} />;
  }
};

const formatCurrency = (amount, currency = "INR") => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency || "INR",
    minimumFractionDigits: 2,
  }).format(amount || 0);
};

const PayoutsTable = ({
  payouts,
  onViewPayout,
  onRequestPayout,
  onResetFailedPayout,
  onReconcileTax,
  isLoading = false,
  sortBy = "createdAt",
  sortOrder = "desc",
  onSort,
}) => {
  const safePayouts = Array.isArray(payouts) ? payouts : [];

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] overflow-hidden shadow-2xs">
      <Table>
        <TableHeader>
          <TableRow className="bg-slate-50 dark:bg-[#0F172A]/70 hover:bg-slate-50 dark:hover:bg-[#0F172A]/70 border-b border-slate-200 dark:border-slate-700/80">
            <SortableTableHead
              label="Reference"
              sortKey="createdAt"
              activeSortBy={sortBy}
              activeSortOrder={sortOrder}
              onSort={onSort}
              className="font-semibold text-foreground"
            />
            <SortableTableHead
              label="Property"
              sortKey="propertyName"
              activeSortBy={sortBy}
              activeSortOrder={sortOrder}
              onSort={onSort}
              defaultOrder="asc"
              className="font-semibold text-foreground"
            />
            <TableHead className="font-semibold text-foreground">
              Owner
            </TableHead>
            <SortableTableHead
              label="Check-in/out"
              sortKey="checkIn"
              activeSortBy={sortBy}
              activeSortOrder={sortOrder}
              onSort={onSort}
              className="font-semibold text-foreground"
            />
            <SortableTableHead
              label="Booking Amt"
              sortKey="bookingAmount"
              activeSortBy={sortBy}
              activeSortOrder={sortOrder}
              onSort={onSort}
              align="right"
              className="font-semibold text-foreground text-right"
            />
            <SortableTableHead
              label="Commission"
              sortKey="commissionAmount"
              activeSortBy={sortBy}
              activeSortOrder={sortOrder}
              onSort={onSort}
              align="right"
              className="font-semibold text-foreground text-right"
            />
            <SortableTableHead
              label="Net Payout"
              sortKey="netPayout"
              activeSortBy={sortBy}
              activeSortOrder={sortOrder}
              onSort={onSort}
              align="right"
              className="font-semibold text-foreground text-right"
            />
            <SortableTableHead
              label="Status"
              sortKey="payoutStatus"
              activeSortBy={sortBy}
              activeSortOrder={sortOrder}
              onSort={onSort}
              defaultOrder="asc"
              className="font-semibold text-foreground"
            />
            <TableHead className="font-semibold text-foreground text-right w-14">
              Actions
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            <TableRow>
              <TableCell
                colSpan={9}
                className="text-center py-12 text-muted-foreground"
              >
                <div className="flex flex-col items-center justify-center gap-2">
                  <Loader2 className="h-6 w-6 animate-spin text-[#1E293B] dark:text-slate-200" />
                  <span className="text-xs">Loading payouts...</span>
                </div>
              </TableCell>
            </TableRow>
          ) : safePayouts.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={9}
                className="text-center py-8 text-muted-foreground"
              >
                No payouts found
              </TableCell>
            </TableRow>
          ) : (
            safePayouts.map((payout, idx) => {
              const createdDate = payout?.createdAt ? new Date(payout.createdAt) : null;
              const checkInDate = payout?.checkIn ? new Date(payout.checkIn) : null;
              const checkOutDate = payout?.checkOut ? new Date(payout.checkOut) : null;

              return (
                <TableRow
                  key={payout?._id || `payout-${idx}`}
                  className="hover:bg-muted/30 dark:hover:bg-neutral-800/40 border-b border-border dark:border-neutral-800/60"
                >
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-mono text-sm font-medium text-foreground">
                        #{payout?.bookingReference || "N/A"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {createdDate && !isNaN(createdDate) ? format(createdDate, "dd MMM yyyy") : "-"}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <PropertyIcon type={payout?.propertyType} />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-foreground truncate max-w-[150px]">
                          {payout?.propertyName || "Property"}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {payout?.propertyType || ""}
                        </span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-foreground">
                        {payout?.ownerDetails?.name || "Host"}
                      </span>
                      <span className="text-xs text-muted-foreground truncate max-w-[150px]">
                        {payout?.ownerDetails?.email || ""}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col text-sm">
                      <span className="text-foreground">
                        {checkInDate && !isNaN(checkInDate) ? format(checkInDate, "dd MMM") : "-"}
                      </span>
                      <span className="text-muted-foreground">
                        {checkOutDate && !isNaN(checkOutDate) ? format(checkOutDate, "dd MMM yyyy") : "-"}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <span className="font-medium text-foreground">
                      {formatCurrency(
                        payout?.financials?.bookingAmount || 0,
                        payout?.financials?.currency
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-col items-end">
                      <span className="font-medium text-info">
                        {formatCurrency(
                          payout?.financials?.commissionAmount || 0,
                          payout?.financials?.currency
                        )}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {payout?.financials?.commissionRate || 0}%
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <span className="font-semibold text-success">
                      {formatCurrency(
                        payout?.financials?.netPayout || 0,
                        payout?.financials?.currency
                      )}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1 items-start">
                      <PayoutStatusBadge
                        status={payout?.payoutStatus || "pending"}
                      />
                      {(() => {
                        const regime =
                          payout?.financials?.accommodationGst?.treatment ||
                          payout?.ownerDetails?.taxRegime ||
                          "LEGACY";
                        if (regime === "SEC_52_TCS") {
                          return (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200/70 dark:border-sky-800/70">
                              Sec 52 · TCS
                            </span>
                          );
                        }
                        if (regime === "SEC_9_5_ECO") {
                          return (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/70">
                              Sec 9(5)
                            </span>
                          );
                        }
                        return null;
                      })()}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Actions for payout ${payout?.bookingReference || "N/A"}`}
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
                          #{payout?.bookingReference || "N/A"}
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                        <DropdownMenuItem
                          onSelect={() => onViewPayout && onViewPayout(payout)}
                          className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800"
                        >
                          <Eye className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                          <span>View Payout Details</span>
                        </DropdownMenuItem>
                        {onReconcileTax && (
                          <DropdownMenuItem
                            onSelect={() => onReconcileTax(payout)}
                            className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800"
                          >
                            <Scale className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                            <span>
                              {payout?.payoutStatus === "completed" || payout?.payoutStatus === "cancelled"
                                ? "View Tax Reconciliation"
                                : "Reconcile Tax / GST"}
                            </span>
                          </DropdownMenuItem>
                        )}
                        {["pending", "eligible"].includes(payout?.payoutStatus) && (
                          <DropdownMenuItem
                            onSelect={() => onRequestPayout && onRequestPayout(payout)}
                            className="cursor-pointer text-xs font-medium text-emerald-700 dark:text-emerald-400 focus:bg-slate-100 dark:focus:bg-slate-800"
                          >
                            <Send className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>{payout?.payoutStatus === "pending" ? "Early Payout (Override)" : "Pay / Request Payout"}</span>
                          </DropdownMenuItem>
                        )}
                        {payout?.payoutStatus === "failed" && onResetFailedPayout && (
                          <DropdownMenuItem
                            onSelect={() => onResetFailedPayout(payout)}
                            className="cursor-pointer text-xs font-medium text-amber-700 dark:text-amber-400 focus:bg-slate-100 dark:focus:bg-slate-800"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                            <span>Reset for Retry</span>
                          </DropdownMenuItem>
                        )}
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
  );
};

export default PayoutsTable;
