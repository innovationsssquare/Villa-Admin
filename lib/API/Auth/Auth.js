import { apiFetch } from "@/lib/API/apiClient";

export const CreateSuperadmin = async (data) =>
  apiFetch("/auth/admin/register", {
    method: "POST",
    body: data,
    fallbackData: null,
    logTag: "Auth API",
  });

export const Superadminlogin = async (data) =>
  apiFetch("/auth/admin/login", {
    method: "POST",
    body: data,
    fallbackData: null,
    logTag: "Auth API",
  });

export const Getuserbyid = async (id) =>
  apiFetch(`/Admin/get/admin/${id}`, {
    fallbackData: null,
    logTag: "Auth API",
  });
