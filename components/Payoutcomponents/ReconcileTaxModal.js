"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import PayoutStatusBadge from "./PayoutStatusBadge";
import { adminReconcilePayoutTax } from "@/lib/API/Payout/AdminPayout";
import { format } from "date-fns";
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  History,
  FileCheck2,
  Lock,
  Loader2,
  Scale,
} from "lucide-react";

const TREATMENTS = [
  {
    value: "platform_bears",
    label: "Platform Bears Gateway Fee",
    desc: "Host recovery ₹0.00. Thevillacamp absorbs gateway cost; provider input GST stays separate.",
  },
  {
    value: "taxable_inclusive",
    label: "Taxable Recovery (GST-Inclusive)",
    desc: "Fixed recovery includes platform output GST (back-calculated at approved rate).",
  },
  {
    value: "taxable_exclusive",
    label: "Taxable Recovery (GST-Exclusive)",
    desc: "Adds platform output GST on top of verified taxable recovery base.",
  },
  {
    value: "pure_agent_rule33",
    label: "Pure Agent Exclusion (Rule 33)",
    desc: "Requires verified actual invoice fee + all 5 CGST Rule 33 conditions satisfied.",
  },
  {
    value: "confirmed_zero",
    label: "Confirmed Zero Gateway Fee",
    desc: "Actual provider fee verified as ₹0.00 (no platform recovery, ₹0 GST).",
  },
];

const RULE33_ITEMS = [
  {
    key: "actsOnAuthorization",
    label: "Platform acts solely on host authorization to pay the gateway on host's behalf",
  },
  {
    key: "thirdPartyLiability",
    label: "Payment obligation to the gateway legally rests on the host (third-party liability)",
  },
  {
    key: "billedSeparatelyAtActual",
    label: "Gateway charge is billed separately on the statement at exact actual invoice value",
  },
  {
    key: "noMarkup",
    label: "Zero markup or margin added above the actual third-party gateway charge",
  },
  {
    key: "noOwnUse",
    label: "Service is procured strictly for the host, not used for the platform's own business",
  },
];

const ZERO_RATE_TYPES = [
  { value: "exempt", label: "Exempt supply" },
  { value: "nil_rated", label: "Nil-rated supply" },
  { value: "non_gst", label: "Non-GST supply" },
  { value: "outside_scope", label: "Outside scope of GST" },
];

const toPaise = (v) => {
  const num = Number(v);
  return Number.isFinite(num) ? Math.round(num * 100) : 0;
};

const fromPaise = (p) => (Math.round(p) / 100);

const formatCurrency = (val, currency = "INR") => {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "Unknown";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency || "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(val));
};

const safeFormatDate = (d, fmt = "dd MMM yyyy, hh:mm a") => {
  if (!d) return "—";
  const parsed = new Date(d);
  return Number.isNaN(parsed.getTime()) ? "—" : format(parsed, fmt);
};

const getInitialTreatment = (payout) => {
  const prev = payout?.reconciliation?.approvedTaxTreatment;
  if (prev && TREATMENTS.some((t) => t.value === prev)) return prev;
  const pol = payout?.financials?.paymentGatewayFee?.recoveryPolicy;
  if (pol && TREATMENTS.some((t) => t.value === pol)) return pol;
  return "platform_bears";
};

