import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { transformSync } from "esbuild";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";

test("RUM bypasses the entire auth wrapper; adjacent/private APIs still use the proxy", () => {
  const module = { exports: {} as { config: { matcher: string[] } } };
  new Function("require", "module", "exports", transformSync(readFileSync("proxy.ts", "utf8"), { loader: "ts", format: "cjs" }).code)(() => ({ auth: (callback: unknown) => callback }), module, module.exports);
  for (const url of ["/api/rum", "/api/rum?x=1"]) assert.equal(unstable_doesMiddlewareMatch({ config: module.exports.config, url }), false, url);
  for (const url of ["/api/rum/extra", "/api/rum-private", "/api/tasks", "/app/home"]) assert.equal(unstable_doesMiddlewareMatch({ config: module.exports.config, url }), true, url);
});
