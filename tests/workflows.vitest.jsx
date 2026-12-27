import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const toastMock = vi.fn();
const pushMock = vi.fn();
const backMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, back: backMock, refresh: vi.fn() }),
}));

vi.mock("@/components/ui/toast-provider", () => ({
  useToast: () => ({ addToast: toastMock }),
}));

vi.mock("@/lib/API/HostInquiry/HostInquiry", () => ({
  updateHostInquiryStatus: vi.fn(),
  getAdminStaffList: vi.fn(),
}));

vi.mock("@/lib/API/Support/AdminSupport", () => ({
  updateSupportTicketStatus: vi.fn(),
}));

vi.mock("@/lib/API/Dispute/Dispute", () => ({
  addAdminNote: vi.fn(),
}));

vi.mock("@/lib/API/Ai/AiAssistant", () => ({
  reviewPropertyWithAi: vi.fn(),
}));

vi.mock("@/components/Propertymanagecomponent/PropertyAvailabilityCalendar", () => ({
  default: () => <div data-testid="availability-calendar">Calendar Stub</div>,
}));

import { updateHostInquiryStatus, getAdminStaffList } from "@/lib/API/HostInquiry/HostInquiry";
import { updateSupportTicketStatus } from "@/lib/API/Support/AdminSupport";
import { addAdminNote } from "@/lib/API/Dispute/Dispute";
import { reviewPropertyWithAi } from "@/lib/API/Ai/AiAssistant";
import NeedsAttentionQueue from "@/components/Analyticscomponents/NeedsAttentionQueue";
import PropertyVerificationShell from "@/components/Propertymanagecomponent/PropertyVerificationShell";

const oldIso = new Date(Date.now() - 30 * 3_600_000).toISOString();

