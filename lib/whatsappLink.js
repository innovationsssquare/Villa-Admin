/**
 * Normalizes an Indian or international phone string to digits-only format (10–15 digits)
 * suitable for Meta WhatsApp Cloud API (`waId`).
 */
export function normalizeWhatsAppDigits(rawPhone) {
  if (!rawPhone) return null;
  let digits = String(rawPhone).replace(/\D/g, "");
  if (digits.length === 10) {
    digits = `91${digits}`;
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = `91${digits.slice(1)}`;
  }
  if (digits.length < 10 || digits.length > 15) return null;
  return digits;
}

/**
 * Builds an internal Villa-admin WhatsApp Inbox URL that opens (or creates)
 * the conversation thread directly inside `/whatsapp` instead of leaving the app for `wa.me`.
 */
export function buildWhatsAppInboxHref({ phone, name = "", draft = "" } = {}) {
  const digits = normalizeWhatsAppDigits(phone);
  if (!digits) return null;

  const params = new URLSearchParams();
  params.set("phone", digits);
  const cleanName = String(name || "").trim();
  if (cleanName) params.set("name", cleanName.slice(0, 120));
  const cleanDraft = String(draft || "").trim();
  if (cleanDraft) params.set("draft", cleanDraft.slice(0, 1000));

  return `/whatsapp?${params.toString()}`;
}
