import { apiFetch } from "@/lib/API/apiClient";

export const GetAllorder = async (page, limit, status) => {
  const params = new URLSearchParams();
  if (page) params.append("page", page);
  if (limit) params.append("limit", limit);
  if (status) params.append("status", status);

  return apiFetch(`/order/super/order?${params.toString()}`, {
    fallbackData: [],
    logTag: "Order API",
  });
};

export const Getorderbyid = async (id) =>
  apiFetch(`/order/super/order/${id}`, {
    fallbackData: null,
    logTag: "Order API",
  });
