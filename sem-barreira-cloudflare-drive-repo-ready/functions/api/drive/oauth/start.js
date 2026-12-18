import { createState, verifySession } from "../../../_lib/auth.js";
import { json } from "../../../_lib/http.js";
import { driveConfig } from "../../../_lib/google.js";

export async function onRequestGet({ request, env }) {
  if (!await verifySession(request, env)) return json({ error: "Sessão expirada." }, 401);
  const { configured, clientId } = await driveConfig(env);
  if (!configured) {
    return json({ error: "Configure GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET nas variáveis do Cloudflare antes de autorizar." }, 500);
  }

  const origin = new URL(request.url).origin;
  const state = await createState(env, 900);
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${origin}/api/drive/oauth/callback`,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/drive",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return Response.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`, 302);
}
