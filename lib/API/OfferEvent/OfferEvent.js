import { apiFetch } from "@/lib/API/apiClient";

export async function fetchAllOfferEvents() {
  return apiFetch("/OfferEvent/all", {
    fallbackData: [],
    logTag: "OfferEvent API",
  });
}

export async function createOfferEventApi(data) {
  return apiFetch("/OfferEvent/create", {
    method: "POST",
    body: data,
    fallbackData: null,
    logTag: "OfferEvent API",
  });
}

export async function updateOfferEventApi(id, data) {
  return apiFetch(`/OfferEvent/update/${id}`, {
    method: "PUT",
    body: data,
    fallbackData: null,
    logTag: "OfferEvent API",
  });
}

export async function deleteOfferEventApi(id) {
  return apiFetch(`/OfferEvent/delete/${id}`, {
    method: "DELETE",
    fallbackData: null,
    logTag: "OfferEvent API",
  });
}
