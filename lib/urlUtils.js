/**
 * URL, CSV cell, and CSS token sanitization helpers for the Admin Console.
 */

export function sanitizeExternalHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const candidate =
    trimmed.startsWith("http://") || trimmed.startsWith("https://")
      ? trimmed
      : trimmed.startsWith("www.")
      ? `https://${trimmed}`
      : trimmed;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeSafeInternalPath(rawPath) {
  if (!rawPath || typeof rawPath !== "string") return null;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return null;
  }
  return trimmed;
}

export function getSafeDocumentUrl(filename) {
  if (!filename || typeof filename !== "string") return null;
  const trimmed = filename.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return sanitizeExternalHttpUrl(trimmed);
  }

  // Reject explicit URI schemes like javascript:, data:, vbscript:, file:, etc.
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return null;
  }

  const normalized = trimmed.replace(/^\/+/, "");
  if (!normalized || normalized.includes("..") || normalized.startsWith("//")) {
    return null;
  }
  return `/${normalized}`;
}

export function escapeCsvCell(value) {
  const raw = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function sanitizeCssIdentifier(value, fallback = "chart") {
  const cleaned = String(value || "").replace(/[^a-zA-Z0-9_-]/g, "");
  return cleaned || fallback;
}

export function sanitizeCssColor(value) {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || /[{}<>;"'\\]|url\s*\(|expression\s*\(/i.test(trimmed)) {
    return null;
  }
  const allowedPattern =
    /^(#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color-mix)\((?:[^();{}<>]|var\(--[a-zA-Z0-9_-]+\))+\)|var\(--[a-zA-Z0-9_-]+\)|[a-zA-Z]{2,32})$/;
  return allowedPattern.test(trimmed) ? trimmed : null;
}
