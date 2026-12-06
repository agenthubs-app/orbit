#!/usr/bin/env node
// Usage: ssh <host> docker logs web-blue --since 24h | node scripts/report-rum.mjs
import { createInterface } from "node:readline";

const groups = new Map();
for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  const start = line.indexOf("[rum] ");
  if (start < 0) continue;
  try {
    const { route, metric, device, value } = JSON.parse(line.slice(start + 6));
    if (typeof route !== "string" || !/^\/[\w/\[\]-]*$/.test(route) || !["TTFB", "FCP", "LCP", "INP", "CLS", "route-change"].includes(metric) || !["mobile", "tablet", "desktop"].includes(device) || !Number.isFinite(value) || value < 0 || value > (metric === "CLS" ? 10 : 120000)) continue;
    const key = JSON.stringify([route, metric, device]);
    const values = groups.get(key) ?? [];
    values.push(value);
    groups.set(key, values);
  } catch { /* Ignore unrelated, malformed or truncated log lines. */ }
}
console.log("| route | metric | device | p50 | p75 | p95 | count |\n| --- | --- | --- | ---: | ---: | ---: | ---: |");
for (const [key, values] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
  values.sort((a, b) => a - b);
  const percentile = p => values[Math.ceil(values.length * p) - 1].toFixed(1);
  console.log(`| ${JSON.parse(key).join(" | ")} | ${percentile(.5)} | ${percentile(.75)} | ${percentile(.95)} | ${values.length} |`);
}
