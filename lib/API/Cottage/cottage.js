import { apiFetch } from "@/lib/API/apiClient";

export const GetCottagebyid = async (id) =>
  apiFetch(`/Cottage/get/cottage/${id}`, {
    fallbackData: null,
    logTag: "Cottage API",
  });
