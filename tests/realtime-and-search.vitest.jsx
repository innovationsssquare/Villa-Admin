import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const pushMock = vi.fn();
const toastMock = vi.fn();
const socketHandlers = new Map();
const ioHandlers = new Map();
const emitMock = vi.fn();
const disconnectMock = vi.fn();

const fakeSocket = {
  connected: false,
  auth: {},
  on: vi.fn((event, cb) => socketHandlers.set(event, cb)),
  off: vi.fn((event) => socketHandlers.delete(event)),
  emit: emitMock,
  connect: vi.fn(() => fakeSocket),
  disconnect: disconnectMock,
  io: {
    on: vi.fn((event, cb) => ioHandlers.set(event, cb)),
  },
};

vi.mock("socket.io-client", () => ({
  io: vi.fn(() => fakeSocket),
}));

vi.mock("js-cookie", () => ({
  default: {
    get: vi.fn(),
    set: vi.fn(),
    remove: vi.fn(),
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, refresh: vi.fn() }),
  usePathname: () => "/",
}));

vi.mock("@/components/ui/toast-provider", () => ({
  useToast: () => ({ addToast: toastMock }),
}));

vi.mock("@/lib/API/Booking/Booking", () => ({
  GetAllbooking: vi.fn(),
}));
vi.mock("@/lib/API/Owner/Owner", () => ({
  GetAllpropertiesowner: vi.fn(),
}));
vi.mock("@/lib/API/HostInquiry/HostInquiry", () => ({
  getAllHostInquiries: vi.fn(),
}));
vi.mock("@/lib/API/Support/AdminSupport", () => ({
  getAllSupportTickets: vi.fn(),
}));
vi.mock("@/lib/API/Dispute/Dispute", () => ({
  getAllDisputes: vi.fn(),
}));
vi.mock("@/lib/API/apiClient", () => ({
  apiFetch: vi.fn(),
}));
vi.mock("@/lib/API/Notification/Notification", () => ({
  fetchAdminNotifications: vi.fn(),
  markNotificationRead: vi.fn().mockResolvedValue({ success: true }),
  markAllNotificationsRead: vi.fn().mockResolvedValue({ success: true }),
  deleteNotification: vi.fn().mockResolvedValue({ success: true }),
}));

import Cookies from "js-cookie";
import { io } from "socket.io-client";
import {
  getAdminSocket,
  disconnectAdminSocket,
  subscribeAdminEvents,
  subscribeAdminConnection,
} from "@/lib/Socket/socketClient";
import { GetAllbooking } from "@/lib/API/Booking/Booking";
import { GetAllpropertiesowner } from "@/lib/API/Owner/Owner";
import { getAllHostInquiries } from "@/lib/API/HostInquiry/HostInquiry";
import { getAllSupportTickets } from "@/lib/API/Support/AdminSupport";
import { getAllDisputes } from "@/lib/API/Dispute/Dispute";
import { apiFetch } from "@/lib/API/apiClient";
import { fetchAdminNotifications } from "@/lib/API/Notification/Notification";
import GlobalSearchDialog from "@/components/Navbarcomponents/GlobalSearchDialog";
import NotificationSheet from "@/components/Navbarcomponents/notification-sheet";
import { ADMIN_NAV_GROUPS } from "@/components/Navbarcomponents/Sidenav";

