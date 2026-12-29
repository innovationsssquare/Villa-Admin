import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, act, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const toastMock = vi.fn();
let capturedSocketListener = null;

vi.mock("@/components/ui/toast-provider", () => ({
  useToast: () => ({ addToast: toastMock }),
}));

vi.mock("@/lib/Socket/socketClient", () => ({
  subscribeAdminEvents: vi.fn((cb) => {
    capturedSocketListener = cb;
    return () => {
      capturedSocketListener = null;
    };
  }),
}));

vi.mock("@/lib/API/HostInquiry/HostInquiry", () => ({
  getAdminStaffList: vi.fn().mockResolvedValue({
    success: true,
    data: [{ _id: "adm-1", fullName: "Riya Admin" }],
  }),
}));

vi.mock("@/lib/API/WhatsApp/WhatsApp", () => ({
  getWhatsAppSummary: vi.fn(),
  listWhatsAppConversations: vi.fn(),
  getWhatsAppConversationDetail: vi.fn(),
  startWhatsAppConversation: vi.fn(),
  listWhatsAppMessages: vi.fn(),
  markWhatsAppConversationRead: vi.fn(),
  sendWhatsAppReply: vi.fn(),
  sendWhatsAppTemplateReply: vi.fn(),
  updateWhatsAppConversation: vi.fn(),
  addWhatsAppInternalNote: vi.fn(),
  convertWhatsAppToHostInquiry: vi.fn(),
  getWhatsAppTemplatesAndQuickReplies: vi.fn(),
  uploadWhatsAppMedia: vi.fn(),
  fetchWhatsAppMediaBlob: vi.fn(),
}));

import {
  getWhatsAppSummary,
  listWhatsAppConversations,
  getWhatsAppConversationDetail,
  startWhatsAppConversation,
  listWhatsAppMessages,
  markWhatsAppConversationRead,
  sendWhatsAppReply,
  sendWhatsAppTemplateReply,
  addWhatsAppInternalNote,
  convertWhatsAppToHostInquiry,
  getWhatsAppTemplatesAndQuickReplies,
} from "@/lib/API/WhatsApp/WhatsApp";
import { buildWhatsAppInboxHref } from "@/lib/whatsappLink";
import WhatsAppInboxPage from "@/app/whatsapp/page";

const OPEN_CONVO = {
  _id: "c-open",
  waId: "919876543210",
  phoneDisplay: "+91 98765 43210",
  contactName: "Aarav Guest",
  status: "open",
  unreadCount: 2,
  lastMessageText: "Is Sunset Villa free this weekend?",
  lastMessageDirection: "inbound",
  lastMessageAt: new Date().toISOString(),
  labels: ["vip"],
  internalNotes: [],
  linkedEntity: { kind: null, id: null, label: "" },
  windowMeta: { isOpen: true, remainingMs: 12 * 60 * 60 * 1000 },
};

const CLOSED_CONVO = {
  _id: "c-closed",
  waId: "919111222333",
  phoneDisplay: "+91 91112 22333",
  contactName: "Kavya Lead",
  status: "pending",
  unreadCount: 0,
  lastMessageText: "Call me later",
  lastMessageDirection: "inbound",
  lastMessageAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
  labels: [],
  internalNotes: [],
  linkedEntity: { kind: null, id: null, label: "" },
  windowMeta: { isOpen: false, remainingMs: 0 },
};

