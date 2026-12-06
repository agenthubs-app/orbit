#!/usr/bin/env node
// docker logs <web-slot> --since 24h | node scripts/report-rum.mjs --build <sha> --nav navigate --net 4g --since <ISO>
import { createInterface } from "node:readline";

const filters = {};
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 2) {
  const key = args[i]?.slice(2), value = args[i + 1];
  if (!args[i]?.startsWith("--") || !["build", "nav", "net", "since"].includes(key) || !value || filters[key] !== undefined) throw Error("Usage: report-rum.mjs [--build sha-prefix] [--nav navigate|reload|back-forward|prerender|soft] [--net slow-2g|2g|3g|4g] [--since ISO]");
  filters[key] = value;
}
if (filters.build && !/^[a-f0-9]{1,40}$/i.test(filters.build)) throw Error("Invalid build prefix");
if (filters.nav && !["navigate", "reload", "back-forward", "prerender", "soft"].includes(filters.nav)) throw Error("Invalid navigation type");
if (filters.net && !["slow-2g", "2g", "3g", "4g"].includes(filters.net)) throw Error("Invalid network type");
if (filters.since && (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(filters.since) || !Number.isFinite(Date.parse(filters.since)))) throw Error("Invalid ISO timestamp");
const since = filters.since ? Date.parse(filters.since) : null;
const groups = new Map();
for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  const start = line.indexOf("[rum] ");
  if (start < 0) continue;
  try {
    const r = JSON.parse(line.slice(start + 6));
    const { route, metric, device, value } = r;
    if (typeof route !== "string" || !/^\/[\w/\[\]-]*$/.test(route) || !["TTFB", "FCP", "LCP", "INP", "CLS", "route-change", "content-ready"].includes(metric) || !["mobile", "tablet", "desktop"].includes(device) || !Number.isFinite(value) || value < 0 || value > (metric === "CLS" ? 10 : 120000)) continue;
    if (filters.build && (typeof r.build !== "string" || !r.build.toLowerCase().startsWith(filters.build.toLowerCase()))) continue;
    if (filters.nav && r.navType !== filters.nav) continue;
    if (filters.net && r.effectiveType !== filters.net) continue;
    if (since !== null && (!Number.isSafeInteger(r.ts) || r.ts < since)) continue;
    const key = JSON.stringify([route, metric, device]);
    const values = groups.get(key) ?? [];
    values.push(value);
    groups.set(key, values);
  } catch { /* Ignore unrelated, malformed or truncated log lines. */ }
}
console.log("| route | metric | device | p50 | p75 | p95 | count | status |\n| --- | --- | --- | ---: | ---: | ---: | ---: | --- |");
for (const [key, values] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
  values.sort((a, b) => a - b);
  const metric = JSON.parse(key)[1];
  const percentile = p => values[Math.ceil(values.length * p) - 1].toFixed(metric === "CLS" ? 3 : 1);
  console.log(`| ${JSON.parse(key).join(" | ")} | ${percentile(.5)} | ${percentile(.75)} | ${percentile(.95)} | ${values.length} | ${values.length < 30 ? "样本不足" : "—"} |`);
}
