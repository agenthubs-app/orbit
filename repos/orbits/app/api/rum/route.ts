import { rumStore } from "../../rum/rum-store";
import { RUM_ROUTES } from "../../rum/rum-routes";

const routes = new Set<string>(RUM_ROUTES);
const keys = new Set(["metric", "value", "rating", "route", "navType", "device", "effectiveType", "build", "ts"]);
const limits = new Map<string, { start: number; count: number }>();
const empty = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
function valid(value: unknown): value is Record<string, string | number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const r = value as Record<string, unknown>;
  return Object.keys(r).every(k => keys.has(k)) &&
    ["TTFB", "FCP", "LCP", "INP", "CLS", "route-change", "content-ready"].includes(r.metric as string) &&
    typeof r.value === "number" && Number.isFinite(r.value) && r.value >= 0 && r.value <= (r.metric === "CLS" ? 10 : 120000) &&
    (r.metric === "CLS" ? Math.abs(r.value * 1000 - Math.round(r.value * 1000)) < 1e-6 : Math.abs(r.value * 10 - Math.round(r.value * 10)) < 1e-8) &&
    ["good", "needs-improvement", "poor"].includes(r.rating as string) && routes.has(r.route as string) &&
    ["navigate", "reload", "back-forward", "prerender", "soft"].includes(r.navType as string) &&
    ["mobile", "tablet", "desktop"].includes(r.device as string) &&
    (r.effectiveType === undefined || ["slow-2g", "2g", "3g", "4g"].includes(r.effectiveType as string)) &&
    typeof r.build === "string" && /^(dev|[a-f0-9]{7,40}|\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)$/.test(r.build) &&
    typeof r.ts === "number" && Number.isSafeInteger(r.ts) && r.ts >= 0 && r.ts <= 8640000000000000;
}
function reserve(ip: string, count: number): boolean {
  const now = Date.now();
  for (const [key, value] of limits) if (now - value.start >= 60000) limits.delete(key);
  let bucket = limits.get(ip);
  if (!bucket) {
    if (limits.size >= 10000) return false;
    bucket = { start: now, count: 0 };
    limits.set(ip, bucket);
  }
  if (bucket.count + count > 60) return false;
  bucket.count += count;
  return true;
}
export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    const site = request.headers.get("sec-fetch-site");
    // Next may reconstruct request.url with its internal listen hostname.
    // Host is the browser-facing authority; Caddy overwrites forwarded proto.
    const url = new URL(request.url);
    const protocol = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || url.protocol.slice(0, -1);
    const expectedOrigin = `${protocol}://${request.headers.get("host") || url.host}`;
    if (!["http", "https"].includes(protocol) || origin !== expectedOrigin || (site && site !== "same-origin" && site !== "same-site")) return empty();
    if (Number(request.headers.get("content-length")) > 8192) return empty();
    // Only the process-local limiter sees IPs; never serialize or persist them.
    const ip = (request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown").slice(0, 128);
    if (!reserve(ip, 1) || !request.body) return empty();
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8192) { await reader.cancel(); return empty(); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const records: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!Array.isArray(records) || !records.length || records.length > 20 || !records.every(valid)) return empty();
    if (records.length > 1 && !reserve(ip, records.length - 1)) return empty();
    for (const record of records) console.log(`[rum] ${JSON.stringify(record)}`);
    void rumStore.write(records).catch(() => {});
  } catch { /* Telemetry must never break navigation or emit rejected payloads. */ }
  return empty();
}
