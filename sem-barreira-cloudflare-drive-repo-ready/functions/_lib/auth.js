const enc = new TextEncoder();

function toBase64Url(bytes) {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}

function fromBase64Url(value) {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(normalized);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

function cookieValue(request, name) {
  const raw = request.headers.get("cookie") || "";
  for (const part of raw.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return "";
}

async function createSignedPayload(env, payload, seconds) {
  if (!env.SESSION_SECRET) throw new Error("SESSION_SECRET não configurado.");
  const body = toBase64Url(enc.encode(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + seconds })));
  const sig = toBase64Url(await hmac(env.SESSION_SECRET, body));
  return `${body}.${sig}`;
}

async function verifySignedPayload(env, token) {
  if (!env.SESSION_SECRET || !token || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  try {
    const expected = await hmac(env.SESSION_SECRET, body);
    const received = fromBase64Url(sig);
    if (received.byteLength !== expected.byteLength) return null;
    let diff = 0;
    for (let i = 0; i < received.byteLength; i++) diff |= received[i] ^ expected[i];
    if (diff !== 0) return null;
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(body)));
    return Number(payload.exp || 0) > Math.floor(Date.now() / 1000) ? payload : null;
  } catch { return null; }
}

export async function createSession(env, seconds = 8 * 60 * 60) {
  return createSignedPayload(env, {}, seconds);
}

export async function verifySession(request, env) {
  const token = cookieValue(request, "sb_session");
  return Boolean(await verifySignedPayload(env, token));
}

export async function createState(env, seconds = 15 * 60) {
  return createSignedPayload(env, { nonce: crypto.randomUUID(), kind: "google-oauth" }, seconds);
}

export async function verifyState(env, token) {
  const payload = await verifySignedPayload(env, token);
  return payload?.kind === "google-oauth";
}

export function sessionCookie(value, maxAge = 8 * 60 * 60) {
  return `sb_session=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

export function clearSessionCookie() {
  return "sb_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0";
}
