import { apiFetch } from "@/lib/API/apiClient";

const mapTabToSource = (role) => {
  if (role === "Vendor" || role === "owner_app") return "owner_app";
  if (role === "User" || role === "villa_web") return "villa_web";
  return "";
};

export const GetAllTickets = async (role) => {
  const params = new URLSearchParams();
  const source = mapTabToSource(role);
  if (source) params.append("source", source);

  return apiFetch(`/Support?${params.toString()}`, {
    fallbackData: [],
    logTag: "Messages API",
  });
};

export const Sendmessage = async (ticketId, data) => {
  if (!ticketId) {
    return { success: false, status: false, message: "No conversation selected" };
  }

  const message =
    data?.message || data?.Message?.msg || data?.msg || "";
  const senderName =
    data?.senderName || "Admin Support";

  return apiFetch(`/Support/${ticketId}/reply`, {
    method: "POST",
    body: {
      message,
      senderRole: "admin",
      senderName,
    },
    fallbackData: null,
    logTag: "Messages API",
  });
};
