import { apiFetch } from "@/lib/API/apiClient";

/**
 * Fetch all support tickets with filtering by source, status, category, priority, and search
 */
export const getAllSupportTickets = async ({
  page = 1,
  limit = 20,
  source = "all",
  status = "all",
  priority = "all",
  category = "all",
  overdue = false,
  search = "",
  sortBy = "createdAt",
  sortOrder = "desc",
} = {}) => {
  const params = new URLSearchParams();
  if (page) params.append("page", page);
  if (limit) params.append("limit", limit);
  if (source && source !== "all") params.append("source", source);
  if (status && status !== "all") params.append("status", status);
  if (priority && priority !== "all") params.append("priority", priority);
  if (category && category !== "all") params.append("category", category);
  if (overdue) params.append("overdue", "true");
  if (search) params.append("search", search);
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);

  return apiFetch(`/Support?${params.toString()}`, {
    fallbackData: [],
    logTag: "Support API",
  });
};

/**
 * Get detailed ticket by ID
 */
export const getSupportTicketById = async (id) =>
  apiFetch(`/Support/${id}`, {
    fallbackData: null,
    logTag: "Support API",
  });

/**
 * Update support ticket status, assignment, or resolution notes
 */
export const updateSupportTicketStatus = async (id, updateData) =>
  apiFetch(`/Support/${id}`, {
    method: "PATCH",
    body: updateData,
    fallbackData: null,
    logTag: "Support API",
  });

/**
 * Post an admin reply into the conversation thread
 */
export const postTicketReply = async (id, { message, senderName, status }) =>
  apiFetch(`/Support/${id}/reply`, {
    method: "POST",
    body: {
      message,
      senderRole: "admin",
      senderName: senderName || "Admin Support",
      status,
    },
    fallbackData: null,
    logTag: "Support API",
  });

/**
 * Soft delete a ticket
 */
export const deleteSupportTicket = async (id) =>
  apiFetch(`/Support/${id}`, {
    method: "DELETE",
    fallbackData: null,
    logTag: "Support API",
  });