describe("Operational workflows: inquiries, support, disputes, property review", () => {
  beforeEach(() => {
    toastMock.mockReset();
    updateHostInquiryStatus.mockReset();
    getAdminStaffList.mockReset();
    updateSupportTicketStatus.mockReset();
    addAdminNote.mockReset();
    reviewPropertyWithAi.mockReset();
    getAdminStaffList.mockResolvedValue([{ _id: "adm1", fullName: "Riya Admin" }]);
  });

  it("filters NeedsAttentionQueue and surfaces partial-source retry callback", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(
      <NeedsAttentionQueue
        sources={{
          inquiries: [
            { _id: "i1", status: "new", fullName: "Lead One", location: "Lonavala", createdAt: oldIso },
          ],
          tickets: [
            { _id: "t1", ticketId: "TKT-88", status: "open", priority: "high", subject: "Refund q", createdAt: oldIso },
          ],
          disputes: [],
        }}
        failedSources={["Disputes"]}
        onRetry={onRetry}
      />
    );

    expect(screen.getByText("Lead One")).toBeInTheDocument();
    expect(screen.getByText("TKT-88")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Partial \(Disputes\) · Retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    await user.selectOptions(screen.getByLabelText("Filter by task type"), "support_ticket");
    expect(screen.queryByText("Lead One")).not.toBeInTheDocument();
    expect(screen.getByText("TKT-88")).toBeInTheDocument();
  });

  it("handles host inquiry modal edits, HTTP 409 conflict draft preservation, and successful save", async () => {
    const user = userEvent.setup();
    const onTaskUpdated = vi.fn();

    render(
      <NeedsAttentionQueue
        sources={{
          inquiries: [
            {
              _id: "inq-1",
              status: "new",
              fullName: "Meera Host Lead",
              phone: "9876543210",
              propertyType: "Villa",
              location: "Lonavala",
              adminNotes: "Initial note",
              updatedAt: "2026-12-27T10:00:00.000Z",
              createdAt: oldIso,
            },
          ],
        }}
        onTaskUpdated={onTaskUpdated}
      />
    );

    await user.click(screen.getByRole("button", { name: /^Review$/i }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Meera Host Lead/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(getAdminStaffList).toHaveBeenCalledTimes(1);
    });

    const notesBox = within(dialog).getByRole("textbox");
    await user.clear(notesBox);
    await user.type(notesBox, "Called host — wants callback");

    const conflictErr = new Error("Conflict");
    conflictErr.status = 409;
    conflictErr.code = "CONCURRENT_UPDATE";
    conflictErr.latest = { _id: "inq-1", status: "contacted" };
    updateHostInquiryStatus.mockRejectedValueOnce(conflictErr);

    await user.click(within(dialog).getByRole("button", { name: /Save Inquiry/i }));
    await waitFor(() => {
      expect(within(dialog).getByText(/Updated by another admin/i)).toBeInTheDocument();
    });
    // User draft must remain intact after 409 conflict
    expect(notesBox).toHaveValue("Called host — wants callback");

    updateHostInquiryStatus.mockResolvedValueOnce({ success: true, data: { _id: "inq-1" } });
    await user.click(within(dialog).getByRole("button", { name: /Save Inquiry/i }));

    await waitFor(() => {
      expect(onTaskUpdated).toHaveBeenCalledTimes(1);
    });
    expect(updateHostInquiryStatus).toHaveBeenLastCalledWith(
      "inq-1",
      expect.objectContaining({
        adminNotes: "Called host — wants callback",
        expectedUpdatedAt: "2026-12-27T10:00:00.000Z",
      })
    );
  });

  it("updates support ticket status and records internal dispute notes from the contextual Dialog", async () => {
    const user = userEvent.setup();
    const onTaskUpdated = vi.fn();

    render(
      <NeedsAttentionQueue
        sources={{
          tickets: [
            {
              _id: "tkt-1",
              ticketId: "TKT-202",
              status: "open",
              priority: "urgent",
              subject: "AC Issue",
              createdAt: oldIso,
            },
          ],
          disputes: [
            {
              _id: "dsp-1",
              disputeId: "DSP-303",
              status: "OPEN",
              priority: "HIGH",
              title: "Pool dirty",
              disputedAmount: 5000,
              createdAt: oldIso,
            },
          ],
        }}
        onTaskUpdated={onTaskUpdated}
      />
    );

    const reviewButtons = screen.getAllByRole("button", { name: /^Review$/i });
    await user.click(reviewButtons[0]);
    let dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/TKT-202/i)).toBeInTheDocument();

    updateSupportTicketStatus.mockResolvedValueOnce({ status: "success" });
    await user.click(within(dialog).getByRole("button", { name: /Update Ticket/i }));
    await waitFor(() => {
      expect(updateSupportTicketStatus).toHaveBeenCalledWith(
        "tkt-1",
        expect.objectContaining({ status: "open" })
      );
      expect(onTaskUpdated).toHaveBeenCalledTimes(1);
    });

    await user.click(screen.getAllByRole("button", { name: /^Review$/i })[1]);
    dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/₹5,000/i)).toBeInTheDocument();
    await user.type(within(dialog).getByRole("textbox"), "Requested host photos");

    addAdminNote.mockResolvedValueOnce({ success: true });
    await user.click(within(dialog).getByRole("button", { name: /Save Internal Note/i }));
    await waitFor(() => {
      expect(addAdminNote).toHaveBeenCalledWith("dsp-1", {
        note: "Requested host photos",
        isInternal: true,
      });
      expect(onTaskUpdated).toHaveBeenCalledTimes(2);
    });
  });

  it("supports PropertyVerificationShell loading, error retry, and AI Audit & Summarize flow", async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();

    const { rerender } = render(
      <PropertyVerificationShell propertyType="villa" loading={true} />
    );
    expect(screen.getByText(/Loading villa verification profile/i)).toBeInTheDocument();

    rerender(
      <PropertyVerificationShell
        propertyType="villa"
        loading={false}
        error={new Error("DB timeout")}
        onRefresh={onRefresh}
      />
    );
    expect(screen.getByText("DB timeout")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Retry Fetch/i }));
    expect(onRefresh).toHaveBeenCalledTimes(1);

    reviewPropertyWithAi.mockResolvedValueOnce({
      success: true,
      data: {
        audit: { missingFields: ["description"], missingDocuments: [], warnings: [] },
        review: {
          summary: "Missing listing description.",
          correctionRequestDraft: "Please add a detailed description of your villa.",
        },
      },
    });

    rerender(
      <PropertyVerificationShell
        propertyType="villa"
        loading={false}
        data={{
          _id: "prop-1",
          name: "Sunset Haven",
          isapproved: "pending",
          images: [],
          commission: 15,
          owner: { name: "Host A", isVerified: true },
        }}
        onRefresh={onRefresh}
      />
    );

    await user.click(screen.getByRole("button", { name: /Audit & Summarize/i }));
    await waitFor(() => {
      expect(reviewPropertyWithAi).toHaveBeenCalledWith({
        propertyType: "villa",
        propertyId: "prop-1",
      });
    });
    expect(screen.getByText(/Draft · Review Before Use/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue(/Please add a detailed description/i)).toBeInTheDocument();

    // Error toast when AI call fails
    reviewPropertyWithAi.mockResolvedValueOnce({
      success: false,
      message: "AI temporarily unavailable",
    });
    await user.click(screen.getByRole("button", { name: /Audit & Summarize/i }));
    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "AI Review Unavailable",
          variant: "destructive",
        })
      );
    });
  });
});
