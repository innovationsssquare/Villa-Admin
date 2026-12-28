/**
 * Pure operations queue, SLA priority (Critical / High / Medium / Normal),
 * overdue tracking, notification deduplication, activity timeline merging,
 * and targeted socket refresh helpers for Villa-admin.
 *
 * Intentionally framework-agnostic ES module so both Next.js components and
 * Node's built-in test runner (`node --test`) can import it directly.
 */

export const DEFAULT_SLA_CONFIG = {
  inquiryWarnHours: 12,
  inquiryOverdueHours: 24,
  ticketWarnHours: 12,
  ticketOverdueHours: 24,
  propertyPendingOverdueHours: 24,
  ownerVerificationOverdueHours: 24,
  cancellationWarnHours: 2,
  cancellationOverdueHours: 4,
  payoutReviewOverdueHours: 12,
};

export const PRIORITY_RANK = {
  critical: 4,
  high: 3,
  medium: 2,
  normal: 1,
};

export const PRIORITY_LABELS = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  normal: "Normal",
};

export function computeAgeHours(dateInput, nowMs = Date.now()) {
  if (!dateInput) return 0;
  const ts = new Date(dateInput).getTime();
  if (!Number.isFinite(ts)) return 0;
  return Math.max(0, (nowMs - ts) / (1000 * 60 * 60));
}

export function formatAge(ageHours) {
  if (!Number.isFinite(ageHours) || ageHours < 1 / 60) return "Just now";
  if (ageHours < 1) return `${Math.max(1, Math.floor(ageHours * 60))}m`;
  if (ageHours < 48) return `${Math.floor(ageHours)}h`;
  return `${Math.floor(ageHours / 24)}d`;
}

/**
 * Maps each backend `admin_room` socket event to strictly the dashboard slices
 * that need refreshing (prevents wasteful full-dashboard refetches on every event).
 */
export function getDashboardRefreshTargets(eventName) {
  switch (eventName) {
    case "activity_update":
      return ["activity"];
    case "new_host_inquiry":
    case "admin_new_support_ticket":
    case "admin_ticket_replied":
      return ["operations"];
    case "admin_new_dispute":
    case "admin_dispute_status_changed":
    case "admin_dispute_resolved":
    case "admin_dispute_note_added":
      return ["disputes", "operations"];
    case "admin_dispute_payout_hold":
    case "admin_payout_executed":
    case "admin_settlement_run":
      return ["payouts", "summary", "tally", "operations"];
    case "property_created":
    case "broadcast_property_created":
      return ["categories", "operations"];
    case "owner_registered":
      return ["activity", "operations"];
    case "new_booking":
    case "booking_cancelled":
      return ["summary", "bookingStatus", "trends", "categories", "tally", "operations"];
    case "admin_notification_new":
    case "broadcast_admin_notification_new":
      return ["summary", "bookingStatus", "operations"];
    case "automation_reminder_new":
    case "daily_briefing_ready":
      return ["automation", "operations"];
    case "ai_agent_updated":
      return ["agent"];
    case "whatsapp_message_received":
    case "whatsapp_message_sent":
    case "whatsapp_status_updated":
    case "whatsapp_conversation_updated":
      return ["whatsapp"];
    default:
      return [];
  }
}

/**
 * Derives a stable persistent notification ID from backend event payloads
 * so socket alerts cleanly deduplicate against MongoDB-backed polling results.
 */
export function extractNotificationId(event, data = {}) {
  const explicitId = data?.notificationId || data?._id || data?.id;
  if (explicitId) return String(explicitId);

  switch (event) {
    case "new_host_inquiry":
      return data?.phone ? `inq-${data.phone}-${data?.createdAt || ""}` : null;
    case "admin_new_support_ticket":
      return data?.ticketId ? `tkt-${data.ticketId}` : null;
    case "admin_ticket_replied":
      return data?.ticketId
        ? `tkt-reply-${data.ticketId}-${String(data?.message || "").slice(0, 24)}`
        : null;
    case "admin_new_dispute":
      return data?.disputeId ? `dsp-${data.disputeId}` : null;
    case "admin_dispute_status_changed":
      return data?.disputeId ? `dsp-st-${data.disputeId}-${data?.status || ""}` : null;
    case "admin_dispute_resolved":
      return data?.disputeId ? `dsp-res-${data.disputeId}` : null;
    case "admin_dispute_note_added":
      return data?.disputeId
        ? `dsp-note-${data.disputeId}-${String(data?.note || "").slice(0, 24)}`
        : null;
    case "admin_dispute_payout_hold":
      return data?.payoutId ? `hold-${data.payoutId}` : null;
    case "admin_payout_executed":
      return data?.payoutId ? `pay-${data.payoutId}` : null;
    case "admin_settlement_run":
      return data?.timestamp ? `settle-${data.timestamp}` : null;
    case "property_created":
    case "broadcast_property_created":
      return data?.propertyId ? `prop-${data.propertyId}` : null;
    case "whatsapp_message_received":
      return data?.message?.wamid ? `wa-${data.message.wamid}` : data?.conversationId ? `wa-${data.conversationId}` : null;
    case "new_booking":
    case "booking_cancelled":
      return data?.bookingId || data?.bookingReference
        ? `bk-${event}-${data.bookingId || data.bookingReference}`
        : null;
    case "automation_reminder_new":
      return data?.ruleKey ? `auto-${data.ruleKey}-${data?.timestamp || ""}` : null;
    case "daily_briefing_ready":
      return data?.briefing?.dateKey ? `briefing-${data.briefing.dateKey}` : null;
    default:
      return null;
  }
}

