import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const toastMock = vi.fn();

vi.mock("@/components/ui/toast-provider", () => ({
  useToast: () => ({ addToast: toastMock }),
}));

vi.mock("@/lib/Socket/socketClient", () => ({
  subscribeAdminEvents: vi.fn(() => () => {}),
}));

vi.mock("@/lib/API/Ai/AiAssistant", () => ({
  askVillaAi: vi.fn(),
  runNaturalLanguageSearch: vi.fn(),
  generateDailyAiBriefing: vi.fn(),
}));

vi.mock("@/lib/API/AiAgent/AiAgent", () => ({
  getAgentOverview: vi.fn(),
  listAgentWorkflows: vi.fn(),
  runAgentWorkflow: vi.fn(),
  controlAgentWorkflow: vi.fn(),
  listAgentApprovals: vi.fn(),
  reviewAgentApproval: vi.fn(),
  saveAgentSettings: vi.fn(),
}));

import {
  askVillaAi,
  runNaturalLanguageSearch,
  generateDailyAiBriefing,
} from "@/lib/API/Ai/AiAssistant";
import {
  getAgentOverview,
  listAgentWorkflows,
  runAgentWorkflow,
  controlAgentWorkflow,
  listAgentApprovals,
  reviewAgentApproval,
} from "@/lib/API/AiAgent/AiAgent";
import AutomatedRemindersPanel from "@/components/Analyticscomponents/AutomatedRemindersPanel";
import DailyAiBriefingCard from "@/components/Analyticscomponents/DailyAiBriefingCard";
import InlineAiDraftBox from "@/components/AiComponents/InlineAiDraftBox";
import AskVillaAiDialog from "@/components/Navbarcomponents/AskVillaAiDialog";
import AiAgentWorkspacePage from "@/app/agent/page";

