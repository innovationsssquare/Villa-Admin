"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Building2,
  BadgeCheck,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Loader2,
  Search,
  FileText,
  ExternalLink,
} from "lucide-react";
import { getSafeDocumentUrl } from "@/lib/urlUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getOwnerGstProfile,
  lookupOwnerGstin,
  reviewOwnerGstProfile,
  reviewOwnerIdentity,
} from "@/lib/API/Owner/Owner";
import { useToast } from "@/components/ui/toast-provider";

export default function OwnerGstProfileCard({ ownerId }) {
  const { addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [data, setData] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject] = useState(false);

  const load = useCallback(async () => {
    if (!ownerId) return;
    setLoading(true);
    try {
      const res = await getOwnerGstProfile(ownerId);
      if (res?.success) setData(res.data);
    } finally {
      setLoading(false);
    }
  }, [ownerId]);

  useEffect(() => {
    if (!ownerId) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const res = await getOwnerGstProfile(ownerId);
        if (!cancelled && res?.success) setData(res.data);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ownerId]);

  const handleLookup = async () => {
    const gstin = data?.gstDetails?.gstin || data?.gstProfile?.gstin;
    if (!gstin) return;
    setActing(true);
    try {
      const res = await lookupOwnerGstin({ ownerId, gstin });
      if (res?.success) {
        addToast({
          title: "GST Business Profile Fetched",
          description: res.message || "Taxpayer record updated.",
          variant: "success",
        });
        await load();
      } else {
        addToast({
          title: "Lookup Failed",
          description: res?.message || "Unable to fetch GSTIN details.",
          variant: "destructive",
        });
      }
    } finally {
      setActing(false);
    }
  };

  const handleReview = async (action) => {
    if (action === "reject" && !rejectReason.trim()) {
      addToast({
        title: "Reason Required",
        description: "Please enter a rejection reason.",
        variant: "destructive",
      });
      return;
    }
    setActing(true);
    try {
      const res = await reviewOwnerGstProfile(ownerId, {
        action,
        reason: rejectReason.trim(),
      });
      if (res?.success) {
        addToast({
          title: action === "approve" ? "GST Profile Approved" : "GST Profile Rejected",
          description: res.message,
          variant: "success",
        });
        setShowReject(false);
        setRejectReason("");
        await load();
      } else {
        addToast({
          title: "Action Failed",
          description: res?.message || "Could not update GST verification.",
          variant: "destructive",
        });
      }
    } finally {
      setActing(false);
    }
  };

  const profile = data?.hostTaxProfile || "UNSPECIFIED";
  const details = data?.gstDetails || {};
  const snapshot = data?.gstProfile || {};
  const isRegistered = profile === "GST_REGISTERED" || details.isRegistered;
  const certUrl = getSafeDocumentUrl(details.gstCertificateUrl || snapshot.gstCertificateUrl || "");
  const panUrl = getSafeDocumentUrl(data?.panDocumentUrl || snapshot.panDocumentUrl || "");
  const identityDocUrl = getSafeDocumentUrl(data?.identity?.documentUrl || "");
  const identityStatus = data?.identity?.status || "pending";
  const isManualGst = data?.gstMode === "manual";

  const handleIdentityReview = async (action) => {
    setActing(true);
    try {
      const reasonText = action === "reject" ? rejectReason.trim() || "Identity document rejected by admin." : "";
      const res = await reviewOwnerIdentity(ownerId, { action, reason: reasonText });
      if (res?.success) {
        addToast({
          title: action === "approve" ? "Owner Identity Approved" : "Owner Identity Rejected",
          description: res.message,
          variant: "success",
        });
        await load();
      } else {
        addToast({
          title: "Action Failed",
          description: res?.message || "Could not update owner identity status.",
          variant: "destructive",
        });
      }
    } finally {
      setActing(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] p-3 shadow-2xs space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <Building2 className="h-3.5 w-3.5 text-[#1E293B] dark:text-slate-200" />
          <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            Business &amp; GST Tax Profile
          </h2>
          {!loading && (
            <span
              className={`text-[0.6875rem] px-2 py-0.5 rounded-full font-semibold border ${
                profile === "UNSPECIFIED"
                  ? "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                  : isRegistered
                  ? "bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800"
                  : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
              }`}
            >
              {profile === "UNSPECIFIED"
                ? "Not Selected"
                : isRegistered
                ? "GST Registered · Sec 52 TCS (0.5%)"
                : "GST Unregistered · Sec 9(5)"}
            </span>
          )}
          {!loading && profile !== "UNSPECIFIED" && (
            details.verified ? (
              <span className="inline-flex items-center gap-1 text-[0.6875rem] font-semibold text-emerald-700 dark:text-emerald-400">
                <BadgeCheck className="h-3.5 w-3.5" /> Active · Verified
              </span>
            ) : snapshot.status === "rejected" ? (
              <span className="inline-flex items-center gap-1 text-[0.6875rem] px-2 py-0.5 rounded-full font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                Rejected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[0.6875rem] px-2 py-0.5 rounded-full font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                Under Verification
              </span>
            )
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {isRegistered && certUrl && (
            <a
              href={certUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center h-7 px-2.5 text-[0.6875rem] font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <FileText className="h-3 w-3 mr-1" />
              View GST Certificate
              <ExternalLink className="h-2.5 w-2.5 ml-1 opacity-70" />
            </a>
          )}
          {!isRegistered && panUrl && (
            <a
              href={panUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center h-7 px-2.5 text-[0.6875rem] font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <FileText className="h-3 w-3 mr-1" />
              View PAN Card
              <ExternalLink className="h-2.5 w-2.5 ml-1 opacity-70" />
            </a>
          )}
          {!isManualGst && isRegistered && (details.gstin || snapshot.gstin) && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={acting}
              onClick={handleLookup}
              className="h-7 px-2.5 text-[0.6875rem] border-slate-200 dark:border-slate-700 cursor-pointer"
            >
              <Search className="h-3 w-3 mr-1" />
              Fetch Live GSTIN
            </Button>
          )}
          {profile !== "UNSPECIFIED" && (
            <>
              <Button
                type="button"
                size="sm"
                disabled={acting}
                onClick={() => handleReview("approve")}
                className="h-7 px-2.5 text-[0.6875rem] bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
              >
                {acting ? (
                  <Loader2 className="h-3 w-3 animate-spin mr-1" />
                ) : (
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                )}
                Approve
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={acting}
                onClick={() => setShowReject((v) => !v)}
                className="h-7 px-2.5 text-[0.6875rem] border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 cursor-pointer"
              >
                <XCircle className="h-3 w-3 mr-1" />
                Reject
              </Button>
            </>
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={load}
            disabled={loading}
            className="h-7 w-7 p-0 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="text-xs text-slate-400">Loading tax profile...</p>
      ) : profile === "UNSPECIFIED" ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Host has not yet selected GST Registered (Sec 52) or GST Unregistered (Sec 9(5)) profile in the Host App. Defaults safely to Sec 9(5) until confirmed.
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#0F172A]/60 border border-slate-200/70 dark:border-slate-700/70">
            <div className="text-[0.625rem] uppercase text-slate-400 font-semibold">Entity / State</div>
            <div className="font-semibold text-slate-900 dark:text-white capitalize truncate">
              {data?.entityType || "individual"} · {details.state || data?.state || "Maharashtra"} ({details.stateCode || "27"})
            </div>
          </div>
          {isRegistered ? (
            <>
              <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#0F172A]/60 border border-slate-200/70 dark:border-slate-700/70">
                <div className="text-[0.625rem] uppercase text-slate-400 font-semibold">GSTIN / Status</div>
                <div className="font-mono font-semibold text-slate-900 dark:text-white truncate">
                  {details.gstin || snapshot.gstin || "—"}
                </div>
                <div className="text-[0.625rem] text-slate-500">
                  Account: {details.gstStatus || (details.verified ? "Active" : "Under Verification")}
                  {snapshot.gstStatus && snapshot.gstStatus !== details.gstStatus
                    ? ` · Portal: ${snapshot.gstStatus}`
                    : ""}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#0F172A]/60 border border-slate-200/70 dark:border-slate-700/70">
                <div className="text-[0.625rem] uppercase text-slate-400 font-semibold">Legal / Trade Name</div>
                <div className="font-semibold text-slate-900 dark:text-white truncate">
                  {snapshot.legalName || details.legalName || "—"}
                </div>
                <div className="text-[0.625rem] text-slate-500 truncate">
                  {snapshot.tradeName || details.tradeName || snapshot.constitutionOfBusiness || ""}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#0F172A]/60 border border-slate-200/70 dark:border-slate-700/70">
                <div className="text-[0.625rem] uppercase text-slate-400 font-semibold">Name Match / Source</div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {snapshot.nameMatchScore ? `${snapshot.nameMatchScore}%` : "Manual"}
                </div>
                <div className="text-[0.625rem] text-slate-500 truncate">
                  {snapshot.provider || details.verificationProvider || "manual_review"}
                </div>
              </div>
            </>
          ) : (
            <div className="col-span-2 sm:col-span-3 p-2 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/70 text-[0.6875rem] text-amber-800 dark:text-amber-200">
              <strong>Turnover Declaration:</strong>{" "}
              {details.unregisteredEligibility?.declaredBelowThreshold
                ? "Host declared aggregate turnover below ₹20L (₹10L special states) & authorized Sec 9(5) GST remittance."
                : "Pending host eligibility declaration."}
            </div>
          )}
        </div>
      )}

      {!loading && isRegistered && !certUrl && (
        <div className="flex items-center gap-2 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[0.6875rem] text-amber-800 dark:text-amber-200">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>GST Registration Certificate not uploaded yet by host.</span>
        </div>
      )}

      {Array.isArray(snapshot.warnings) && snapshot.warnings.length > 0 && (
        <div className="flex items-start gap-2 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[0.6875rem] text-amber-800 dark:text-amber-200">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <div>{snapshot.warnings.join(" • ")}</div>
        </div>
      )}

      {!loading && (identityDocUrl || identityStatus === "pending_review") && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F172A]/60 border border-slate-200/70 dark:border-slate-700/70 text-xs">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-slate-900 dark:text-white">
                Owner Identity ({String(data?.identity?.documentType || "pan").toUpperCase()})
              </span>
              <span
                className={`text-[0.625rem] px-2 py-0.5 rounded-full font-semibold border ${
                  identityStatus === "verified"
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                    : identityStatus === "rejected"
                    ? "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                }`}
              >
                {identityStatus === "verified"
                  ? "Verified"
                  : identityStatus === "rejected"
                  ? "Rejected"
                  : "Under Verification"}
              </span>
            </div>
            <div className="text-[0.6875rem] text-slate-500">
              {data?.identity?.verifiedName || data?.name || "—"}
              {data?.identity?.maskedIdNumber ? ` · ${data.identity.maskedIdNumber}` : ""}
            </div>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {identityDocUrl && (
              <a
                href={identityDocUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center h-7 px-2.5 text-[0.6875rem] font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <FileText className="h-3 w-3 mr-1" />
                View ID Doc
                <ExternalLink className="h-2.5 w-2.5 ml-1 opacity-70" />
              </a>
            )}
            {identityStatus !== "verified" && (
              <Button
                type="button"
                size="sm"
                disabled={acting}
                onClick={() => handleIdentityReview("approve")}
                className="h-7 px-2.5 text-[0.6875rem] bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
              >
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Approve ID
              </Button>
            )}
            {identityStatus !== "rejected" && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={acting}
                onClick={() => handleIdentityReview("reject")}
                className="h-7 px-2.5 text-[0.6875rem] border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 cursor-pointer"
              >
                <XCircle className="h-3 w-3 mr-1" />
                Reject ID
              </Button>
            )}
          </div>
        </div>
      )}

      {showReject && (
        <div className="flex items-center gap-2 pt-1">
          <Input
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason for rejecting GST profile..."
            className="h-8 text-xs bg-slate-50 dark:bg-[#0F172A] border-slate-200 dark:border-slate-700"
          />
          <Button
            type="button"
            size="sm"
            disabled={acting}
            onClick={() => handleReview("reject")}
            className="h-8 px-3 text-xs bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
          >
            Confirm Reject
          </Button>
        </div>
      )}
    </div>
  );
}
