import { verifySession } from "../../_lib/auth.js";
import { json } from "../../_lib/http.js";
import { getAccessTokenInfo } from "../../_lib/google.js";

export async function onRequestPost({ request, env }) {
  if (!await verifySession(request, env)) return json({ error: "Sessão expirada." }, 401);
  try {
    return json(await getAccessTokenInfo(env));
  } catch (error) {
    return json({ error: error.message, code: error.code || "" }, error.status || 500);
  }
}
