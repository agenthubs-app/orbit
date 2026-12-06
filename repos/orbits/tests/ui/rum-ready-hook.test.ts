import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import React from "react";
import { act, create } from "react-test-renderer";
import { transformSync } from "esbuild";

// Exercise the real hook with controlled router commits and data arrivals.
test("loading never reports; retained query data waits for a new answer; refresh and StrictMode do not duplicate", t => {
  let pathname = "/app/tasks", search = "", nav = { id: 1, url: "/app/tasks", start: 0, navType: "navigate", reported: false };
  const frames = new Map<number, () => void>(); let sequence = 0;
  const location = { href: "https://orbit.test/app/tasks", pathname, search };
  for (const [key, value] of Object.entries({ location, requestAnimationFrame: (fn: () => void) => { frames.set(++sequence, fn); return sequence; }, cancelAnimationFrame: (id: number) => frames.delete(id) })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
    t.after(() => { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete (globalThis as any)[key]; });
  }
  const require = createRequire(import.meta.url);
  const module = { exports: {} as typeof import("../../app/rum/content-ready") };
  const code = transformSync(readFileSync("app/rum/content-ready.ts", "utf8"), { loader: "ts", format: "cjs" }).code;
  new Function("require", "module", "exports", code)((name: string) => {
    if (name === "next/navigation") return { usePathname: () => pathname, useSearchParams: () => new URLSearchParams(search) };
    if (name === "./content-navigation") return { contentNavigation: () => nav, subscribeContentNavigation: () => () => {}, contentNavigationSnapshot: () => `${nav.id}:${location.href}` };
    if (name === "./rum-routes") return { normalizeRumRoute: () => "/app/tasks" };
    return require(name);
  }, module, module.exports);
  const marks: any[] = []; const stop = module.exports.observeContentReady(mark => marks.push(mark)); t.after(stop);
  function Page({ data }: { data: unknown }) { module.exports.useContentReady("/app/tasks?tab=todo", data); return null; }
  let renderer: ReturnType<typeof create>;
  const paint = () => { for (const [id, fn] of frames) { frames.delete(id); fn(); } };
  act(() => { renderer = create(React.createElement(Page, { data: null })); }); paint();
  assert.equal(marks.length, 0, "a hanging API stays unready");
  const oldData = {};
  act(() => renderer.update(React.createElement(Page, { data: oldData }))); paint(); assert.equal(marks.length, 1);
  search = "scope=relationship"; location.search = "?" + search; location.href = "https://orbit.test/app/tasks?" + search;
  nav = { id: 2, url: "/app/tasks?" + search, start: 0, navType: "soft", reported: false };
  act(() => renderer.update(React.createElement(Page, { data: oldData }))); paint(); assert.equal(marks.length, 1);
  act(() => renderer.update(React.createElement(Page, { data: {} }))); paint(); assert.equal(marks.length, 2);
  act(() => renderer.update(React.createElement(Page, { data: {} }))); paint(); assert.equal(marks.length, 2);
  act(() => renderer.unmount());
  act(() => { renderer = create(React.createElement(Page, { data: {} })); }); paint(); assert.equal(marks.length, 2);
  search = "tab=plan"; location.search = "?" + search; location.href = "https://orbit.test/app/tasks?" + search;
  nav = { id: 3, url: "/app/tasks?" + search, start: 0, navType: "soft", reported: false };
  act(() => renderer.update(React.createElement(Page, { data: {} }))); paint(); assert.equal(marks.length, 2, "old todo page cannot complete plan navigation");
  act(() => renderer.unmount());
});
