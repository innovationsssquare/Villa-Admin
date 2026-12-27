"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Building2,
  PackageCheck,
  Users,
  PhoneCall,
  LifeBuoy,
  Scale,
  WalletCards,
  ArrowRight,
  Loader2,
  AlertCircle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { GetAllbooking } from "@/lib/API/Booking/Booking";
import { GetAllpropertiesowner } from "@/lib/API/Owner/Owner";
import { getAllHostInquiries } from "@/lib/API/HostInquiry/HostInquiry";
import { getAllSupportTickets } from "@/lib/API/Support/AdminSupport";
import { getAllDisputes } from "@/lib/API/Dispute/Dispute";
import { apiFetch } from "@/lib/API/apiClient";

function resolvePropertyDetailHref(p) {
  const t = String(p?.propertyType || p?.category || "").toLowerCase();
  if (t.includes("camp")) return `/manage-property/ViewCampingdetails/${p._id}`;
  if (t.includes("cottage")) return `/manage-property/ViewCottagedetails/${p._id}`;
  if (t.includes("hotel")) return `/manage-property/ViewHoteldetails/${p._id}`;
  if (t.includes("villa")) return `/manage-property/ViewVilladetails/${p._id}`;
  return "/manage-property";
}

export default function GlobalSearchDialog({ triggerClassName = "" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [groups, setGroups] = useState([]);
  const [failedSources, setFailedSources] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const requestIdRef = useRef(0);

  // Keyboard shortcut: Cmd+K / Ctrl+K
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const flatItems = useMemo(
    () => groups.flatMap((g) => g.items.map((item) => ({ ...item, groupKey: g.key }))),
    [groups]
  );

  useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length < 2) {
      return;
    }

    const reqId = ++requestIdRef.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      const failures = [];
      const nextGroups = [];

      const safeCall = async (label, fn) => {
        try {
          const r = await fn();
          if (r?.success === false || r?.status === false) {
            failures.push(label);
            return null;
          }
          return r;
        } catch {
          failures.push(label);
          return null;
        }
      };

      const [
        bookingsRes,
        propsRes,
        ownersRes,
        inquiriesRes,
        ticketsRes,
        disputesRes,
        payoutsRes,
      ] = await Promise.all([
        safeCall("Bookings", () => GetAllbooking({ search: trimmed, limit: 5 })),
        safeCall("Properties", () =>
          apiFetch(
            `/Admin/properties/category/all?search=${encodeURIComponent(trimmed)}&limit=5`,
            { fallbackData: [], logTag: "Global Search" }
          )
        ),
        safeCall("Owners", () => GetAllpropertiesowner({ search: trimmed, limit: 5 })),
        safeCall("Inquiries", () => getAllHostInquiries({ search: trimmed, limit: 5 })),
        safeCall("Tickets", () => getAllSupportTickets({ search: trimmed, limit: 5 })),
        safeCall("Disputes", () => getAllDisputes({ search: trimmed, limit: 5 })),
        safeCall("Payouts", () =>
          apiFetch(
            `/Payout/list?search=${encodeURIComponent(trimmed)}&limit=5`,
            { fallbackData: [], logTag: "Global Search Payouts" }
          )
        ),
      ]);

      // Ignore outdated responses from earlier keystrokes
      if (requestIdRef.current !== reqId) return;

      const bkRows = Array.isArray(bookingsRes?.data) ? bookingsRes.data : [];
      if (bkRows.length) {
        nextGroups.push({
          key: "bookings",
          label: "Bookings",
          icon: PackageCheck,
          items: bkRows.map((b) => ({
            id: b._id,
            title: b.bookingReference || String(b._id).slice(-8).toUpperCase(),
            subtitle: `${b.propertyName || "Property"} • ${[b.customerDetails?.firstName, b.customerDetails?.lastName].filter(Boolean).join(" ") || b.customerDetails?.email || ""}`,
            badge: b.status || "",
            href: `/booking?search=${encodeURIComponent(b.bookingReference || trimmed)}`,
          })),
        });
      }

      const propRows = Array.isArray(propsRes?.data) ? propsRes.data : [];
      if (propRows.length) {
        nextGroups.push({
          key: "properties",
          label: "Properties",
          icon: Building2,
          items: propRows.map((p) => ({
            id: p._id,
            title: p.name || p.campName || p.cottageTitle || p.hotelName || "Property",
            subtitle: `${p.propertyType || p.category || "Listing"} • ${p.location?.area || p.location?.city || ""}`,
            badge: p.isapproved || "",
            href: resolvePropertyDetailHref(p),
          })),
        });
      }

      const ownerRows = Array.isArray(ownersRes?.data) ? ownersRes.data : [];
      if (ownerRows.length) {
        nextGroups.push({
          key: "owners",
          label: "Property Owners",
          icon: Users,
          items: ownerRows.map((o) => ({
            id: o._id,
            title: o.name || o.email || "Owner",
            subtitle: `${o.email || ""} ${o.phone ? `• ${o.phone}` : ""}`.trim(),
            badge: o.isVerified ? "Verified" : "Pending",
            href: `/property-owner/profile/${o._id}`,
          })),
        });
      }

      const inqRows = Array.isArray(inquiriesRes?.data) ? inquiriesRes.data : [];
      if (inqRows.length) {
        nextGroups.push({
          key: "inquiries",
          label: "Host Inquiries",
          icon: PhoneCall,
          items: inqRows.map((i) => ({
            id: i._id,
            title: i.fullName || i.phone || "Inquiry",
            subtitle: `${i.propertyType || "Property"} • ${i.location || ""}`,
            badge: i.status || "",
            href: `/host-inquiries?search=${encodeURIComponent(i.phone || i.fullName || trimmed)}`,
          })),
        });
      }

      const tktRows = Array.isArray(ticketsRes?.data) ? ticketsRes.data : [];
      if (tktRows.length) {
        nextGroups.push({
          key: "tickets",
          label: "Support Tickets",
          icon: LifeBuoy,
          items: tktRows.map((t) => ({
            id: t._id,
            title: t.ticketId || t.subject || "Ticket",
            subtitle: `${t.subject || ""} • ${t.guestDetails?.name || t.senderName || ""}`,
            badge: t.status || "",
            href: `/support?search=${encodeURIComponent(t.ticketId || trimmed)}`,
          })),
        });
      }

      const dspRows = Array.isArray(disputesRes?.data) ? disputesRes.data : [];
      if (dspRows.length) {
        nextGroups.push({
          key: "disputes",
          label: "Disputes",
          icon: Scale,
          items: dspRows.map((d) => ({
            id: d._id,
            title: d.disputeId || d.title || "Dispute",
            subtitle: `${d.title || ""} • ${d.raisedByName || ""}`,
            badge: d.priority || d.status || "",
            href: `/disputes?search=${encodeURIComponent(d.disputeId || trimmed)}`,
          })),
        });
      }

      const payRows = Array.isArray(payoutsRes?.data) ? payoutsRes.data : [];
      if (payRows.length) {
        nextGroups.push({
          key: "payouts",
          label: "Payouts",
          icon: WalletCards,
          items: payRows.map((p) => ({
            id: p._id,
            title: `${p.bookingReference || String(p._id).slice(-6).toUpperCase()} • ₹${Number(p.financials?.netPayout || 0).toLocaleString("en-IN")}`,
            subtitle: `${p.ownerDetails?.name || "Host"} • ${p.propertyName || ""}`,
            badge: p.payoutStatus || "",
            href: `/payouts?search=${encodeURIComponent(p.bookingReference || trimmed)}`,
          })),
        });
      }

      setGroups(nextGroups);
      setFailedSources(failures);
      setActiveIndex(0);
      setLoading(false);
    }, 300);

    return () => clearTimeout(timer);
  }, [open, query]);

  const navigate = (href) => {
    setOpen(false);
    setQuery("");
    setGroups([]);
    setFailedSources([]);
    setActiveIndex(0);
    router.push(href);
  };

  const handleInputKeyDown = (e) => {
    if (flatItems.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % flatItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (i - 1 + flatItems.length) % flatItems.length);
    } else if (e.key === "Enter" && flatItems[activeIndex]) {
      e.preventDefault();
      navigate(flatItems[activeIndex].href);
    }
  };

  let runningIndex = 0;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Global search"
        className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/80 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white text-xs transition-colors cursor-pointer ${triggerClassName}`}
      >
        <Search className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Search...</span>
        <kbd className="hidden md:inline-flex items-center px-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-[0.625rem] font-mono text-slate-400">
          Ctrl K
        </kbd>
      </button>

      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) {
            requestIdRef.current++;
            setGroups([]);
            setFailedSources([]);
            setLoading(false);
            setActiveIndex(0);
          }
        }}
      >
        <DialogContent className="sm:max-w-xl p-0 overflow-hidden bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
          <DialogHeader className="sr-only">
            <DialogTitle>Global Admin Search</DialogTitle>
          </DialogHeader>
          <div className="flex items-center gap-2 px-3 py-2.5 border-b border-slate-200 dark:border-slate-700/80">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <Input
              autoFocus
              value={query}
              onKeyDown={handleInputKeyDown}
              onChange={(e) => {
                const val = e.target.value;
                setQuery(val);
                if (val.trim().length < 2) {
                  requestIdRef.current++;
                  setGroups([]);
                  setFailedSources([]);
                  setLoading(false);
                  setActiveIndex(0);
                }
              }}
              placeholder="Search bookings, properties, owners, inquiries, tickets, disputes, payouts..."
              className="border-0 focus-visible:ring-0 h-8 px-1 text-xs bg-transparent"
            />
            {loading && <Loader2 className="w-4 h-4 animate-spin text-slate-400 shrink-0" />}
          </div>

          <ScrollArea className="max-h-[60vh] p-2">
            {query.trim().length < 2 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                Type at least 2 characters. Use ↑/↓ and Enter to navigate directly.
              </p>
            ) : !loading && groups.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                No matching records found for &ldquo;{query.trim()}&rdquo;.
              </p>
            ) : (
              <div className="space-y-3 p-1">
                {groups.map((group) => {
                  const Icon = group.icon;
                  return (
                    <div key={group.key} className="space-y-1">
                      <div className="px-2 flex items-center gap-1.5 text-[0.625rem] font-bold uppercase tracking-wider text-slate-400">
                        <Icon className="w-3 h-3" />
                        <span>{group.label}</span>
                      </div>
                      {group.items.map((item) => {
                        const myIdx = runningIndex++;
                        const isActive = myIdx === activeIndex;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onMouseEnter={() => setActiveIndex(myIdx)}
                            onClick={() => navigate(item.href)}
                            className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isActive
                                ? "bg-slate-100 dark:bg-[#0F172A]/90 ring-1 ring-slate-300 dark:ring-slate-600"
                                : "hover:bg-slate-50 dark:hover:bg-[#0F172A]/60"
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {item.title}
                              </p>
                              <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 truncate">
                                {item.subtitle}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {item.badge && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[0.625rem] font-medium capitalize text-slate-600 dark:text-slate-300">
                                  {String(item.badge).replace(/_/g, " ")}
                                </span>
                              )}
                              <ArrowRight className="w-3 h-3 text-slate-400" />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}

            {failedSources.length > 0 && (
              <div className="mt-2 mx-2 px-2.5 py-1.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-[0.6875rem] text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>Unavailable sources: {failedSources.join(", ")}</span>
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  );
}
