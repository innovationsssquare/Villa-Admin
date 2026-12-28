import { io } from "socket.io-client";
import Cookies from "js-cookie";
import { SocketUrl } from "@/lib/API/Baseurl";

/**
 * Authoritative list of backend `admin_room` events emitted by `villa-backend`
 * plus broadcast/alias events consumed by the console.
 */
export const ADMIN_SOCKET_EVENTS = [
  "new_host_inquiry",
  "admin_new_support_ticket",
  "admin_ticket_replied",
  "admin_new_dispute",
  "admin_dispute_status_changed",
  "admin_dispute_resolved",
  "admin_dispute_note_added",
  "admin_dispute_payout_hold",
  "admin_payout_executed",
  "admin_settlement_run",
  "new_booking",
  "booking_cancelled",
  "owner_registered",
  "property_created",
  "admin_notification_new",
  "broadcast_property_created",
  "broadcast_admin_notification_new",
  "automation_reminder_new",
  "daily_briefing_ready",
  "ai_agent_updated",
  "whatsapp_message_received",
  "whatsapp_message_sent",
  "whatsapp_status_updated",
  "whatsapp_conversation_updated",
  "activity_update",
];

let socket = null;
let hasConnectedOnce = false;
let connectionState = {
  state: "disconnected", // "connecting" | "connected" | "disconnected" | "error"
  connected: false,
  isReconnect: false,
  lastConnectedAt: null,
  lastDisconnectedAt: null,
  error: null,
};

const listeners = new Set();
const connectionListeners = new Set();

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

const updateConnectionState = (patch) => {
  connectionState = { ...connectionState, ...patch };
  connectionListeners.forEach((cb) => {
    try {
      cb(connectionState);
    } catch (e) {
      console.error("[Admin Socket] Connection listener error:", e);
    }
  });
};

/**
 * Returns the latest real Socket.IO connection state snapshot
 */
export const getAdminSocketState = () => connectionState;

/**
 * Initializes or returns the singleton authenticated Socket.IO connection for the Admin Console
 */
export const getAdminSocket = () => {
  if (typeof window === "undefined") return null;

  const token = readAdminToken();
  if (!token) {
    if (connectionState.state !== "disconnected") {
      updateConnectionState({
        state: "disconnected",
        connected: false,
        error: "No admin auth token",
      });
    }
    return null;
  }

  if (!socket) {
    updateConnectionState({ state: "connecting", connected: false, error: null });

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
      const isReconnect = hasConnectedOnce;
      hasConnectedOnce = true;
      emitAdminRoomJoin(socket);
      updateConnectionState({
        state: "connected",
        connected: true,
        isReconnect,
        lastConnectedAt: new Date().toISOString(),
        error: null,
      });
    });

    socket.on("disconnect", (reason) => {
      updateConnectionState({
        state: "disconnected",
        connected: false,
        isReconnect: false,
        lastDisconnectedAt: new Date().toISOString(),
        error: reason || null,
      });
    });

    socket.on("auth_error", (err) => {
      const msg = err?.message || String(err || "Authentication error");
      console.warn("[Admin Socket] Auth error:", msg);
      updateConnectionState({
        state: "error",
        connected: false,
        error: msg,
      });
    });

    socket.on("connect_error", (err) => {
      const msg = err?.message || String(err || "Connection error");
      console.warn("[Admin Socket] Connection error:", msg);
      updateConnectionState({
        state: "error",
        connected: false,
        error: msg,
      });
    });

    socket.io.on("reconnect_attempt", () => {
      updateConnectionState({ state: "connecting", connected: false });
    });

    ADMIN_SOCKET_EVENTS.forEach((eventName) => {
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
    updateConnectionState({ state: "connecting", connected: false, error: null });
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
  updateConnectionState({ state: "connecting", connected: false, error: null });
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
 * Subscribe to real socket connection state transitions (including reconnects)
 * @param {Function} callback - ({ state, connected, isReconnect, lastConnectedAt, error }) => void
 * @returns {Function} unsubscribe cleanup function
 */
export const subscribeAdminConnection = (callback) => {
  getAdminSocket();
  connectionListeners.add(callback);
  try {
    callback(connectionState);
  } catch {}
  return () => {
    connectionListeners.delete(callback);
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
  hasConnectedOnce = false;
  updateConnectionState({
    state: "disconnected",
    connected: false,
    isReconnect: false,
    lastDisconnectedAt: new Date().toISOString(),
    error: null,
  });
};
