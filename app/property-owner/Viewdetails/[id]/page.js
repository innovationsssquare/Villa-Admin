"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
  Download,
  Eye,
  Shield,
  ShieldCheck,
  ShieldOff,
  FileText,
  FileCheck2,
  FileX2,
  Building2,
  CreditCard,
  Landmark,
  Banknote,
  User,
  Mail,
  Phone,
  ChevronLeft,
  Check,
  X,
  Clock,
  AlertTriangle,
  AlertCircle,
  Loader2,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  Sparkles,
  Calendar,
  Wallet,
  MapPin,
  Home,
  Tent,
  Trees,
  Hotel,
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { getSafeDocumentUrl } from "@/lib/urlUtils";
import { useDispatch, useSelector } from "react-redux";
import { useParams, useRouter } from "next/navigation";
import { fetchownerbyid } from "@/lib/Redux/Slices/ownerSlice";
import { ScrollArea } from "@/components/ui/scroll-area";
import { verifyowner, updateDocumentStatus, GetOwnerProperties } from "@/lib/API/Owner/Owner";
import OwnerGstProfileCard from "@/components/OwnerGstProfileCard";
import { useToast } from "@/components/ui/toast-provider";

function formatDate(iso) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("en-IN", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function CopyBtn({ value, label }) {
  const [copied, setCopied] = useState(false);
  const { addToast } = useToast();

  const handleCopy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      addToast({
        title: "Copied to Clipboard",
        description: value,
        variant: "default",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className="h-7 w-7 rounded-lg border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
      onClick={handleCopy}
      aria-label={label ?? "Copy"}
      title={label ?? "Copy"}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
      ) : (
        <Copy className="h-3.5 w-3.5 text-neutral-500 dark:text-neutral-400" />
      )}
    </Button>
  );
}

const PRESET_REASONS = [
  "Document image is blurry or illegible",
  "Name on document does not match profile",
  "Document is expired or invalid",
  "Incorrect document type uploaded",
  "Missing back side or signature page",
  "Bank account or IFSC code does not match passbook",
];

function DocStatusBadge({ status, reason }) {
  const s = String(status || "").toLowerCase();
  if (s === "approved" || s === "available") {
    return (
      <Badge className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100/50 flex items-center gap-1.5 font-medium w-fit text-xs px-2.5 py-0.5">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
        Approved
      </Badge>
    );
  }
  if (s === "rejected" || s === "error") {
    return (
      <div className="flex flex-col gap-1 items-start">
        <Badge className="bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60 hover:bg-rose-100/50 flex items-center gap-1.5 font-medium w-fit text-xs px-2.5 py-0.5">
          <AlertCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
          Rejected
        </Badge>
        {reason ? (
          <span
            className="text-[11px] text-rose-600 dark:text-rose-400 font-medium max-w-[200px] truncate"
            title={reason}
          >
            {reason}
          </span>
        ) : null}
      </div>
    );
  }
  return (
    <Badge className="bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60 hover:bg-amber-100/50 flex items-center gap-1.5 font-medium w-fit text-xs px-2.5 py-0.5">
      <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
      Pending Review
    </Badge>
  );
}

