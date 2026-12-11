import { apiFetch } from "@/lib/API/apiClient";

export const GetAllcount = async () =>
  apiFetch("/payout/summary/payout", {
    fallbackData: null,
    logTag: "Revenue API",
  });

export const GetAllpendingpayout = async () =>
  apiFetch("/payout/fetch/pending", {
    fallbackData: [],
    logTag: "Revenue API",
  });

export const GetAllpaidpayout = async () =>
  apiFetch("/payout/fetch/paid", {
    fallbackData: [],
    logTag: "Revenue API",
  });
