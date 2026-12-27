import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SLA_CONFIG,
  computeAgeHours,
  formatAge,
  getDashboardRefreshTargets,
  extractNotificationId,
  dedupeNotifications,
  formatSocketActivityEvent,
  mergeActivityTimeline,
  buildOperationsQueue,
  filterOperationsQueue,
} from "../lib/operationsQueue.js";

const NOW_MS = Date.parse("2026-12-27T12:00:00Z");
const hoursAgo = (h) => new Date(NOW_MS - h * 3_600_000).toISOString();

test("getDashboardRefreshTargets routes every operational, automation and AI event selectively", () => {
  assert.deepEqual(getDashboardRefreshTargets("activity_update"), ["activity"]);
  assert.deepEqual(getDashboardRefreshTargets("new_host_inquiry"), ["operations"]);
  assert.deepEqual(getDashboardRefreshTargets("admin_new_support_ticket"), ["operations"]);
  assert.deepEqual(getDashboardRefreshTargets("admin_ticket_replied"), ["operations"]);
  assert.deepEqual(getDashboardRefreshTargets("admin_new_dispute"), ["disputes", "operations"]);
  assert.deepEqual(getDashboardRefreshTargets("admin_payout_executed"), [
    "payouts",
    "summary",
    "tally",
    "operations",
  ]);
  assert.deepEqual(getDashboardRefreshTargets("automation_reminder_new"), [
    "automation",
    "operations",
  ]);
  assert.deepEqual(getDashboardRefreshTargets("daily_briefing_ready"), [
    "automation",
    "operations",
  ]);
  assert.deepEqual(getDashboardRefreshTargets("ai_agent_updated"), ["agent"]);
  assert.deepEqual(getDashboardRefreshTargets("unknown_custom_event"), []);
});

test("extractNotificationId, dedupeNotifications & mergeActivityTimeline keep newest unique records", () => {
  assert.equal(
    extractNotificationId("admin_new_dispute", { disputeId: "DSP-1001" }),
    "dsp-DSP-1001"
  );
  assert.equal(
    extractNotificationId("admin_new_support_ticket", { ticketId: "TKT-42" }),
    "tkt-TKT-42"
  );

  const existingNotifs = [
    { id: "6760a1b2c3d4e5f678901234", dedupeKey: "prop-P1", title: "DB prop" },
  ];
  const mergedNotifs = dedupeNotifications(existingNotifs, [
    { id: "prop-P1", dedupeKey: "prop-P1", title: "Socket prop duplicate" },
    { id: "tkt-TKT-99", dedupeKey: "tkt-TKT-99", title: "New ticket" },
  ]);
  assert.equal(mergedNotifs.length, 2);
  assert.equal(mergedNotifs[0].title, "Socket prop duplicate");
  assert.equal(mergedNotifs[1].id, "tkt-TKT-99");

  const liveEvt = formatSocketActivityEvent(
    "admin_payout_executed",
    { payoutId: "P-99", amount: 5000, ownerName: "Host X", status: "completed", utr: "UTR99" },
    "2026-12-27T12:05:00Z"
  );
  assert.equal(liveEvt.eventType, "payout_completed");
  assert.equal(liveEvt.href, "/payouts");

  const timeline = mergeActivityTimeline(
    [
      {
        id: "pay-P-99",
        eventType: "payout_completed",
        title: "Older DB copy",
        timestamp: "2026-12-27T12:00:00Z",
      },
      {
        id: "bk-1",
        eventType: "booking_created",
        title: "Booking BK-1",
        timestamp: "2026-12-27T11:00:00Z",
      },
    ],
    [liveEvt],
    25
  );
  assert.equal(timeline.length, 2);
  assert.equal(timeline[0].id, "pay-P-99");
  assert.equal(timeline[0].timestamp, "2026-12-27T12:05:00.000Z");
});

test("buildOperationsQueue enforces SLA priorities, overdue ordering, missing sources & assignment filters", () => {
  const queue = buildOperationsQueue({
    inquiries: [
      {
        _id: "i1",
        status: "new",
        fullName: "Overdue Lead",
        propertyType: "Villa",
        location: "Lonavala",
        createdAt: hoursAgo(30),
      },
      {
        _id: "i2",
        status: "new",
        fullName: "Fresh Lead",
        propertyType: "Camping",
        location: "Pawna",
        assignedTo: { _id: "adm1", fullName: "Riya Admin" },
        createdAt: hoursAgo(2),
      },
      { _id: "i3", status: "contacted", fullName: "Contacted Lead", createdAt: hoursAgo(40) },
    ],
    cancellations: [
      {
        _id: "c1",
        bookingReference: "BK-101",
        propertyName: "Cloud Villa",
        cancellation: { requestedAt: hoursAgo(5) },
      },
    ],
    disputes: [
      {
        _id: "d1",
        disputeId: "DSP-1",
        status: "OPEN",
        priority: "LOW",
        title: "Minor note",
        createdAt: hoursAgo(3),
      },
    ],
    tickets: [
      {
        _id: "t1",
        ticketId: "TKT-1",
        status: "open",
        priority: "low",
        subject: "SLA breached",
        createdAt: hoursAgo(28),
        assignedTo: { name: "Riya" },
      },
    ],
    payoutReviews: [
      {
        _id: "p1",
        bookingReference: "BK-202",
        ownerName: "Host A",
        payoutStatus: "on_hold",
        reasons: ["TDS review"],
        updatedAt: hoursAgo(14),
      },
    ],
    pendingProperties: undefined,
    verifications: null,
    nowMs: NOW_MS,
    slaConfig: DEFAULT_SLA_CONFIG,
  });

  assert.equal(queue.length, 6);
  assert.deepEqual(
    queue.map((q) => ({ ref: q.recordRef, priority: q.priority, overdue: q.isOverdue })),
    [
      { ref: "Overdue Lead", priority: "critical", overdue: true },
      { ref: "TKT-1", priority: "critical", overdue: true },
      { ref: "BK-101", priority: "critical", overdue: true },
      { ref: "BK-202 (Host A)", priority: "high", overdue: true },
      { ref: "Fresh Lead", priority: "medium", overdue: false },
      { ref: "DSP-1", priority: "normal", overdue: false },
    ]
  );

  assert.equal(filterOperationsQueue(queue, { priority: "critical" }).length, 3);
  assert.equal(filterOperationsQueue(queue, { overdueOnly: true }).length, 4);
  assert.equal(filterOperationsQueue(queue, { taskType: "payout_review" }).length, 1);
  assert.equal(filterOperationsQueue(queue, { assignment: "assigned" }).length, 2);
  assert.equal(filterOperationsQueue(queue, { assignment: "unassigned" }).length, 4);
  assert.equal(computeAgeHours(hoursAgo(5), NOW_MS), 5);
  assert.equal(formatAge(0.5), "30m");
  assert.equal(formatAge(50), "2d");
});
