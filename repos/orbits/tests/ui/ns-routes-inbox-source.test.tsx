import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { build } from "esbuild";
import { nsEnabledPages, nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";
import { bundle, errorsOf, launch, open } from "./support/orbit-2026-harness";
import { SHELL_STUBS } from "./support/orbit-2026-shell-harness";

const path = "/app/inbox/sources/inbox%3An1";
const fixtureEnv = { NODE_ENV: "test", ORBIT_NS: "all", ORBIT_REDESIGN_MOCK: "all" };

test("inboxSource requires its own non-production fixture and switch; production stays legacy", () => {
  assert.ok(nsEnabledPages(fixtureEnv).includes("inboxSource"));
  assert.ok(nsEnabledPages({ NODE_ENV: "development", ORBIT_NS: "inboxSource", ORBIT_REDESIGN_MOCK: "ns-inboxSource" }).includes("inboxSource"));
  for (const env of [
    { NODE_ENV: "production", ORBIT_NS: "all", ORBIT_REDESIGN_MOCK: "all" },
    { NODE_ENV: "test", ORBIT_NS: "all" },
    { NODE_ENV: "test", ORBIT_NS: "inbox", ORBIT_REDESIGN_MOCK: "all" },
    { NODE_ENV: "test", ORBIT_NS: "all", ORBIT_REDESIGN_MOCK: "ns-inbox" },
    { NODE_ENV: "test", ORBIT_REDESIGN_MOCK: "all" },
  ]) assert.ok(!nsEnabledPages(env).includes("inboxSource"), JSON.stringify(env));
});

test("source shell claims only one canonical segment and preserves inbox compose fallback", () => {
  const enabled = nsEnabledPages(fixtureEnv);
  assert.equal(nsPageFor(path, enabled), "inboxSource");
  assert.equal(nsPageFor(path + "/", enabled), "inboxSource");
  assert.equal(nsPageFor(path, ["inbox"]), null);
  for (const other of ["/app/inbox", "/app/inbox/sources", "/app/inbox/sources/", path + "/extra", "/app/inbox/other/n1"]) {
    assert.equal(nsPageFor(other, ["inboxSource"]), null, other);
  }
  assert.equal(nsPageFor("/app/inbox", enabled), "inbox");
  assert.equal(nsPageFor("/app/inbox", enabled, new URLSearchParams("compose=1")), null);
});

// Actual server entry/parser/switch; only auth, navigation and presenters are stand-ins.
async function sourceRoute() {
  const mocks: Record<string, string> = {
    "next/navigation": `export const notFound=()=>{throw Error('NOT_FOUND')};export const redirect=href=>{throw Error(href)};`,
    "../../../../../../auth": `export const auth=async()=>globalThis.sourceRouteSignedIn?{user:{id:'actor'}}:null;`,
    "../../notification-source-page": `export function NotificationSourcePage(){};`,
    "../../../orbit-ns/inbox/NsInboxSourceScreen": `export function NsInboxSourceScreen(){};`,
  };
  const result = await build({
    entryPoints: ["app/(app)/app/inbox/sources/[id]/page.tsx"], bundle: true, write: false,
    platform: "node", format: "cjs", jsx: "automatic", packages: "external",
    plugins: [{ name: "source-route-boundaries", setup(b) {
      b.onResolve({ filter: /.*/ }, a => mocks[a.path] ? { path: a.path, namespace: "boundary" } : undefined);
      b.onLoad({ filter: /.*/, namespace: "boundary" }, a => ({ contents: mocks[a.path]!, loader: "js" }));
    } }],
  });
  const module = { exports: {} as { default: (args: { params: Promise<{ id: string }> }) => Promise<{ type: { name: string }; props: { notificationId: string } }> } };
  new Function("require", "module", "exports", result.outputFiles[0]!.text)(createRequire(import.meta.url), module, module.exports);
  return module.exports.default;
}

test("actual source page agrees with shell switching and preserves auth/id handling", async () => {
  const route = await sourceRoute();
  const keys = ["NODE_ENV", "ORBIT_NS", "ORBIT_REDESIGN_MOCK"] as const;
  const saved = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  (globalThis as any).sourceRouteSignedIn = true;
  try {
    for (const env of [fixtureEnv, { ...fixtureEnv, ORBIT_NS: "inbox" }, { ...fixtureEnv, NODE_ENV: "production" }]) {
      Object.assign(process.env, env);
      const view = await route({ params: Promise.resolve({ id: "inbox%3An1" }) });
      const newPage = view.type.name === "NsInboxSourceScreen";
      assert.equal(newPage, env.ORBIT_NS === "all" && env.NODE_ENV !== "production");
      assert.equal(nsPageFor(path, nsEnabledPages()) !== null, newPage, "legacy shell yields exactly when page switches");
      assert.equal(view.props.notificationId, "inbox:n1");
      if (!newPage) assert.equal(view.type.name, "NotificationSourcePage");
    }
    for (const id of ["", "%2E", "%2E%2E"]) await assert.rejects(route({ params: Promise.resolve({ id }) }), /NOT_FOUND/);
    (globalThis as any).sourceRouteSignedIn = false;
    await assert.rejects(route({ params: Promise.resolve({ id: "inbox%3An1" }) }), /next=%2Fapp%2Finbox%2Fsources%2Finbox%253An1/);
  } finally {
    for (const key of keys) if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key];
    delete (globalThis as any).sourceRouteSignedIn;
  }
});

test("actual legacy shell yields all chrome when source enabled and returns when disabled", async t => {
  const code = await bundle(`
    import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
    import {Orbit2026Shell} from './app/(app)/app/orbit-2026/shell/Orbit2026Shell';
    import {OrbitAskProvider} from './app/(app)/app/orbit-global-ask/orbit-ask-context';
    import {nsEnabledPages} from './app/(app)/app/orbit-ns/ns-routes';
    function App(){const [on,setOn]=useState(true);window.switchSource=()=>setOn(false);
      const pages=nsEnabledPages({NODE_ENV:'test',ORBIT_NS:on?'all':'inbox',ORBIT_REDESIGN_MOCK:'all'});
      return <OrbitAskProvider><Orbit2026Shell language="ja" signedIn nsPages={pages}>
        {pages.includes('inboxSource')?<main data-source-new-shell/>:<main data-source-old-page/>}
      </Orbit2026Shell></OrbitAskProvider>;
    }createRoot(document.getElementById('root')).render(<App/>);
  `, {
    ...SHELL_STUBS,
    "^next/navigation$": `export const usePathname=()=>${JSON.stringify(path)};export const useParams=()=>({id:'inbox%3An1'});export const useSearchParams=()=>new URLSearchParams();export const useRouter=()=>({push(){},replace(){},prefetch(){}});`,
  });
  const browser = await launch(); t.after(() => browser.close());
  const page = await open(browser, code, { html: '<div id="root"></div><script>window.shellFixture={path:"/app/inbox/sources/inbox%3An1",lang:"ja",signedIn:true,calls:[]}</script>' });
  t.after(() => page.close());
  await page.locator("[data-source-new-shell]").waitFor({ state: "attached" });
  assert.equal(await page.locator("[data-orbit-2026-shell]").count(), 0);
  assert.equal(await page.locator("[data-source-old-page]").count(), 0);
  await page.evaluate(() => (window as any).switchSource());
  await page.locator("[data-source-old-page]").waitFor({ state: "attached" });
  assert.equal(await page.locator("[data-source-new-shell]").count(), 0);
  assert.equal(await page.locator("[data-orbit-2026-shell]").count(), 1);
  assert.deepEqual(errorsOf(page), []);
});
