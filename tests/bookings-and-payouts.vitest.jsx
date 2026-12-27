import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BookingsFilters } from "@/components/Bookingcomponents/BookingsFilters";
import { BookingsTable } from "@/components/Bookingcomponents/BookingsTable";
import { BookingsPagination } from "@/components/Bookingcomponents/BookingsPagination";
import PayoutsTable from "@/components/Payoutcomponents/PayoutsTable";

describe("Bookings search, filters, sorting, pagination and payout table", () => {
  it("debounces BookingsFilters search input by 400ms and resets page to 1", async () => {
    vi.useFakeTimers();
    const onFilterChange = vi.fn();
    render(
      <BookingsFilters
        filters={{ page: 3, limit: 20, search: "" }}
        onFilterChange={onFilterChange}
        onReset={vi.fn()}
      />
    );

    const input = screen.getByPlaceholderText(/Guest, phone, email, ID, villa/i);
    fireEvent.change(input, { target: { value: "Cloud Villa" } });

    expect(onFilterChange).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(onFilterChange).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
      search: "Cloud Villa",
    });
  });

  it("shows Reset button only when filters are active and triggers onReset", async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();
    const { rerender } = render(
      <BookingsFilters filters={{ page: 1, limit: 20 }} onFilterChange={vi.fn()} onReset={onReset} />
    );
    expect(screen.queryByRole("button", { name: /Reset/i })).not.toBeInTheDocument();

    rerender(
      <BookingsFilters
        filters={{ page: 1, limit: 20, status: "confirmed" }}
        onFilterChange={vi.fn()}
        onReset={onReset}
      />
    );
    await user.click(screen.getByRole("button", { name: /Reset/i }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("renders BookingsTable loading, empty, data and toggles sortable columns", async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();
    const { container, rerender } = render(
      <BookingsTable bookings={[]} isLoading={true} onSort={onSort} />
    );
    expect(container.querySelector(".loader2")).toBeInTheDocument();

    rerender(<BookingsTable bookings={[]} isLoading={false} onSort={onSort} />);
    expect(screen.getByText(/No bookings found matching your filters/i)).toBeInTheDocument();

    rerender(
      <BookingsTable
        isLoading={false}
        sortBy="createdAt"
        sortOrder="desc"
        onSort={onSort}
        bookings={[
          {
            _id: "6760a1b2c3d4e5f67890abcd",
            propertyType: "Villa",
            customerDetails: { firstName: "Aarav", lastName: "Shah" },
            checkIn: "2026-12-28T00:00:00Z",
            checkOut: "2026-12-30T00:00:00Z",
            status: "confirmed",
            paymentStatus: "fully_paid",
            pricing: { totalAmount: 24000 },
            items: [{ name: "Villa" }],
          },
        ]}
      />
    );

    expect(screen.getByText("7890ABCD")).toBeInTheDocument();
    expect(screen.getByText(/Aarav Shah/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Booking ID/i }));
    expect(onSort).toHaveBeenLastCalledWith("createdAt", "asc");

    await user.click(screen.getByRole("button", { name: /Amount/i }));
    expect(onSort).toHaveBeenLastCalledWith("totalAmount", "desc");
  });

  it("disables boundary buttons on BookingsPagination and navigates pages", async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(
      <BookingsPagination
        page={1}
        totalPages={3}
        total={25}
        limit={10}
        onPageChange={onPageChange}
        onLimitChange={vi.fn()}
      />
    );

    expect(screen.getByText("1-10")).toBeInTheDocument();
    expect(screen.getByText("25")).toBeInTheDocument();

    const buttons = screen.getAllByRole("button");
    expect(buttons[0]).toBeDisabled();
    expect(buttons[1]).toBeDisabled();
    expect(buttons[2]).toBeEnabled();
    await user.click(buttons[2]);
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("renders PayoutsTable loading, empty, review badge and sorts financial columns", async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();
    const { rerender } = render(<PayoutsTable payouts={[]} isLoading={true} onSort={onSort} />);
    expect(screen.getByText("Loading payouts...")).toBeInTheDocument();

    rerender(<PayoutsTable payouts={[]} isLoading={false} onSort={onSort} />);
    expect(screen.getByText("No payouts found")).toBeInTheDocument();

    rerender(
      <PayoutsTable
        isLoading={false}
        sortBy="createdAt"
        sortOrder="desc"
        onSort={onSort}
        payouts={[
          {
            _id: "pay-1",
            bookingReference: "BK-505",
            propertyName: "Hilltop Retreat",
            propertyType: "Villa",
            ownerDetails: { name: "Host Meera" },
            payoutStatus: "on_hold",
            financials: {
              bookingAmount: 18000,
              commissionAmount: 2700,
              netPayout: 14500,
              tdsDetails: { taxReviewRequired: true },
            },
            createdAt: "2026-12-27T10:00:00Z",
          },
        ]}
      />
    );

    expect(screen.getByText("#BK-505")).toBeInTheDocument();
    expect(screen.getByText("Hilltop Retreat")).toBeInTheDocument();
    expect(screen.getByText("Host Meera")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Net Payout/i }));
    expect(onSort).toHaveBeenCalledWith("netPayout", "desc");
  });
});
