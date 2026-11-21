/**
 * Global dynamic Base URL and Socket URL resolution for Admin Console
 */
export const getBaseUrl = () => {
  // If in browser and running on remote domain (not local), always use production API
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    const isLocal =
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.startsWith("192.168.") ||
      host.endsWith(".local");

    if (!isLocal) {
      return (
        process.env.NEXT_PUBLIC_PRODUCTION_URL ||
        process.env.NEXT_PUBLIC_BASE_URL ||
        "https://api.thevillacamp.in/api/v1"
      );
    }
  }

  // Node.js environment
  if (process.env.NODE_ENV === "production") {
    return (
      process.env.NEXT_PUBLIC_PRODUCTION_URL ||
      process.env.NEXT_PUBLIC_BASE_URL ||
      "https://api.thevillacamp.in/api/v1"
    );
  }

  return (
    process.env.NEXT_PUBLIC_BASE_URL ||
    "http://localhost:8086/api/v1"
  );
};

export const getSocketUrl = () => {
  if (process.env.NEXT_PUBLIC_SOCKET_URL && !process.env.NEXT_PUBLIC_SOCKET_URL.includes("localhost")) {
    return process.env.NEXT_PUBLIC_SOCKET_URL;
  }
  const base = getBaseUrl();
  return base.replace(/\/api\/v1\/?$/, "");
};

export const BaseUrl = getBaseUrl();
export const SocketUrl = getSocketUrl();
