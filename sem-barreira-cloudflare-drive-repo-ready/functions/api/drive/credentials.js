import { verifySession } from "../../_lib/auth.js";
import { json, readJson } from "../../_lib/http.js";
import { driveConfig, saveDriveCredentials } from "../../_lib/google.js";

export async function onRequestPost({ request, env }) {
  if (!await verifySession(request, env)) return json({ error: "Sessão expirada." }, 401);
  try {
    const body = await readJson(request);
    await saveDriveCredentials(env, { clientId: body.clientId, clientSecret: body.clientSecret });
    const status = await driveConfig(env);
    return json({
      ok: true,
      configured: status.configured,
      authorized: status.authorized,
      hasClientId: status.hasClientId,
      hasClientSecret: status.hasClientSecret,
      hasRefreshToken: status.hasRefreshToken,
      clientId: status.clientId,
    });
  } catch (error) {
    return json({ error: error.message }, error.status || 500);
  }
}
