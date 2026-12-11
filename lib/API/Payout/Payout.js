import { apiFetch } from "@/lib/API/apiClient";

export const GetAllpayout = async (filters = {}) => {
  const params = new URLSearchParams();
  Object.entries(filters || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "" && value !== "all") {
      params.append(key, value);
    }
  });

  return apiFetch(`/Payout/list?${params.toString()}`, {
    method: "GET",
    fallbackData: [],
    logTag: "Payout API",
  });
};