/**
 * Deduplicates incoming notification entries against existing ones using persistent IDs
 * (and secondary `dedupeKey` when present), keeping newest items first up to `maxItems`.
 */
export function dedupeNotifications(existing = [], incoming = [], maxItems = 50) {
  const incomingList = Array.isArray(incoming) ? incoming : [incoming];
  const seenIds = new Set();
  const seenKeys = new Set();
  const merged = [];

  for (const item of [...incomingList, ...existing]) {
    if (!item) continue;
    const id = item.id ? String(item.id) : "";
    const dKey = item.dedupeKey ? String(item.dedupeKey) : "";

    if (id && seenIds.has(id)) continue;
    if (dKey && seenKeys.has(dKey)) continue;

    if (id) seenIds.add(id);
    if (dKey) seenKeys.add(dKey);
    merged.push(item);
  }

  return merged.slice(0, maxItems);
}

/**
 * Converts a live Socket.IO admin event into an Activity Timeline entry
 * (returns null for ephemeral/unrelated events like socket presence pings).
 */
export function formatSocketActivityEvent(event, data = {}, timestamp = new Date()) {
  const tsIso = new Date(timestamp).toISOString();
  switch (event) {
    case "new_booking":
      return {
        id: extractNotificationId(event, data) || `bk-created-${tsIso}`,
        eventType: "booking_created",
        title: `Booking ${data?.bookingReference || "new"} created`,
        description: `${data?.propertyName || "Property"}${data?.totalAmount ? ` • ₹${Number(data.totalAmount).toLocaleString("en-IN")}` : ""}`,
        timestamp: tsIso,
        href: "/booking",
      };
    case "booking_cancelled":
      return {
        id: extractNotificationId(event, data) || `bk-cancelled-${tsIso}`,
        eventType: "booking_cancelled",
        title: `Booking ${data?.bookingReference || ""} cancelled`,
        description: data?.propertyName || "Booking cancelled",
        timestamp: tsIso,
        href: "/booking",
      };
    case "property_created":
    case "broadcast_property_created":
      return {
        id: extractNotificationId(event, data) || `prop-${tsIso}`,
        eventType: "property_submitted",
        title: `${data?.propertyType || "Property"} submitted: ${data?.propertyName || "New Listing"}`,
        description: `${data?.ownerName ? `By ${data.ownerName}` : "Awaiting approval"}${data?.location ? ` • ${data.location}` : ""}`,
        timestamp: tsIso,
        href: "/manage-property",
      };
    case "owner_registered":
      return {
        id: data?.ownerId ? `owner-${data.ownerId}` : `owner-${tsIso}`,
        eventType: "owner_registered",
        title: `Owner registered: ${data?.name || data?.email || "New Host"}`,
        description: "Awaiting KYC verification",
        timestamp: tsIso,
        href: data?.ownerId ? `/property-owner/profile/${data.ownerId}` : "/property-owner",
      };
    case "admin_new_support_ticket":
      return {
        id: extractNotificationId(event, data) || `tkt-${tsIso}`,
        eventType: "support_ticket_created",
        title: `Ticket ${data?.ticketId || "new"} opened`,
        description: `${data?.subject || "Support request"} • ${data?.source === "owner_app" ? "Host App" : "Website"}`,
        timestamp: data?.createdAt || tsIso,
        href: "/support",
      };
    case "admin_new_dispute":
    case "admin_dispute_status_changed":
    case "admin_dispute_resolved":
      return {
        id: extractNotificationId(event, data) || `dsp-${tsIso}`,
        eventType: "dispute_updated",
        title: `Dispute ${data?.disputeId || ""} • ${event === "admin_dispute_resolved" ? "Resolved" : data?.status || "Opened"}`,
        description: data?.title || data?.summary || `${data?.raisedByName || "User"}`,
        timestamp: data?.createdAt || tsIso,
        href: "/disputes",
      };
    case "admin_payout_executed":
      return {
        id: extractNotificationId(event, data) || `pay-${tsIso}`,
        eventType: "payout_completed",
        title: `Payout ${data?.status === "completed" ? "completed" : "initiated"}: ₹${Number(data?.amount || 0).toLocaleString("en-IN")}`,
        description: `${data?.ownerName || "Host"} • ${data?.utr || data?.mode || ""}`.trim(),
        timestamp: tsIso,
        href: "/payouts",
      };
    default:
      return null;
  }
}

