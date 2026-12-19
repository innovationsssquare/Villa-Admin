import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import PayoutStatusBadge from "./PayoutStatusBadge";
import {
  Building2,
  User,
  Calendar,
  IndianRupee,
  Percent,
  Send,
  Clock,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ExternalLink,
} from "lucide-react";

const extractSafePayoutLink = (remarks = "") => {
  if (typeof remarks !== "string") return null;
  const match = remarks.match(/https:\/\/rzp\.io\/[A-Za-z0-9_-]+/);
  return match ? match[0] : null;
};

const formatCurrency = (amount, currency = "INR") => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency || "INR",
    minimumFractionDigits: 2,
  }).format(amount || 0);
};

const PayoutDetailsModal = ({ payout, isOpen, onClose, onRequestPayout, onResetFailedPayout }) => {
  if (!payout) return null;

  const financials = payout?.financials || {};
  const checkInDate = payout?.checkIn ? new Date(payout.checkIn) : null;
  const checkOutDate = payout?.checkOut ? new Date(payout.checkOut) : null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-card">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span className="text-xl">Payout Details</span>
            <PayoutStatusBadge status={payout?.payoutStatus || "pending"} type="payout" />
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Booking Reference & Property */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-muted/30 rounded-lg p-4">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <Building2 className="h-4 w-4" />
                <span className="text-sm font-medium">Property</span>
              </div>
              <p className="font-semibold text-foreground">
                {payout?.propertyName || "Property"}
              </p>
              <p className="text-sm text-muted-foreground">
                {payout?.propertyType || ""}
              </p>
              <p className="text-xs text-muted-foreground mt-1 font-mono">
                Ref: #{payout?.bookingReference || "N/A"}
              </p>
            </div>

            <div className="bg-muted/30 rounded-lg p-4">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <User className="h-4 w-4" />
                <span className="text-sm font-medium">Owner</span>
              </div>
              <p className="font-semibold text-foreground">
                {payout?.ownerDetails?.name || "Host"}
              </p>
              <p className="text-sm text-muted-foreground">
                {payout?.ownerDetails?.email || ""}
              </p>
            </div>
          </div>

          {/* Booking Dates */}
          <div className="bg-muted/30 rounded-lg p-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-3">
              <Calendar className="h-4 w-4" />
              <span className="text-sm font-medium">Booking Period</span>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Check-in</p>
                <p className="font-medium text-foreground">
                  {checkInDate && !isNaN(checkInDate) ? format(checkInDate, "dd MMM yyyy") : "-"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Check-out</p>
                <p className="font-medium text-foreground">
                  {checkOutDate && !isNaN(checkOutDate) ? format(checkOutDate, "dd MMM yyyy") : "-"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Booking Status</p>
                <PayoutStatusBadge
                  status={payout?.bookingStatus || "confirmed"}
                  type="booking"
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Financial Breakdown */}
          <div>
            <div className="flex items-center gap-2 text-muted-foreground mb-4">
              <IndianRupee className="h-4 w-4" />
              <span className="text-sm font-medium">Financial Breakdown</span>
            </div>

            <div className="space-y-3">
              {/* Booking Amount */}
              <div className="flex justify-between items-center py-2 px-3 bg-muted/20 rounded">
                <span className="text-muted-foreground">Booking Amount</span>
                <span className="font-semibold text-foreground">
                  {formatCurrency(
                    financials?.bookingAmount || 0,
                    financials?.currency
                  )}
                </span>
              </div>

              {/* Commission */}
              <div className="border border-border rounded-lg p-3">
                <div className="flex justify-between items-center mb-2">
                  <div className="flex items-center gap-2">
                    <Percent className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium text-foreground">
                      Platform Commission
                    </span>
                  </div>
                  <span className="text-info font-semibold">
                    {formatCurrency(
                      financials?.commissionAmount || 0,
                      financials?.currency
                    )}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Rate</span>
                    <span>{financials?.commissionRate || 0}%</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Type</span>
                    <span className="capitalize">
                      {financials?.commissionType || "percentage"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Tax on Commission */}
              <div className="border border-border rounded-lg p-3">
                <p className="font-medium text-foreground mb-2">
                  Tax on Commission
                </p>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>TDS ({financials?.taxOnCommission?.tdsRate || 0}%)</span>
                    <span>
                      {formatCurrency(
                        financials?.taxOnCommission?.tdsAmount || 0,
                        financials?.currency
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>GST ({financials?.taxOnCommission?.gstRate || 0}%)</span>
                    <span>
                      {formatCurrency(
                        financials?.taxOnCommission?.gstAmount || 0,
                        financials?.currency
                      )}
                    </span>
                  </div>
                  <Separator className="my-2" />
                  <div className="flex justify-between font-medium text-foreground">
                    <span>Total Tax</span>
                    <span>
                      {formatCurrency(
                        financials?.taxOnCommission?.totalTax || 0,
                        financials?.currency
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Payment Gateway Fee */}
              {(financials?.paymentGatewayFee?.amount || 0) > 0 && (
                <div className="flex justify-between items-center py-2 px-3 bg-muted/20 rounded">
                  <span className="text-muted-foreground">
                    Gateway Fee ({financials?.paymentGatewayFee?.rate || 0}%)
                  </span>
                  <span className="text-foreground">
                    {formatCurrency(
                      financials?.paymentGatewayFee?.amount || 0,
                      financials?.currency
                    )}
                  </span>
                </div>
              )}

              {/* Admin Earnings */}
              <div className="bg-info/10 border border-info/30 rounded-lg p-3">
                <p className="font-medium text-info mb-2">Admin Earnings</p>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Commission</span>
                    <span>
                      {formatCurrency(
                        financials?.adminEarnings?.commission || 0,
                        financials?.currency
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Tax Collected</span>
                    <span>
                      {formatCurrency(
                        financials?.adminEarnings?.tax || 0,
                        financials?.currency
                      )}
                    </span>
                  </div>
                </div>
                <Separator className="my-2" />
                <div className="flex justify-between font-semibold text-info">
                  <span>Total Admin Earnings</span>
                  <span>
                    {formatCurrency(
                      financials?.adminEarnings?.total || 0,
                      financials?.currency
                    )}
                  </span>
                </div>
              </div>

              {/* Payout Summary */}
              <div className="bg-success/10 border border-success/30 rounded-lg p-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Gross Payout</span>
                    <span>
                      {formatCurrency(
                        financials?.grossPayout || 0,
                        financials?.currency
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Deductions</span>
                    <span>
                      -{" "}
                      {formatCurrency(
                        financials?.deductions || 0,
                        financials?.currency
                      )}
                    </span>
                  </div>
                  <Separator />
                  <div className="flex justify-between text-lg font-bold text-success">
                    <span>Net Payout</span>
                    <span>
                      {formatCurrency(
                        financials?.netPayout || 0,
                        financials?.currency
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <Separator />

          {/* Payout Schedule */}
          <div className="bg-muted/30 rounded-lg p-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-3">
              <Clock className="h-4 w-4" />
              <span className="text-sm font-medium">Payout Schedule</span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Type</p>
                <p className="font-medium text-foreground capitalize">
                  {payout?.payoutSchedule?.type ? String(payout.payoutSchedule.type).replace("_", " ") : "Standard"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Hold Period</p>
                <p className="font-medium text-foreground">
                  {payout?.payoutSchedule?.holdPeriod || 0} days
                </p>
              </div>
            </div>
          </div>

          {/* Refund & Dispute Status */}
          <div className="grid grid-cols-2 gap-4">
            <div
              className={`rounded-lg p-4 ${
                payout?.refund?.isRefunded ? "bg-destructive/10" : "bg-muted/30"
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                {payout?.refund?.isRefunded ? (
                  <XCircle className="h-4 w-4 text-destructive" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-success" />
                )}
                <span className="text-sm font-medium text-foreground">
                  Refund Status
                </span>
              </div>
              <p
                className={`font-medium ${
                  payout?.refund?.isRefunded ? "text-destructive" : "text-success"
                }`}
              >
                {payout?.refund?.isRefunded ? "Refunded" : "No Refund"}
              </p>
            </div>

            <div
              className={`rounded-lg p-4 ${
                payout?.dispute?.isDisputed ? "bg-warning/10" : "bg-muted/30"
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                {payout?.dispute?.isDisputed ? (
                  <AlertTriangle className="h-4 w-4 text-warning" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-success" />
                )}
                <span className="text-sm font-medium text-foreground">
                  Dispute Status
                </span>
              </div>
              <p
                className={`font-medium ${
                  payout?.dispute?.isDisputed ? "text-warning" : "text-success"
                }`}
              >
                {payout?.dispute?.isDisputed ? "Disputed" : "No Dispute"}
              </p>
            </div>
          </div>

          {/* Transaction Details */}
          {payout?.payoutTransactions && payout.payoutTransactions.length > 0 && (
            <div className="space-y-2.5">
              {payout.payoutTransactions.map((txn, idx) => (
                <div
                  key={`${txn.razorpayPayoutId || txn.transactionId || "txn"}-${idx}`}
                  className="bg-slate-50 dark:bg-[#0F172A]/60 border border-slate-200 dark:border-slate-700 rounded-lg p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-xs font-semibold text-foreground">
                        Payout Transaction #{idx + 1} — ₹{Number(txn.amount || 0).toLocaleString("en-IN")}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-foreground font-semibold uppercase">
                      {txn.status || "processing"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">UTR / Transaction ID</p>
                      <p className="font-mono text-xs font-semibold text-foreground mt-0.5 break-all">
                        {txn.utr || txn.transactionId || "N/A"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Payment Method</p>
                      <p className="text-xs font-medium text-foreground capitalize mt-0.5">
                        {txn.paymentMethod?.replace("_", " ") || "Bank Transfer"}
                      </p>
                    </div>
                    {txn.transactionDate && (
                      <div>
                        <p className="text-xs text-muted-foreground">Disbursed At</p>
                        <p className="text-xs font-medium text-foreground mt-0.5">
                          {format(new Date(txn.transactionDate), "dd MMM yyyy, hh:mm a")}
                        </p>
                      </div>
                    )}
                    {txn.remarks && (
                      <div>
                        <p className="text-xs text-muted-foreground">Remarks</p>
                        <p className="text-xs font-medium text-foreground mt-0.5 break-words">
                          {txn.remarks}
                        </p>
                        {extractSafePayoutLink(txn.remarks) && (
                          <a
                            href={extractSafePayoutLink(txn.remarks)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 mt-1 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Open Payout Link
                          </a>
                        )}
                      </div>
                    )}
                    {txn.failureReason && (
                      <div className="col-span-2">
                        <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                          Failure Reason: {txn.failureReason}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Action Button */}
          {["pending", "eligible"].includes(payout?.payoutStatus) && (
            <div className="pt-4">
              <Button
                onClick={() => onRequestPayout && onRequestPayout(payout)}
                className="w-full bg-success hover:bg-success/90 text-success-foreground"
              >
                <Send className="h-4 w-4 mr-2" />
                {payout?.payoutStatus === "pending"
                  ? "Early Payout via RazorpayX (Requires Override)"
                  : "Request Payout via Razorpay"}
              </Button>
            </div>
          )}
          {payout?.payoutStatus === "failed" && onResetFailedPayout && (
            <div className="pt-4">
              <Button
                variant="outline"
                onClick={() => onResetFailedPayout(payout)}
                className="w-full border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40"
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Reset Failed Payout for Retry
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PayoutDetailsModal;
