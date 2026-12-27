import test from "node:test";
import assert from "node:assert/strict";
import {
  buildOperationsQueue,
  computeAgeHours,
  dedupeNotifications,
  extractNotificationId,
  filterOperationsQueue,
  formatAge,
  formatSocketActivityEvent,
  getDashboardRefreshTargets,
  mergeActivityTimeline,
} from "../lib/operationsQueue.js";

const nowMs = Date.parse("2026-12-27T12:00:00Z");
const hoursAgo = (hours) => new Date(nowMs - hours * 3_600_000).toISOString();

test("age calculation handles missing, invalid and future dates", () => {
  assert.equal(computeAgeHours(hoursAgo(2.5), nowMs), 2.5);
  assert.equal(computeAgeHours(null, nowMs), 0);
  assert.equal(computeAgeHours("invalid", nowMs), 0);
  assert.equal(computeAgeHours(hoursAgo(-2), nowMs), 0);
});

test("age labels switch from minutes to hours and days", () => {
  assert.equal(formatAge(0), "Just now");
  assert.equal(formatAge(0.5), "30m");
  assert.equal(formatAge(47), "47h");
  assert.equal(formatAge(48), "2d");
});

test("new inquiries cross warning and overdue thresholds", () => {
  const inquiries = [
    { _id: "fresh", status: "new", createdAt: hoursAgo(1) },
    { _id: "warning", status: "new", createdAt: hoursAgo(12) },
    { _id: "late", status: "new", createdAt: hoursAgo(24) },
    { _id: "contacted", status: "contacted", createdAt: hoursAgo(40) },
  ];
  const queue = buildOperationsQueue({ inquiries, nowMs });
  assert.deepEqual(queue.map(({ id, priority, isOverdue }) => ({ id, priority, isOverdue })), [
    { id: "inquiry-late", priority: "critical", isOverdue: true },
    { id: "inquiry-warning", priority: "high", isOverdue: false },
    { id: "inquiry-fresh", priority: "medium", isOverdue: false },
  ]);
});

test("custom deadlines change queue priority", () => {
  const queue = buildOperationsQueue({
    inquiries: [{ _id: "i1", status: "new", createdAt: hoursAgo(5) }],
    nowMs,
    slaConfig: { inquiryWarnHours: 2, inquiryOverdueHours: 4 },
  });
  assert.equal(queue[0].priority, "critical");
  assert.equal(queue[0].deadlineHours, 4);
});

test("resolved disputes and closed tickets are excluded", () => {
  const queue = buildOperationsQueue({
    disputes: [
      { _id: "d1", status: "DISMISSED", createdAt: hoursAgo(30) },
      { _id: "d2", status: "OPEN", priority: "URGENT", createdAt: hoursAgo(1) },
    ],
    tickets: [
      { _id: "t1", status: "closed", createdAt: hoursAgo(30) },
      { _id: "t2", status: "resolved", createdAt: hoursAgo(30) },
      { _id: "t3", status: "open", priority: "high", createdAt: hoursAgo(2) },
    ],
    nowMs,
  });
  assert.deepEqual(queue.map((item) => item.id), ["dispute-d2", "ticket-t3"]);
  assert.equal(queue[0].priority, "critical");
  assert.equal(queue[1].priority, "high");
});

test("owner verification excludes final decisions and prioritizes final review", () => {
  const queue = buildOperationsQueue({
    verifications: [
      { _id: "v1", overallStatus: "VERIFIED", createdAt: hoursAgo(30) },
      { _id: "v2", overallStatus: "REJECTED", createdAt: hoursAgo(30) },
      { _id: "v3", ownerId: { _id: "owner1", name: "Host" }, overallStatus: "FINAL_REVIEW", createdAt: hoursAgo(1) },
    ],
    nowMs,
  });
  assert.equal(queue.length, 1);
  assert.equal(queue[0].priority, "high");
  assert.equal(queue[0].href, "/property-owner/profile/owner1");
});

test("payout review records take precedence over host summary fallback", () => {
  const input = {
    pendingHosts: [{ _id: "h1", failedCount: 1 }],
    payoutReviews: [{ _id: "p1", payoutStatus: "failed", createdAt: hoursAgo(1) }],
    nowMs,
  };
  const direct = buildOperationsQueue(input);
  assert.equal(direct.length, 1);
  assert.equal(direct[0].id, "payout-p1");
  assert.equal(direct[0].priority, "critical");
  const fallback = buildOperationsQueue({ ...input, payoutReviews: [] });
  assert.equal(fallback.length, 1);
  assert.equal(fallback[0].id, "payout-review-h1");
  assert.equal(fallback[0].priority, "critical");
});

test("queue filters combine priority, type, assignment and overdue flags", () => {
  const items = [
    { id: "a", priority: "critical", taskType: "support_ticket", assignedTo: "Riya", isOverdue: true },
    { id: "b", priority: "critical", taskType: "support_ticket", assignedTo: null, isOverdue: true },
    { id: "c", priority: "high", taskType: "host_inquiry", assignedTo: "Riya", isOverdue: false },
  ];
  assert.deepEqual(filterOperationsQueue(items, {
    priority: "critical", taskType: "support_ticket", assignment: "assigned", overdueOnly: true,
  }).map((item) => item.id), ["a"]);
  assert.deepEqual(filterOperationsQueue(items, { assignment: "unassigned" }).map((item) => item.id), ["b"]);
  assert.deepEqual(filterOperationsQueue(null), []);
});

test("notifications deduplicate by ID and secondary key and respect the limit", () => {
  const existing = [{ id: "db1", dedupeKey: "property-1" }, { id: "db2" }];
  const incoming = [{ id: "socket1", dedupeKey: "property-1" }, { id: "db2" }, { id: "db3" }];
  assert.deepEqual(dedupeNotifications(existing, incoming, 2).map((item) => item.id), ["socket1", "db2"]);
  assert.equal(existing.length, 2);
});

test("activity timeline merges duplicates and orders newest first", () => {
  const existing = [{ id: "b1", timestamp: hoursAgo(3) }, { id: "b2", timestamp: hoursAgo(2) }];
  const incoming = [{ id: "b1", timestamp: hoursAgo(1) }];
  assert.deepEqual(mergeActivityTimeline(existing, incoming, 2).map((item) => item.id), ["b1", "b2"]);
});

test("booking activity includes the reference and links to bookings", () => {
  const event = formatSocketActivityEvent("new_booking", {
    bookingReference: "BK-101", propertyName: "Cloud Villa", totalAmount: 12000,
  }, hoursAgo(1));
  assert.equal(event.id, "bk-new_booking-BK-101");
  assert.equal(event.eventType, "booking_created");
  assert.match(event.title, /BK-101/);
  assert.match(event.description, /Cloud Villa/);
  assert.equal(event.href, "/booking");
  assert.equal(event.timestamp, hoursAgo(1));
});

test("unrelated activity produces no timeline entry or dashboard refresh", () => {
  assert.equal(formatSocketActivityEvent("presence_ping", {}, hoursAgo(1)), null);
  assert.deepEqual(getDashboardRefreshTargets("presence_ping"), []);
  assert.deepEqual(getDashboardRefreshTargets("activity_update"), ["activity"]);
  assert.equal(extractNotificationId("admin_new_support_ticket", { ticketId: "T-1" }), "tkt-T-1");
});
