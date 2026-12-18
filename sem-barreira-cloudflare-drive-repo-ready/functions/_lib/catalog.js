const CATALOG_KEY = "catalog:v2";

function normalizeCatalog(parsed) {
  const catalog = Array.isArray(parsed) ? { version: 2, updatedAt: null, items: parsed } : (parsed || {});
  if (!Array.isArray(catalog.items)) catalog.items = [];
  if (!catalog.version) catalog.version = 2;
  if (!("updatedAt" in catalog)) catalog.updatedAt = null;
  return catalog;
}

async function readStaticCatalog(request, env) {
  const target = new URL("/data/catalogo.json", request.url).toString();
  let res;
  if (env.ASSETS && typeof env.ASSETS.fetch === "function") {
    res = await env.ASSETS.fetch(new Request(target));
  } else {
    res = await fetch(target, { cf: { cacheTtl: 0 } });
  }
  if (!res.ok) throw new Error(`Catálogo estático indisponível (${res.status}).`);
  return normalizeCatalog(await res.json());
}

export async function readCatalog(request, env, { seed = false } = {}) {
  const kv = env.STATS;
  if (!kv) {
    if (seed) return { catalog: await readStaticCatalog(request, env), storage: "static" };
    const error = new Error("KV não configurado no Cloudflare (binding STATS).");
    error.status = 503;
    throw error;
  }

  const stored = await kv.get(CATALOG_KEY, "json");
  if (stored) return { catalog: normalizeCatalog(stored), storage: "kv" };

  const fallback = await readStaticCatalog(request, env);
  if (seed) await kv.put(CATALOG_KEY, JSON.stringify(fallback));
  return { catalog: fallback, storage: "static", empty: true };
}

export async function writeCatalog(env, catalog) {
  const kv = env.STATS;
  if (!kv) {
    const error = new Error("KV não configurado no Cloudflare (binding STATS).");
    error.status = 503;
    throw error;
  }
  catalog.version = 2;
  catalog.updatedAt = new Date().toISOString();
  await kv.put(CATALOG_KEY, JSON.stringify(catalog));
  return catalog;
}
