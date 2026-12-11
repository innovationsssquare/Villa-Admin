import { apiFetch } from "@/lib/API/apiClient";

export const GetCampingbyid = async (id) =>
  apiFetch(`/Camping/get/camping/${id}`, {
    fallbackData: null,
    logTag: "Camping API",
  });
