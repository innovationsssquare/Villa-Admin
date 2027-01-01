import { apiFetch } from "@/lib/API/apiClient";

export const getAllAppVersions = async () =>
  apiFetch("/app-version/all", {
    fallbackData: [],
    logTag: "App Version List API",
  });

export const upsertAppVersion = async (payload) =>
  apiFetch("/app-version/upsert", {
    method: "PUT",
    body: payload,
    fallbackData: null,
    logTag: "App Version Save API",
  });
