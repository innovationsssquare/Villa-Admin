import { apiFetch } from "@/lib/API/apiClient";

const safeBookingFetch = (endpoint, options = {}) =>
  apiFetch(endpoint, {
    fallbackData: [],
    logTag: "Booking API",
    ...options,
  });

const normalizeAvailabilityPropertyType = (propertyType = "") => {
  const lower = String(propertyType || "").trim().toLowerCase();
  if (lower.startsWith("camp")) return "camping";
  if (lower.startsWith("cott")) return "cottage";
  if (lower.startsWith("hot")) return "hotel";
  return "villa";
};

const DAY_DETAILS_CONFIG = {
  camping: { path: (id) => `/Camping/day-details/${id}`, key: "tents", label: "Tent" },
  cottage: { path: (id) => `/Cottage/day-details/${id}`, key: "cottages", label: "Cottage" },
  hotel: { path: (id) => `/Hotel/day-details/${id}`, key: "rooms", label: "Room" },
};

const RANGE_AVAILABILITY_ENDPOINT = {
  camping: "/Camping/camping/check-availability-range",
  cottage: "/Cottage/cottage/check-availability-range",
  hotel: "/Hotel/check-availability-range",
};

/**
 * Fetch monthly online + offline + blocked calendar bookings for a property.
 */
export const GetPropertyCalendarBookings = async ({ propertyId, month, year } = {}) => {
  if (!propertyId) {
    return { success: false, calendarBookings: [], message: "Property ID is required" };
  }
  const params = new URLSearchParams();
  if (month) params.set("month", String(month));
  if (year) params.set("year", String(year));
  const query = params.toString();
  return safeBookingFetch(
    `/Booking/property/${encodeURIComponent(propertyId)}${query ? `?${query}` : ""}`,
    { fallbackData: [] }
  );
};

/**
 * Fetch per-unit inventory and day-level bookings for Camping, Cottage, or Hotel.
 */
export const GetPropertyUnitDayDetails = async ({ propertyType, propertyId, date } = {}) => {
  const normalizedType = normalizeAvailabilityPropertyType(propertyType);
  const config = DAY_DETAILS_CONFIG[normalizedType];
  if (!config || !propertyId || !date) {
    return {
      success: true,
      data: { units: [], unitTypeKey: null, unitLabel: "", bookings: [] },
    };
  }

  const res = await safeBookingFetch(
    `${config.path(encodeURIComponent(propertyId))}?date=${encodeURIComponent(date)}`,
    { fallbackData: null }
  );

  const rawUnits = Array.isArray(res?.data?.[config.key]) ? res.data[config.key] : [];
  const units = rawUnits.map((unit) => ({
    typeName: unit?.tentType || unit?.cottageType || unit?.roomType || config.label,
    total: Number(unit?.total || 0),
    booked: Number(unit?.booked || 0),
    available: Number(unit?.available || 0),
    price: unit?.price || {},
  }));

  return {
    ...res,
    data: {
      ...(res?.data || {}),
      units,
      unitTypeKey: config.key,
      unitLabel: config.label,
      bookings: Array.isArray(res?.data?.bookings) ? res.data.bookings : [],
    },
  };
};

/**
 * Check whole-property availability (online + offline + host blocks) and unit range availability.
 */
