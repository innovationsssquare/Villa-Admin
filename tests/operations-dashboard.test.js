import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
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

test("Socket client includes all backend admin_room events & reconnect subscriber", () => {
  const socketSrc = fs.readFileSync(path.resolve("lib/Socket/socketClient.js"), "utf8");
  for (const eventName of [
    "new_host_inquiry",
    "admin_new_support_ticket",
    "admin_ticket_replied",
    "admin_new_dispute",
    "admin_dispute_status_changed",
    "admin_dispute_resolved",
    "admin_dispute_note_added",
    "admin_dispute_payout_hold",
    "admin_payout_executed",
    "admin_settlement_run",
    "property_created",
    "admin_notification_new",
    "activity_update",
  ]) {
    assert.ok(socketSrc.includes(`"${eventName}"`), `Missing ${eventName}`);
  }
  assert.ok(socketSrc.includes("subscribeAdminConnection"));
});

test("Executive dashboard stays lean and dedicated /operations page hosts live activity & queues", () => {
  const dashSrc = fs.readFileSync(path.resolve("app/page.js"), "utf8");
  assert.ok(dashSrc.includes("<ExecutiveKpiGrid"));
  assert.ok(dashSrc.includes("<RevenueVelocityChart"));
  assert.ok(dashSrc.includes('href="/operations"'));
  assert.ok(!dashSrc.includes("<NeedsAttentionQueue"));
  assert.ok(!dashSrc.includes("<TodaysOperations"));
  assert.ok(!dashSrc.includes("<ActivityTimeline"));
  assert.ok(!dashSrc.includes("<UserOwnerActivityStrip"));

  const opsSrc = fs.readFileSync(path.resolve("app/operations/page.js"), "utf8");
  const idxLive = opsSrc.indexOf("<UserOwnerActivityStrip");
  const idxQueue = opsSrc.indexOf("<NeedsAttentionQueue");
  const idxToday = opsSrc.indexOf("<TodaysOperations");
  const idxActivity = opsSrc.indexOf("<ActivityTimeline");
  assert.ok(idxLive > 0 && idxQueue > idxLive && idxToday > idxQueue && idxActivity > idxToday);
  assert.ok(!/aiAssistant|copilot|openai|gemini/i.test(opsSrc), "No AI assistant in Phase 2");

  const navSrc = fs.readFileSync(path.resolve("components/Navbarcomponents/Sidenav.js"), "utf8");
  assert.ok(navSrc.includes('path: "/operations"'));
});

test("host-inquiries, booking, and notification-sheet preserve Phase 1 fixes", () => {
  const inq = fs.readFileSync(path.resolve("app/host-inquiries/page.js"), "utf8");
  assert.ok(inq.includes("subscribeAdminEvents(({ event, data })"));
  const bk = fs.readFileSync(path.resolve("app/booking/page.js"), "utf8");
  assert.ok(!bk.includes("trend={{ value: 12") && !bk.includes("trend={{ value: 8"));
  assert.ok(bk.includes("search: debouncedSearch") && bk.includes("serverStats"));
  const ns = fs.readFileSync(path.resolve("components/Navbarcomponents/notification-sheet.js"), "utf8");
  assert.ok(ns.includes("const { addToast } = useToast()"));
});

test("getDashboardRefreshTargets maps events selectively (no wasteful full refetch)", () => {
  assert.deepEqual(getDashboardRefreshTargets("activity_update"), ["activity"]);
  assert.deepEqual(getDashboardRefreshTargets("new_host_inquiry"), ["operations"]);
  assert.deepEqual(getDashboardRefreshTargets("admin_new_support_ticket"), ["operations"]);
  assert.deepEqual(getDashboardRefreshTargets("admin_new_dispute"), ["disputes", "operations"]);
  assert.deepEqual(getDashboardRefreshTargets("admin_payout_executed"), [
    "payouts",
    "summary",
    "tally",
    "operations",
  ]);
  assert.deepEqual(getDashboardRefreshTargets("unknown_custom_event"), []);
});

