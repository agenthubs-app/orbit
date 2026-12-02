import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { build } from "esbuild";
import { renderToStaticMarkup } from "react-dom/server";

// Render the real route adapters with recorded provider states. Native screens
// are the boundary: these checks exercise focus/account/server/id guards.
// Old screens must not mount after the corresponding native regions pass.
const require = createRequire(import.meta.url);
const paths = [
  ["edit", "app/contacts/edit/[id].tsx", "NsContactEditScreen"],
  ["reach", "app/contacts/reach/[id].tsx", "NsContactReachScreen"],
  ["log", "app/contacts/log.tsx", "NsContactLogScreen"],
] as const;

for (const [name, path, screen] of paths) {
  test(`AB: ${name} route preserves private focus/account/server guards and array params`, async () => {
    const state = { focused: true, ready: true, signedIn: true, serverReady: true, actorId: "actor:one" as string | null, params: {} as Record<string, unknown>, mounted: "", private: false, identity: "" };
    (globalThis as any).__AB_ROUTE_STATE__ = state;
    const result = await build({
      entryPoints: [path], bundle: true, write: false, platform: "node", format: "cjs", jsx: "automatic", external: ["react", "react/jsx-runtime"],
      plugins: [{ name: "AB-route-boundaries", setup(plugin) {
        plugin.onResolve({ filter: /^expo-router$|\/(AuthSessionProvider|ApiBaseUrlProvider|OrbitRouteAccessBoundary|(?:Ns)?Contact(?:Edit|Reach|Log)Screen)$/ }, () => ({ path: "recorded", namespace: "ab" }));
        plugin.onLoad({ filter: /.*/, namespace: "ab" }, () => ({ loader: "jsx", contents: `
          import React from "react";
          const s = globalThis.__AB_ROUTE_STATE__;
          export const useIsFocused = () => s.focused;
          export const useLocalSearchParams = () => s.params;
          export const useOrbitAuthSession = () => ({ ready: s.ready, signedIn: s.signedIn, actorId: s.actorId });
          export const useOrbitApiBaseUrl = () => ({ ready: s.serverReady });
          export const withOrbitPrivateRoute = Route => { s.private = true; return Route; };
          function Screen(p) { s.mounted = "${screen}"; return <main data-contact={p.contactId ?? "choose"} />; }
          export const NsContactEditScreen = Screen, NsContactReachScreen = Screen, NsContactLogScreen = Screen;
          export const ContactEditScreen = () => { throw new Error("old edit screen"); };
          export const ContactReachScreen = () => { throw new Error("old reach screen"); };
        ` }));
      } }],
    });
    const module = { exports: {} as any };
    new Function("require", "module", "exports", result.outputFiles[0]!.text)(require, module, module.exports);
    const Route = module.exports.default;
    assert.equal(state.private, true);
    const parameter = name === "log" ? "contactId" : "id";
    state.params = { [parameter]: ["c/one", "ignored"] };
    const element = Route();
    assert.match(renderToStaticMarkup(element), /data-contact="c\/one"/);
    assert.equal(state.mounted, screen);
    assert.equal(element.key, "actor:one:c/one");
    for (const field of ["focused", "ready", "signedIn", "serverReady"] as const) {
      state[field] = false;
      assert.equal(Route(), null, field);
      state[field] = true;
    }
    state.actorId = null;
    assert.equal(Route(), null);
    state.actorId = "actor:two";
    assert.equal(Route().key, "actor:two:c/one");
    state.params = {};
    if (name === "log") assert.match(renderToStaticMarkup(Route()), /data-contact="choose"/);
    else assert.equal(Route(), null);
    delete (globalThis as any).__AB_ROUTE_STATE__;
  });
}