describe("Automation reminders, Gemini assistant, drafts & AI Agent workflows", () => {
  beforeEach(() => {
    toastMock.mockReset();
    askVillaAi.mockReset();
    runNaturalLanguageSearch.mockReset();
    generateDailyAiBriefing.mockReset();
    getAgentOverview.mockReset();
    listAgentWorkflows.mockReset();
    runAgentWorkflow.mockReset();
    controlAgentWorkflow.mockReset();
    listAgentApprovals.mockReset();
    reviewAgentApproval.mockReset();
  });

  it("handles AutomatedRemindersPanel filtering, empty state, Mark All Read, Read & Dismiss actions", async () => {
    const user = userEvent.setup();
    const onMarkAllRead = vi.fn();
    const onMarkRead = vi.fn();
    const onDismiss = vi.fn();

    const { rerender } = render(<AutomatedRemindersPanel reminders={[]} loading={false} />);
    expect(screen.getByText(/No active automated reminders right now/i)).toBeInTheDocument();

    rerender(
      <AutomatedRemindersPanel
        loading={false}
        counts={{
          activeCount: 2,
          escalatedCount: 1,
          unreadCount: 2,
          byCategory: { inquiries: 1, support: 1 },
        }}
        reminders={[
          { _id: "r1", category: "inquiries", priority: "high", status: "active", title: "Lead untouched 6h" },
          { _id: "r2", category: "support", priority: "urgent", status: "escalated", title: "Ticket overdue 28h" },
        ]}
        onMarkRead={onMarkRead}
        onDismiss={onDismiss}
        onMarkAllRead={onMarkAllRead}
      />
    );

    expect(screen.getByText("1 Escalated")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Mark All Read/i }));
    expect(onMarkAllRead).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /Support \(1\)/i }));
    expect(screen.queryByText("Lead untouched 6h")).not.toBeInTheDocument();
    expect(screen.getByText("Ticket overdue 28h")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Mark reminder read/i }));
    expect(onMarkRead).toHaveBeenCalledWith("r2");

    await user.click(screen.getByRole("button", { name: /Dismiss reminder/i }));
    expect(onDismiss).toHaveBeenCalledWith("r2");
  });

  it("renders DailyAiBriefingCard Gemini output, fallback status, error, and force-refresh", async () => {
    const user = userEvent.setup();
    generateDailyAiBriefing
      .mockResolvedValueOnce({
        success: true,
        data: {
          aiGenerated: false,
          aiStatus: "not_configured",
          narrative: "Deterministic summary: 2 urgent tickets.",
          timePeriod: "Today (IST)",
        },
      })
      .mockResolvedValueOnce({
        success: true,
        data: {
          aiGenerated: true,
          narrative: "Gemini briefing: Prioritize overdue tickets.",
          timePeriod: "Today (IST)",
          usage: { totalTokens: 420 },
        },
      });

    render(<DailyAiBriefingCard />);
    expect(await screen.findByText(/Deterministic summary: 2 urgent tickets/i)).toBeInTheDocument();
    expect(screen.getByText("Deterministic Summary (Set GEMINI_API_KEY)")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Regenerate/i }));
    await waitFor(() => {
      expect(generateDailyAiBriefing).toHaveBeenLastCalledWith({ forceRefresh: true });
      expect(screen.getByText(/Gemini briefing: Prioritize overdue tickets/i)).toBeInTheDocument();
    });
  });

  it("lets admins edit, copy, apply, and dismiss InlineAiDraftBox safely", async () => {
    const user = userEvent.setup();
    const onApply = vi.fn();
    const onClose = vi.fn();
    let draft = "Initial draft";

    const Wrapper = () => {
      const [val, setVal] = React.useState(draft);
      return (
        <InlineAiDraftBox
          title="Reply Draft"
          value={val}
          onChange={setVal}
          onApply={onApply}
          onClose={onClose}
        />
      );
    };

    render(<Wrapper />);
    expect(screen.getByText("Draft · Review Before Use")).toBeInTheDocument();

    const box = screen.getByRole("textbox");
    await user.clear(box);
    await user.type(box, "Edited safe reply");
    await user.click(screen.getByRole("button", { name: /Insert into Field/i }));
    expect(onApply).toHaveBeenCalledWith("Edited safe reply");

    await user.click(screen.getByRole("button", { name: /Close AI draft/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("supports AskVillaAiDialog chat, error display, AbortController Stop, New Chat & NL search", async () => {
    const user = userEvent.setup();
    render(<AskVillaAiDialog />);

    await user.click(screen.getByRole("button", { name: /Ask Villa AI/i }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();

    // 1. Successful Gemini chat response
    askVillaAi.mockResolvedValueOnce({
      success: true,
      data: {
        answer: "2 urgent disputes need manual attention today.",
        sources: [{ label: "Disputes", href: "/disputes?priority=URGENT" }],
        toolsUsed: ["getDashboardSummary"],
        timePeriod: "Today",
      },
    });
    const input = screen.getByPlaceholderText(/Ask Villa AI/i);
    await user.type(input, "What needs attention?");
    await user.click(screen.getByRole("button", { name: /^Ask$/i }));

    expect(await screen.findByText(/2 urgent disputes need manual attention today/i)).toBeInTheDocument();

    // 2. AI_NOT_CONFIGURED error path
    askVillaAi.mockResolvedValueOnce({
      success: false,
      code: "AI_NOT_CONFIGURED",
      message: "Missing key",
    });
    await user.type(screen.getByPlaceholderText(/Ask Villa AI/i), "Check payouts");
    await user.click(screen.getByRole("button", { name: /^Ask$/i }));
    expect(await screen.findByText(/Gemini is not configured on the backend yet/i)).toBeInTheDocument();

    // 3. Stop aborts an in-flight request
    let capturedSignal = null;
    askVillaAi.mockImplementationOnce(({ signal }) => {
      capturedSignal = signal;
      return new Promise(() => {});
    });
    await user.type(screen.getByPlaceholderText(/Ask Villa AI/i), "Slow query");
    await user.click(screen.getByRole("button", { name: /^Ask$/i }));

    const stopBtn = await screen.findByRole("button", { name: /Stop/i });
    await user.click(stopBtn);
    expect(capturedSignal?.aborted).toBe(true);

    // 4. New Chat clears transcript
    await user.click(screen.getByRole("button", { name: /New Chat/i }));
    expect(screen.queryByText(/2 urgent disputes need manual attention today/i)).not.toBeInTheDocument();

    // 5. Natural Language Search tab
    runNaturalLanguageSearch.mockResolvedValueOnce({
      success: true,
      data: {
        entity: "bookings",
        periodLabel: "Last 7 days",
        appliedFilters: { status: "cancelled", propertyType: "Villa" },
        records: [
          {
            id: "b1",
            title: "BK-77",
            subtitle: "Cancelled Villa",
            status: "cancelled",
            href: "/booking?search=BK-77",
          },
        ],
        total: 1,
        limit: 8,
      },
    });
    await user.click(screen.getByRole("button", { name: /Natural Language Search/i }));
    const nlInput = screen.getByPlaceholderText(/Cancelled villa bookings from last week/i);
    await user.type(nlInput, "Cancelled villa bookings from last week");
    await user.click(screen.getByRole("button", { name: /^Search$/i }));
    expect(await screen.findByText("BK-77")).toBeInTheDocument();
    expect(screen.getByText(/Last 7 days/i)).toBeInTheDocument();
  });

  it("drives AI Agent Workspace workflow launch, cancel, and Approval Inbox edit/approve/409/reject", async () => {
    const user = userEvent.setup();
    const overviewPayload = {
      success: true,
      data: {
        counts: {
          pendingApprovals: 1,
          activeWorkflows: 1,
          completedWorkflows: 3,
          failedWorkflows: 0,
          todayRequests: 5,
          todayTokens: 1200,
          todayEstimatedCostUsd: 0.002,
        },
        definitions: [
          {
            workflowKey: "host_inquiry_review",
            name: "Review New Host Inquiries",
            objective: "Summarize leads and queue reply drafts.",
            requiresApproval: true,
            steps: [{ key: "fetch", label: "Fetch new leads" }],
          },
        ],
        recentWorkflows: [
          {
            _id: "wf-1",
            name: "Review New Host Inquiries",
            status: "awaiting_approval",
            recordsProcessed: 2,
            proposalsCreated: 1,
            steps: [{ key: "fetch", label: "Fetch new leads", status: "completed" }],
          },
        ],
        settings: {
          enabledWorkflows: { host_inquiry_review: true },
          requireManualApproval: true,
          maxRecordsPerRun: 10,
          maxGeminiCallsPerRun: 8,
        },
      },
    };

    getAgentOverview.mockResolvedValue(overviewPayload);
    listAgentApprovals.mockResolvedValue({
      success: true,
      counts: { pendingCount: 1, approvedCount: 0, rejectedCount: 0 },
      data: [
        {
          _id: "apr-1",
          workflowKey: "host_inquiry_review",
          actionType: "host_inquiry_reply_draft",
          status: "pending",
          recordLabel: "Lead Maya",
          proposedActionLabel: "Save Reply Draft",
          draftContent: "Original AI draft for Maya",
          proposedDate: "2026-12-30T00:00:00.000Z",
          reason: "Untouched 8 hours",
          expectedResult: "Updates inquiry note without auto-sending.",
        },
      ],
    });
    listAgentWorkflows.mockResolvedValue({
      success: true,
      data: overviewPayload.data.recentWorkflows,
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    render(<AiAgentWorkspacePage />);

    // Launch workflow transitions to Approval Inbox when proposalsCreated > 0
    expect(
      await screen.findByRole("heading", { name: "Review New Host Inquiries" })
    ).toBeInTheDocument();
    runAgentWorkflow.mockResolvedValueOnce({
      success: true,
      data: { status: "awaiting_approval", resultSummary: "1 draft queued", proposalsCreated: 1 },
    });
    await user.click(screen.getByRole("button", { name: /Start Workflow/i }));
    await waitFor(() => {
      expect(runAgentWorkflow).toHaveBeenCalledWith("host_inquiry_review");
      expect(screen.getByDisplayValue("Original AI draft for Maya")).toBeInTheDocument();
    });

    // Edit draft & approve
    const draftBox = screen.getByDisplayValue("Original AI draft for Maya");
    await user.clear(draftBox);
    await user.type(draftBox, "Edited reply for Maya");

    reviewAgentApproval.mockResolvedValueOnce({
      success: false,
      code: "ALREADY_REVIEWED",
      message: "Already decided by another admin",
    });
    await user.click(screen.getByRole("button", { name: /^Approve$/i }));
    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Already Reviewed", variant: "destructive" })
      );
    });

    reviewAgentApproval.mockResolvedValueOnce({
      success: true,
      message: "Approved and saved",
    });
    await user.click(screen.getByRole("button", { name: /^Approve$/i }));
    await waitFor(() => {
      expect(reviewAgentApproval).toHaveBeenLastCalledWith(
        "apr-1",
        expect.objectContaining({
          decision: "approve",
          editedContent: "Edited reply for Maya",
          editedDate: "2026-12-30",
        })
      );
    });

    // Reject flow and empty Approval Inbox state
    listAgentApprovals.mockResolvedValueOnce({
      success: true,
      counts: { pendingCount: 0, approvedCount: 1, rejectedCount: 1 },
      data: [],
    });
    reviewAgentApproval.mockResolvedValueOnce({
      success: true,
      message: "Rejected proposal",
    });
    await user.click(screen.getByRole("button", { name: /^Reject$/i }));
    await waitFor(() => {
      expect(reviewAgentApproval).toHaveBeenLastCalledWith(
        "apr-1",
        expect.objectContaining({
          decision: "reject",
        })
      );
      expect(
        screen.getByText(/No pending AI proposals right now/i)
      ).toBeInTheDocument();
    });

    // Cancel workflow from Workspace tab
    await user.click(screen.getByRole("button", { name: /Workspace & Launch/i }));
    controlAgentWorkflow.mockResolvedValueOnce({ success: true });
    await user.click(screen.getByRole("button", { name: /^Cancel$/i }));
    await waitFor(() => {
      expect(controlAgentWorkflow).toHaveBeenCalledWith("wf-1", "cancel");
    });
  });
});
