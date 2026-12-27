import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const toastMock = vi.fn();
vi.mock("@/components/ui/toast-provider", () => ({
  useToast: () => ({ addToast: toastMock }),
}));

vi.mock("@/lib/API/AiAgent/AiAgent", () => ({
  getAgentOverview: vi.fn(),
}));

import { getAgentOverview } from "@/lib/API/AiAgent/AiAgent";
import ExecutiveKpiGrid from "@/components/Analyticscomponents/ExecutiveKpiGrid";
import ActivityTimeline from "@/components/Analyticscomponents/ActivityTimeline";
import AiAgentSummaryCard from "@/components/Analyticscomponents/AiAgentSummaryCard";

describe("Dashboard metrics, loading, error and activity states", () => {
  beforeEach(() => {
    toastMock.mockReset();
    getAgentOverview.mockReset();
  });

  it("renders ExecutiveKpiGrid loading skeleton then populated INR metrics and collection rate", () => {
    const { container, rerender } = render(<ExecutiveKpiGrid loading={true} />);
    expect(container.querySelectorAll(".animate-pulse").length).toBeGreaterThanOrEqual(4);

    rerender(
      <ExecutiveKpiGrid
        loading={false}
        summary={{
          totalRevenue: 200000,
          totalPaidAmount: 150000,
          totalPendingAmount: 50000,
          totalBookings: 42,
        }}
        bookingStatus={{ confirmed: 30, completed: 8, cancelled: 4 }}
        payoutStats={{ totalPendingAmount: 35000, readyHostsCount: 3 }}
        disputeStats={{ openCount: 2, investigatingCount: 1, urgentCount: 1 }}
      />
    );

    expect(screen.getByText("₹2,00,000")).toBeInTheDocument();
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByText("₹50,000 due")).toBeInTheDocument();
    expect(screen.getByText("38 confirmed")).toBeInTheDocument();
    expect(screen.getByText("₹35,000")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /gross volume/i })).toHaveAttribute("href", "/revenue");
    expect(screen.getByRole("link", { name: /reservations/i })).toHaveAttribute("href", "/booking");
  });

  it("handles zero/empty ExecutiveKpiGrid metrics cleanly without NaN", () => {
    render(<ExecutiveKpiGrid loading={false} summary={null} bookingStatus={null} />);
    expect(screen.getByText("0%")).toBeInTheDocument();
    expect(screen.queryByText(/NaN/i)).not.toBeInTheDocument();
  });

  it("renders ActivityTimeline loading, error retry, empty and populated links", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    const { container, rerender } = render(<ActivityTimeline events={[]} loading={true} />);
    expect(container.querySelectorAll(".animate-pulse").length).toBe(4);

    rerender(<ActivityTimeline events={[]} loading={false} error="Feed offline" onRetry={onRetry} />);
    expect(screen.getByText("Feed offline")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(<ActivityTimeline events={[]} loading={false} />);
    expect(screen.getByText("No recent activity recorded yet.")).toBeInTheDocument();

    rerender(
      <ActivityTimeline
        loading={false}
        events={[
          {
            id: "bk-1",
            eventType: "booking_created",
            title: "New booking BK-900",
            description: "Cloud Villa",
            timestamp: new Date().toISOString(),
            href: "/booking",
          },
        ]}
      />
    );
    expect(screen.getByRole("link", { name: /New booking BK-900/i })).toHaveAttribute("href", "/booking");
  });

  it("loads AiAgentSummaryCard counts and degrades gracefully on API error", async () => {
    getAgentOverview.mockResolvedValueOnce({
      success: true,
      data: {
        counts: { pendingApprovals: 4, activeWorkflows: 2, todayRequests: 7 },
        latestBriefing: { narrative: "2 urgent disputes await review." },
      },
    });

    const { unmount } = render(<AiAgentSummaryCard />);
    await waitFor(() => {
      expect(screen.getByText("4")).toBeInTheDocument();
    });
    expect(screen.getByText("2 urgent disputes await review.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open AI Agent Workspace/i })).toHaveAttribute("href", "/agent");
    unmount();

    getAgentOverview.mockRejectedValueOnce(new Error("404 Not Found"));
    render(<AiAgentSummaryCard />);
    await waitFor(() => {
      expect(getAgentOverview).toHaveBeenCalledTimes(2);
    });
    expect(screen.getByText("Supervised AI Agent")).toBeInTheDocument();
  });
});
