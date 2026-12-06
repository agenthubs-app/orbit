import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { normalizeRumRoute, RUM_ROUTES } from "../../app/rum/rum-routes";

test("route normalization removes ids, slugs, queries and hashes and prioritizes static pages", () => {
  for (const [path, expected] of [
    ["/app/contacts/person@example.test?name=secret#private", "/app/contacts/[id]"],
    ["/e/private-slug?token=secret", "/e/[slug]"], ["/i/secret-code", "/i/[code]"],
    ["/app/plans/private/types/secret", "/app/plans/[planId]/types/[itemId]"],
    ["/app/contacts/new", "/app/contacts/new"], ["/app/contacts/new/scan/secret", "/app/contacts/new/scan/[batchId]"],
    ["/app/arbitrary/private", null], ["/unknown-secret", null], ["/", "/"],
  ]) assert.equal(normalizeRumRoute(path), expected, path);
});
test("the privacy allowlist covers actual page patterns and contains no invented route", () => {
  function pages(dir: string): string[] { return readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? pages(join(dir, e.name)) : /^page\.(tsx|ts)$/.test(e.name) ? [join(dir, e.name)] : []); }
  const actual = pages("app").map(p => "/" + p.split("/").slice(1, -1).filter(s => !s.startsWith("(")).join("/")).filter(p => !p.includes("..."));
  assert.deepEqual([...RUM_ROUTES].sort(), actual.sort());
  assert.ok(readFileSync("app/rum/rum-reporter.tsx").byteLength < 2048);
});