describe("WhatsApp Business Inbox", () => {
  beforeEach(() => {
    toastMock.mockReset();
    capturedSocketListener = null;

    getWhatsAppSummary.mockResolvedValue({
      success: true,
      data: { unreadConversations: 1, totalConversations: 2 },
    });
    getWhatsAppTemplatesAndQuickReplies.mockResolvedValue({
      success: true,
      data: {
        source: "meta_waba",
        templates: [
          {
            name: "guest_followup",
            language: "en",
            category: "UTILITY",
            bodyText: "Hello {{1}}, thank you for contacting The Villa Camp!",
            variableCount: 1,
          },
        ],
        quickReplies: [
          { id: "greeting", title: "Welcome & Assist", text: "Welcome to The Villa Camp!" },
        ],
      },
    });
    listWhatsAppConversations.mockResolvedValue({
      success: true,
      data: [OPEN_CONVO, CLOSED_CONVO],
      pagination: { total: 2, page: 1, limit: 25, totalPages: 1 },
    });
    markWhatsAppConversationRead.mockResolvedValue({ success: true });
  });

  it("opens chat within 24h window, sends quick reply, saves internal note, and receives live Socket.IO messages", async () => {
    const user = userEvent.setup();

    getWhatsAppConversationDetail.mockResolvedValueOnce({
      success: true,
      data: {
        conversation: OPEN_CONVO,
        context: {
          recentBookings: [
            { _id: "bk1", bookingReference: "BK-701", propertyName: "Sunset Villa", bookingStatus: "confirmed", pricing: { totalAmount: 15000 } },
          ],
        },
      },
    });
    listWhatsAppMessages.mockResolvedValueOnce({
      success: true,
      data: [
        {
          _id: "m1",
          conversationId: "c-open",
          direction: "inbound",
          type: "text",
          text: "Is Sunset Villa free this weekend?",
          timestamp: new Date().toISOString(),
        },
      ],
      hasMore: false,
    });

    render(<WhatsAppInboxPage />);
    expect(await screen.findByText("Aarav Guest")).toBeInTheDocument();

    // Open active conversation
    await user.click(screen.getByText("Aarav Guest"));
    await waitFor(() => {
      expect(markWhatsAppConversationRead).toHaveBeenCalledWith("c-open");
      expect(screen.getByText("BK-701")).toBeInTheDocument();
    });

    // Quick reply & free-form send
    await user.click(screen.getByRole("button", { name: /Quick replies/i }));
    await user.click(screen.getByRole("button", { name: "Welcome & Assist" }));
    sendWhatsAppReply.mockResolvedValueOnce({
      success: true,
      data: {
        message: {
          _id: "m2",
          conversationId: "c-open",
          direction: "outbound",
          type: "text",
          text: "Welcome to The Villa Camp!",
          status: "sent",
          timestamp: new Date().toISOString(),
        },
        conversation: { ...OPEN_CONVO, unreadCount: 0, lastMessageText: "Welcome to The Villa Camp!" },
      },
    });
    await user.click(screen.getByRole("button", { name: /Send message/i }));
    await waitFor(() => {
      expect(sendWhatsAppReply).toHaveBeenCalledWith("c-open", {
        text: "Welcome to The Villa Camp!",
      });
    });

    // Internal note
    addWhatsAppInternalNote.mockResolvedValueOnce({
      success: true,
      data: {
        ...OPEN_CONVO,
        unreadCount: 0,
        internalNotes: [{ _id: "n1", text: "Offered 10% weekday deal", authorName: "Riya", createdAt: new Date().toISOString() }],
      },
    });
    await user.type(screen.getByPlaceholderText(/Add note \(never sent to guest\)/i), "Offered 10% weekday deal");
    await user.click(screen.getByRole("button", { name: /Save Internal Note/i }));
    expect(await screen.findByText("Offered 10% weekday deal")).toBeInTheDocument();

    // Real-time incoming socket message appends live to thread
    await act(async () => {
      capturedSocketListener?.({
        event: "whatsapp_message_received",
        data: {
          conversationId: "c-open",
          conversation: { ...OPEN_CONVO, unreadCount: 1, lastMessageText: "Booked, thank you!" },
          message: {
            _id: "m3",
            conversationId: "c-open",
            direction: "inbound",
            type: "text",
            text: "Booked, thank you!",
            timestamp: new Date().toISOString(),
          },
        },
      });
    });
    const liveHits = await screen.findAllByText("Booked, thank you!");
    expect(liveHits.length).toBe(2);
  });

  it("blocks free-form replies outside 24h window, sends approved templates, and converts chat to Host Inquiry", async () => {
    const user = userEvent.setup();

    getWhatsAppConversationDetail.mockResolvedValue({
      success: true,
      data: { conversation: CLOSED_CONVO, context: { recentBookings: [] } },
    });
    listWhatsAppMessages.mockResolvedValueOnce({
      success: true,
      data: [],
      hasMore: false,
    });

    render(<WhatsAppInboxPage />);
    await user.click(await screen.findByText("Kavya Lead"));

    // 24h closed banner shown and composer disabled
    expect(
      await screen.findByText(/24-hour customer reply window is closed/i)
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/Use Send Template above while 24h window is closed/i)
    ).toBeDisabled();

    // Open template modal & send approved template
    await user.click(screen.getByRole("button", { name: "Send Template" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByPlaceholderText(/Value for \{\{1\}\}/i), "Kavya");

    sendWhatsAppTemplateReply.mockResolvedValueOnce({
      success: true,
      data: {
        message: {
          _id: "m-tpl",
          conversationId: "c-closed",
          direction: "outbound",
          type: "template",
          templateName: "guest_followup",
          text: "Hello Kavya, thank you for contacting The Villa Camp!",
          status: "sent",
          timestamp: new Date().toISOString(),
        },
        conversation: CLOSED_CONVO,
      },
    });
    await user.click(within(dialog).getByRole("button", { name: /Send Template/i }));
    await waitFor(() => {
      expect(sendWhatsAppTemplateReply).toHaveBeenCalledWith("c-closed", {
        templateName: "guest_followup",
        languageCode: "en",
        parameters: ["Kavya"],
        previewText: "Hello Kavya, thank you for contacting The Villa Camp!",
      });
    });

    // Convert chat to Host Inquiry
    await user.click(screen.getByRole("button", { name: /Convert to Host Inquiry/i }));
    const inqDialog = await screen.findByRole("dialog");
    convertWhatsAppToHostInquiry.mockResolvedValueOnce({
      success: true,
      data: {
        inquiry: { _id: "inq-1" },
        conversation: {
          ...CLOSED_CONVO,
          linkedEntity: { kind: "host_inquiry", id: "inq-1", label: "Kavya Lead" },
          labels: ["host_lead"],
        },
      },
    });
    await user.click(within(inqDialog).getByRole("button", { name: /Save Host Inquiry/i }));
    await waitFor(() => {
      expect(convertWhatsAppToHostInquiry).toHaveBeenCalledWith(
        "c-closed",
        expect.objectContaining({ fullName: "Kavya Lead", location: "Lonavala" })
      );
    });
  });

  it("does not expose developer setup webhook controls or env var names in the inbox", async () => {
    render(<WhatsAppInboxPage />);
    expect(await screen.findByText("Aarav Guest")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Setup Webhook|Webhook Ready/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/META_WHATSAPP_/i)).not.toBeInTheDocument();
  });

  it("builds safe internal /whatsapp deep-links and auto-opens phone queries", async () => {
    expect(buildWhatsAppInboxHref({ phone: "9876543210", name: "Riya", draft: "Hello" })).toBe(
      "/whatsapp?phone=919876543210&name=Riya&draft=Hello"
    );
    expect(buildWhatsAppInboxHref({ phone: "123" })).toBeNull();

    window.history.replaceState({}, "", "/whatsapp?phone=919876543210&name=Aarav&draft=Hi%20Aarav");
    startWhatsAppConversation.mockResolvedValueOnce({
      success: true,
      data: { conversation: OPEN_CONVO },
    });
    getWhatsAppConversationDetail.mockResolvedValueOnce({
      success: true,
      data: { conversation: OPEN_CONVO, context: { recentBookings: [] } },
    });
    listWhatsAppMessages.mockResolvedValueOnce({
      success: true,
      data: [],
      hasMore: false,
    });

    render(<WhatsAppInboxPage />);
    await waitFor(() => {
      expect(startWhatsAppConversation).toHaveBeenCalledWith({
        phone: "919876543210",
        name: "Aarav",
      });
      expect(screen.getByDisplayValue("Hi Aarav")).toBeInTheDocument();
    });
  });
});
