import { apiFetch } from "@/lib/API/apiClient";

export const GetHotelbyid = async (id) =>
  apiFetch(`/Hotel/get/hotel/${id}`, {
    fallbackData: null,
    logTag: "Hotel API",
  });
