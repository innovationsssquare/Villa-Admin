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
  Scale,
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

const PayoutDetailsModal = ({
  payout,
  isOpen,
  onClose,
  onRequestPayout,
  onResetFailedPayout,
  onReconcileTax,
}) => {
  if (!payout) return null;

  const financials = payout?.financials || {};
  const pgFee = financials?.paymentGatewayFee || {};
  const eligibility = payout?.releaseEligibility || null;
  const recon = payout?.reconciliation || {};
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
              {payout?.ownerDetails?.gstin && (
                <p className="text-[11px] font-mono text-sky-700 dark:text-sky-300 mt-0.5">
                  GSTIN: {payout.ownerDetails.gstin}
                </p>
              )}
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
                <div className="flex items-center gap-1.5 flex-wrap">
                  <PayoutStatusBadge
                    status={payout?.bookingStatus || "confirmed"}
                    type="booking"
                  />
                  {payout?.liveBookingPayoutStatus && (
                    <span className="text-[10px] font-mono text-muted-foreground">
                      payout: {payout.liveBookingPayoutStatus}
                    </span>
                  )}
                </div>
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

              {/* Tax on Commission & Statutory Breakdown */}
              <div className="border border-border rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-1">
                  <p className="font-medium text-foreground">
                    Tax &amp; Statutory Breakdown
                  </p>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                    {financials?.accommodationGst?.treatment === "SEC_52_TCS"
                      ? "Sec 52 · Registered (0.5% TCS)"
                      : financials?.accommodationGst?.treatment === "SEC_9_5_ECO"
                      ? "Sec 9(5) · Unregistered"
                      : "Legacy"}
                  </span>
                </div>
                <div className="space-y-1 text-sm">
                  {(financials?.taxableBookingAmount || 0) > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Taxable Stay Value (excl. GST)</span>
                      <span className="font-medium text-foreground">
                        {formatCurrency(financials.taxableBookingAmount, financials?.currency)}
                      </span>
                    </div>
                  )}
                  {(financials?.accommodationGst?.totalAmount || 0) > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>
                        Accomm. GST ({financials.accommodationGst.rate || 0}%) —{" "}
                        {financials.accommodationGst.treatment === "SEC_52_TCS"
                          ? "Passed to Host"
                          : "Withheld (Sec 9(5))"}
                      </span>
                      <span>
                        {formatCurrency(financials.accommodationGst.totalAmount, financials?.currency)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-muted-foreground">
                    <span>GST on Commission ({financials?.taxOnCommission?.gstRate || 0}% · SAC 998599)</span>
                    <span>
                      {formatCurrency(
                        financials?.taxOnCommission?.gstAmount || 0,
                        financials?.currency
                      )}
                    </span>
                  </div>
                  {(financials?.tcs?.amount || 0) > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>GST TCS Sec 52 ({financials.tcs.rate || 0.5}%)</span>
                      <span>
                        {formatCurrency(financials.tcs.amount, financials?.currency)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-muted-foreground">
                    <span>
                      TDS Sec 393(1)/194-O ({financials?.tdsDetails?.rate ?? financials?.taxOnCommission?.tdsRate ?? 0}%)
                      {financials?.tdsDetails?.reason === "individual_huf_below_5l"
                        ? " · ≤ ₹5L Exempt"
                        : financials?.tdsDetails?.reason === "no_pan_5pct"
                        ? " · No PAN"
                        : ""}
                    </span>
                    <span>
                      {formatCurrency(
                        financials?.taxOnCommission?.tdsAmount || 0,
                        financials?.currency
                      )}
                    </span>
                  </div>
                  {financials?.tdsDetails?.fyThresholdCrossed && (
                    <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                      FY ₹5L TDS threshold crossed on this booking — review catch-up deduction with CA.
                    </p>
                  )}
                  <Separator className="my-2" />
                  <div className="flex justify-between font-medium text-foreground">
                    <span>Total Taxes Deducted from Payout</span>
                    <span>
                      {formatCurrency(
                        financials?.taxOnCommission?.totalTax || 0,
                        financials?.currency
                      )}
                    </span>
                  </div>
                  {(financials?.statutoryLiabilities?.totalRemittable || 0) > 0 && (
                    <div className="flex justify-between text-xs font-semibold text-sky-700 dark:text-sky-300 pt-1">
                      <span>Statutory Remittable to Govt</span>
                      <span>
                        {formatCurrency(
                          financials.statutoryLiabilities.totalRemittable,
                          financials?.currency
                        )}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Payment Gateway Fee & Platform Recovery (Separated Fields) */}
              <div className="border border-border rounded-lg p-3 space-y-1.5 text-sm">
                <div className="flex items-center justify-between flex-wrap gap-1">
                  <span className="font-medium text-foreground">
                    Gateway Fee &amp; Platform Recovery
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                    {pgFee.recoveryPolicy || "unclassified_disabled"} · Tax: {pgFee.providerTaxStatus || "unknown"}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Gateway Fee (excl. GST)</span>
                    <span className="text-foreground font-medium">
                      {pgFee.gatewayFeeExclGst !== null && pgFee.gatewayFeeExclGst !== undefined
                        ? formatCurrency(pgFee.gatewayFeeExclGst, financials?.currency)
                        : "Unknown"}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Provider GST</span>
                    <span className="text-foreground font-medium">
                      {pgFee.gatewayProviderGst !== null && pgFee.gatewayProviderGst !== undefined
                        ? formatCurrency(pgFee.gatewayProviderGst, financials?.currency)
                        : "Unknown"}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Total Gateway Deduction</span>
                    <span className="text-foreground font-medium">
                      {pgFee.totalGatewayDeduction !== null && pgFee.totalGatewayDeduction !== undefined
                        ? formatCurrency(pgFee.totalGatewayDeduction, financials?.currency)
                        : "Unknown"}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Recovery Taxable Base</span>
                    <span className="text-foreground font-medium">
                      {formatCurrency(pgFee.platformRecoveryTaxableAmount || 0, financials?.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Recovery Output GST</span>
                    <span className="text-foreground font-medium">
                      {formatCurrency(pgFee.platformRecoveryOutputGst || 0, financials?.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Total Host Recovery</span>
                    <span className="text-foreground font-semibold">
                      {formatCurrency(pgFee.totalRecoveryFromHost ?? pgFee.amount ?? 0, financials?.currency)}
                    </span>
                  </div>
                </div>
                {eligibility && !eligibility.allowed && (
                  <p className="text-[11px] font-mono text-rose-600 dark:text-rose-400 pt-1">
                    Release blocked: {(eligibility.blockers || []).join(", ")}
                  </p>
                )}
                {recon?.status && recon.status !== "none" && (
                  <p className="text-[11px] text-muted-foreground pt-0.5">
                    Reconciliation: <strong className="capitalize">{recon.status}</strong>
                    {recon.approvedTaxTreatment ? ` (${recon.approvedTaxTreatment})` : ""}
                    {Array.isArray(recon.history) && recon.history.length > 0
                      ? ` · ${recon.history.length} history entry(ies)`
                      : ""}
                  </p>
                )}
              </div>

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

          {/* Action Buttons */}
          {onReconcileTax && !["completed", "cancelled"].includes(payout?.payoutStatus) && (
            <div className="pt-2">
              <Button
                variant="outline"
                onClick={() => onReconcileTax(payout)}
                className="w-full border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Scale className="h-4 w-4 mr-2" />
                {payout?.payoutStatus === "on_hold" || payout?.reconciliation?.status === "review_required"
                  ? "Reconcile Tax / GST (Required)"
                  : "Reconcile Tax / GST"}
              </Button>
            </div>
          )}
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
