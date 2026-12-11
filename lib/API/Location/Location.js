import { apiFetch } from "@/lib/API/apiClient";

export const GetAlllocations = async () =>
  apiFetch("/Location/get/locations", {
    fallbackData: [],
    logTag: "Location API",
  });

export const Createlocation = async (data) =>
  apiFetch("/Location/create/location", {
    method: "POST",
    body: data,
    fallbackData: null,
    logTag: "Location API",
  });

export const Deletelocation = async (id) =>
  apiFetch(`/Location/delete/location/${id}`, {
    method: "DELETE",
    fallbackData: null,
    logTag: "Location API",
  });

export const Getlocationbyid = async (id) =>
  apiFetch(`/Location/get/location/${id}`, {
    fallbackData: null,
    logTag: "Location API",
  });

export const UpdateLocation = async (id, data) =>
  apiFetch(`/Location/update/location/${id}`, {
    method: "PUT",
    body: data,
    fallbackData: null,
    logTag: "Location API",
  });

// Alias for backward compatibility
export const updateCategory = UpdateLocation;
export const updateLocation = UpdateLocation;
