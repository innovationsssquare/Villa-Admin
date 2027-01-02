"use client";

import { getMessaging, getToken, deleteToken, onMessage, isSupported } from "firebase/messaging";
import { app } from "@/lib/firebase";
import { registerPushToken, unregisterPushToken } from "@/lib/API/Notification/Notification";

const STORAGE_KEY = "villa_admin_web_fcm_token";

function getPublicFirebaseConfig() {
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "",
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "",
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "",
  };
}

export function getVapidKey() {
  return process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY || "";
}

export function isWebPushConfigured() {
  const cfg = getPublicFirebaseConfig();
  return Boolean(
    cfg.apiKey &&
      cfg.projectId &&
      cfg.messagingSenderId &&
      cfg.appId &&
      getVapidKey()
  );
}

export function getStoredWebPushToken() {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function getPushPermissionState() {
  if (
    typeof window === "undefined" ||
    !("Notification" in window) ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window)
  ) {
    return "unsupported";
  }
  return Notification.permission;
}

async function getMessagingInstance() {
  if (typeof window === "undefined") return null;
  const supported = await isSupported().catch(() => false);
  if (!supported) return null;
  return getMessaging(app);
}

async function registerServiceWorker() {
  const cfg = getPublicFirebaseConfig();
  const params = new URLSearchParams(cfg);
  const swUrl = `/firebase-messaging-sw.js?${params.toString()}`;
  const registration = await navigator.serviceWorker.register(swUrl, { scope: "/" });
  await navigator.serviceWorker.ready;
  return registration;
}

export async function enableAdminWebPush() {
  if (getPushPermissionState() === "unsupported") {
    return { ok: false, reason: "unsupported", message: "This browser does not support push notifications." };
  }

  if (!isWebPushConfigured()) {
    return {
      ok: false,
      reason: "missing_vapid",
      message: "Browser push is not configured yet (missing NEXT_PUBLIC_FIREBASE_VAPID_KEY).",
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return {
      ok: false,
      reason: permission,
      message: "Notification permission was not granted.",
    };
  }

  const messaging = await getMessagingInstance();
  if (!messaging) {
    return { ok: false, reason: "unsupported", message: "Firebase Messaging is unsupported in this browser." };
  }

  const swReg = await registerServiceWorker();
  const token = await getToken(messaging, {
    vapidKey: getVapidKey(),
    serviceWorkerRegistration: swReg,
  });

  if (!token) {
    return { ok: false, reason: "no_token", message: "Could not obtain a browser push token." };
  }

  const res = await registerPushToken({
    token,
    provider: "fcm",
    platform: "web",
  });

  if (!res?.success) {
    return {
      ok: false,
      reason: "backend_error",
      message: res?.message || "Failed to save browser push subscription.",
    };
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, token);
  } catch {}

  return { ok: true, token };
}

export async function disableAdminWebPush() {
  const token = getStoredWebPushToken();
  if (token) {
    await unregisterPushToken({ token }).catch(() => {});
  }

  try {
    const messaging = await getMessagingInstance();
    if (messaging) {
      await deleteToken(messaging).catch(() => {});
    }
  } catch {}

  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {}

  return { ok: true };
}

export async function subscribeForegroundAdminPush(handler) {
  if (!isWebPushConfigured() || typeof handler !== "function") {
    return () => {};
  }
  const messaging = await getMessagingInstance();
  if (!messaging) return () => {};
  return onMessage(messaging, handler);
}
