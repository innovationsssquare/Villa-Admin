import { apiFetch } from "@/lib/API/apiClient";

export const GetVillabyid = async (id) =>
  apiFetch(`/Villa/get/villa/${id}`, {
    fallbackData: null,
    logTag: "Villa API",
  });
