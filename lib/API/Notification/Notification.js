import { apiFetch } from "@/lib/API/apiClient";

/**
 * Broadcast Announcement to all Property Owners
 * @param {Object} data { title, message, priority, category, targetAudience }
 */
export const broadcastAnnouncementToHosts = async (data) =>
  apiFetch("/Notification/announcement", {
    method: "POST",
    body: data,
    fallbackData: null,
    logTag: "Notification API",
  });

/**
 * Fetch Announcement History with delivery stats
 */
export const fetchAnnouncementHistory = async () =>
  apiFetch("/Notification/announcements", {
    fallbackData: [],
    logTag: "Notification API",
  });

/**
 * Fetch All Admin Notifications (persisted from MongoDB)
 */
export const fetchAdminNotifications = async (page = 1, limit = 40) =>
  apiFetch(`/Notification/admin/all?page=${page}&limit=${limit}`, {
    fallbackData: [],
    logTag: "Notification API",
  });

/**
 * Mark a Single Notification as Read
 */
export const markNotificationRead = async (id) =>
  apiFetch(`/Notification/read/${id}`, {
    method: "PATCH",
    fallbackData: null,
    logTag: "Notification API",
  });

/**
 * Mark All Admin Notifications as Read
 */
export const markAllNotificationsRead = async () =>
  apiFetch("/Notification/read-all/admin", {
    method: "PATCH",
    fallbackData: null,
    logTag: "Notification API",
  });

/**
 * Delete Notification
 */
export const deleteNotification = async (id) =>
  apiFetch(`/Notification/${id}`, {
    method: "DELETE",
    fallbackData: null,
    logTag: "Notification API",
  });

/**
 * Register a browser/mobile push token for the current admin
 */
export const registerPushToken = async ({ token, provider = "fcm", platform = "web", deviceId } = {}) =>
  apiFetch("/Notification/push-token", {
    method: "POST",
    body: { token, provider, platform, ...(deviceId ? { deviceId } : {}) },
    fallbackData: null,
    logTag: "Notification API",
  });

/**
 * Unregister a browser/mobile push token for the current admin
 */
export const unregisterPushToken = async ({ token } = {}) =>
  apiFetch("/Notification/push-token", {
    method: "DELETE",
    body: { token },
    fallbackData: null,
    logTag: "Notification API",
  });
