import { apiFetch } from "@/lib/API/apiClient";

export const GetAllcateogries = async ({ page, limit, search, sortBy, sortOrder } = {}) => {
  const params = new URLSearchParams();
  if (page) params.append("page", String(page));
  if (limit) params.append("limit", String(limit));
  if (search && String(search).trim()) params.append("search", String(search).trim());
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);
  const qs = params.toString();
  return apiFetch(`/Category/get/categories${qs ? `?${qs}` : ""}`, {
    fallbackData: [],
    logTag: "Master API",
  });
};

export const Createcategory = async (data) =>
  apiFetch("/Category/create/category", {
    method: "POST",
    body: data,
    fallbackData: null,
    logTag: "Master API",
  });

export const Deletecategory = async (id) =>
  apiFetch(`/Category/delete/category/${id}`, {
    method: "DELETE",
    fallbackData: null,
    logTag: "Master API",
  });

export const Getcateogriesbyid = async (id) =>
  apiFetch(`/Category/get/category/${id}`, {
    fallbackData: null,
    logTag: "Master API",
  });

export const updateCategory = async (id, data) =>
  apiFetch(`/Category/update/category/${id}`, {
    method: "PUT",
    body: data,
    fallbackData: null,
    logTag: "Master API",
  });
