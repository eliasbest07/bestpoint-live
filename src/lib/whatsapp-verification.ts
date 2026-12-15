type JsonRecord = Record<string, unknown>;

export type WhatsAppVerificationResult = {
  ok: boolean;
  verificationId?: string;
  message?: string;
  name?: string;
  email?: string;
};

export function normalizeWhatsAppNumber(value: unknown) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) return "";
  return hasPlus ? `+${digits}` : digits;
}

function asJsonRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function boolFromResponse(data: JsonRecord) {
  return data.ok === true || data.success === true || data.verified === true || data.status === "ok" || data.status === "verified";
}

function stringFromResponse(data: JsonRecord, key: string) {
  const value = data[key];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

async function postVerification(url: string, payload: JsonRecord): Promise<WhatsAppVerificationResult> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (process.env.WHATSAPP_VERIFICATION_API_KEY) {
    headers.Authorization = `Bearer ${process.env.WHATSAPP_VERIFICATION_API_KEY}`;
  }

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  const contentType = response.headers.get("content-type") ?? "";
  const data = contentType.includes("application/json") ? asJsonRecord(await response.json()) : {};

  return {
    ok: response.ok && boolFromResponse(data),
    verificationId: stringFromResponse(data, "verificationId") ?? stringFromResponse(data, "id"),
    message: stringFromResponse(data, "message") ?? stringFromResponse(data, "error"),
    name: stringFromResponse(data, "name"),
    email: stringFromResponse(data, "email"),
  };
}

export async function startWhatsAppVerification(whatsappNumber: string) {
  const url = process.env.WHATSAPP_VERIFICATION_START_URL;
  if (!url) throw new Error("WHATSAPP_VERIFICATION_START_URL is not configured");
  return postVerification(url, { whatsappNumber });
}

export async function checkWhatsAppVerification(params: {
  whatsappNumber: string;
  code: string;
  verificationId?: string;
}) {
  const url = process.env.WHATSAPP_VERIFICATION_CHECK_URL;
  if (!url) throw new Error("WHATSAPP_VERIFICATION_CHECK_URL is not configured");
  return postVerification(url, params);
}
