// Worker entry (wrangler.jsonc "main"): the OpenNext worker, plus one header.
//
// Next sends ISR pages and their client-navigation data (RSC, text/x-component)
// as `s-maxage=…, stale-while-revalidate=2592000` with no max-age and no
// ETag/Last-Modified. A browser reads that as "stale at once, but usable for
// 30 days while it refetches", so Chrome kept answering prefetches and page
// loads from its own copy made by an older deploy. That copy names old page
// chunks, the browser still holds them (chunks are cached for a year), and old
// chunk code running beside the new build's shared code crashed with
// "Cannot read properties of undefined (reading 'EXCELLENT')" on /portfolio,
// /lists, /buy-list and /dsestockranking (15–18 Dec 2026, 8 readers).
//
// Browsers now get `private, no-cache` on pages and page data: they ask the
// server every time. The page cache itself (R2 + regional Cache API, inside the
// OpenNext handler) is untouched, and Cloudflare's CDN never cached these.
// Hashed /_next/static files keep their year-long immutable cache.
//
// Excluded from tsc (tsconfig.json): `.open-next/` exists only after
// `opennextjs-cloudflare build`; wrangler bundles this file.
import worker from "./.open-next/worker.js";

export { DOQueueHandler } from "./.open-next/worker.js";

const PAGE_TYPES = /^(text\/html|text\/x-component)\b/i;

export default {
  async fetch(request: Request, env: unknown, ctx: unknown): Promise<Response> {
    const response: Response = await worker.fetch(request, env, ctx);
    if (!PAGE_TYPES.test(response.headers.get("content-type") || "")) return response;
    const fresh = new Response(response.body, response);
    fresh.headers.set("Cache-Control", "private, no-cache");
    return fresh;
  },
};
