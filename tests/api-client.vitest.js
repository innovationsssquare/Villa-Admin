import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("js-cookie", () => ({
  default: {
    get: vi.fn(),
    set: vi.fn(),
    remove: vi.fn(),
  },
}));

vi.mock("@/lib/authClient", () => ({
  refreshAdminSession: vi.fn(),
}));

import Cookies from "js-cookie";
import { refreshAdminSession } from "@/lib/authClient";
import { apiFetch } from "@/lib/API/apiClient";
import {
  GetAllbooking,
  GetOfflineBookingsAdmin,
  GetOfflinePromotionalUsers,
} from "@/lib/API/Booking/Booking";
import { getAllHostInquiries, updateHostInquiryStatus } from "@/lib/API/HostInquiry/HostInquiry";
import { getAllSupportTickets } from "@/lib/API/Support/AdminSupport";
import { getAllDisputes } from "@/lib/API/Dispute/Dispute";
import { getAdminPendingHosts, getAdminPayoutLedger } from "@/lib/API/Payout/AdminPayout";
import {
  getAutomationRules,
  updateAutomationRule,
  previewAutomationRule,
  runAutomationRuleNow,
  getAutomationReminders,
  markReminderRead,
  dismissReminder,
  markAllRemindersRead,
} from "@/lib/API/Automation/Automation";

function mockJsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("apiClient and API modules", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Cookies.get.mockReturnValue("initial-token");
    refreshAdminSession.mockResolvedValue(null);
  });

  it("attaches auth headers when token exists and omits them when absent", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(mockJsonResponse({ success: true, data: [1] }))
      .mockResolvedValueOnce(mockJsonResponse({ success: true, data: [2] }));

    await apiFetch("/test/authed");
    expect(fetchSpy.mock.calls[0][1].headers.Authorization).toBe("Bearer initial-token");
    expect(fetchSpy.mock.calls[0][1].headers.token).toBe("initial-token");

    Cookies.get.mockReturnValue("");
    await apiFetch("/test/unauthed");
    expect(fetchSpy.mock.calls[1][1].headers.Authorization).toBeUndefined();
    expect(fetchSpy.mock.calls[1][1].headers.token).toBeUndefined();
  });

  it("retries exactly once after HTTP 401 when token refresh succeeds", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(mockJsonResponse({ message: "Expired" }, 401))
      .mockResolvedValueOnce(mockJsonResponse({ success: true, data: { ok: true } }, 200));
    refreshAdminSession.mockResolvedValueOnce("refreshed-token");

    const res = await apiFetch("/Booking/admin?page=1");
    expect(refreshAdminSession).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(fetchSpy.mock.calls[1][1].headers.Authorization).toBe("Bearer refreshed-token");
    expect(res).toEqual({ success: true, data: { ok: true } });
  });

  it("returns structured failure shapes on HTTP errors, invalid JSON, and network failure", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(mockJsonResponse({ error: "Server exploded" }, 500))
      .mockResolvedValueOnce(new Response("not-json", { status: 200 }))
      .mockRejectedValueOnce(new Error("Network offline"));

    const httpFail = await apiFetch("/broken", { fallbackData: [] });
    expect(httpFail).toMatchObject({
      success: false,
      status: false,
      httpStatus: 500,
      data: [],
      message: "Server exploded",
    });

    const badJson = await apiFetch("/bad-json", { fallbackData: null });
    expect(badJson).toMatchObject({ success: false, status: false, data: null });

    const netFail = await apiFetch("/offline", { fallbackData: [] });
    expect(netFail).toMatchObject({
      success: false,
      status: false,
      data: [],
      message: "Network offline",
    });
  });

  it("serializes booking, offline, inquiry, support, dispute, and payout sort/pagination params", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(() => Promise.resolve(mockJsonResponse({ success: true, data: [] })));

    await GetAllbooking({
      page: 2,
      limit: 50,
      search: "BK-101",
      status: "confirmed",
      paymentStatus: "fully_paid",
      propertyType: "Villa",
      sortBy: "totalAmount",
      sortOrder: "asc",
    });
    await GetOfflineBookingsAdmin({ page: 3, limit: 20, sortBy: "checkIn", sortOrder: "asc" });
    await GetOfflinePromotionalUsers({ page: 2, limit: 10, sortBy: "totalStays", sortOrder: "desc" });
    await getAllHostInquiries({
      page: 2,
      limit: 20,
      assignedTo: "unassigned",
      followUp: "overdue",
      sortBy: "followUpDate",
      sortOrder: "asc",
    });
    await getAllSupportTickets({
      page: 1,
      limit: 20,
      overdue: true,
      sortBy: "priority",
      sortOrder: "desc",
    });
    await getAllDisputes({
      page: 2,
      limit: 10,
      priority: "URGENT",
      sortBy: "disputedAmount",
      sortOrder: "desc",
    });
    await getAdminPendingHosts({ page: 2, limit: 20, sortBy: "pendingBalance", sortOrder: "desc" });
    await getAdminPayoutLedger({ page: 1, limit: 20, sortBy: "amount", sortOrder: "asc" });

    const urls = fetchSpy.mock.calls.map((c) => c[0]);
    expect(urls[0]).toContain("page=2&limit=50&search=BK-101");
    expect(urls[0]).toContain("sortBy=totalAmount&sortOrder=asc");
    expect(urls[1]).toContain("/Booking/admin/offline?page=3&limit=20");
    expect(urls[1]).toContain("sortBy=checkIn&sortOrder=asc");
    expect(urls[2]).toContain("/Booking/offline/promotional-users?page=2&limit=10");
    expect(urls[2]).toContain("sortBy=totalStays&sortOrder=desc");
    expect(urls[3]).toContain("assignedTo=unassigned&followUp=overdue&sortBy=followUpDate&sortOrder=asc");
    expect(urls[4]).toContain("overdue=true");
    expect(urls[4]).toContain("sortBy=priority&sortOrder=desc");
    expect(urls[5]).toContain("priority=URGENT");
    expect(urls[5]).toContain("sortBy=disputedAmount&sortOrder=desc");
    expect(urls[6]).toContain("/Payout/admin/pending-hosts?statusFilter=all&page=2&limit=20&sortBy=pendingBalance&sortOrder=desc");
    expect(urls[7]).toContain("/Payout/admin/ledger?page=1&limit=20&status=all&sortBy=amount&sortOrder=asc");
  });

  it("propagates HTTP 409 conflict code and latest snapshot from updateHostInquiryStatus", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse(
        {
          success: false,
          code: "CONCURRENT_UPDATE",
          message: "Conflict",
          data: { _id: "i1", status: "contacted" },
        },
        409
      )
    );

    await expect(
      updateHostInquiryStatus("i1", {
        status: "in_discussion",
        expectedUpdatedAt: "2026-12-27T10:00:00.000Z",
      })
    ).rejects.toMatchObject({
      status: 409,
      code: "CONCURRENT_UPDATE",
      latest: { _id: "i1", status: "contacted" },
    });
  });

  it("handles Automation rules, preview/run, and reminder API contracts including empty and error states", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({ success: true, data: { rules: [{ ruleKey: "inquiry_sla" }] } })
      )
      .mockResolvedValueOnce(mockJsonResponse({ success: true, data: { enabled: false } }))
      .mockResolvedValueOnce(mockJsonResponse({ success: true, data: { matches: 3 } }))
      .mockResolvedValueOnce(mockJsonResponse({ success: true, data: { triggered: 2 } }))
      .mockResolvedValueOnce(mockJsonResponse({ success: true, data: [] }))
      .mockResolvedValueOnce(mockJsonResponse({ success: true }))
      .mockResolvedValueOnce(mockJsonResponse({ success: true }))
      .mockResolvedValueOnce(mockJsonResponse({ success: true }))
      .mockResolvedValueOnce(mockJsonResponse({ message: "Rule engine down" }, 503));

    const rules = await getAutomationRules();
    expect(rules.data.rules).toHaveLength(1);
    await updateAutomationRule("inquiry_sla", { enabled: false });
    await previewAutomationRule("inquiry_sla");
    await runAutomationRuleNow("inquiry_sla");
    const emptyReminders = await getAutomationReminders({
      status: "active",
      category: "support",
      includeDismissed: true,
      page: 2,
      limit: 10,
    });
    expect(emptyReminders.data).toEqual([]);
    await markReminderRead("rem/1");
    await dismissReminder("rem-2");
    await markAllRemindersRead();
    const fail = await getAutomationRules();
    expect(fail).toMatchObject({
      success: false,
      httpStatus: 503,
      data: { rules: [], scheduler: null },
      message: "Rule engine down",
    });

    const urls = fetchSpy.mock.calls.map((c) => c[0]);
    expect(urls[0]).toContain("/Automation/rules");
    expect(urls[1]).toContain("/Automation/rules/inquiry_sla");
    expect(fetchSpy.mock.calls[1][1].method).toBe("PATCH");
    expect(urls[2]).toContain("/Automation/rules/inquiry_sla/preview");
    expect(fetchSpy.mock.calls[2][1].method).toBe("POST");
    expect(urls[3]).toContain("/Automation/rules/inquiry_sla/run");
    expect(urls[4]).toContain("status=active&category=support&includeDismissed=true&page=2&limit=10");
    expect(urls[5]).toContain("/Automation/reminders/rem%2F1/read");
    expect(urls[6]).toContain("/Automation/reminders/rem-2/dismiss");
    expect(urls[7]).toContain("/Automation/reminders/read-all");
  });
});