describe("Real-time Socket.IO, Notification deduplication, Global Search & Navigation", () => {
  beforeEach(() => {
    pushMock.mockReset();
    toastMock.mockReset();
    emitMock.mockReset();
    disconnectMock.mockReset().mockImplementation(() => {
      fakeSocket.connected = false;
      return fakeSocket;
    });
    fakeSocket.connected = false;
    fakeSocket.connect.mockReset().mockImplementation(() => {
      fakeSocket.connected = true;
      return fakeSocket;
    });
    socketHandlers.clear();
    ioHandlers.clear();
    io.mockClear();
    disconnectAdminSocket();
    Cookies.get.mockReturnValue("admin-jwt");
  });

  it("manages Socket.IO auth gating, room join, reconnect flag, and selective event delivery", () => {
    Cookies.get.mockReturnValueOnce("");
    expect(getAdminSocket()).toBeNull();
    expect(io).not.toHaveBeenCalled();

    const connStates = [];
    const received = [];
    const unsubConn = subscribeAdminConnection((s) => connStates.push(s));
    const unsubEvt = subscribeAdminEvents((payload) => received.push(payload));

    const sock = getAdminSocket();
    expect(sock).toBeTruthy();
    expect(io).toHaveBeenCalledTimes(1);

    socketHandlers.get("connect")();
    expect(emitMock).toHaveBeenCalledWith("join_admin_room", expect.objectContaining({ role: "admin" }));
    expect(connStates.at(-1)).toMatchObject({ state: "connected", connected: true, isReconnect: false });

    socketHandlers.get("new_host_inquiry")({ _id: "i99", fullName: "Lead 99" });
    socketHandlers.get("automation_reminder_new")({ title: "Overdue ticket" });
    socketHandlers.get("ai_agent_updated")({ status: "awaiting_approval" });

    expect(received.map((r) => r.event)).toEqual([
      "new_host_inquiry",
      "automation_reminder_new",
      "ai_agent_updated",
    ]);
    expect(received[0].data).toEqual({ _id: "i99", fullName: "Lead 99" });

    socketHandlers.get("disconnect")("transport close");
    expect(connStates.at(-1)).toMatchObject({ state: "disconnected", connected: false });

    socketHandlers.get("connect")();
    expect(connStates.at(-1)).toMatchObject({ state: "connected", connected: true, isReconnect: true });

    unsubConn();
    unsubEvt();
    disconnectAdminSocket();
    expect(disconnectMock).toHaveBeenCalledTimes(1);
  });

  it("deduplicates duplicate socket notifications against DB records inside NotificationSheet", async () => {
    const user = userEvent.setup();
    fetchAdminNotifications.mockResolvedValueOnce({
      success: true,
      data: [
        {
          _id: "db-prop-1",
          type: "property_created",
          category: "property",
          title: "DB Listing Sunset",
          message: "Submitted",
          isRead: false,
          createdAt: new Date().toISOString(),
          data: { propertyId: "P1" },
        },
      ],
    });

    render(<NotificationSheet />);
    await waitFor(() => {
      expect(fetchAdminNotifications).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      socketHandlers.get("property_created")?.({ propertyId: "P1", propertyName: "Sunset" });
      socketHandlers.get("admin_new_support_ticket")?.({ ticketId: "TKT-77", subject: "Need help" });
    });

    await user.click(screen.getByRole("button"));
    const allTexts = await screen.findAllByText(/Sunset|TKT-77|Need help/i);
    // Duplicate P1 must not create 2 entries; TKT-77 must be present once
    const propHits = allTexts.filter((el) => /Sunset/i.test(el.textContent || ""));
    expect(propHits.length).toBe(1);
    expect(screen.getByText(/Support Ticket: TKT-77/i)).toBeInTheDocument();
  });

  it("searches 7 sources via Ctrl+K, shows partial failures, ignores stale responses & navigates with keyboard", async () => {
    vi.useFakeTimers();

    // First query resolves later (stale)
    let resolveStaleBooking;
    GetAllbooking
      .mockImplementationOnce(
        () => new Promise((resolve) => { resolveStaleBooking = resolve; })
      )
      .mockResolvedValueOnce({
        success: true,
        data: [
          {
            _id: "bk-2",
            bookingReference: "BK-FRESH",
            propertyName: "Emerald Villa",
            status: "confirmed",
          },
        ],
      });

    apiFetch
      .mockResolvedValueOnce({ success: true, data: [] }) // stale props
      .mockResolvedValueOnce({ success: true, data: [] }) // stale payouts
      .mockResolvedValueOnce({ success: true, data: [] }) // fresh props
      .mockResolvedValueOnce({
        success: true,
        data: [{ _id: "pay-1", bookingReference: "BK-FRESH", payoutStatus: "on_hold", financials: { netPayout: 9000 } }],
      });

    GetAllpropertiesowner.mockResolvedValue({ success: true, data: [] });
    getAllHostInquiries.mockResolvedValue({ success: true, data: [] });
    getAllSupportTickets.mockResolvedValue({ success: true, data: [] });
    // Simulate Disputes API failure to verify partial-failure banner
    getAllDisputes.mockRejectedValue(new Error("Disputes down"));

    render(<GlobalSearchDialog />);

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const input = screen.getByPlaceholderText(/Search/i);

    fireEvent.change(input, { target: { value: "ol" } });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });

    fireEvent.change(input, { target: { value: "fresh" } });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });

    // Resolve stale response AFTER fresh request ran
    await act(async () => {
      resolveStaleBooking?.({
        success: true,
        data: [{ _id: "bk-stale", bookingReference: "BK-STALE", propertyName: "Old" }],
      });
    });

    expect(screen.getByText("BK-FRESH")).toBeInTheDocument();
    expect(screen.queryByText("BK-STALE")).not.toBeInTheDocument();
    expect(screen.getByText(/Disputes/i)).toBeInTheDocument();

    // Enter navigates directly to first active result
    fireEvent.keyDown(input, { key: "Enter" });
    expect(pushMock).toHaveBeenCalledWith(expect.stringContaining("/booking?search=BK-FRESH"));
  });

  it("exposes all 6 sidebar navigation groups with core Phase 2, 4, and 6 routes", () => {
    expect(ADMIN_NAV_GROUPS.map((g) => g.label)).toEqual([
      "Overview",
      "Operations",
      "Properties",
      "Finance",
      "Support",
      "Content",
    ]);
    const allPaths = ADMIN_NAV_GROUPS.flatMap((g) => g.items.map((i) => i.path));
    for (const p of ["/", "/operations", "/agent", "/automation", "/booking", "/payouts", "/host-inquiries", "/support", "/disputes"]) {
      expect(allPaths).toContain(p);
    }
  });
});