function DocTypeBadge({ type }) {
  const map = {
    agreement: { label: "Partnership Agreement", color: "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/60" },
    adhaar: { label: "Aadhaar Card", color: "bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/60" },
    bank_passbook: { label: "Bank Passbook", color: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60" },
  };
  const config = map[type] || { label: type || "Document", color: "bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700" };
  return (
    <span className={cn("text-xs font-semibold px-2.5 py-0.5 rounded-md border", config.color)}>
      {config.label}
    </span>
  );
}

function getPropertyDetailHref(refType, refId) {
  if (!refId) return null;
  const safeId = encodeURIComponent(String(refId));
  switch (String(refType || "").toLowerCase()) {
    case "villa":
      return `/manage-property/ViewVilladetails/${safeId}`;
    case "camping":
      return `/manage-property/ViewCampingdetails/${safeId}`;
    case "cottage":
      return `/manage-property/ViewCottagedetails/${safeId}`;
    case "hotel":
      return `/manage-property/ViewHoteldetails/${safeId}`;
    default:
      return null;
  }
}

function getStartingPrice(detail) {
  if (!detail || typeof detail !== "object") return null;
  const candidates = [
    detail.startingPrice,
    detail.pricing?.weekdayPrice,
    detail.pricing?.weekendPrice,
    detail.pricing?.holidayPrice,
  ];
  for (const unitKey of ["tents", "cottages", "rooms"]) {
    const units = detail[unitKey];
    if (Array.isArray(units)) {
      for (const u of units) {
        if (u && typeof u === "object") {
          candidates.push(
            u.pricing?.weekdayPrice,
            u.pricing?.weekendPrice,
            u.pricing?.holidayPrice
          );
        }
      }
    }
  }
  const valid = candidates
    .map((n) => Number(n))
    .filter((n) => Number.isFinite(n) && n > 0);
  return valid.length > 0 ? Math.min(...valid) : null;
}

function normalizeOwnerProperty(ref, detail) {
  const id = String(detail?.refId || detail?._id || ref?.refId || ref?._id || "");
  const rawType = detail?.refType || ref?.refType || "Property";
  const typeNormalized = rawType.charAt(0).toUpperCase() + rawType.slice(1);
  const typeLower = rawType.toLowerCase();

  const firstImage = Array.isArray(detail?.images)
    ? detail.images.map((img) => getSafeDocumentUrl(img)).find(Boolean) || null
    : null;

  const area = detail?.address?.area?.trim();
  const city = detail?.address?.city?.trim();
  const addressLine = detail?.address?.addressLine?.trim();
  const locName =
    detail?.locationName?.trim() ||
    (typeof detail?.location === "object" ? detail?.location?.name?.trim() : "");

  let locationLabel = "";
  if (area && city) {
    locationLabel = area.toLowerCase() === city.toLowerCase() ? area : `${area}, ${city}`;
  } else {
    locationLabel = area || city || locName || addressLine || "";
  }

  const specs = [];
  if (typeLower === "villa") {
    if (detail?.bhkType) specs.push(detail.bhkType);
    else if (detail?.rooms) specs.push(`${detail.rooms} Rooms`);
    if (detail?.maxCapacity) specs.push(`${detail.maxCapacity} Guests`);
  } else if (typeLower === "camping") {
    if (detail?.totaltents) {
      specs.push(`${detail.totaltents} ${Number(detail.totaltents) === 1 ? "Tent" : "Tents"}`);
    }
    const cap = detail?.maxGuestCapacity || detail?.maxCapacity;
    if (cap) specs.push(`${cap} Guests`);
  } else if (typeLower === "cottage") {
    if (detail?.totalcottages) {
      specs.push(`${detail.totalcottages} ${Number(detail.totalcottages) === 1 ? "Cottage" : "Cottages"}`);
    }
    const cap = detail?.maxGuestCapacity || detail?.maxCapacity;
    if (cap) specs.push(`${cap} Guests`);
  } else if (typeLower === "hotel") {
    if (detail?.totalrooms) {
      specs.push(`${detail.totalrooms} ${Number(detail.totalrooms) === 1 ? "Room" : "Rooms"}`);
    }
    const cap = detail?.maxGuestCapacity || detail?.maxCapacity;
    if (cap) specs.push(`${cap} Guests`);
  }

  const rawCommission = detail?.commission;
  const commission =
    rawCommission !== undefined &&
    rawCommission !== null &&
    rawCommission !== "" &&
    Number.isFinite(Number(rawCommission))
      ? Number(rawCommission)
      : null;

  const hasDetails = Boolean(
    detail &&
      (detail.name ||
        detail.address ||
        detail.images ||
        detail.isapproved !== undefined)
  );

  return {
    key: String(ref?._id || id || `${typeLower}-${Math.random()}`),
    id,
    refType: typeNormalized,
    name: detail?.name?.trim() || (hasDetails ? `Unnamed ${typeNormalized}` : `${typeNormalized} Stay`),
    hasDetails,
    image: firstImage,
    locationLabel,
    approvalStatus: String(detail?.isapproved || "").toLowerCase(),
    isLive: Boolean(detail?.isLive),
    commission,
    startingPrice: getStartingPrice(detail),
    specs,
    detailHref: getPropertyDetailHref(typeNormalized, id),
  };
}

function PropertyTypeIcon({ refType, className }) {
  switch (String(refType || "").toLowerCase()) {
    case "villa":
      return <Home className={className} />;
    case "camping":
      return <Tent className={className} />;
    case "cottage":
      return <Trees className={className} />;
    case "hotel":
      return <Hotel className={className} />;
    default:
      return <Building2 className={className} />;
  }
}

function OwnerPropertyCard({ item, loading }) {
  const [imgFailed, setImgFailed] = useState(false);

  const approvalBadge = (() => {
    if (!item.hasDetails) return null;
    if (item.approvalStatus === "approved") {
      return {
        label: "Approved",
        className:
          "bg-emerald-600/95 text-white border-emerald-400/40",
        Icon: CheckCircle2,
      };
    }
    if (item.approvalStatus === "rejected") {
      return {
        label: "Rejected",
        className: "bg-rose-600/95 text-white border-rose-400/40",
        Icon: AlertCircle,
      };
    }
    return {
      label: "Pending",
      className: "bg-amber-600/95 text-white border-amber-400/40",
      Icon: Clock,
    };
  })();

  const ApprovalIcon = approvalBadge?.Icon;
  const shortId = item.id ? `${item.id.slice(0, 8)}...${item.id.slice(-4)}` : "—";

  return (
    <article className="group rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0F172A]/70 hover:border-slate-300 dark:hover:border-slate-600 transition-colors overflow-hidden flex flex-col">
      {/* Compact Media Cover */}
      <div className="relative h-32 w-full overflow-hidden bg-slate-200/70 dark:bg-[#1E293B] border-b border-slate-200/80 dark:border-slate-700/70">
        {item.image && !imgFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.image}
            alt={item.name}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center gap-1 text-slate-400 dark:text-slate-500">
            <PropertyTypeIcon refType={item.refType} className="h-6 w-6 opacity-75" />
            <span className="text-[0.6875rem] font-medium">
              {loading && !item.hasDetails ? "Loading preview..." : "No cover image"}
            </span>
          </div>
        )}

        {/* Top Badges */}
        <div className="absolute inset-x-2 top-2 flex items-center justify-between gap-1.5 pointer-events-none">
          <span className="inline-flex items-center gap-1 rounded-md bg-[#1E293B]/90 backdrop-blur-xs border border-white/15 px-2 py-0.5 text-[0.6875rem] font-semibold text-white shadow-2xs">
            <PropertyTypeIcon refType={item.refType} className="h-3 w-3 text-slate-200" />
            <span>{item.refType}</span>
          </span>

          <div className="flex items-center gap-1">
            {item.hasDetails && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[0.625rem] font-semibold backdrop-blur-xs shadow-2xs",
                  item.isLive
                    ? "bg-[#0F172A]/85 text-emerald-300 border-emerald-500/40"
                    : "bg-[#0F172A]/80 text-slate-300 border-slate-600/60"
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    item.isLive ? "bg-emerald-400" : "bg-slate-400"
                  )}
                />
                {item.isLive ? "Live" : "Offline"}
              </span>
            )}
            {approvalBadge && ApprovalIcon ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[0.625rem] font-semibold backdrop-blur-xs shadow-2xs",
                  approvalBadge.className
                )}
              >
                <ApprovalIcon className="h-2.5 w-2.5" />
                {approvalBadge.label}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
        <div className="space-y-1 min-w-0">
          {loading && !item.hasDetails ? (
            <div className="space-y-1.5 py-0.5">
              <div className="h-3.5 w-3/4 rounded bg-slate-200 dark:bg-slate-700 animate-pulse" />
              <div className="h-3 w-1/2 rounded bg-slate-200/80 dark:bg-slate-800 animate-pulse" />
            </div>
          ) : (
            <>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white leading-snug truncate" title={item.name}>
                {item.detailHref ? (
                  <Link
                    href={item.detailHref}
                    className="hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 rounded-xs"
                  >
                    {item.name}
                  </Link>
                ) : (
                  item.name
                )}
              </h3>
              <p
                className="flex items-center gap-1 text-[0.6875rem] text-slate-500 dark:text-slate-400 min-w-0"
                title={item.locationLabel || "Location not specified"}
              >
                <MapPin className="h-3 w-3 shrink-0 text-slate-400 dark:text-slate-500" />
                <span className="truncate">
                  {item.locationLabel || "Location not specified"}
                </span>
              </p>
            </>
          )}
        </div>

        {/* Specs & Rate Row */}
        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/60">
          <span className="text-[0.6875rem] font-medium text-slate-600 dark:text-slate-300 truncate tabular-nums">
            {item.specs.length > 0
              ? item.specs.join(" · ")
              : item.hasDetails
              ? "Standard listing"
              : "Fetching specs..."}
          </span>

          <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
            {item.startingPrice ? (
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                ₹{item.startingPrice.toLocaleString("en-IN")}
                <span className="text-[0.625rem] font-normal text-slate-500 dark:text-slate-400">
                  /nt
                </span>
              </span>
            ) : null}
            {item.commission !== null ? (
              <span className="text-[0.625rem] font-semibold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-[#1E293B] text-slate-700 dark:text-slate-300 border border-slate-300/60 dark:border-slate-700">
                {item.commission}% fee
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Footer ID + Action */}
      <div className="px-2.5 py-1.5 border-t border-slate-200/80 dark:border-slate-700/70 bg-white/80 dark:bg-[#1E293B]/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 min-w-0">
          <span
            className="font-mono text-[0.6875rem] text-slate-500 dark:text-slate-400 truncate"
            title={item.id}
          >
            ID: {shortId}
          </span>
          <CopyBtn value={item.id} label={`Copy ${item.refType} ID`} />
        </div>

        {item.detailHref ? (
          <Link
            href={item.detailHref}
            className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white text-[0.6875rem] font-semibold transition-colors shrink-0"
          >
            <span>Inspect</span>
            <ExternalLink className="h-3 w-3" />
          </Link>
        ) : null}
      </div>
    </article>
  );
}