test("extractNotificationId, dedupeNotifications & mergeActivityTimeline deduplicate cleanly", () => {
  assert.equal(extractNotificationId("admin_new_dispute", { disputeId: "DSP-1001" }), "dsp-DSP-1001");
  assert.equal(extractNotificationId("admin_new_support_ticket", { ticketId: "TKT-42" }), "tkt-TKT-42");

  const existingNotifs = [
    { id: "6760a1b2c3d4e5f678901234", dedupeKey: "prop-P1", title: "DB prop" },
  ];
  const mergedNotifs = dedupeNotifications(existingNotifs, [
    { id: "prop-P1", dedupeKey: "prop-P1", title: "Socket prop duplicate" },
    { id: "tkt-TKT-99", dedupeKey: "tkt-TKT-99", title: "New ticket" },
  ]);
  assert.equal(mergedNotifs.length, 2);

  const liveEvt = formatSocketActivityEvent(
    "admin_payout_executed",
    { payoutId: "P-99", amount: 5000, ownerName: "Host X", status: "completed", utr: "UTR99" },
    "2026-12-27T12:05:00Z"
  );
  assert.equal(liveEvt.eventType, "payout_completed");
  assert.equal(liveEvt.href, "/payouts");

  const timeline = mergeActivityTimeline(
    [
      { id: "pay-P-99", eventType: "payout_completed", title: "Older DB copy", timestamp: "2026-12-27T12:00:00Z" },
      { id: "bk-1", eventType: "booking_created", title: "Booking BK-1", timestamp: "2026-12-27T11:00:00Z" },
    ],
    [liveEvt],
    25
  );
  assert.equal(timeline.length, 2);
  assert.equal(timeline[0].id, "pay-P-99");
  assert.equal(timeline[0].timestamp, "2026-12-27T12:05:00.000Z");
});

test("buildOperationsQueue applies Critical/High/Medium/Normal rules, overdue flags, sorting & filtering", () => {
  const nowMs = Date.parse("2026-12-27T12:00:00Z");
  const hoursAgo = (h) => new Date(nowMs - h * 3600 * 1000).toISOString();

  const queue = buildOperationsQueue({
    inquiries: [
      { _id: "i1", status: "new", fullName: "Overdue Lead", propertyType: "Villa", location: "Lonavala", createdAt: hoursAgo(30) },
      { _id: "i2", status: "new", fullName: "Fresh Lead", propertyType: "Camping", location: "Pawna", createdAt: hoursAgo(2) },
      { _id: "i3", status: "contacted", fullName: "Contacted Lead", createdAt: hoursAgo(40) },
    ],
    cancellations: [
      { _id: "c1", bookingReference: "BK-101", propertyName: "Cloud Villa", cancellation: { requestedAt: hoursAgo(5) } },
    ],
    disputes: [
      { _id: "d1", disputeId: "DSP-1", status: "OPEN", priority: "LOW", title: "Minor note", createdAt: hoursAgo(3) },
    ],
    tickets: [
      { _id: "t1", ticketId: "TKT-1", status: "open", priority: "low", subject: "SLA breached", createdAt: hoursAgo(28), assignedTo: { name: "Riya" } },
    ],
    payoutReviews: [
      { _id: "p1", bookingReference: "BK-202", ownerName: "Host A", payoutStatus: "on_hold", reasons: ["TDS review"], updatedAt: hoursAgo(14) },
    ],
    pendingProperties: undefined,
    verifications: null,
    nowMs,
    slaConfig: DEFAULT_SLA_CONFIG,
  });

  assert.equal(queue.length, 6);
  // Critical + overdue items first (oldest first)
  assert.equal(queue[0].recordRef, "Overdue Lead");
  assert.equal(queue[0].priority, "critical");
  assert.equal(queue[0].isOverdue, true);
  assert.equal(queue[1].recordRef, "TKT-1");
  assert.equal(queue[1].priority, "critical");
  assert.equal(queue[1].isOverdue, true);
  assert.equal(queue[2].recordRef, "BK-101");
  assert.equal(queue[2].priority, "critical");
  // High overdue payout review next
  assert.equal(queue[3].taskType, "payout_review");
  assert.equal(queue[3].priority, "high");
  assert.equal(queue[3].isOverdue, true);
  // Medium fresh inquiry next
  assert.equal(queue[4].recordRef, "Fresh Lead");
  assert.equal(queue[4].priority, "medium");
  assert.equal(queue[4].isOverdue, false);
  // Normal low-priority dispute last
  assert.equal(queue[5].recordRef, "DSP-1");
  assert.equal(queue[5].priority, "normal");
  assert.equal(queue[5].href, "/disputes");

  assert.equal(filterOperationsQueue(queue, { priority: "critical" }).length, 3);
  assert.equal(filterOperationsQueue(queue, { overdueOnly: true }).length, 4);
  assert.equal(filterOperationsQueue(queue, { taskType: "payout_review" }).length, 1);
  assert.equal(filterOperationsQueue(queue, { assignment: "assigned" }).length, 1);
  assert.equal(computeAgeHours(hoursAgo(5), nowMs), 5);
  assert.equal(formatAge(0.5), "30m");
  assert.equal(formatAge(50), "2d");
});

