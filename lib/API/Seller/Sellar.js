import { apiFetch } from "@/lib/API/apiClient";

export const GetAllproperties = async ({ id, isapproved, page, limit } = {}) => {
  const params = new URLSearchParams();
  if (isapproved) params.append("isapproved", isapproved);
  if (page) params.append("page", page);
  if (limit) params.append("limit", limit);

  return apiFetch(`/Admin/properties/category/${id}?${params.toString()}`, {
    fallbackData: [],
    logTag: "Seller/Property API",
  });
};

export const GetAllsellarproduct = async ({
  Status,
  CategoryId,
  SubcategoryId,
  Measturments,
  VendorId,
  page,
  limit,
} = {}) => {
  const params = new URLSearchParams();
  if (Status) params.append("Status", Status);
  if (CategoryId) params.append("CategoryId", CategoryId);
  if (SubcategoryId) params.append("SubcategoryId", SubcategoryId);
  if (Measturments) params.append("Measturments", Measturments);
  if (VendorId) params.append("VendorId", VendorId);
  if (page) params.append("page", page);
  if (limit) params.append("limit", limit);

  return apiFetch(`/product/get/products?${params.toString()}`, {
    fallbackData: [],
    logTag: "Seller/Property API",
  });
};

export const Getsellarproductbyid = async (id) =>
  apiFetch(`/product/get/products/${id}`, {
    fallbackData: null,
    logTag: "Seller/Property API",
  });

export const Getrevenueandcommision = async (filter) => {
  const params = new URLSearchParams();
  if (filter) params.append("filter", filter);

  return apiFetch(`/superadmin/revenue/commision/history?${params.toString()}`, {
    fallbackData: [],
    logTag: "Seller/Property API",
  });
};

export const GetAllpropertiescount = async () =>
  apiFetch("/Admin/get/property/counts", {
    fallbackData: null,
    logTag: "Seller/Property API",
  });

export const Getsellerprofile = async (id) =>
  apiFetch(`/superadmin/get/vendorlist/${id}`, {
    fallbackData: null,
    logTag: "Seller/Property API",
  });

export const Getselleranalytics = async (id) =>
  apiFetch(`/superadmin/vendor/history/${id}`, {
    fallbackData: null,
    logTag: "Seller/Property API",
  });

export const Approvedsellerdoc = async (id, status) =>
  apiFetch(`/superadmin/updatestatus/${id}/${status}`, {
    fallbackData: null,
    logTag: "Seller/Property API",
  });

export const Approvedsellerproduct = async () =>
  apiFetch("/product/approve/products", {
    fallbackData: null,
    logTag: "Seller/Property API",
  });

export const UpdatePropertyPromotion = async ({ category, id, data }) =>
  apiFetch(`/Admin/properties/${category}/${id}/promote`, {
    method: "PATCH",
    body: data,
    fallbackData: null,
    logTag: "Seller/Property API",
  });
