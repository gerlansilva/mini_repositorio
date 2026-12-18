import { verifySession } from "../../_lib/auth.js";
import { json } from "../../_lib/http.js";
import { driveConfig } from "../../_lib/google.js";

export async function onRequestGet({ request, env }) {
  if (!await verifySession(request, env)) return json({ error: "Sessão expirada." }, 401);
  try {
    const { configured, authorized, hasClientId, hasClientSecret, hasRefreshToken, clientId } = await driveConfig(env);
    return json({
      configured,
      authorized,
      hasClientId,
      hasClientSecret,
      hasRefreshToken,
      clientId,
    });
  } catch (error) {
    return json({ error: error.message }, 500);
  }
}