test("buildOperationsQueue extracts host_inquiry assignedTo for assignment filtering", () => {
  const queue = buildOperationsQueue({
    inquiries: [
      {
        _id: "inq-assigned",
        status: "new",
        fullName: "Assigned Lead",
        assignedTo: { _id: "adm1", fullName: "Riya Admin" },
        createdAt: "2026-12-27T10:00:00Z",
      },
      {
        _id: "inq-open",
        status: "new",
        fullName: "Unassigned Lead",
        assignedTo: null,
        createdAt: "2026-12-27T11:00:00Z",
      },
    ],
    nowMs: Date.parse("2026-12-27T12:00:00Z"),
  });
  assert.equal(filterOperationsQueue(queue, { assignment: "assigned" }).length, 1);
  assert.equal(filterOperationsQueue(queue, { assignment: "assigned" })[0].assignedTo, "Riya Admin");
  assert.equal(filterOperationsQueue(queue, { assignment: "unassigned" }).length, 1);
});

test("Phase 3: Global Search supports 7 sources including payouts, keyboard nav & stale guard", () => {
  const gs = fs.readFileSync(path.resolve("components/Navbarcomponents/GlobalSearchDialog.js"), "utf8");
  assert.ok(gs.includes("/Payout/list?search="), "Global Search must include payouts");
  assert.ok(gs.includes("ArrowDown") && gs.includes("ArrowUp") && gs.includes("Enter"));
  assert.ok(gs.includes("requestIdRef"), "Must ignore stale responses from prior keystrokes");
  assert.ok(gs.includes("ctrlKey") && gs.includes("metaKey"));
  assert.ok(gs.includes("/property-owner/profile/"));
  assert.ok(gs.includes("/manage-property/View"));
});

test("Phase 3: Sidebar has 6 collapsible groups, localStorage persistence & pending badges", () => {
  const nav = fs.readFileSync(path.resolve("components/Navbarcomponents/Sidenav.js"), "utf8");
  for (const label of ["Overview", "Operations", "Properties", "Finance", "Support", "Content"]) {
    assert.ok(nav.includes(`label: "${label}"`), `Missing sidebar group ${label}`);
  }
  assert.ok(nav.includes("SIDEBAR_GROUPS_KEY"));
  assert.ok(nav.includes("villa_admin_sidebar_groups"));
  assert.ok(nav.includes("countKey"));
  assert.ok(nav.includes("useCollapsedGroups"));
});

