import { readCatalog } from "../_lib/catalog.js";
import { json } from "../_lib/http.js";

export async function onRequestGet({ request, env }) {
  try {
    const { catalog } = await readCatalog(request, env);
    return json(catalog, 200, { "cache-control": "no-store" });
  } catch (error) {
    const status = error.status || 500;
    return json({ error: error.message }, status);
  }
}