export function mergeActivityTimeline(existing = [], incoming = [], maxItems = 25) {
  const deduped = dedupeNotifications(existing, incoming, maxItems * 2);
  return deduped
    .sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime())
    .slice(0, maxItems);
}

/**
 * Builds the prioritized "Needs Attention" operations queue from real backend records.
 * Uses Critical / High / Medium / Normal business priorities, flags overdue items,
 * and sorts overdue + highest priority + oldest waiting time first.
 */
export function buildOperationsQueue({
  inquiries = [],
  pendingProperties = [],
  verifications = [],
  cancellations = [],
  disputes = [],
  tickets = [],
  payoutReviews = [],
  pendingHosts = [],
  nowMs = Date.now(),
  slaConfig = DEFAULT_SLA_CONFIG,
} = {}) {
  const sla = { ...DEFAULT_SLA_CONFIG, ...slaConfig };
  const items = [];

  // 1. Uncontacted host inquiries
  for (const inq of Array.isArray(inquiries) ? inquiries : []) {
    if (!inq || inq.status !== "new") continue;
    const ageHours = computeAgeHours(inq.createdAt, nowMs);
    const isOverdue = ageHours >= sla.inquiryOverdueHours;
    const priority = isOverdue
      ? "critical"
      : ageHours >= sla.inquiryWarnHours
      ? "high"
      : "medium";
    items.push({
      id: `inquiry-${inq._id || inq.phone}`,
      taskType: "host_inquiry",
      taskLabel: "Host Inquiry",
      recordRef: inq.fullName || inq.phone || "New Lead",
      reason: `${inq.propertyType || "Property"} lead in ${inq.location || "Lonavala"} awaiting contact`,
      ageHours,
      ageLabel: formatAge(ageHours),
      deadlineHours: sla.inquiryOverdueHours,
      isOverdue,
      priority,
      assignedTo:
        inq.assignedTo?.fullName ||
        inq.assignedTo?.name ||
        inq.assignedTo?.email ||
        (typeof inq.assignedTo === "string" ? inq.assignedTo : null),
      href: "/host-inquiries",
      nextAction: "Call or WhatsApp lead",
      createdAt: inq.createdAt || null,
      raw: inq,
    });
  }

  // 2. Pending property approvals
  for (const prop of Array.isArray(pendingProperties) ? pendingProperties : []) {
    if (!prop) continue;
    const ageHours = computeAgeHours(prop.createdAt || prop.updatedAt, nowMs);
    const isOverdue = ageHours >= sla.propertyPendingOverdueHours;
    const priority = isOverdue ? "high" : "medium";
    const name = prop.name || prop.campName || prop.cottageTitle || prop.hotelName || "Pending Listing";
    items.push({
      id: `property-${prop._id}`,
      taskType: "property_approval",
      taskLabel: "Property Approval",
      recordRef: name,
      reason: `${prop.propertyType || prop.category || "Listing"} awaiting admin verification`,
      ageHours,
      ageLabel: formatAge(ageHours),
      deadlineHours: sla.propertyPendingOverdueHours,
      isOverdue,
      priority,
      assignedTo: null,
      href: "/manage-property",
      nextAction: "Review & approve/reject",
      createdAt: prop.createdAt || prop.updatedAt || null,
      raw: prop,
    });
  }

  // 3. Owner verification reviews
  for (const ver of Array.isArray(verifications) ? verifications : []) {
    if (!ver) continue;
    const status = String(ver.overallStatus || "");
    if (!status || status === "VERIFIED" || status === "REJECTED") continue;
    const ageHours = computeAgeHours(ver.updatedAt || ver.createdAt, nowMs);
    const isOverdue = ageHours >= sla.ownerVerificationOverdueHours;
    const priority = status === "FINAL_REVIEW" || isOverdue ? "high" : "medium";
    const ownerLabel =
      ver.ownerId?.name || ver.ownerName || ver.ownerId?.email || String(ver._id || "").slice(-6);
    items.push({
      id: `verify-${ver._id || ver.ownerId?._id || ver.ownerId}`,
      taskType: "owner_verification",
      taskLabel: "Owner Verification",
      recordRef: ownerLabel,
      reason: `Stage: ${status.replace(/_/g, " ")}`,
      ageHours,
      ageLabel: formatAge(ageHours),
      deadlineHours: sla.ownerVerificationOverdueHours,
      isOverdue,
      priority,
      assignedTo: null,
      href: ver.ownerId?._id ? `/property-owner/profile/${ver.ownerId._id}` : "/property-owner",
      nextAction: "Review KYC & GST docs",
      createdAt: ver.updatedAt || ver.createdAt || null,
      raw: ver,
    });
  }

  // 4. Booking cancellation requests
  for (const bk of Array.isArray(cancellations) ? cancellations : []) {
    if (!bk) continue;
    const ageHours = computeAgeHours(bk.cancellation?.requestedAt || bk.updatedAt || bk.createdAt, nowMs);
    const checkInSoon = bk.checkIn
      ? (new Date(bk.checkIn).getTime() - nowMs) / (1000 * 60 * 60) <= 24
      : false;
    const isOverdue = ageHours >= sla.cancellationOverdueHours || checkInSoon;
    const priority = isOverdue ? "critical" : "high";
    items.push({
      id: `cancel-${bk._id || bk.bookingReference}`,
      taskType: "cancellation_request",
      taskLabel: "Cancellation Request",
      recordRef: bk.bookingReference || String(bk._id || "").slice(-8).toUpperCase(),
      reason: `${bk.propertyName || "Booking"} awaiting manual refund decision${checkInSoon ? " (check-in < 24h)" : ""}`,
      ageHours,
      ageLabel: formatAge(ageHours),
      deadlineHours: sla.cancellationOverdueHours,
      isOverdue,
      priority,
      assignedTo: null,
      href: "/booking",
      nextAction: "Approve or reject refund",
      createdAt: bk.cancellation?.requestedAt || bk.updatedAt || bk.createdAt || null,
      raw: bk,
    });
  }

  // 5. Urgent and unresolved disputes
  for (const dsp of Array.isArray(disputes) ? disputes : []) {
    if (!dsp) continue;
    if (["RESOLVED_REFUND_CUSTOMER", "RESOLVED_PAYOUT_OWNER", "RESOLVED_SPLIT", "DISMISSED"].includes(dsp.status)) {
      continue;
    }
    const ageHours = computeAgeHours(dsp.createdAt, nowMs);
    const rawPrio = String(dsp.priority || "MEDIUM").toUpperCase();
    const isOverdue = ageHours >= 24 && rawPrio !== "LOW";
    const priority =
      rawPrio === "URGENT"
        ? "critical"
        : rawPrio === "HIGH" || isOverdue
        ? "high"
        : rawPrio === "LOW"
        ? "normal"
        : "medium";
    items.push({
      id: `dispute-${dsp._id || dsp.disputeId}`,
      taskType: "dispute",
      taskLabel: "Dispute",
      recordRef: dsp.disputeId || dsp.title || "Case",
      reason: dsp.title || `${dsp.status || "OPEN"} claim (${dsp.raisedByName || "Guest/Host"})`,
      ageHours,
      ageLabel: formatAge(ageHours),
      deadlineHours: 24,
      isOverdue,
      priority,
      assignedTo: null,
      href: "/disputes",
      nextAction: "Inspect evidence & resolve",
      createdAt: dsp.createdAt || null,
      raw: dsp,
    });
  }

  // 6. Overdue / open support tickets
  for (const tkt of Array.isArray(tickets) ? tickets : []) {
    if (!tkt || ["resolved", "closed"].includes(tkt.status)) continue;
    const ageHours = computeAgeHours(tkt.createdAt, nowMs);
    const rawPrio = String(tkt.priority || "medium").toLowerCase();
    const isOverdue = ageHours >= sla.ticketOverdueHours;
    let priority = "normal";
    if (rawPrio === "urgent" || isOverdue) priority = "critical";
    else if (rawPrio === "high" || ageHours >= sla.ticketWarnHours) priority = "high";
    else if (rawPrio === "medium") priority = "medium";

    items.push({
      id: `ticket-${tkt._id || tkt.ticketId}`,
      taskType: "support_ticket",
      taskLabel: isOverdue ? "Overdue Ticket" : "Support Ticket",
      recordRef: tkt.ticketId || String(tkt._id || "").slice(-8).toUpperCase(),
      reason: `${tkt.subject || "Customer inquiry"}${isOverdue ? ` (SLA > ${sla.ticketOverdueHours}h)` : ""}`,
      ageHours,
      ageLabel: formatAge(ageHours),
      deadlineHours: sla.ticketOverdueHours,
      isOverdue,
      priority,
      assignedTo:
        tkt.assignedTo?.name ||
        tkt.assignedTo?.email ||
        (typeof tkt.assignedTo === "string" ? tkt.assignedTo : null),
      href: "/support",
      nextAction: "Reply & resolve ticket",
      createdAt: tkt.createdAt || null,
      raw: tkt,
    });
  }

  // 7. Pending payout reviews (prefer direct payout docs from operations-overview; fall back to host summary)
  if (Array.isArray(payoutReviews) && payoutReviews.length > 0) {
    for (const p of payoutReviews) {
      if (!p) continue;
      const ageHours = computeAgeHours(p.updatedAt || p.createdAt, nowMs);
      const isFailed = p.payoutStatus === "failed";
      const isOverdue = ageHours >= sla.payoutReviewOverdueHours;
      const priority = isFailed ? "critical" : isOverdue ? "high" : "medium";
      items.push({
        id: `payout-${p._id}`,
        taskType: "payout_review",
        taskLabel: "Payout Review",
        recordRef: `${p.bookingReference || String(p._id || "").slice(-6).toUpperCase()} (${p.ownerName || "Host"})`,
        reason: Array.isArray(p.reasons) && p.reasons.length > 0 ? p.reasons.join(" • ") : `Status: ${p.payoutStatus}`,
        ageHours,
        ageLabel: formatAge(ageHours),
        deadlineHours: sla.payoutReviewOverdueHours,
        isOverdue,
        priority,
        assignedTo: null,
        href: "/payouts",
        nextAction: isFailed ? "Reset & re-check bank details" : "Reconcile & review hold",
        createdAt: p.updatedAt || p.createdAt || null,
        raw: p,
      });
    }
  } else {
    for (const host of Array.isArray(pendingHosts) ? pendingHosts : []) {
      if (!host) continue;
      const reviewCount = Number(host.reviewRequiredCount || 0);
      const onHoldCount = Number(host.onHoldCount || 0);
      const failedCount = Number(host.failedCount || 0);
      if (reviewCount === 0 && onHoldCount === 0 && failedCount === 0) continue;

      const reasons = [];
      if (reviewCount > 0) reasons.push(`${reviewCount} tax/evidence review`);
      if (onHoldCount > 0) reasons.push(`${onHoldCount} on hold`);
      if (failedCount > 0) reasons.push(`${failedCount} failed`);
      const ageHours = computeAgeHours(host.updatedAt || host.oldestPendingAt, nowMs);
      items.push({
        id: `payout-review-${host.ownerId || host._id}`,
        taskType: "payout_review",
        taskLabel: "Payout Review",
        recordRef: host.ownerName || host.name || host.email || "Host",
        reason: reasons.join(" • "),
        ageHours,
        ageLabel: host.oldestPendingAt || host.updatedAt ? formatAge(ageHours) : "Review",
        deadlineHours: sla.payoutReviewOverdueHours,
        isOverdue: failedCount > 0 || ageHours >= sla.payoutReviewOverdueHours,
        priority: failedCount > 0 ? "critical" : reviewCount > 0 ? "high" : "medium",
        assignedTo: null,
        href: "/payouts",
        nextAction: failedCount > 0 ? "Reset failed payout" : "Reconcile & verify hold",
        createdAt: host.updatedAt || null,
        raw: host,
      });
    }
  }

  // Sort: highest priority first -> overdue first -> oldest waiting time first
  return items.sort((a, b) => {
    const pDiff = (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0);
    if (pDiff !== 0) return pDiff;
    if (Boolean(b.isOverdue) !== Boolean(a.isOverdue)) return b.isOverdue ? 1 : -1;
    return (b.ageHours || 0) - (a.ageHours || 0);
  });
}

export function filterOperationsQueue(
  items = [],
  { priority = "all", taskType = "all", assignment = "all", overdueOnly = false } = {}
) {
  return (Array.isArray(items) ? items : []).filter((item) => {
    if (priority && priority !== "all" && item.priority !== priority) return false;
    if (taskType && taskType !== "all" && item.taskType !== taskType) return false;
    if (assignment === "assigned" && !item.assignedTo) return false;
    if (assignment === "unassigned" && item.assignedTo) return false;
    if (overdueOnly && !item.isOverdue) return false;
    return true;
  });
}