test("Phase 3: Contextual review modal uses Dialog (not Sheet) with in-place actions & concurrency", () => {
  const q = fs.readFileSync(path.resolve("components/Analyticscomponents/NeedsAttentionQueue.js"), "utf8");
  assert.ok(q.includes("DialogContent") && !q.includes("SheetContent"), "Must use Dialog modal, NOT Sheet");
  assert.ok(q.includes("updateHostInquiryStatus"));
  assert.ok(q.includes("updateSupportTicketStatus"));
  assert.ok(q.includes("addAdminNote"));
  assert.ok(q.includes("expectedUpdatedAt"));
  assert.ok(q.includes("CONCURRENT_UPDATE"));
  assert.ok(q.includes("assignmentFilter"));
  assert.ok(!/aiAssistant|openai|gemini/i.test(q));
});

test("Phase 3: HostInquiry workflow supports assignment, follow-ups, optimistic concurrency & staff endpoint", () => {
  const api = fs.readFileSync(path.resolve("lib/API/HostInquiry/HostInquiry.js"), "utf8");
  assert.ok(api.includes("assignedTo") && api.includes("followUp") && api.includes("expectedUpdatedAt"));
  assert.ok(api.includes("/Admin/get/admins"));

  const page = fs.readFileSync(path.resolve("app/host-inquiries/page.js"), "utf8");
  assert.ok(page.includes("CONCURRENT_UPDATE"));
  assert.ok(page.includes("Reload Latest Server Version"));
  assert.ok(page.includes("statusHistory"));
  assert.ok(page.includes("Clear Filters"));
  assert.ok(page.includes("followUpFilter") && page.includes("assignedToFilter"));
});

test("Phase 3: Quick Actions link to actual filtered queue URLs and target pages read query params", () => {
  const qac = fs.readFileSync(path.resolve("components/Analyticscomponents/OperationalActionCenter.js"), "utf8");
  for (const href of [
    "/host-inquiries?status=new",
    "/manage-property?status=pending",
    "/booking?status=cancellation_requested",
    "/support?status=open&overdue=true",
    "/disputes?priority=URGENT",
    "/payouts?filter=ready",
  ]) {
    assert.ok(qac.includes(href), `Missing quick action href ${href}`);
  }
  for (const target of [
    "app/booking/page.js",
    "app/support/page.js",
    "app/disputes/page.js",
    "app/host-inquiries/page.js",
    "app/payouts/page.js",
    "components/Propertymanagecomponent/property-management.js",
  ]) {
    const src = fs.readFileSync(path.resolve(target), "utf8");
    assert.ok(src.includes("window.location.search"), `${target} must read URL query params`);
  }
});

test("Phase 4: Automation settings, dry-run preview, history, briefing & reminders wiring", () => {
  const socketSrc = fs.readFileSync(path.resolve("lib/Socket/socketClient.js"), "utf8");
  assert.ok(socketSrc.includes('"automation_reminder_new"'));
  assert.ok(socketSrc.includes('"daily_briefing_ready"'));
  assert.deepEqual(getDashboardRefreshTargets("automation_reminder_new"), ["automation", "operations"]);
  assert.deepEqual(getDashboardRefreshTargets("daily_briefing_ready"), ["automation", "operations"]);

  const autoPage = fs.readFileSync(path.resolve("app/automation/page.js"), "utf8");
  assert.ok(autoPage.includes("DialogContent") && !autoPage.includes("SheetContent"));
  assert.ok(autoPage.includes("Preview (Dry Run)"));
  assert.ok(autoPage.includes("Automation History"));
  assert.ok(autoPage.includes("Notification Preferences"));
  assert.ok(autoPage.includes("Not configured"));
  assert.ok(!/aiAssistant|openai|gemini/i.test(autoPage));

  const dashSrc = fs.readFileSync(path.resolve("app/page.js"), "utf8");
  assert.ok(dashSrc.includes("<DailyBriefingCard"));
  const opsSrc = fs.readFileSync(path.resolve("app/operations/page.js"), "utf8");
  assert.ok(opsSrc.includes("<DailyBriefingCard"));
  assert.ok(opsSrc.includes("<AutomatedRemindersPanel"));

  const navSrc = fs.readFileSync(path.resolve("components/Navbarcomponents/Sidenav.js"), "utf8");
  assert.ok(navSrc.includes('path: "/automation"'));
  const settingsSrc = fs.readFileSync(path.resolve("app/settings/page.js"), "utf8");
  assert.ok(settingsSrc.includes('href: "/automation"'));
  const notifSrc = fs.readFileSync(path.resolve("components/Navbarcomponents/notification-sheet.js"), "utf8");
  assert.ok(notifSrc.includes("automation_reminder_new") && notifSrc.includes("deleteNotification"));
});

