// Contraseña de la entrada de administrador. Sin dependencias y con Web Crypto, para que funcione
// también donde el middleware importa auth (edge).
//
// ADMIN_PASSWORD_HASH tiene el formato  pbkdf2-sha256$<iteraciones>$<sal base64>$<hash base64>
// y se genera con:  node scripts/admin-password.mjs   (pide la contraseña sin mostrarla).
// Si falta o está mal formada, la entrada de admin queda apagada.

const enc = new TextEncoder();

function fromB64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function pbkdf2(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number, bytes: number) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, bytes * 8);
  return new Uint8Array(bits);
}

function sameBytes(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export function adminPasswordConfigured() {
  return /^pbkdf2-sha256\$\d+\$[^$]+\$[^$]+$/.test(process.env.ADMIN_PASSWORD_HASH ?? "");
}

export async function checkAdminPassword(password: string): Promise<boolean> {
  const stored = process.env.ADMIN_PASSWORD_HASH ?? "";
  const [scheme, iter, saltB64, hashB64] = stored.split("$");
  const iterations = Number(iter);
  if (scheme !== "pbkdf2-sha256" || !Number.isInteger(iterations) || iterations < 100_000 || !saltB64 || !hashB64) return false;
  if (!password || password.length > 256) return false;
  const expected = fromB64(hashB64);
  const actual = await pbkdf2(password, fromB64(saltB64), iterations, expected.length);
  return sameBytes(actual, expected);
}
