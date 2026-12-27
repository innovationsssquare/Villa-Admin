import { apiFetch } from "@/lib/API/apiClient";

/**
 * Fetch all reels with weekend occupancy, bookings count, and yield ranking intelligence
 */
export const FetchAdminReels = async ({
  page,
  limit,
  search,
  sortBy = "createdAt",
  sortOrder = "desc",
} = {}) => {
  const params = new URLSearchParams();
  if (page) params.append("page", String(page));
  if (limit) params.append("limit", String(limit));
  if (search && String(search).trim()) params.append("search", String(search).trim());
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);
  const qs = params.toString();
  return apiFetch(`/Admin/reels${qs ? `?${qs}` : ""}`, {
    fallbackData: [],
    logTag: "Reels API",
  });
};

/**
 * Update drag-and-drop order & priority scores for reels
 */
export const ReorderAdminReels = async (reels) =>
  apiFetch("/Admin/reels/reorder", {
    method: "PUT",
    body: { reels },
    fallbackData: null,
    logTag: "Reels API",
  });

/**
 * 1-Click Yield Action: Boost unreserved properties for the upcoming weekend
 */
export const BoostVacantWeekendReels = async ({
  boostPriority = 50,
  customBadge = "Weekend Deal",
} = {}) =>
  apiFetch("/Admin/reels/boost-vacant-weekends", {
    method: "POST",
    body: { boostPriority, customBadge },
    fallbackData: null,
    logTag: "Reels API",
  });