test("Phase 5: Gemini AI assistant UI uses Dialog, read-only drafts & never leaks API keys", () => {
  const navSrc = fs.readFileSync(path.resolve("components/Navbarcomponents/Nav.js"), "utf8");
  assert.ok(navSrc.includes("<AskVillaAiDialog"));

  const dlg = fs.readFileSync(path.resolve("components/Navbarcomponents/AskVillaAiDialog.js"), "utf8");
  assert.ok(dlg.includes("DialogContent") && !dlg.includes("SheetContent"));
  assert.ok(dlg.includes("AbortController") && dlg.includes("Stop"));
  assert.ok(dlg.includes("New Chat") && dlg.includes("Copy"));
  assert.ok(dlg.includes("Natural Language Search"));
  assert.ok(!dlg.includes("process.env.GEMINI_API_KEY") && !dlg.includes("AIza"));

  const draft = fs.readFileSync(path.resolve("components/AiComponents/InlineAiDraftBox.js"), "utf8");
  assert.ok(draft.includes("Draft · Review Before Use"));

  assert.ok(fs.readFileSync(path.resolve("app/page.js"), "utf8").includes("<DailyAiBriefingCard"));
  assert.ok(
    fs.readFileSync(path.resolve("components/Analyticscomponents/RevenueVelocityChart.js"), "utf8").includes("Explain Insights")
  );
  assert.ok(fs.readFileSync(path.resolve("app/host-inquiries/page.js"), "utf8").includes("Draft Reply"));
  assert.ok(fs.readFileSync(path.resolve("app/support/page.js"), "utf8").includes("Suggest Category & Priority"));
  assert.ok(fs.readFileSync(path.resolve("app/disputes/page.js"), "utf8").includes("Summarize Case (AI)"));
  assert.ok(
    fs.readFileSync(path.resolve("components/Propertymanagecomponent/PropertyVerificationShell.jsx"), "utf8").includes("Audit & Summarize")
  );
});

test("Phase 6: Supervised AI Agent workspace, Approval Inbox, History & Control Panel", () => {
  const socketSrc = fs.readFileSync(path.resolve("lib/Socket/socketClient.js"), "utf8");
  assert.ok(socketSrc.includes('"ai_agent_updated"'));
  assert.deepEqual(getDashboardRefreshTargets("ai_agent_updated"), ["agent"]);

  const agentPage = fs.readFileSync(path.resolve("app/agent/page.js"), "utf8");
  assert.ok(agentPage.includes("DialogContent") && !agentPage.includes("SheetContent"));
  assert.ok(agentPage.includes("Approval Inbox"));
  assert.ok(agentPage.includes("Workflow History"));
  assert.ok(agentPage.includes("Control Panel"));
  assert.ok(agentPage.includes("Manual approval locked ON"));
  assert.ok(agentPage.includes("ALREADY_REVIEWED"));
  assert.ok(agentPage.includes("Pause") && agentPage.includes("Cancel Workflow"));

  const card = fs.readFileSync(path.resolve("components/Analyticscomponents/AiAgentSummaryCard.js"), "utf8");
  assert.ok(card.includes("Open AI Agent Workspace"));
  assert.ok(fs.readFileSync(path.resolve("app/page.js"), "utf8").includes("<AiAgentSummaryCard"));
  assert.ok(fs.readFileSync(path.resolve("components/Navbarcomponents/Sidenav.js"), "utf8").includes('path: "/agent"'));
  assert.ok(fs.readFileSync(path.resolve("app/settings/page.js"), "utf8").includes('href: "/agent"'));
});
