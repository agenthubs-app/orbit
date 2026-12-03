import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import test from "node:test";
import { build } from "esbuild";
import { nsEnabledPages } from "../../app/(app)/app/orbit-ns/ns-routes";

const require = createRequire(import.meta.url);
const state = globalThis as typeof globalThis & { __n4bEnabled: boolean; __n4bFixture: boolean; __n4bFixtureLoads: number };

test("N4b route composition preserves legacy, lazy fixture and enabled live branches and are live-ready since 12-02", async () => {
  const dir = await mkdtemp(join(tmpdir(), "orbit-n4b-route-"));
  try {
    for (const [path, live, fixture, legacy] of [
      ["exports", "NsExportsLive", "NsExportsScreen", "ExportsPage"],
      ["meeting/[id]", "NsMeetingLive", "NsMeetingScreen", null],
    ] as const) {
      const output = join(dir, path.startsWith("exports") ? "exports.cjs" : "meeting.cjs");
      await build({ entryPoints: [`app/(app)/app/settings/${path}/page.tsx`], outfile: output, bundle: true, platform: "node", format: "cjs", jsx: "automatic", logLevel: "silent", plugins: [{ name: "route-boundaries", setup(b) {
        b.onResolve({ filter: /^react(?:\/.*)?$/ }, args => ({ path: require.resolve(args.path), external: true }));
        b.onResolve({ filter: /(?:ns-routes|NsExportsLive|NsExportsScreen|NsMeetingLive|NsMeetingScreen|ExportsPage|settings-misc|settings-meeting)$|^next\/navigation$/ }, args => ({ path: args.path, namespace: "route-stub" }));
        b.onLoad({ filter: /.*/, namespace: "route-stub" }, args => {
          const name = args.path.split("/").at(-1)!;
          const contents = name === "ns-routes" ? `export const nsEnabledPages=()=>globalThis.__n4bEnabled?['settingsExports','settingsMeeting']:[];export const nsDesignFixtureOn=()=>globalThis.__n4bFixture;`
            : name === "settings-misc" || name === "settings-meeting" ? `globalThis.__n4bFixtureLoads++;export const nsSettingsExportsFixture={};export const nsSettingsMeetingFixture={};`
            : args.path === "next/navigation" ? `export const redirect=url=>{throw new Error('redirect:'+url)};`
            : `export const ${name}=()=>null;`;
          return { contents, loader: "js" };
        });
      } }] });
      const page = require(output).default;
      const props = { params: Promise.resolve({ id: "appointment:real/a" }), searchParams: Promise.resolve({ nsfx: "cancel" }) };
      state.__n4bEnabled = false; state.__n4bFixture = false; state.__n4bFixtureLoads = 0;
      if (legacy) assert.equal((await page(props)).type.name, legacy);
      else {
        await assert.rejects(() => page(props), /redirect:\/app\/tasks\?tab=calendar/);
        await assert.rejects(() => page({ ...props, searchParams: Promise.resolve({ contactId: "contact:a/b" }) }), /redirect:\/app\/contacts\/contact%3Aa%2Fb\?appointmentId=appointment%3Areal%2Fa/);
      }
      state.__n4bEnabled = true;
      const real = await page(props);
      assert.equal(real.type.name, live); assert.equal(state.__n4bFixtureLoads, 0);
      if (!legacy) { assert.equal(real.props.appointmentId, "appointment:real/a"); assert.equal(real.key, "appointment:real/a"); }
      state.__n4bFixture = true;
      const design = await page(props);
      assert.equal(design.type.name, fixture); assert.equal(state.__n4bFixtureLoads, 1);
      assert.equal(design.props.initialState, legacy ? "sel" : "cancel");
    }
    const enabled = nsEnabledPages({ NODE_ENV: "production", ORBIT_NS: "all", ORBIT_REDESIGN_MOCK: "all" });
    assert.equal(enabled.includes("settingsExports"), true);
    assert.equal(enabled.includes("settingsMeeting"), true);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