export default function OwnerDetailsClient() {
  const [previewDoc, setPreviewDoc] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [actionLoading, setActionLoading] = useState({});
  const [rejectModalDoc, setRejectModalDoc] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [selectedPreset, setSelectedPreset] = useState("");
  const [showRevokeDialog, setShowRevokeDialog] = useState(false);
  const [activeTab, setActiveTab] = useState("all");
  const [ownerProperties, setOwnerProperties] = useState([]);
  const [propertiesLoading, setPropertiesLoading] = useState(true);
  const [propertiesError, setPropertiesError] = useState(null);

  const { addToast } = useToast();
  const params = useParams();
  const { id } = params;
  const { singleowner, singleloading } = useSelector(
    (state) => state.owner
  );
  const router = useRouter();
  const dispatch = useDispatch();

  const applyPropertiesResponse = useCallback((res) => {
    if (res?.success === false && !Array.isArray(res?.data)) {
      setOwnerProperties([]);
      setPropertiesError(res?.message || "Could not load extended property details.");
    } else if (Array.isArray(res?.data)) {
      setOwnerProperties(res.data);
      setPropertiesError(null);
    } else if (Array.isArray(res)) {
      setOwnerProperties(res);
      setPropertiesError(null);
    } else {
      setOwnerProperties([]);
      setPropertiesError(null);
    }
    setPropertiesLoading(false);
  }, []);

  const refreshOwnerProperties = useCallback(async () => {
    if (!id) return;
    setPropertiesLoading(true);
    const res = await GetOwnerProperties(id);
    applyPropertiesResponse(res);
  }, [id, applyPropertiesResponse]);

  useEffect(() => {
    if (!id) return;
    dispatch(fetchownerbyid(id));

    let active = true;
    GetOwnerProperties(id).then((res) => {
      if (!active) return;
      applyPropertiesResponse(res);
    });

    return () => {
      active = false;
    };
  }, [dispatch, id, applyPropertiesResponse]);

  const portfolioItems = useMemo(() => {
    const detailMap = new Map();
    for (const prop of ownerProperties) {
      const propId = String(prop?.refId || prop?._id || "");
      if (propId) detailMap.set(propId, prop);
    }

    const items = [];
    const seenIds = new Set();

    for (const ref of singleowner?.properties ?? []) {
      const refId = String(ref?.refId || ref?._id || "");
      const detail = refId ? detailMap.get(refId) : null;
      if (refId) seenIds.add(refId);
      items.push(normalizeOwnerProperty(ref, detail));
    }

    for (const prop of ownerProperties) {
      const propId = String(prop?.refId || prop?._id || "");
      if (propId && !seenIds.has(propId)) {
        seenIds.add(propId);
        items.push(normalizeOwnerProperty(prop, prop));
      }
    }

    return items;
  }, [singleowner?.properties, ownerProperties]);

  const docMap = useMemo(() => {
    const m = {};
    for (const d of singleowner?.documents ?? []) {
      const key = d.type;
      if (!m[key]) m[key] = [];
      m[key].push(d);
    }
    return m;
  }, [singleowner?.documents]);

  const getDocCheckStatus = (type) => {
    const docs = docMap[type] || [];
    if (!docs.length) {
      return { uploaded: false, approved: false, rejected: false, statusText: "Missing" };
    }
    const approved = docs.some(
      (d) => d.status === "approved" || d.status === "available"
    );
    if (approved) {
      return { uploaded: true, approved: true, rejected: false, statusText: "Approved" };
    }
    const rejected = docs.every(
      (d) => d.status === "rejected" || d.status === "error"
    );
    if (rejected) {
      return { uploaded: true, approved: false, rejected: true, statusText: "Rejected" };
    }
    return { uploaded: true, approved: false, rejected: false, statusText: "Pending Review" };
  };

  const adhaarStatus = getDocCheckStatus("adhaar");
  const passbookStatus = getDocCheckStatus("bank_passbook");
  const agreementStatus = getDocCheckStatus("agreement");

  const hasBankDetails =
    !!singleowner?.bankDetails?.accountNumber &&
    !!singleowner?.bankDetails?.ifscCode;

  const allRequiredApproved =
    adhaarStatus.approved && passbookStatus.approved && agreementStatus.approved;
  const canVerify = allRequiredApproved && hasBankDetails;

  // Calculate KYC Completion percentage
  const kycRequirements = [
    { label: "Aadhaar Document", met: adhaarStatus.approved },
    { label: "Bank Passbook", met: passbookStatus.approved },
    { label: "Owner Agreement", met: agreementStatus.approved },
    { label: "Bank Account & IFSC", met: hasBankDetails },
  ];
  const completedCount = kycRequirements.filter((r) => r.met).length;
  const kycPercent = Math.round((completedCount / kycRequirements.length) * 100);

  const handleApproveDoc = async (doc) => {
    if (!doc?._id) return;
    setActionLoading((prev) => ({ ...prev, [doc._id]: "approving" }));
    try {
      const res = await updateDocumentStatus(id, doc._id, {
        status: "approved",
      });
      if (res?.success || res?.status !== false) {
        addToast({
          title: "Document Approved",
          description: `"${doc.title}" has been verified and approved.`,
          variant: "success",
        });
        dispatch(fetchownerbyid(id));
        if (previewDoc?._id === doc._id) {
          setPreviewDoc({ ...previewDoc, status: "approved" });
        }
      } else {
        addToast({
          title: "Approval Failed",
          description: res?.message || "Could not approve document.",
          variant: "destructive",
        });
      }
    } catch (err) {
      addToast({
        title: "Error",
        description: err.message || "An error occurred while approving.",
        variant: "destructive",
      });
    } finally {
      setActionLoading((prev) => ({ ...prev, [doc._id]: null }));
    }
  };

  const handleOpenRejectModal = (doc) => {
    setRejectModalDoc(doc);
    setRejectionReason(doc.rejectionReason || "");
    setSelectedPreset("");
  };

  const handleConfirmReject = async () => {
    if (!rejectModalDoc?._id || !rejectionReason.trim()) {
      addToast({
        title: "Reason Required",
        description: "Please enter or select a reason for rejecting this document.",
        variant: "warning",
      });
      return;
    }
    const docId = rejectModalDoc._id;
    setActionLoading((prev) => ({ ...prev, [docId]: "rejecting" }));
    try {
      const res = await updateDocumentStatus(id, docId, {
        status: "rejected",
        rejectionReason: rejectionReason.trim(),
      });
      if (res?.success || res?.status !== false) {
        addToast({
          title: "Document Rejected",
          description: `"${rejectModalDoc.title}" marked as rejected. Host has been notified.`,
          variant: "destructive",
        });
        setRejectModalDoc(null);
        setRejectionReason("");
        setSelectedPreset("");
        dispatch(fetchownerbyid(id));
        if (previewDoc?._id === docId) {
          setPreviewDoc({ ...previewDoc, status: "rejected", rejectionReason: rejectionReason.trim() });
        }
      } else {
        addToast({
          title: "Rejection Failed",
          description: res?.message || "Could not reject document.",
          variant: "destructive",
        });
      }
    } catch (err) {
      addToast({
        title: "Error",
        description: err.message || "An error occurred while rejecting.",
        variant: "destructive",
      });
    } finally {
      setActionLoading((prev) => ({ ...prev, [docId]: null }));
    }
  };

  const handleToggleVerification = async () => {
    if (singleowner?.isVerified) {
      // Opening confirmation dialog before revoking
      setShowRevokeDialog(true);
      return;
    }
    await executeVerification(true);
  };

  const executeVerification = async (targetVerified) => {
    setVerifying(true);
    try {
      const data = { isVerified: targetVerified };
      const res = await verifyowner(id, data);
      if (res?.success || res?.status !== false) {
        addToast({
          title: targetVerified ? "Owner Verified" : "Verification Revoked",
          description: targetVerified
            ? "Host account has been verified successfully."
            : "Owner verification status was revoked.",
          variant: "success",
        });
        setShowRevokeDialog(false);
        dispatch(fetchownerbyid(id));
      } else {
        addToast({
          title: "Action Failed",
          description: res?.message || "Please try again.",
          variant: "destructive",
        });
      }
    } catch (e) {
      addToast({
        title: "Action Failed",
        description: e.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setVerifying(false);
    }
  };

  const allDocuments = singleowner?.documents || [];
  const approvedDocsCount = allDocuments.filter(
    (d) => d.status === "approved" || d.status === "available"
  ).length;

  return (
    <>
      {singleloading ? (
        <div className="flex flex-col w-full h-[calc(100vh-44px)] justify-center items-center gap-3 bg-slate-50 dark:bg-[#0F172A]">
          <Loader2 className="w-8 h-8 animate-spin text-[#1E293B] dark:text-slate-200" />
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Loading Owner Details...
          </p>
        </div>
      ) : (
        <ScrollArea className="w-full h-[calc(100vh-44px)] bg-[#F8FAFC] dark:bg-[#0F172A] transition-colors">
          <div className="max-w-[1600px] mx-auto px-3 sm:px-4 py-2.5 space-y-2.5">

            {/* Top Navigation & Breadcrumbs */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.back()}
                  className="h-7 px-2 gap-1 rounded-md border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white text-xs"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </Button>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                <span
                  onClick={() => router.push("/property-owner")}
                  className="hover:underline cursor-pointer"
                >
                  Property Owners
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[200px]">
                  {singleowner?.name || "Owner Profile"}
                </span>
              </div>

              {/* Quick Reload Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  dispatch(fetchownerbyid(id));
                  refreshOwnerProperties();
                }}
                className="h-7 px-2.5 gap-1 rounded-md border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white text-xs transition-colors"
              >
                <RefreshCw className="h-3 w-3" />
                <span className="hidden sm:inline">Refresh</span>
              </Button>
            </div>

            {/* Compact Profile Header Card */}
            <div className="relative rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] p-3.5 shadow-2xs overflow-hidden">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                {/* Left Profile Info */}
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="relative shrink-0">
                    <Avatar className="h-12 w-12 rounded-xl ring-1 ring-slate-200 dark:ring-slate-700">
                      <AvatarImage
                        src={singleowner?.profilePic || "/placeholder.svg"}
                        alt={singleowner?.name || "Owner"}
                        className="object-cover"
                      />
                      <AvatarFallback className="rounded-xl text-sm font-bold bg-slate-100 dark:bg-[#0F172A] text-[#1E293B] dark:text-slate-100">
                        {singleowner?.name?.slice(0, 2)?.toUpperCase() || "OW"}
                      </AvatarFallback>
                    </Avatar>

                    {/* Status Dot */}
                    <div
                      className={cn(
                        "absolute -bottom-1 -right-1 p-0.5 rounded-full border-2 border-white dark:border-[#1E293B]",
                        singleowner?.isVerified
                          ? "bg-emerald-500 text-white"
                          : "bg-amber-500 text-white"
                      )}
                      title={singleowner?.isVerified ? "Verified" : "Pending Verification"}
                    >
                      {singleowner?.isVerified ? (
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      ) : (
                        <Clock className="h-2.5 w-2.5 stroke-[3]" />
                      )}
                    </div>
                  </div>

                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                        {singleowner?.name || "Unnamed Host"}
                      </h1>
                      <Badge
                        variant="outline"
                        className="capitalize border-slate-300 dark:border-slate-600 font-semibold text-[0.6875rem] px-1.5 py-0 text-slate-700 dark:text-slate-300"
                      >
                        {singleowner?.role || "Property Owner"}
                      </Badge>
                      {singleowner?.isVerified ? (
                        <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white border-transparent gap-1 font-semibold text-[0.6875rem] px-1.5 py-0">
                          <ShieldCheck className="h-3 w-3" />
                          Verified Host
                        </Badge>
                      ) : (
                        <Badge className="bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60 gap-1 font-semibold text-[0.6875rem] px-1.5 py-0">
                          <ShieldOff className="h-3 w-3" />
                          Unverified
                        </Badge>
                      )}
                    </div>

                    {/* Contact details row */}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <div className="inline-flex items-center gap-1">
                        <Mail className="h-3 w-3 text-slate-400" />
                        <span>{singleowner?.email || "No email"}</span>
                        {singleowner?.email && (
                          <CopyBtn value={singleowner?.email} label="Copy email" />
                        )}
                      </div>

                      <span className="hidden sm:inline text-slate-300 dark:text-slate-600">•</span>

                      <div className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3 text-slate-400" />
                        <span className="tabular-nums">{singleowner?.phone || singleowner?.bankDetails?.phone || "No phone"}</span>
                        {(singleowner?.phone || singleowner?.bankDetails?.phone) && (
                          <CopyBtn
                            value={singleowner?.phone || singleowner?.bankDetails?.phone}
                            label="Copy phone"
                          />
                        )}
                      </div>

                      <span className="hidden sm:inline text-slate-300 dark:text-slate-600">•</span>

                      <div className="inline-flex items-center gap-1 font-mono text-[0.6875rem] text-slate-500 dark:text-slate-400">
                        <span>ID: {singleowner?._id ? `${singleowner._id.slice(0, 8)}...` : id}</span>
                        <CopyBtn value={singleowner?._id || id} label="Copy ID" />
                      </div>

                      <span className="hidden md:inline text-slate-300 dark:text-slate-600">•</span>

                      <div className="inline-flex items-center gap-1 text-[0.6875rem] text-slate-400 dark:text-slate-400">
                        <Calendar className="h-3 w-3" />
                        <span>Joined {formatDate(singleowner?.createdAt)} · Updated {formatDate(singleowner?.updatedAt)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Action CTA */}
                <div className="flex items-center shrink-0">
                  <Button
                    className={cn(
                      "h-8 px-3.5 rounded-lg gap-1.5 font-semibold text-xs transition-colors cursor-pointer",
                      singleowner?.isVerified
                        ? "bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/40"
                        : canVerify
                        ? "bg-[#1E293B] hover:bg-[#0F172A] dark:bg-[#334155] dark:hover:bg-slate-600 text-white border border-transparent dark:border-slate-600"
                        : "bg-slate-100 dark:bg-[#0F172A] text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700 cursor-not-allowed"
                    )}
                    disabled={(!canVerify && !singleowner?.isVerified) || verifying}
                    onClick={handleToggleVerification}
                  >
                    {verifying ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Updating...</span>
                      </>
                    ) : singleowner?.isVerified ? (
                      <>
                        <ShieldOff className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                        <span>Revoke Verification</span>
                      </>
                    ) : canVerify ? (
                      <>
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Verify Host</span>
                      </>
                    ) : (
                      <>
                        <Shield className="h-3.5 w-3.5" />
                        <span>Complete KYC to Verify</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>

            {/* 4 KPI Metric Stat Cards Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {/* Stat 1: Verification Status */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] p-2.5 shadow-2xs flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[0.625rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                    Account Status
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                    {singleowner?.isVerified ? "Verified Host" : "Pending Approval"}
                  </p>
                  <p className="text-[0.6875rem] text-slate-400 dark:text-slate-400 truncate">
                    {singleowner?.isVerified ? "Active on platform" : "Requires review"}
                  </p>
                </div>
                <div
                  className={cn(
                    "p-2 rounded-lg shrink-0",
                    singleowner?.isVerified
                      ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400"
                      : "bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400"
                  )}
                >
                  {singleowner?.isVerified ? (
                    <ShieldCheck className="h-4 w-4" />
                  ) : (
                    <Clock className="h-4 w-4" />
                  )}
                </div>
              </div>

              {/* Stat 2: KYC Documents */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] p-2.5 shadow-2xs flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[0.625rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                    KYC Documents
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums truncate">
                    {approvedDocsCount} / {allDocuments.length} Approved
                  </p>
                  <p className="text-[0.6875rem] text-slate-400 dark:text-slate-400 truncate">
                    {allRequiredApproved ? "All required approved" : "Pending review"}
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 border border-slate-200/70 dark:border-slate-700/70 text-[#1E293B] dark:text-slate-200 shrink-0">
                  <FileCheck2 className="h-4 w-4" />
                </div>
              </div>

              {/* Stat 3: Bank & Payouts */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] p-2.5 shadow-2xs flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[0.625rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                    Payout Details
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                    {hasBankDetails ? "Configured" : "Missing Details"}
                  </p>
                  <p className="text-[0.6875rem] text-slate-400 dark:text-slate-400 truncate">
                    {singleowner?.bankDetails?.bankName || "No bank on file"}
                  </p>
                </div>
                <div
                  className={cn(
                    "p-2 rounded-lg shrink-0",
                    hasBankDetails
                      ? "bg-slate-100 dark:bg-[#0F172A]/80 border border-slate-200/70 dark:border-slate-700/70 text-[#1E293B] dark:text-slate-200"
                      : "bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400"
                  )}
                >
                  <Wallet className="h-4 w-4" />
                </div>
              </div>

              {/* Stat 4: Linked Properties */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] p-2.5 shadow-2xs flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[0.625rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                    Linked Properties
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums truncate">
                    {portfolioItems.length} Stays
                  </p>
                  <p className="text-[0.6875rem] text-slate-400 dark:text-slate-400 truncate">
                    Assigned to host
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-slate-100 dark:bg-[#0F172A]/80 border border-slate-200/70 dark:border-slate-700/70 text-[#1E293B] dark:text-slate-200 shrink-0">
                  <Building2 className="h-4 w-4" />
                </div>
              </div>
            </div>

            {/* Verification Checklist Card */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] p-3 shadow-2xs space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <Shield className="h-3.5 w-3.5 text-[#1E293B] dark:text-slate-200" />
                  <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Host Verification Checklist
                  </h2>
                  <span className="text-[0.6875rem] text-slate-500 dark:text-slate-400 hidden md:inline">
                    • 3 KYC documents + bank details required
                  </span>
                </div>
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                  {completedCount} of {kycRequirements.length} Ready ({kycPercent}%)
                </span>
              </div>

              {/* Progress bar */}
              <Progress value={kycPercent} className="h-1.5 bg-slate-100 dark:bg-[#0F172A]" />

              {/* Requirements Checklist Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-0.5">
                <CheckItem
                  ok={adhaarStatus.approved}
                  label="Aadhaar Card"
                  statusText={adhaarStatus.statusText}
                  isRejected={adhaarStatus.rejected}
                  required
                />
                <CheckItem
                  ok={passbookStatus.approved}
                  label="Bank Passbook"
                  statusText={passbookStatus.statusText}
                  isRejected={passbookStatus.rejected}
                  required
                />
                <CheckItem
                  ok={agreementStatus.approved}
                  label="Owner Agreement"
                  statusText={agreementStatus.statusText}
                  isRejected={agreementStatus.rejected}
                  required
                />
                <CheckItem
                  ok={hasBankDetails}
                  label="Bank & IFSC Code"
                  statusText={hasBankDetails ? "Provided" : "Missing"}
                  isRejected={false}
                  required
                />
              </div>
            </div>

            {/* Business & GST Tax Profile Card */}
            <OwnerGstProfileCard ownerId={id} />

            {/* Main Tabs Container */}
            <Tabs defaultValue="documents" className="w-full space-y-2.5">
              <TabsList className="bg-slate-100 dark:bg-[#1E293B] p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 inline-flex h-auto">
                <TabsTrigger
                  value="documents"
                  className="rounded-md text-xs font-semibold data-[state=active]:bg-[#1E293B] data-[state=active]:text-white dark:data-[state=active]:bg-[#334155] dark:data-[state=active]:text-white px-3 py-1.5 gap-1.5 cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Documents ({allDocuments.length})</span>
                </TabsTrigger>
                <TabsTrigger
                  value="bank"
                  className="rounded-md text-xs font-semibold data-[state=active]:bg-[#1E293B] data-[state=active]:text-white dark:data-[state=active]:bg-[#334155] dark:data-[state=active]:text-white px-3 py-1.5 gap-1.5 cursor-pointer"
                >
                  <Landmark className="h-3.5 w-3.5" />
                  <span>Bank & Payouts</span>
                </TabsTrigger>
                <TabsTrigger
                  value="properties"
                  className="rounded-md text-xs font-semibold data-[state=active]:bg-[#1E293B] data-[state=active]:text-white dark:data-[state=active]:bg-[#334155] dark:data-[state=active]:text-white px-3 py-1.5 gap-1.5 cursor-pointer"
                >
                  <Building2 className="h-3.5 w-3.5" />
                  <span>Properties ({portfolioItems.length})</span>
                </TabsTrigger>
              </TabsList>

              {/* ========================================================================= */}
              {/* TAB 1: KYC DOCUMENTS                                                      */}
              {/* ========================================================================= */}
              <TabsContent value="documents" className="space-y-2.5 outline-none">
                <Card className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] shadow-2xs gap-0 py-0">
                  <CardHeader className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200/80 dark:border-slate-700/80">
                    <div>
                      <CardTitle className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <FileCheck2 className="h-4 w-4 text-[#1E293B] dark:text-slate-200" />
                        Owner Documents & KYC Records
                      </CardTitle>
                      <CardDescription className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                        Verify identity, legal agreements, and bank proof documents.
                      </CardDescription>
                    </div>

                    {/* Filter Pills */}
                    <div className="flex flex-wrap items-center gap-1">
                      {[
                        { id: "all", label: "All" },
                        { id: "agreement", label: "Agreement" },
                        { id: "adhaar", label: "Aadhaar" },
                        { id: "bank_passbook", label: "Bank Passbook" },
                      ].map((f) => {
                        const count =
                          f.id === "all"
                            ? allDocuments.length
                            : (docMap[f.id] || []).length;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setActiveTab(f.id)}
                            className={cn(
                              "text-xs px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer border",
                              activeTab === f.id
                                ? "bg-[#1E293B] text-white border-[#1E293B] dark:bg-[#334155] dark:text-white dark:border-slate-600"
                                : "bg-slate-50 dark:bg-[#0F172A]/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                            )}
                          >
                            {f.label} ({count})
                          </button>
                        );
                      })}
                    </div>
                  </CardHeader>

                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader className="bg-slate-50 dark:bg-[#0F172A]/70">
                          <TableRow className="border-slate-200 dark:border-slate-700/80 hover:bg-transparent">
                            <TableHead className="w-[150px] pl-3">Type</TableHead>
                            <TableHead>Title & Details</TableHead>
                            <TableHead>Upload Date</TableHead>
                            <TableHead>File Size</TableHead>
                            <TableHead>Review Status</TableHead>
                            <TableHead className="text-right pr-3 w-16">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {(() => {
                            const filtered =
                              activeTab === "all"
                                ? allDocuments
                                : allDocuments.filter((d) => d.type === activeTab);

                            if (!filtered.length) {
                              return (
                                <TableRow>
                                  <TableCell
                                    colSpan={6}
                                    className="text-center py-6 text-slate-400 dark:text-slate-500"
                                  >
                                    <div className="flex flex-col items-center justify-center gap-1.5">
                                      <FileX2 className="h-6 w-6 text-slate-300 dark:text-slate-600" />
                                      <p className="text-xs font-medium">No documents uploaded in this category.</p>
                                    </div>
                                  </TableCell>
                                </TableRow>
                              );
                            }

                            return filtered.map((d) => {
                              const isApproved =
                                d.status === "approved" || d.status === "available";
                              const isRejected =
                                d.status === "rejected" || d.status === "error";

                              return (
                                <TableRow
                                  key={d._id}
                                  className="border-slate-100 dark:border-slate-700/60 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                                >
                                  {/* Type */}
                                  <TableCell className="pl-3 whitespace-nowrap">
                                    <DocTypeBadge type={d.type} />
                                  </TableCell>

                                  {/* Title & Description */}
                                  <TableCell className="max-w-[260px]">
                                    <div className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                                      {d.title || "Untitled Document"}
                                    </div>
                                    {d.description && (
                                      <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 truncate">
                                        {d.description}
                                      </p>
                                    )}
                                  </TableCell>

                                  {/* Date */}
                                  <TableCell className="whitespace-nowrap text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                                    {formatDate(d.date)}
                                  </TableCell>

                                  {/* Size */}
                                  <TableCell className="whitespace-nowrap text-xs font-mono text-slate-500 dark:text-slate-400">
                                    {d.size || "—"}
                                  </TableCell>

                                  {/* Status */}
                                  <TableCell className="whitespace-nowrap">
                                    <DocStatusBadge status={d.status} reason={d.rejectionReason} />
                                  </TableCell>

                                  {/* Actions */}
                                  <TableCell className="text-right pr-3">
                                    {(() => {
                                      const safeUrl = getSafeDocumentUrl(d.downloadUrl);
                                      return (
                                        <DropdownMenu>
                                          <DropdownMenuTrigger asChild>
                                            <button
                                              type="button"
                                              aria-label={`Actions for ${d.title || "document"}`}
                                              title="Actions"
                                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A]/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 transition-colors cursor-pointer"
                                            >
                                              {actionLoading[d._id] ? (
                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                              ) : (
                                                <MoreVertical className="w-3.5 h-3.5" />
                                              )}
                                            </button>
                                          </DropdownMenuTrigger>
                                          <DropdownMenuContent
                                            align="end"
                                            className="w-48 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 shadow-lg"
                                          >
                                            <DropdownMenuLabel className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 truncate">
                                              {d.title || "Document Actions"}
                                            </DropdownMenuLabel>
                                            <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                                            <DropdownMenuItem
                                              onSelect={() => setPreviewDoc(d)}
                                              className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800"
                                            >
                                              <Eye className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                              <span>View Document</span>
                                            </DropdownMenuItem>
                                            {safeUrl ? (
                                              <DropdownMenuItem asChild className="cursor-pointer focus:bg-slate-100 dark:focus:bg-slate-800">
                                                <a
                                                  href={safeUrl}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                                                >
                                                  <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                                  <span>Download</span>
                                                </a>
                                              </DropdownMenuItem>
                                            ) : null}
                                            <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                                            <DropdownMenuItem
                                              disabled={actionLoading[d._id] || isApproved}
                                              onSelect={() => handleApproveDoc(d)}
                                              className="cursor-pointer text-xs font-medium text-emerald-700 dark:text-emerald-400 focus:bg-slate-100 dark:focus:bg-slate-800 data-[disabled]:opacity-50 data-[disabled]:pointer-events-none"
                                            >
                                              {actionLoading[d._id] === "approving" ? (
                                                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 dark:text-emerald-400" />
                                              ) : (
                                                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                              )}
                                              <span>{isApproved ? "Approved" : "Approve"}</span>
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                              disabled={!!actionLoading[d._id]}
                                              onSelect={() => handleOpenRejectModal(d)}
                                              className="cursor-pointer text-xs font-medium text-rose-600 dark:text-rose-400 focus:text-rose-600 dark:focus:text-rose-400 focus:bg-rose-50 dark:focus:bg-rose-950/40 data-[disabled]:opacity-50 data-[disabled]:pointer-events-none"
                                            >
                                              {actionLoading[d._id] === "rejecting" ? (
                                                <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600 dark:text-rose-400" />
                                              ) : (
                                                <X className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                                              )}
                                              <span>{isRejected ? "Reason" : "Reject"}</span>
                                            </DropdownMenuItem>
                                          </DropdownMenuContent>
                                        </DropdownMenu>
                                      );
                                    })()}
                                  </TableCell>
                                </TableRow>
                              );
                            });
                          })()}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* ========================================================================= */}
              {/* TAB 2: BANK & FINANCIAL PAYOUT DETAILS                                    */}
              {/* ========================================================================= */}
              <TabsContent value="bank" className="space-y-2.5 outline-none">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                  {/* Visual Bank Card */}
                  <div className="rounded-xl p-4 bg-gradient-to-br from-slate-900 via-[#1E293B] to-slate-900 text-white border border-slate-700 shadow-2xs relative overflow-hidden flex flex-col justify-between min-h-[168px]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Landmark className="h-5 w-5 text-slate-200 shrink-0" />
                        <span className="font-bold text-xs tracking-wide truncate">
                          {singleowner?.bankDetails?.bankName || "Official Bank Account"}
                        </span>
                      </div>
                      <Badge
                        className={`text-white font-semibold text-[0.625rem] uppercase shrink-0 ${
                          singleowner?.bankDetails?.isVerified
                            ? "bg-emerald-600"
                            : hasBankDetails
                            ? "bg-amber-600"
                            : "bg-slate-600"
                        }`}
                      >
                        {singleowner?.bankDetails?.isVerified
                          ? "Penny-Drop Verified"
                          : hasBankDetails
                          ? "Pending Verification"
                          : "Missing Info"}
                      </Badge>
                    </div>

                    <div className="my-2.5">
                      <p className="text-[0.625rem] text-slate-400 uppercase tracking-widest">Account Number</p>
                      <div className="flex items-center justify-between gap-2 mt-0.5 flex-wrap">
                        <p className="font-mono text-base sm:text-lg font-bold tracking-wider tabular-nums">
                          {singleowner?.bankDetails?.accountNumber || "Not Configured"}
                        </p>
                        {singleowner?.bankDetails?.accountNumber ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-white/10 border border-white/15 px-2 py-0.5 text-[0.625rem] font-semibold text-slate-200">
                            <ShieldCheck className="h-3 w-3 text-emerald-400" />
                            Protected · Masked
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-700/70">
                      <div>
                        <p className="text-slate-400 uppercase tracking-wider text-[0.625rem]">Account Holder</p>
                        <p className="font-semibold text-white text-xs mt-0.5">
                          {singleowner?.bankDetails?.accountHolderName || singleowner?.name || "—"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-slate-400 uppercase tracking-wider text-[0.625rem]">IFSC Code</p>
                        <p className="font-mono font-semibold text-white text-xs mt-0.5">
                          {singleowner?.bankDetails?.ifscCode || "—"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Structured Bank Fields Grid */}
                  <Card className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] shadow-2xs gap-0 py-0">
                    <CardHeader className="px-3.5 py-2.5 border-b border-slate-200/80 dark:border-slate-700/80">
                      <CardTitle className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <CreditCard className="h-4 w-4 text-[#1E293B] dark:text-slate-200" />
                        Payout & Banking Credentials
                      </CardTitle>
                      <CardDescription className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                        Official bank credentials for processing host booking payouts.
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      <FieldItem
                        label="Account Holder Name"
                        value={singleowner?.bankDetails?.accountHolderName}
                        icon={<User className="h-3.5 w-3.5" />}
                      />
                      <FieldItem
                        label="Bank Name"
                        value={singleowner?.bankDetails?.bankName}
                        icon={<Landmark className="h-3.5 w-3.5" />}
                      />
                      <FieldItem
                        label="IFSC Code"
                        value={singleowner?.bankDetails?.ifscCode?.trim()}
                        copyable
                        icon={<Banknote className="h-3.5 w-3.5" />}
                      />
                      <FieldItem
                        label="Branch Location"
                        value={singleowner?.bankDetails?.branchName}
                        icon={<Building2 className="h-3.5 w-3.5" />}
                      />
                      <FieldItem
                        label="Account Type"
                        value={singleowner?.bankDetails?.accountType || "Savings Account"}
                        icon={<CreditCard className="h-3.5 w-3.5" />}
                      />
                      <FieldItem
                        label="Direct UPI ID"
                        value={singleowner?.bankDetails?.upiId}
                        icon={<Wallet className="h-3.5 w-3.5" />}
                      />
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              {/* ========================================================================= */}
              {/* TAB 3: PROPERTIES PORTFOLIO                                               */}
              {/* ========================================================================= */}
              <TabsContent value="properties" className="space-y-2.5 outline-none">
                <Card className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] shadow-2xs gap-0 py-0">
                  <CardHeader className="px-3.5 py-2.5 border-b border-slate-200/80 dark:border-slate-700/80 flex flex-row items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Building2 className="h-4 w-4 text-[#1E293B] dark:text-slate-200" />
                        Properties Portfolio
                      </CardTitle>
                      <CardDescription className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                        Villas, cottages, campsites, or hotels registered under this property owner.
                      </CardDescription>
                    </div>
                    {propertiesLoading && (
                      <span className="inline-flex items-center gap-1 text-[0.6875rem] text-slate-500 dark:text-slate-400 shrink-0">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Syncing...
                      </span>
                    )}
                  </CardHeader>

                  <CardContent className="p-3 space-y-2.5">
                    {propertiesError ? (
                      <div className="px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 text-[0.6875rem] text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
                        <span>{propertiesError}</span>
                        <button
                          type="button"
                          onClick={refreshOwnerProperties}
                          className="font-semibold underline cursor-pointer shrink-0"
                        >
                          Retry
                        </button>
                      </div>
                    ) : null}

                    {portfolioItems.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                        {portfolioItems.map((item) => (
                          <OwnerPropertyCard
                            key={item.key}
                            item={item}
                            loading={propertiesLoading}
                          />
                        ))}
                      </div>
                    ) : propertiesLoading ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                        {[0, 1, 2].map((skeletonIdx) => (
                          <div
                            key={skeletonIdx}
                            className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0F172A]/70 overflow-hidden"
                          >
                            <div className="h-32 bg-slate-200/80 dark:bg-slate-800 animate-pulse" />
                            <div className="p-2.5 space-y-2">
                              <div className="h-3.5 w-3/4 rounded bg-slate-200 dark:bg-slate-700 animate-pulse" />
                              <div className="h-3 w-1/2 rounded bg-slate-200/80 dark:bg-slate-800 animate-pulse" />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-6 text-center space-y-1.5">
                        <Building2 className="h-6 w-6 text-slate-300 dark:text-slate-600 mx-auto" />
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                          No properties linked to this owner yet.
                        </p>
                        <p className="text-[0.6875rem] text-slate-400 max-w-sm mx-auto">
                          Properties will appear automatically once listed by this owner.
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>

            {/* ========================================================================= */}
            {/* DOCUMENT REJECTION DIALOG                                                 */}
            {/* ========================================================================= */}
            <Dialog
              open={!!rejectModalDoc}
              onOpenChange={(o) => !o && setRejectModalDoc(null)}
            >
              <DialogContent className="max-w-lg rounded-2xl border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1E293B] text-neutral-900 dark:text-neutral-100">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                    <AlertTriangle className="h-5 w-5" />
                    <span>Reject Document Verification</span>
                  </DialogTitle>
                  <DialogDescription className="text-xs text-neutral-500 dark:text-neutral-400">
                    Provide the clear rejection reason for this document. The property owner will see this notification in their mobile app to re-upload.
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-2">
                  {/* Selected doc summary chip */}
                  <div className="p-3 bg-neutral-50 dark:bg-neutral-900/60 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-semibold text-neutral-900 dark:text-white">{rejectModalDoc?.title}</p>
                      <p className="text-xs text-neutral-500 capitalize mt-0.5">
                        Type: {rejectModalDoc?.type} · Size: {rejectModalDoc?.size}
                      </p>
                    </div>
                    <DocTypeBadge type={rejectModalDoc?.type} />
                  </div>

                  {/* Preset quick reasons */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                      Quick Preset Reasons
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_REASONS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setSelectedPreset(preset);
                            setRejectionReason(preset);
                          }}
                          className={cn(
                            "text-xs px-2.5 py-1 rounded-full border transition-all text-left cursor-pointer",
                            selectedPreset === preset
                              ? "bg-rose-500 text-white border-rose-600 font-medium shadow-xs"
                              : "bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700"
                          )}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom note textarea */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                      Rejection Reason / Guidance for Host *
                    </label>
                    <Textarea
                      value={rejectionReason}
                      onChange={(e) => {
                        setRejectionReason(e.target.value);
                        if (selectedPreset && e.target.value !== selectedPreset) {
                          setSelectedPreset("");
                        }
                      }}
                      placeholder="Explain why this document was rejected..."
                      rows={3}
                      className="resize-none text-sm rounded-xl border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
                    />
                  </div>
                </div>

                <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                  <Button
                    variant="outline"
                    onClick={() => setRejectModalDoc(null)}
                    disabled={!!actionLoading[rejectModalDoc?._id]}
                    className="rounded-xl border-neutral-200 dark:border-neutral-700"
                  >
                    Cancel
                  </Button>
                  <Button
                    className="bg-rose-600 hover:bg-rose-700 text-white gap-1.5 rounded-xl"
                    onClick={handleConfirmReject}
                    disabled={!rejectionReason.trim() || !!actionLoading[rejectModalDoc?._id]}
                  >
                    {actionLoading[rejectModalDoc?._id] === "rejecting" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <X className="h-4 w-4" />
                    )}
                    <span>Confirm Rejection</span>
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* ========================================================================= */}
            {/* DOCUMENT PREVIEW DIALOG (With Quick In-Modal Approval/Rejection)           */}
            {/* ========================================================================= */}
            <Dialog
              open={!!previewDoc}
              onOpenChange={(o) => !o && setPreviewDoc(null)}
            >
              <DialogContent className="max-w-4xl max-h-[92vh] rounded-2xl border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 flex flex-col p-6">
                <DialogHeader className="pb-3 border-b border-slate-100 dark:border-slate-700">
                  <DialogTitle className="flex items-center justify-between gap-3 pr-6">
                    <div className="flex items-center gap-2">
                      <FileText className="h-5 w-5 text-[#1E293B] dark:text-slate-200" />
                      <span className="text-base font-bold text-neutral-900 dark:text-white">
                        {previewDoc?.title}
                      </span>
                      <span className="text-xs font-normal text-neutral-400">
                        ({previewDoc?.size || "Document"})
                      </span>
                    </div>
                    {previewDoc && <DocStatusBadge status={previewDoc?.status} reason={previewDoc?.rejectionReason} />}
                  </DialogTitle>
                </DialogHeader>

                {/* Preview Viewport */}
                <div className="flex-1 min-h-[55vh] max-h-[65vh] flex items-center justify-center overflow-auto bg-neutral-100/70 dark:bg-neutral-900/60 rounded-xl border border-neutral-200 dark:border-neutral-800 p-2 my-2">
                  {(() => {
                    const safePreviewUrl = previewDoc ? getSafeDocumentUrl(previewDoc.downloadUrl) : null;
                    if (!previewDoc || !safePreviewUrl) {
                      return previewDoc ? (
                        <p className="text-xs text-slate-500">Preview unavailable: unsafe or missing document URL.</p>
                      ) : null;
                    }
                    return safePreviewUrl.match(/\.(jpeg|jpg|png|webp|avif)($|\?)/i) ||
                      safePreviewUrl.includes("/image/upload/") ? (
                      <img
                        src={safePreviewUrl}
                        alt={previewDoc.title}
                        className="max-h-full max-w-full object-contain rounded-lg shadow-sm"
                      />
                    ) : (
                      <iframe
                        src={safePreviewUrl}
                        sandbox="allow-same-origin"
                        className="h-full w-full rounded-lg border bg-white dark:bg-neutral-900"
                        title={previewDoc.title}
                      />
                    );
                  })()}
                </div>

                {/* In-Modal Action Toolbar */}
                <DialogFooter className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-neutral-100 dark:border-neutral-800 w-full">
                  <div className="text-xs text-neutral-400">
                    Uploaded: {formatDate(previewDoc?.date)}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Direct Download */}
                    {(() => {
                      const safeUrl = getSafeDocumentUrl(previewDoc?.downloadUrl);
                      if (!safeUrl) return null;
                      return (
                        <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                          <Button variant="outline" size="sm" className="h-9 px-3 gap-1.5 rounded-xl border-neutral-200 dark:border-neutral-700">
                            <Download className="h-3.5 w-3.5" />
                            <span>Download</span>
                          </Button>
                        </a>
                      );
                    })()}

                    {/* Quick In-Modal Reject */}
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={Boolean(actionLoading[previewDoc?._id])}
                      className="h-9 px-3 gap-1.5 rounded-xl border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      onClick={() => {
                        handleOpenRejectModal(previewDoc);
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </Button>

                    {/* Quick In-Modal Approve */}
                    <Button
                      size="sm"
                      className="h-9 px-4 gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                      disabled={
                        previewDoc?.status === "approved" ||
                        previewDoc?.status === "available" ||
                        actionLoading[previewDoc?._id] === "approving"
                      }
                      onClick={() => handleApproveDoc(previewDoc)}
                    >
                      {actionLoading[previewDoc?._id] === "approving" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {previewDoc?.status === "approved" || previewDoc?.status === "available"
                          ? "Approved"
                          : "Approve Document"}
                      </span>
                    </Button>
                  </div>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* ========================================================================= */}
            {/* REVOKE VERIFICATION CONFIRMATION DIALOG                                   */}
            {/* ========================================================================= */}
            <AlertDialog open={showRevokeDialog} onOpenChange={setShowRevokeDialog}>
              <AlertDialogContent className="rounded-2xl border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1E293B] text-neutral-900 dark:text-neutral-100">
                <AlertDialogHeader>
                  <AlertDialogTitle className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                    <AlertTriangle className="h-5 w-5" />
                    <span>Revoke Owner Verification?</span>
                  </AlertDialogTitle>
                  <AlertDialogDescription className="text-xs text-neutral-500 dark:text-neutral-400">
                    Are you sure you want to revoke verified status for <strong>{singleowner?.name}</strong>?
                    This will remove the Verified Host badge and flag the account for review.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="rounded-xl border-neutral-200 dark:border-neutral-700">
                    Cancel
                  </AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl"
                    onClick={() => executeVerification(false)}
                  >
                    Yes, Revoke Verification
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

          </div>
        </ScrollArea>
      )}
    </>
  );
}

function FieldItem({ label, value, icon, copyable }) {
  return (
    <div className="p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0F172A]/60 flex items-center justify-between gap-2">
      <div className="space-y-0.5 min-w-0">
        <div className="text-[0.6875rem] text-slate-500 dark:text-slate-400 flex items-center gap-1">
          {icon}
          <span className="truncate">{label}</span>
        </div>
        <p className="font-semibold text-xs text-slate-900 dark:text-white truncate">
          {value || "—"}
        </p>
      </div>
      {copyable && value ? <CopyBtn value={value} label={`Copy ${label}`} /> : null}
    </div>
  );
}

function CheckItem({ ok, label, statusText, isRejected, required = false }) {
  return (
    <div
      className={cn(
        "flex items-center justify-between rounded-lg border px-2.5 py-2 transition-colors gap-2",
        ok
          ? "border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/20"
          : isRejected
          ? "border-rose-200 dark:border-rose-800/60 bg-rose-50/50 dark:bg-rose-950/20"
          : required
          ? "border-amber-200 dark:border-amber-800/60 bg-amber-50/40 dark:bg-amber-950/20"
          : "border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-[#0F172A]/40"
      )}
    >
      <div className="flex items-center gap-2 min-w-0">
        {ok ? (
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
        ) : isRejected ? (
          <FileX2 className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
        ) : required ? (
          <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
        ) : (
          <FileCheck2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
        )}
        <span
          className={cn(
            "text-xs font-medium truncate",
            ok
              ? "text-emerald-950 dark:text-emerald-300 font-semibold"
              : isRejected
              ? "text-rose-950 dark:text-rose-300 font-semibold"
              : "text-slate-800 dark:text-slate-200"
          )}
        >
          {label}
        </span>
      </div>
      <Badge
        variant="outline"
        className={cn(
          "text-[0.625rem] font-semibold capitalize px-1.5 py-0 shrink-0",
          ok
            ? "bg-emerald-600 text-white border-transparent"
            : isRejected
            ? "bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800"
            : required
            ? "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800"
            : "text-slate-500"
        )}
      >
        {statusText || (ok ? "Approved" : required ? "Required" : "Optional")}
      </Badge>
    </div>
  );
}