export const CheckPropertyDateRangeAvailability = async ({
  propertyType,
  propertyId,
  checkIn,
  checkOut,
} = {}) => {
  if (!propertyId || !checkIn || !checkOut) {
    return {
      success: false,
      available: false,
      message: "Property ID, check-in, and check-out dates are required.",
    };
  }

  const normalizedType = normalizeAvailabilityPropertyType(propertyType);
  const checkInIso = `${checkIn}T14:00:00+05:30`;
  const checkOutIso = `${checkOut}T11:30:00+05:30`;

  const wholeParams = new URLSearchParams({
    propertyId,
    checkIn: checkInIso,
    checkOut: checkOutIso,
  });

  const rangeEndpoint = RANGE_AVAILABILITY_ENDPOINT[normalizedType];

  const [wholeRes, rangeRes] = await Promise.all([
    safeBookingFetch(`/User/villa/check-availability?${wholeParams.toString()}`, {
      fallbackData: null,
    }),
    rangeEndpoint
      ? safeBookingFetch(rangeEndpoint, {
          method: "POST",
          body: JSON.stringify({
            propertyId,
            checkIn: checkInIso,
            checkOut: checkOutIso,
          }),
          fallbackData: null,
        })
      : Promise.resolve(null),
  ]);

  const minAvailableByType =
    rangeRes?.details?.minAvailableByType && typeof rangeRes.details.minAvailableByType === "object"
      ? rangeRes.details.minAvailableByType
      : null;

  const unitEntries = minAvailableByType
    ? Object.entries(minAvailableByType).map(([typeName, availableCount]) => ({
        typeName,
        available: Number(availableCount || 0),
      }))
    : [];

  const isMultiUnit = normalizedType !== "villa";
  const hasUnitsWithAvailability = unitEntries.some((entry) => entry.available > 0);
  const hasUnitCounts = unitEntries.length > 0;

  let available = Boolean(wholeRes?.available);
  let status = available ? "available" : "unavailable";
  let message = wholeRes?.message || (available ? "Available for selected dates." : "Unavailable.");

  if (isMultiUnit && hasUnitCounts) {
    if (!wholeRes?.available && wholeRes?.message?.toLowerCase().includes("blocked")) {
      available = false;
      status = "unavailable";
    } else if (!hasUnitsWithAvailability) {
      available = false;
      status = "unavailable";
      message = "All unit categories are sold out for the selected dates.";
    } else if (unitEntries.some((entry) => entry.available === 0)) {
      available = true;
      status = "partial";
      message = "Some unit types are available for the selected dates.";
    } else {
      available = true;
      status = "available";
      message = "All unit types have availability for the selected dates.";
    }
  } else if (wholeRes?.success === false && !wholeRes?.available) {
    available = false;
    status = "unavailable";
  }

  return {
    success: Boolean(wholeRes?.success || rangeRes?.success),
    available,
    status,
    message,
    propertyType: normalizedType,
    isMultiUnit,
    minAvailableByType,
    unitEntries,
  };
};

export const GetAllbooking = async ({
  page = 1,
  limit = 10,
  search = "",
  status,
  paymentStatus,
  propertyType,
  startDate,
  endDate,
  sortBy,
  sortOrder,
} = {}) => {
  const params = new URLSearchParams({ page, limit });
  if (search && String(search).trim()) params.append("search", String(search).trim());
  if (status && status !== "all") params.append("status", status);
  if (paymentStatus && paymentStatus !== "all") params.append("paymentStatus", paymentStatus);
  if (propertyType && propertyType !== "all") params.append("propertyType", propertyType);
  if (startDate) params.append("startDate", startDate);
  if (endDate) params.append("endDate", endDate);
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);
  return safeBookingFetch(`/Booking/admin?${params.toString()}`);
};

export const GetOfflineBookingsAdmin = async ({
  page = 1,
  limit = 20,
  search = "",
  propertyType,
  status,
  paymentStatus,
  startDate,
  endDate,
  sortBy = "createdAt",
  sortOrder = "desc",
} = {}) => {
  const params = new URLSearchParams({ page, limit });
  if (search && search.trim()) params.append("search", search.trim());
  if (propertyType && propertyType !== "all") params.append("propertyType", propertyType);
  if (status && status !== "all") params.append("status", status);
  if (paymentStatus && paymentStatus !== "all") params.append("paymentStatus", paymentStatus);
  if (startDate) params.append("startDate", startDate);
  if (endDate) params.append("endDate", endDate);
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);

  return safeBookingFetch(`/Booking/admin/offline?${params.toString()}`);
};

export const GetOfflinePromotionalUsers = async ({
  search = "",
  propertyType,
  page = 1,
  limit = 20,
  sortBy = "lastStayDate",
  sortOrder = "desc",
} = {}) => {
  const params = new URLSearchParams({ page, limit });
  if (search && search.trim()) params.append("search", search.trim());
  if (propertyType && propertyType !== "all") params.append("propertyType", propertyType);
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);

  return safeBookingFetch(`/Booking/offline/promotional-users?${params.toString()}`);
};

export const AdminApproveCancellation = async (
  bookingId,
  {
    refundAmount = 0,
    reason = "",
    adminNotes = "",
    transactionId = "",
  } = {}
) => {
  return safeBookingFetch(
    `/Booking/admin-approve-cancellation/${bookingId}`,
    {
      method: "PUT",
      fallbackData: null,
      body: {
        refundAmount,
        reason,
        adminNotes,
        transactionId,
      },
    }
  );
};

export const AdminRejectCancellation = async (
  bookingId,
  { rejectedReason = "", adminNotes = "" } = {}
) => {
  return safeBookingFetch(
    `/Booking/admin-reject-cancellation/${bookingId}`,
    {
      method: "PUT",
      fallbackData: null,
      body: {
        rejectedReason,
        adminNotes,
      },
    }
  );
};