const ReconcileTaxModal = ({ payout, isOpen, onClose, onReconciled }) => {
  const [treatment, setTreatment] = useState("platform_bears");
  const [supportingInvoiceRef, setSupportingInvoiceRef] = useState("");
  const [approvalNotes, setApprovalNotes] = useState("");
  const [actualRazorpayFee, setActualRazorpayFee] = useState("");
  const [razorpayChargedGst, setRazorpayChargedGst] = useState("");
  const [pgFeeGstRate, setPgFeeGstRate] = useState("18");
  const [recoveryEffectiveDate, setRecoveryEffectiveDate] = useState("");
  const [recoveryBaseAmount, setRecoveryBaseAmount] = useState("");
  const [recoveryBaseEvidenceRef, setRecoveryBaseEvidenceRef] = useState("");
  const [hostRecoveryAmount, setHostRecoveryAmount] = useState("");
  const [hostRecoveryEvidenceRef, setHostRecoveryEvidenceRef] = useState("");
  const [rule33Checklist, setRule33Checklist] = useState({
    actsOnAuthorization: false,
    thirdPartyLiability: false,
    billedSeparatelyAtActual: false,
    noMarkup: false,
    noOwnUse: false,
  });
  const [zeroRateDoc, setZeroRateDoc] = useState({
    type: "exempt",
    reference: "",
    effectiveDate: "",
    approvedBy: "",
    notes: "",
  });
  const [useReconciledPayments, setUseReconciledPayments] = useState(false);
  const [reconciledPayments, setReconciledPayments] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [resultData, setResultData] = useState(null);
  const lastLoadedKeyRef = useRef("");

  useEffect(() => {
    if (!isOpen) {
      lastLoadedKeyRef.current = "";
      return;
    }
    if (!payout) return;
    const key = String(payout._id || "");
    if (lastLoadedKeyRef.current === key) return;
    lastLoadedKeyRef.current = key;
    const pg = payout?.financials?.paymentGatewayFee || {};
    const existingChecklist = payout?.reconciliation?.rule33Checklist || {};
    const perPay = Array.isArray(pg.perPaymentBreakdown) ? pg.perPaymentBreakdown : [];

    setTreatment(getInitialTreatment(payout));
    setSupportingInvoiceRef(payout?.reconciliation?.supportingInvoiceRef || "");
    setApprovalNotes("");
    setActualRazorpayFee(
      pg.actualRazorpayFee !== null && pg.actualRazorpayFee !== undefined
        ? String(pg.actualRazorpayFee)
        : ""
    );
    setRazorpayChargedGst(
      pg.razorpayChargedGst !== null && pg.razorpayChargedGst !== undefined
        ? String(pg.razorpayChargedGst)
        : ""
    );
    setPgFeeGstRate(
      pg.gstRate !== null && pg.gstRate !== undefined && Number(pg.gstRate) > 0
        ? String(pg.gstRate)
        : "18"
    );
    setRecoveryEffectiveDate(
      pg.taxDate ||
        pg.recoveryGstRateEffectiveDate ||
        (payout?.checkOut ? String(payout.checkOut).slice(0, 10) : "")
    );
    setRecoveryBaseAmount("");
    setRecoveryBaseEvidenceRef(pg.recoveryBaseEvidenceRef || "");
    setHostRecoveryAmount("");
    setHostRecoveryEvidenceRef(pg.hostRecoveryEvidenceRef || "");
    setRule33Checklist({
      actsOnAuthorization: Boolean(existingChecklist.actsOnAuthorization),
      thirdPartyLiability: Boolean(existingChecklist.thirdPartyLiability),
      billedSeparatelyAtActual: Boolean(existingChecklist.billedSeparatelyAtActual),
      noMarkup: Boolean(existingChecklist.noMarkup),
      noOwnUse: Boolean(existingChecklist.noOwnUse),
    });
    setZeroRateDoc({
      type: "exempt",
      reference: "",
      effectiveDate: pg.taxDate || "",
      approvedBy: "",
      notes: "",
    });
    setUseReconciledPayments(false);
    setReconciledPayments(
      perPay.map((p) => ({
        transactionId: p.transactionId || "",
        paymentAmount: p.paymentAmount ?? 0,
        feeAmount: p.feeAmount !== null && p.feeAmount !== undefined ? String(p.feeAmount) : "",
        razorpayChargedGst:
          p.razorpayChargedGst !== null && p.razorpayChargedGst !== undefined
            ? String(p.razorpayChargedGst)
            : "",
        invoiceRef: "",
        providerTaxStatus: p.providerTaxStatus || "unknown",
      }))
    );
    setFormError(null);
    setResultData(null);
  }, [payout, isOpen]);

  const financials = useMemo(() => payout?.financials || {}, [payout]);
  const pg = useMemo(() => financials?.paymentGatewayFee || {}, [financials]);
  const recon = useMemo(() => payout?.reconciliation || {}, [payout]);
  const tdsD = useMemo(() => financials?.tdsDetails || {}, [financials]);
  const eligibility = payout?.releaseEligibility || null;
  const currency = financials?.currency || "INR";

  const isFinalized =
    payout?.payoutStatus === "completed" ||
    payout?.payoutStatus === "cancelled" ||
    (Array.isArray(payout?.payoutTransactions) &&
      payout.payoutTransactions.some((t) => t?.status === "completed" || t?.status === "processing"));

  const isDuplicateConflict = pg.gatewayFeeSource === "duplicate_payment_conflict";
  const hasMultiPayment = Array.isArray(pg.perPaymentBreakdown) && pg.perPaymentBreakdown.length > 1;
  const isTaxableTreatment = treatment === "taxable_inclusive" || treatment === "taxable_exclusive";
  const parsedGstRate = Number(pgFeeGstRate);
  const isZeroRateEntered = isTaxableTreatment && pgFeeGstRate !== "" && Number.isFinite(parsedGstRate) && parsedGstRate === 0;

  const reviewReasons = useMemo(() => {
    const list = [];
    const pushUnique = (v) => {
      if (v && typeof v === "string" && !list.includes(v)) list.push(v);
    };
    if (Array.isArray(eligibility?.blockers)) eligibility.blockers.forEach(pushUnique);
    if (Array.isArray(tdsD?.taxReviewReasons)) tdsD.taxReviewReasons.forEach(pushUnique);
    if (recon?.reviewReason) {
      String(recon.reviewReason)
        .split(";")
        .map((s) => s.trim())
        .forEach(pushUnique);
    }
    if (pg?.reviewReason) pushUnique(pg.reviewReason);
    return list;
  }, [eligibility, tdsD, recon, pg]);

  // Client-side integer-paise preview (authoritative calculation happens on backend)
  const preview = useMemo(() => {
    const currentNetPaise = toPaise(financials?.netPayout || 0);
    const currentRemitPaise = toPaise(financials?.statutoryLiabilities?.totalRemittable || 0);
    const currentHostRecPaise = toPaise(pg.totalRecoveryFromHost ?? pg.amount ?? 0);
    const currentOutputGstPaise = toPaise(pg.platformRecoveryOutputGst ?? pg.gstAmount ?? 0);

    let feePaise = null;
    let provGstPaise = null;
    if (treatment === "confirmed_zero") {
      feePaise = 0;
      provGstPaise = 0;
    } else if (useReconciledPayments && reconciledPayments.length > 0) {
      const validRows = reconciledPayments.every(
        (r) => r.feeAmount !== "" && Number.isFinite(Number(r.feeAmount)) && Number(r.feeAmount) >= 0
      );
      if (validRows) {
        feePaise = reconciledPayments.reduce((s, r) => s + toPaise(r.feeAmount), 0);
      }
      const validTax = reconciledPayments.every(
        (r) =>
          r.razorpayChargedGst !== "" &&
          Number.isFinite(Number(r.razorpayChargedGst)) &&
          Number(r.razorpayChargedGst) >= 0
      );
      if (validTax) {
        provGstPaise = reconciledPayments.reduce((s, r) => s + toPaise(r.razorpayChargedGst), 0);
      }
    } else {
      feePaise =
        actualRazorpayFee !== "" && Number.isFinite(Number(actualRazorpayFee))
          ? toPaise(actualRazorpayFee)
          : pg.actualRazorpayFee !== null && pg.actualRazorpayFee !== undefined
          ? toPaise(pg.actualRazorpayFee)
          : pg.totalGatewayDeduction !== null && pg.totalGatewayDeduction !== undefined
          ? toPaise(pg.totalGatewayDeduction)
          : pg.baseAmount !== undefined
          ? toPaise(pg.baseAmount)
          : null;
      provGstPaise =
        razorpayChargedGst !== "" && Number.isFinite(Number(razorpayChargedGst))
          ? toPaise(razorpayChargedGst)
          : pg.razorpayChargedGst !== null && pg.razorpayChargedGst !== undefined
          ? toPaise(pg.razorpayChargedGst)
          : null;
    }

    const rateNum = Number.isFinite(Number(pgFeeGstRate)) ? Number(pgFeeGstRate) : 0;
    let recTaxablePaise = 0;
    let recOutGstPaise = 0;
    let totalRecPaise = 0;
    let note = "";

    if (treatment === "platform_bears" || treatment === "confirmed_zero") {
      recTaxablePaise = 0;
      recOutGstPaise = 0;
      totalRecPaise = 0;
    } else if (treatment === "pure_agent_rule33") {
      recTaxablePaise = 0;
      recOutGstPaise = 0;
      totalRecPaise = feePaise ?? 0;
      note = feePaise === null ? "Requires actual invoice fee" : "";
    } else if (treatment === "taxable_inclusive") {
      const grossOverride =
        hostRecoveryAmount !== "" && Number.isFinite(Number(hostRecoveryAmount))
          ? toPaise(hostRecoveryAmount)
          : null;
      const grossPaise = grossOverride ?? feePaise;
      if (grossPaise !== null && rateNum >= 0) {
        totalRecPaise = grossPaise;
        recTaxablePaise = rateNum === 0 ? grossPaise : Math.round((grossPaise * 100) / (100 + rateNum));
        recOutGstPaise = totalRecPaise - recTaxablePaise;
      } else {
        note = "Pending fee/agreed recovery amount";
      }
    } else if (treatment === "taxable_exclusive") {
      const baseOverride =
        recoveryBaseAmount !== "" && Number.isFinite(Number(recoveryBaseAmount))
          ? toPaise(recoveryBaseAmount)
          : null;
      let netBase = baseOverride;
      if (netBase === null && feePaise !== null && provGstPaise !== null && provGstPaise <= feePaise) {
        netBase = feePaise - provGstPaise;
      }
      if (netBase !== null && rateNum >= 0) {
        recTaxablePaise = netBase;
        recOutGstPaise = Math.round((netBase * rateNum) / 100);
        totalRecPaise = recTaxablePaise + recOutGstPaise;
      } else {
        note = "Requires verified net base or complete provider GST";
      }
    }

    const estNetPaise = Math.max(0, currentNetPaise + currentHostRecPaise - totalRecPaise);
    const estRemitPaise = Math.max(0, currentRemitPaise - currentOutputGstPaise + recOutGstPaise);
    const gatewayExclPaise =
      feePaise !== null && provGstPaise !== null && provGstPaise <= feePaise
        ? feePaise - provGstPaise
        : null;

    return {
      gatewayExcl: gatewayExclPaise !== null ? fromPaise(gatewayExclPaise) : null,
      providerGst: provGstPaise !== null ? fromPaise(provGstPaise) : null,
      totalGateway: feePaise !== null ? fromPaise(feePaise) : null,
      recTaxable: fromPaise(recTaxablePaise),
      recOutputGst: fromPaise(recOutGstPaise),
      totalRecovery: fromPaise(totalRecPaise),
      estNetPayout: fromPaise(estNetPaise),
      estTotalRemittable: fromPaise(estRemitPaise),
      note,
    };
  }, [
    financials,
    pg,
    treatment,
    actualRazorpayFee,
    razorpayChargedGst,
    pgFeeGstRate,
    recoveryBaseAmount,
    hostRecoveryAmount,
    useReconciledPayments,
    reconciledPayments,
  ]);

  const updatePaymentRow = (idx, field, value) => {
    setReconciledPayments((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!payout?._id || submitting || isFinalized) return;
    setFormError(null);

    const cleanRef = supportingInvoiceRef.trim();
    const cleanNotes = approvalNotes.trim();
    if (!cleanRef) {
      setFormError({ code: "MISSING_INVOICE_REF", message: "Supporting invoice / memo reference is required." });
      return;
    }
    if (!cleanNotes) {
      setFormError({ code: "MISSING_APPROVAL_NOTES", message: "Approval explanation notes are required." });
      return;
    }
    if (treatment === "pure_agent_rule33") {
      const all5 = RULE33_ITEMS.every((item) => rule33Checklist[item.key] === true);
      if (!all5) {
        setFormError({
          code: "RULE33_CONDITIONS_INCOMPLETE",
          message: "Pure Agent (Rule 33) requires all 5 checklist conditions to be confirmed.",
        });
        return;
      }
    }
    if (isTaxableTreatment) {
      if (pgFeeGstRate === "" || !Number.isFinite(parsedGstRate) || parsedGstRate < 0 || parsedGstRate > 100) {
        setFormError({
          code: "INVALID_RECOVERY_GST_RATE",
          message: "Enter a valid GST rate between 0 and 100%.",
        });
        return;
      }
      if (parsedGstRate === 0 && (!zeroRateDoc.reference.trim() || !zeroRateDoc.effectiveDate || !zeroRateDoc.approvedBy.trim())) {
        setFormError({
          code: "ZERO_RATE_DOC_REQUIRED",
          message: "0% recovery GST requires documented reference, effective date, and approver.",
        });
        return;
      }
    }

    const payload = {
      supportingInvoiceRef: cleanRef,
      approvedTaxTreatment: treatment,
      approvalNotes: cleanNotes,
    };

    if (treatment === "pure_agent_rule33") {
      payload.rule33Checklist = rule33Checklist;
    }
    if (treatment === "confirmed_zero") {
      payload.actualRazorpayFee = 0;
      payload.razorpayChargedGst = 0;
    } else if (useReconciledPayments && reconciledPayments.length > 0) {
      payload.reconciledPayments = reconciledPayments.map((r) => ({
        transactionId: r.transactionId,
        paymentAmount: Number(r.paymentAmount) || 0,
        feeAmount: r.feeAmount === "" ? NaN : Number(r.feeAmount),
        razorpayChargedGst: r.razorpayChargedGst === "" ? NaN : Number(r.razorpayChargedGst),
        invoiceRef: r.invoiceRef.trim(),
      }));
    } else {
      if (actualRazorpayFee !== "") payload.actualRazorpayFee = Number(actualRazorpayFee);
      if (razorpayChargedGst !== "") payload.razorpayChargedGst = Number(razorpayChargedGst);
    }

    if (isTaxableTreatment) {
      payload.pgFeeGstRate = parsedGstRate;
      if (recoveryEffectiveDate) payload.recoveryEffectiveDate = recoveryEffectiveDate;
      if (parsedGstRate === 0) {
        payload.zeroRateTreatmentDoc = {
          type: zeroRateDoc.type,
          reference: zeroRateDoc.reference.trim(),
          effectiveDate: zeroRateDoc.effectiveDate,
          approvedBy: zeroRateDoc.approvedBy.trim(),
          notes: zeroRateDoc.notes.trim(),
        };
      }
      if (treatment === "taxable_exclusive" && recoveryBaseAmount !== "") {
        payload.recoveryBaseAmount = Number(recoveryBaseAmount);
        payload.recoveryBaseEvidenceRef = recoveryBaseEvidenceRef.trim();
      }
      if (treatment === "taxable_inclusive" && hostRecoveryAmount !== "") {
        payload.hostRecoveryAmount = Number(hostRecoveryAmount);
        payload.hostRecoveryEvidenceRef = hostRecoveryEvidenceRef.trim();
      }
    }

    try {
      setSubmitting(true);
      const res = await adminReconcilePayoutTax(payout._id, payload);
      if (!res?.success) {
        setFormError({
          httpStatus: res?.httpStatus || null,
          code: res?.code || "RECONCILIATION_FAILED",
          message: res?.message || "Failed to reconcile payout tax treatment.",
        });
        return;
      }
      setResultData(res);
      if (onReconciled) {
        await onReconciled(res.data, payout._id);
      }
    } catch (err) {
      setFormError({
        code: "NETWORK_ERROR",
        message: err?.message || "Unexpected error submitting reconciliation.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!payout) return null;

  const history = Array.isArray(recon.history) ? recon.history : [];

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !submitting) onClose?.();
      }}
    >
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-3 flex-wrap pr-6">
            <span className="flex items-center gap-2 text-lg font-bold">
              <Scale className="h-5 w-5 text-slate-700 dark:text-slate-200" />
              Tax &amp; GST Reconciliation
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              <PayoutStatusBadge status={resultData?.data?.payoutStatus || payout?.payoutStatus || "pending"} type="payout" />
              {eligibility && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                    eligibility.allowed
                      ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                      : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                  }`}
                >
                  {eligibility.allowed ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                  {eligibility.allowed ? "Release Eligible" : "Release Blocked"}
                </span>
              )}
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 text-xs">
          {/* Reference Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-lg bg-slate-50 dark:bg-[#0F172A]/70 border border-slate-200 dark:border-slate-700">
            <div>
              <span className="text-[10px] uppercase font-semibold text-slate-500 block">Booking Ref</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                #{payout?.bookingReference || "N/A"}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-semibold text-slate-500 block">Payout ID</span>
              <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all">
                {String(payout?._id || "").slice(-10) || "—"}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-semibold text-slate-500 block">Booking Payout Status</span>
              <span className="font-semibold capitalize text-slate-900 dark:text-white">
                {resultData?.data?.payoutStatus || payout?.liveBookingPayoutStatus || payout?.bookingStatus || "—"}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-semibold text-slate-500 block">Recon Status</span>
              <span className="font-semibold capitalize text-slate-900 dark:text-white">
                {resultData?.data?.reconciliationStatus || recon.status || "none"}
              </span>
            </div>
          </div>

          {/* Current Gateway Fee, Provider GST & Platform Recovery Breakdown */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="font-bold text-slate-800 dark:text-slate-100">
                Current Gateway Fee &amp; Recovery Breakdown
              </span>
              <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-mono">
                <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  Policy: {pg.recoveryPolicy || "unclassified_disabled"}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  Provider Tax: {pg.providerTaxStatus || "unknown"}
                </span>
                {pg.taxDate && (
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    Tax Date: {pg.taxDate}
                  </span>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <div className="p-2 rounded bg-slate-50 dark:bg-[#0F172A]/60">
                <span className="text-[10px] text-slate-500 block">Gateway Fee (excl. GST)</span>
                <span className="font-semibold tabular-nums">{formatCurrency(pg.gatewayFeeExclGst, currency)}</span>
              </div>
              <div className="p-2 rounded bg-slate-50 dark:bg-[#0F172A]/60">
                <span className="text-[10px] text-slate-500 block">Gateway Provider GST</span>
                <span className="font-semibold tabular-nums">{formatCurrency(pg.gatewayProviderGst, currency)}</span>
              </div>
              <div className="p-2 rounded bg-slate-50 dark:bg-[#0F172A]/60">
                <span className="text-[10px] text-slate-500 block">Total Gateway Deduction</span>
                <span className="font-semibold tabular-nums">{formatCurrency(pg.totalGatewayDeduction, currency)}</span>
              </div>
              <div className="p-2 rounded bg-slate-50 dark:bg-[#0F172A]/60">
                <span className="text-[10px] text-slate-500 block">Platform Recovery Taxable Base</span>
                <span className="font-semibold tabular-nums">{formatCurrency(pg.platformRecoveryTaxableAmount ?? 0, currency)}</span>
              </div>
              <div className="p-2 rounded bg-slate-50 dark:bg-[#0F172A]/60">
                <span className="text-[10px] text-slate-500 block">Platform Recovery Output GST</span>
                <span className="font-semibold tabular-nums">{formatCurrency(pg.platformRecoveryOutputGst ?? 0, currency)}</span>
              </div>
              <div className="p-2 rounded bg-slate-50 dark:bg-[#0F172A]/60">
                <span className="text-[10px] text-slate-500 block">Total Recovery From Host</span>
                <span className="font-semibold tabular-nums">{formatCurrency(pg.totalRecoveryFromHost ?? 0, currency)}</span>
              </div>
            </div>
            {(pg.policyVersion || pg.rateSource || pg.gatewayFeeSource) && (
              <p className="text-[10px] text-slate-500 font-mono">
                Source: {pg.gatewayFeeSource || "—"} | Rate Status: {pg.recoveryGstRateStatus || "—"}
                {pg.policyVersion ? ` | Policy Ver: ${pg.policyVersion}` : ""}
                {pg.rateSource ? ` | Rate Source: ${pg.rateSource}` : ""}
              </p>
            )}
          </div>

          {/* Review Reasons */}
          {reviewReasons.length > 0 && (
            <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Active Review Reasons / Release Blockers
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-[11px] font-mono text-amber-900 dark:text-amber-200">
                {reviewReasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Recorded Result Banner (shown after successful reconciliation) */}
          {resultData?.success && (
            <div className="rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50/80 dark:bg-emerald-950/40 p-3 space-y-2">
              <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300">
                <FileCheck2 className="h-4 w-4 shrink-0" />
                Reconciliation Recorded
              </div>
              <p className="text-[11px] text-emerald-900 dark:text-emerald-100">{resultData.message}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <div>
                  <span className="text-emerald-700/80 dark:text-emerald-300/80 block">Treatment</span>
                  <span className="font-mono font-semibold">{resultData.data?.approvedTaxTreatment}</span>
                </div>
                <div>
                  <span className="text-emerald-700/80 dark:text-emerald-300/80 block">Invoice Ref</span>
                  <span className="font-mono font-semibold">{resultData.data?.supportingInvoiceRef}</span>
                </div>
                <div>
                  <span className="text-emerald-700/80 dark:text-emerald-300/80 block">Net Payout (Before → After)</span>
                  <span className="font-semibold tabular-nums">
                    {formatCurrency(resultData.data?.beforeBreakdown?.netPayout, currency)} →{" "}
                    {formatCurrency(resultData.data?.afterBreakdown?.netPayout, currency)}
                  </span>
                </div>
                <div>
                  <span className="text-emerald-700/80 dark:text-emerald-300/80 block">Recovery GST (Before → After)</span>
                  <span className="font-semibold tabular-nums">
                    {formatCurrency(resultData.data?.beforeBreakdown?.platformRecoveryOutputGst, currency)} →{" "}
                    {formatCurrency(resultData.data?.afterBreakdown?.platformRecoveryOutputGst, currency)}
                  </span>
                </div>
              </div>
              {Array.isArray(resultData.data?.remainingBlockers) &&
                resultData.data.remainingBlockers.length > 0 && (
                  <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    Remaining blockers holding payout: {resultData.data.remainingBlockers.join(", ")}
                  </p>
                )}
            </div>
          )}

          {/* Finalized Payout Guard Banner */}
          {isFinalized && (
            <div className="rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800/70 p-3 flex items-start gap-2">
              <Lock className="h-4 w-4 text-slate-600 dark:text-slate-300 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-slate-800 dark:text-slate-100">
                  Finalized Payout — Read Only
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                  This payout is finalized (status: <strong className="font-mono">{payout.payoutStatus}</strong>) or has active/completed disbursement transactions. Tax reconciliation cannot overwrite finalized financial records.
                </p>
              </div>
            </div>
          )}

          {isDuplicateConflict && !isFinalized && (
            <div className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-3 text-rose-800 dark:text-rose-200 flex items-start gap-2">
              <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <p className="text-[11px]">
                <strong>Duplicate Payment Conflict:</strong> Conflicting payment records exist for the same transaction ID. Resolve the underlying payment records before approving tax reconciliation (backend rejects with HTTP 422).
              </p>
            </div>
          )}

          {/* Reconciliation Form */}
          {!isFinalized && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <Separator />
              <div className="space-y-2">
                <label className="font-bold text-slate-800 dark:text-slate-100 block">
                  Approved Internal Tax Treatment *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {TREATMENTS.map((opt) => (
                    <button
                      type="button"
                      key={opt.value}
                      onClick={() => {
                        setTreatment(opt.value);
                        setFormError(null);
                      }}
                      className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                        treatment === opt.value
                          ? "border-[#1E293B] dark:border-slate-300 bg-slate-100 dark:bg-slate-800 ring-1 ring-[#1E293B]/20 dark:ring-slate-300/20"
                          : "border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A]/40 hover:border-slate-300"
                      }`}
                    >
                      <div className="font-semibold text-slate-900 dark:text-white text-[11px]">
                        {opt.label}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                        {opt.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Rule 33 Checklist */}
              {treatment === "pure_agent_rule33" && (
                <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/60 space-y-2">
                  <p className="font-bold text-slate-800 dark:text-slate-100">
                    CGST Rule 33 Pure Agent Checklist (All 5 required) *
                  </p>
                  {RULE33_ITEMS.map((item) => (
                    <label key={item.key} className="flex items-start gap-2 cursor-pointer text-[11px]">
                      <input
                        type="checkbox"
                        checked={rule33Checklist[item.key]}
                        onChange={(e) =>
                          setRule33Checklist((prev) => ({
                            ...prev,
                            [item.key]: e.target.checked,
                          }))
                        }
                        className="mt-0.5 h-3.5 w-3.5 accent-[#1E293B]"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              )}

              {/* Evidence Reference & Approval Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block">
                    Supporting Invoice / Policy Memo Ref *
                  </label>
                  <Input
                    value={supportingInvoiceRef}
                    onChange={(e) => setSupportingInvoiceRef(e.target.value)}
                    placeholder="e.g. RZP-INV-2026-12-001 or POLICY-MEMO-V24"
                    className="h-8 text-xs bg-white dark:bg-[#0F172A]"
                  />
                </div>
                {isTaxableTreatment && (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="font-semibold text-slate-700 dark:text-slate-200 block">
                        Recovery GST Rate (%) *
                      </label>
                      <Input
                        type="number"
                        step="0.01"
                        value={pgFeeGstRate}
                        onChange={(e) => setPgFeeGstRate(e.target.value)}
                        placeholder="18"
                        className="h-8 text-xs bg-white dark:bg-[#0F172A]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold text-slate-700 dark:text-slate-200 block">
                        Effective Tax Date
                      </label>
                      <Input
                        type="date"
                        value={recoveryEffectiveDate}
                        onChange={(e) => setRecoveryEffectiveDate(e.target.value)}
                        className="h-8 text-xs bg-white dark:bg-[#0F172A]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Zero-rate treatment documentation when rate === 0 */}
              {isZeroRateEntered && (
                <div className="p-3 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/20 space-y-2">
                  <p className="font-bold text-amber-800 dark:text-amber-300">
                    Documented 0% Recovery GST Treatment (Required for 0% rate)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <select
                      value={zeroRateDoc.type}
                      onChange={(e) => setZeroRateDoc((p) => ({ ...p, type: e.target.value }))}
                      className="h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-2 text-xs"
                    >
                      {ZERO_RATE_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                    <Input
                      value={zeroRateDoc.reference}
                      onChange={(e) => setZeroRateDoc((p) => ({ ...p, reference: e.target.value }))}
                      placeholder="Notification / Ref *"
                      className="h-8 text-xs bg-white dark:bg-[#0F172A]"
                    />
                    <Input
                      type="date"
                      value={zeroRateDoc.effectiveDate}
                      onChange={(e) => setZeroRateDoc((p) => ({ ...p, effectiveDate: e.target.value }))}
                      className="h-8 text-xs bg-white dark:bg-[#0F172A]"
                    />
                    <Input
                      value={zeroRateDoc.approvedBy}
                      onChange={(e) => setZeroRateDoc((p) => ({ ...p, approvedBy: e.target.value }))}
                      placeholder="Approved By *"
                      className="h-8 text-xs bg-white dark:bg-[#0F172A]"
                    />
                  </div>
                </div>
              )}

              {/* Fee & Provider GST Inputs */}
              {treatment !== "confirmed_zero" && (
                <div className="space-y-3 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      Provider Fee &amp; GST Evidence
                    </span>
                    {hasMultiPayment && (
                      <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-medium">
                        <input
                          type="checkbox"
                          checked={useReconciledPayments}
                          onChange={(e) => setUseReconciledPayments(e.target.checked)}
                          className="h-3.5 w-3.5 accent-[#1E293B]"
                        />
                        Submit per-payment evidence ({reconciledPayments.length} payments)
                      </label>
                    )}
                  </div>

                  {useReconciledPayments && hasMultiPayment ? (
                    <div className="space-y-2">
                      {reconciledPayments.map((rp, idx) => (
                        <div
                          key={`${rp.transactionId}-${idx}`}
                          className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-2 rounded bg-slate-50 dark:bg-[#0F172A]/60 border border-slate-200 dark:border-slate-700"
                        >
                          <div>
                            <span className="text-[10px] text-slate-500 block">Txn ID (₹{rp.paymentAmount})</span>
                            <span className="font-mono text-[10px] break-all">{rp.transactionId}</span>
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-500 block">Actual Fee (₹) *</label>
                            <Input
                              type="number"
                              step="0.01"
                              value={rp.feeAmount}
                              onChange={(e) => updatePaymentRow(idx, "feeAmount", e.target.value)}
                              className="h-7 text-xs bg-white dark:bg-[#0F172A]"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-500 block">Provider GST (₹) *</label>
                            <Input
                              type="number"
                              step="0.01"
                              value={rp.razorpayChargedGst}
                              onChange={(e) => updatePaymentRow(idx, "razorpayChargedGst", e.target.value)}
                              className="h-7 text-xs bg-white dark:bg-[#0F172A]"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-500 block">Invoice Ref *</label>
                            <Input
                              value={rp.invoiceRef}
                              onChange={(e) => updatePaymentRow(idx, "invoiceRef", e.target.value)}
                              placeholder="INV-..."
                              className="h-7 text-xs bg-white dark:bg-[#0F172A]"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
                          Actual Razorpay Fee (₹) {treatment === "pure_agent_rule33" ? "*" : "(optional)"}
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          value={actualRazorpayFee}
                          onChange={(e) => setActualRazorpayFee(e.target.value)}
                          placeholder="Leave blank to keep stored"
                          className="h-8 text-xs bg-white dark:bg-[#0F172A]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
                          Provider Charged GST (₹) (optional)
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          value={razorpayChargedGst}
                          onChange={(e) => setRazorpayChargedGst(e.target.value)}
                          placeholder="Leave blank if unknown"
                          className="h-8 text-xs bg-white dark:bg-[#0F172A]"
                        />
                      </div>
                    </div>
                  )}

                  {treatment === "taxable_exclusive" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
                          Documented Recovery Base Override (₹)
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          value={recoveryBaseAmount}
                          onChange={(e) => setRecoveryBaseAmount(e.target.value)}
                          placeholder="Optional verified net base"
                          className="h-8 text-xs bg-white dark:bg-[#0F172A]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
                          Recovery Base Evidence Ref
                        </label>
                        <Input
                          value={recoveryBaseEvidenceRef}
                          onChange={(e) => setRecoveryBaseEvidenceRef(e.target.value)}
                          placeholder="Required if override supplied"
                          className="h-8 text-xs bg-white dark:bg-[#0F172A]"
                        />
                      </div>
                    </div>
                  )}

                  {treatment === "taxable_inclusive" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
                          Agreed Host Recovery Override (₹)
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          value={hostRecoveryAmount}
                          onChange={(e) => setHostRecoveryAmount(e.target.value)}
                          placeholder="Optional contractual fixed recovery"
                          className="h-8 text-xs bg-white dark:bg-[#0F172A]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
                          Host Recovery Evidence Ref
                        </label>
                        <Input
                          value={hostRecoveryEvidenceRef}
                          onChange={(e) => setHostRecoveryEvidenceRef(e.target.value)}
                          placeholder="Required if override supplied"
                          className="h-8 text-xs bg-white dark:bg-[#0F172A]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Explanation Notes */}
              <div className="space-y-1">
                <label className="font-semibold text-slate-700 dark:text-slate-200 block">
                  Approval Explanation / Policy Notes *
                </label>
                <textarea
                  rows={2}
                  value={approvalNotes}
                  onChange={(e) => setApprovalNotes(e.target.value)}
                  placeholder="Document the verified provider evidence, commercial policy basis, and reason for this reconciliation decision..."
                  className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-slate-400"
                />
              </div>

              {/* Before / After Live Preview */}
              <div className="rounded-lg border border-sky-200 dark:border-sky-800/80 bg-sky-50/50 dark:bg-sky-950/20 p-3 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-1">
                  <span className="font-bold text-sky-900 dark:text-sky-200">
                    Before / After Calculation Preview
                  </span>
                  <span className="text-[10px] text-sky-700 dark:text-sky-400">
                    Client preview — authoritative value computed by backend on save
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div>
                    <span className="text-slate-500 block">Recovery Taxable</span>
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(pg.platformRecoveryTaxableAmount ?? 0, currency)} →{" "}
                      {formatCurrency(preview.recTaxable, currency)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Recovery Output GST</span>
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(pg.platformRecoveryOutputGst ?? 0, currency)} →{" "}
                      {formatCurrency(preview.recOutputGst, currency)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Total Host Recovery</span>
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(pg.totalRecoveryFromHost ?? 0, currency)} →{" "}
                      {formatCurrency(preview.totalRecovery, currency)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Est. Net Payout</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {formatCurrency(financials.netPayout ?? 0, currency)} →{" "}
                      {formatCurrency(preview.estNetPayout, currency)}
                    </span>
                  </div>
                </div>
                {preview.note && (
                  <p className="text-[10px] text-amber-700 dark:text-amber-300 font-medium">
                    Note: {preview.note}
                  </p>
                )}
              </div>

              {/* Error Alert */}
              {formError && (
                <div className="rounded-lg border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/40 p-3 text-rose-800 dark:text-rose-200 flex items-start gap-2">
                  <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-bold text-[11px]">
                      {formError.httpStatus ? `HTTP ${formError.httpStatus} · ` : ""}
                      {formError.code}
                    </p>
                    <p className="text-[11px]">{formError.message}</p>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  disabled={submitting}
                  className="h-8 text-xs"
                >
                  Close
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="h-8 text-xs font-semibold bg-[#1E293B] hover:bg-[#0F172A] dark:bg-[#334155] dark:hover:bg-slate-600 text-white"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                      Recording...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5 mr-1.5" />
                      Approve &amp; Record Reconciliation
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}

          {/* Immutable Reconciliation History */}
          <Separator />
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100">
              <History className="h-3.5 w-3.5" />
              Reconciliation History ({history.length})
            </div>
            {history.length === 0 ? (
              <p className="text-[11px] text-slate-500 italic">
                No prior reconciliation approvals recorded on this payout.
              </p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {[...history].reverse().map((entry, i) => (
                  <div
                    key={`${entry.approvedAt || "h"}-${i}`}
                    className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F172A]/60 border border-slate-200 dark:border-slate-700 space-y-1"
                  >
                    <div className="flex items-center justify-between flex-wrap gap-1">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {entry.approvedTaxTreatment || entry.action} · Ref:{" "}
                        <span className="font-mono">{entry.supportingInvoiceRef || "—"}</span>
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {safeFormatDate(entry.approvedAt)}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-600 dark:text-slate-300">
                      By <strong>{entry.approvedBy || "Admin"}</strong>
                      {entry.previousStatus ? ` · ${entry.previousStatus} → ${entry.nextStatus}` : ""}
                      {entry.notes ? ` · ${entry.notes}` : ""}
                    </p>
                    {entry.beforeBreakdown && entry.afterBreakdown && (
                      <p className="text-[10px] font-mono text-slate-500">
                        Net: {formatCurrency(entry.beforeBreakdown.netPayout, currency)} →{" "}
                        {formatCurrency(entry.afterBreakdown.netPayout, currency)} | Recovery GST:{" "}
                        {formatCurrency(entry.beforeBreakdown.platformRecoveryOutputGst, currency)} →{" "}
                        {formatCurrency(entry.afterBreakdown.platformRecoveryOutputGst, currency)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ReconcileTaxModal;
