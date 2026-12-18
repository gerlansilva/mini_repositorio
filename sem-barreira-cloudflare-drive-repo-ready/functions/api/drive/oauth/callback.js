import { verifyState } from "../../../_lib/auth.js";
import { json } from "../../../_lib/http.js";
import { driveConfig, saveRefreshToken } from "../../../_lib/google.js";

function backToAdmin(origin, params) {
  const url = new URL("/admin.html", origin);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return Response.redirect(url.toString(), 302);
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const origin = url.origin;

  const oauthError = url.searchParams.get("error");
  if (oauthError) return backToAdmin(origin, { drive: "error", reason: oauthError });

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || !await verifyState(env, state)) {
    return backToAdmin(origin, { drive: "error", reason: "Estado de autorização inválido ou expirado. Tente novamente." });
  }

  const { configured, clientId, clientSecret } = await driveConfig(env);
  if (!configured) return backToAdmin(origin, { drive: "error", reason: "GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET ausentes no Cloudflare." });

  try {
    const body = new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: `${origin}/api/drive/oauth/callback`,
      grant_type: "authorization_code",
    });
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.refresh_token) {
      const reason = data.error_description || data.error || `Google não retornou o refresh token (${res.status}).`;
      return backToAdmin(origin, { drive: "error", reason });
    }
    await saveRefreshToken(env, data.refresh_token);
    return backToAdmin(origin, { drive: "authorized" });
  } catch (error) {
    return backToAdmin(origin, { drive: "error", reason: error.message });
  }
}
