import { apiFetch } from "@/lib/API/apiClient";

export const GetAllproperties = async ({
  id,
  isapproved,
  page,
  limit,
  search,
  sortBy = "createdAt",
  sortOrder = "desc",
} = {}) => {
  const params = new URLSearchParams();
  if (isapproved) params.append("isapproved", isapproved);
  if (page) params.append("page", page);
  if (limit) params.append("limit", limit);
  if (search) params.append("search", search);
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);

  return apiFetch(`/Admin/properties/category/${id}?${params.toString()}`, {
    fallbackData: [],
    logTag: "Seller/Property API",
  });
};

const fetchFullCategoryPages = async (category, isapproved) => {
  const perPage = 100;
  const firstRes = await GetAllproperties({
    id: category._id,
    isapproved,
    page: 1,
    limit: perPage,
  });

  const firstItems = Array.isArray(firstRes?.data) ? firstRes.data : [];
  const totalPages = Number(firstRes?.pagination?.totalPages || 1);

  let allItems = [...firstItems];
  if (totalPages > 1) {
    const restPages = Array.from({ length: totalPages - 1 }, (_, i) => i + 2);
    const restResponses = await Promise.all(
      restPages.map((p) =>
        GetAllproperties({
          id: category._id,
          isapproved,
          page: p,
          limit: perPage,
        })
      )
    );
    restResponses.forEach((r) => {
      if (Array.isArray(r?.data)) {
        allItems = allItems.concat(r.data);
      }
    });
  }

  return allItems.map((item) => ({
    ...item,
    category:
      item?.category && typeof item.category === "object" && item.category.name
        ? item.category
        : { _id: category._id, name: category.name },
  }));
};

/**
 * Fetch properties across all categories (Villa, Camping, Cottage, Hotel) in parallel
 * using live-compatible per-category endpoints so global search covers every page and type.
 */
export const GetAllCategoriesProperties = async ({ categories = [], isapproved = "" } = {}) => {
  if (!Array.isArray(categories) || categories.length === 0) {
    return { success: true, data: [] };
  }

  const perCategoryLists = await Promise.all(
    categories.map((cat) => fetchFullCategoryPages(cat, isapproved))
  );

  const seenIds = new Set();
  const merged = [];
  perCategoryLists.flat().forEach((item) => {
    const id = item?._id ? String(item._id) : null;
    if (id && seenIds.has(id)) return;
    if (id) seenIds.add(id);
    merged.push(item);
  });

  merged.sort((a, b) => new Date(b?.createdAt || 0) - new Date(a?.createdAt || 0));

  return {
    success: true,
    data: merged,
  };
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
