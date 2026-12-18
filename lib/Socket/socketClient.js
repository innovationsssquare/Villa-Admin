import { io } from "socket.io-client";
import Cookies from "js-cookie";
import { SocketUrl } from "@/lib/API/Baseurl";

let socket = null;
const listeners = new Set();

const readAdminToken = () => {
  if (typeof window === "undefined") return "";
  return Cookies.get("token") || "";
};

const emitAdminRoomJoin = (sock) => {
  const token = readAdminToken();
  if (!token || !sock) return;
  sock.emit("join_admin_room", {
    role: "admin",
    connectedAt: new Date().toISOString(),
  });
};

/**
 * Initializes or returns the singleton authenticated Socket.IO connection for the Admin Console
 */
export const getAdminSocket = () => {
  if (typeof window === "undefined") return null;

  const token = readAdminToken();
  if (!token) {
    return null;
  }

  if (!socket) {
    socket = io(SocketUrl, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
      autoConnect: true,
    });

    socket.on("connect", () => {
      emitAdminRoomJoin(socket);
    });

    socket.on("auth_error", (err) => {
      console.warn("[Admin Socket] Auth error:", err?.message || err);
    });

    socket.on("connect_error", (err) => {
      console.warn("[Admin Socket] Connection error:", err?.message || err);
    });

    const adminEvents = [
      "admin_new_dispute",
      "admin_dispute_status_changed",
      "admin_dispute_resolved",
      "admin_dispute_note_added",
      "admin_payout_executed",
      "new_booking",
      "booking_cancelled",
      "owner_registered",
      "property_created",
      "admin_notification_new",
      "broadcast_property_created",
      "broadcast_admin_notification_new",
      "activity_update",
    ];

    adminEvents.forEach((eventName) => {
      socket.on(eventName, (data) => {
        listeners.forEach((listener) => {
          try {
            listener({ event: eventName, data, timestamp: new Date() });
          } catch (e) {
            console.error("Listener error:", e);
          }
        });
      });
    });
  } else if (socket.auth?.token !== token) {
    socket.auth = { token };
    if (socket.connected) {
      socket.disconnect().connect();
    } else {
      socket.connect();
    }
  }

  return socket;
};

/**
 * Updates socket authentication credentials after login or access token refresh
 */
export const syncAdminSocketAuth = (newToken) => {
  if (typeof window === "undefined") return;
  const resolved = newToken || readAdminToken();
  if (!resolved) {
    disconnectAdminSocket();
    return;
  }
  if (!socket) {
    getAdminSocket();
    return;
  }
  socket.auth = { token: resolved };
  if (socket.connected) {
    socket.disconnect().connect();
  } else {
    socket.connect();
  }
};

/**
 * Subscribe a component to all incoming live administrative events
 * @param {Function} callback - ({ event, data, timestamp }) => void
 * @returns {Function} unsubscribe cleanup function
 */
export const subscribeAdminEvents = (callback) => {
  getAdminSocket();
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
};

/**
 * Gracefully disconnect socket on admin logout
 */
export const disconnectAdminSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
