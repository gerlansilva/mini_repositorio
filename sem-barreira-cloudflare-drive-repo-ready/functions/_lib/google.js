const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REFRESH_TOKEN_KEY = "secret:google-refresh-token";
const CLIENT_ID_KEY = "secret:google-client-id";
const CLIENT_SECRET_KEY = "secret:google-client-secret";

let cachedToken = { value: "", expiresAt: 0, fingerprint: "" };

export async function getRefreshToken(env) {
  if (env.GOOGLE_REFRESH_TOKEN) return env.GOOGLE_REFRESH_TOKEN;
  if (!env.STATS) return "";
  return String(await env.STATS.get(REFRESH_TOKEN_KEY) || "");
}

export async function saveRefreshToken(env, token) {
  if (!env.STATS) throw new Error("KV não configurado no Cloudflare (binding STATS).");
  await env.STATS.put(REFRESH_TOKEN_KEY, token);
  cachedToken = { value: "", expiresAt: 0, fingerprint: "" };
}

export async function driveConfig(env) {
  const envClientId = env.GOOGLE_CLIENT_ID || "";
  const envClientSecret = env.GOOGLE_CLIENT_SECRET || "";
  let storedClientId = envClientId;
  let storedClientSecret = envClientSecret;
  if (env.STATS && (!envClientId || !envClientSecret)) {
    const [storedId, storedSecret] = await Promise.all([
      envClientId ? envClientId : env.STATS.get(CLIENT_ID_KEY),
      envClientSecret ? envClientSecret : env.STATS.get(CLIENT_SECRET_KEY),
    ]);
    storedClientId = envClientId || String(storedId || "");
    storedClientSecret = envClientSecret || String(storedSecret || "");
  }
  const clientId = envClientId || storedClientId;
  const clientSecret = envClientSecret || storedClientSecret;
  const refreshToken = await getRefreshToken(env);
  return {
    configured: Boolean(clientId && clientSecret),
    authorized: Boolean(clientId && clientSecret && refreshToken),
    hasClientId: Boolean(clientId),
    hasClientSecret: Boolean(clientSecret),
    hasRefreshToken: Boolean(refreshToken),
    clientId,
    clientSecret,
    refreshToken,
  };
}

export async function saveDriveCredentials(env, { clientId = "", clientSecret = "" } = {}) {
  const id = String(clientId || "").trim();
  const secret = String(clientSecret || "").trim();
  if (!id || !secret) {
    const error = new Error("Informe o Client ID e o Client Secret.");
    error.status = 400;
    throw error;
  }
  if (!/\.apps\.googleusercontent\.com$/i.test(id)) {
    const error = new Error("O Client ID deve terminar em .apps.googleusercontent.com.");
    error.status = 400;
    throw error;
  }
  if (/\.apps\.googleusercontent\.com$/i.test(secret)) {
    const error = new Error("Esse valor parece ser o Client ID. O Client Secret é o outro valor, que começa com GOCSPX-.");
    error.status = 400;
    throw error;
  }
  if (!env.STATS) {
    const error = new Error("KV não configurado no Cloudflare (binding STATS).");
    error.status = 503;
    throw error;
  }
  await Promise.all([
    env.STATS.put(CLIENT_ID_KEY, id),
    env.STATS.put(CLIENT_SECRET_KEY, secret),
  ]);
  cachedToken = { value: "", expiresAt: 0, fingerprint: "" };
  return { configured: true };
}

export async function getAccessTokenInfo(env) {
  const { configured, authorized, hasClientId, hasClientSecret, clientId, clientSecret, refreshToken } = await driveConfig(env);
  if (!configured) {
    const missing = [!hasClientId && "GOOGLE_CLIENT_ID", !hasClientSecret && "GOOGLE_CLIENT_SECRET"].filter(Boolean).join(" e ");
    throw new Error(`Google Drive sem configuração: falta ${missing}. Entre no painel e salve o Client ID e o Client Secret na configuração do Drive.`);
  }
  if (!authorized) {
    throw new Error("Google Drive ainda não autorizado: entre no painel e clique em “Autorizar Google” uma vez.");
  }

  const fingerprint = `${clientId}:${refreshToken}`;
  if (cachedToken.value && cachedToken.fingerprint === fingerprint && cachedToken.expiresAt > Date.now() + 60_000) {
    return {
      accessToken: cachedToken.value,
      expiresIn: Math.max(60, Math.floor((cachedToken.expiresAt - Date.now()) / 1000)),
    };
  }

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    let message = data.error_description || data.error || `Google recusou a renovação (${res.status}).`;
    if (data.error === "invalid_grant") {
      message = "A autorização do Google expirou ou foi revogada. Entre no painel e clique em “Autorizar Google” novamente. Se o app OAuth estiver em modo Teste, publique-o como “Em produção” para a autorização não expirar em 7 dias.";
    }
    const error = new Error(message);
    error.status = 502;
    error.code = data.error || "token_error";
    throw error;
  }

  const expiresIn = Number(data.expires_in || 3600);
  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + expiresIn * 1000,
    fingerprint,
  };
  return { accessToken: cachedToken.value, expiresIn };
}

export async function getAccessToken(env) {
  return (await getAccessTokenInfo(env)).accessToken;
}
