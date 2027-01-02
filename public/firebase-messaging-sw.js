importScripts("https://www.gstatic.com/firebasejs/11.9.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/11.9.1/firebase-messaging-compat.js");

function getFirebaseConfigFromUrl() {
  try {
    const params = new URL(self.location.href).searchParams;
    const config = {
      apiKey: params.get("apiKey") || "",
      authDomain: params.get("authDomain") || "",
      projectId: params.get("projectId") || "",
      storageBucket: params.get("storageBucket") || "",
      messagingSenderId: params.get("messagingSenderId") || "",
      appId: params.get("appId") || "",
    };
    if (!config.apiKey || !config.projectId || !config.messagingSenderId || !config.appId) {
      return null;
    }
    return config;
  } catch {
    return null;
  }
}

function sanitizeTargetUrl(rawUrl) {
  if (typeof rawUrl !== "string") return "/";
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return new URL(trimmed, self.location.origin).toString();
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.origin === self.location.origin) {
      return parsed.toString();
    }
  } catch {}
  return new URL("/", self.location.origin).toString();
}

const firebaseConfig = getFirebaseConfigFromUrl();

if (firebaseConfig) {
  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }

  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    const title = payload?.notification?.title || payload?.data?.title || "Villa Admin Alert";
    const body = payload?.notification?.body || payload?.data?.body || "";
    const targetUrl = sanitizeTargetUrl(payload?.fcmOptions?.link || payload?.data?.url || "/");

    self.registration.showNotification(title, {
      body,
      icon: "/icon.png",
      badge: "/icon.png",
      tag: payload?.data?.notificationId || payload?.data?.type || "villa-admin-alert",
      data: { url: targetUrl },
    });
  });
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = sanitizeTargetUrl(event.notification?.data?.url || "/");

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          client.navigate(targetUrl).catch(() => {});
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
      return null;
    })
  );
});
