import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { OrbitAppearanceBootstrap } from "../../app/(app)/app/orbit-appearance-bootstrap";
import { OrbitAppearanceSync } from "../../app/(app)/app/orbit-appearance-sync";
import type { AccountAppearancePreferenceService } from "../../features/account-appearance/contract";

const projectRoot = join(fileURLToPath(import.meta.url), "../../..");

test("the root layout renders data-accent / data-bg on <html> from the orbit-appearance cookie", () => {
  const layout = readFileSync(join(projectRoot, "app/layout.tsx"), "utf8");
  assert.match(layout, /cookieStore\.get\(ACCOUNT_APPEARANCE_COOKIE\)/);
  assert.match(layout, /accountAppearanceHtmlAttributes\(parseAccountAppearanceCookie\(appearanceCookie\)\)/);
  assert.match(layout, /<html lang=\{htmlLang\} \{\.\.\.appearanceAttributes\} suppressHydrationWarning>/);
});

test("the app layout mounts the new-device bootstrap with the cookie and sign-in state", () => {
  const layout = readFileSync(join(projectRoot, "app/(app)/app/layout.tsx"), "utf8");
  assert.match(layout, /<OrbitAppearanceBootstrap\s+cookieValue=\{cookieStore\.get\(ACCOUNT_APPEARANCE_COOKIE\)\?\.value\}\s+signedIn=\{Boolean\(session\?\.user\)\}/);
});

function countingService(accent: "teal" | "indigo") {
  const calls: string[] = [];
  const service: AccountAppearancePreferenceService = {
    async read({ actorId }) {
      calls.push(actorId);
      return { success: true, data: { accent, background: "neutral", updatedAt: null } };
    },
    async save() { throw new Error("unused"); },
  };
  return { calls, service };
}

test("the bootstrap reads the account record only when signed in and the cookie is missing or invalid", async () => {
  const { calls, service } = countingService("teal");
  const deps = { createService: () => service, resolveActor: async () => ({ id: "actor:boot" }) };
  assert.equal(await OrbitAppearanceBootstrap({ ...deps, cookieValue: "coral.accent", signedIn: true }), null);
  assert.equal(await OrbitAppearanceBootstrap({ ...deps, cookieValue: undefined, signedIn: false }), null);
  assert.equal(calls.length, 0);

  const element = await OrbitAppearanceBootstrap({ ...deps, cookieValue: "garbage", signedIn: true });
  assert.deepEqual(calls, ["actor:boot"]);
  assert.ok(element && typeof element === "object" && "type" in element);
  assert.equal(element.type, OrbitAppearanceSync);
  assert.deepEqual((element.props as { appearance: unknown }).appearance, { accent: "teal", background: "neutral" });

  assert.equal(await OrbitAppearanceBootstrap({ createService: () => null, resolveActor: deps.resolveActor, cookieValue: undefined, signedIn: true }), null);
  assert.equal(await OrbitAppearanceBootstrap({ ...deps, resolveActor: async () => { throw new Error("db down"); }, cookieValue: undefined, signedIn: true }), null);
});
