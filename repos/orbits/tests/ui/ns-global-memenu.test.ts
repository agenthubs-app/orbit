import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { buildSync } from "esbuild";
import { returnFromProfile } from "../../app/(app)/app/orbit-ns/global/memenu-navigation";

test("profile returns through the existing history without inserting settings", () => {
  for (const source of ["/app/home", "/app/contacts", "/app/events", "/app/tasks", "/app/agent", "/app/settings"]) {
    const entries = [source, "/app/profile"];
    returnFromProfile({ back: () => { entries.pop(); }, replace: href => { entries[entries.length - 1] = href; } }, entries.length);
    assert.deepEqual(entries, [source]);
  }
});

test("a profile opened without history replaces itself with home", () => {
  const entries = ["/app/profile"];
  returnFromProfile({ back: () => assert.fail("no previous entry"), replace: href => { entries[0] = href; } }, entries.length);
  assert.deepEqual(entries, ["/app/home"]);
});

// Exercise the shared sheet's real rendered DOM, including the default used by existing callers.
const compiled = buildSync({
  stdin: { contents: `
    import React from "react";
    import { renderToStaticMarkup } from "react-dom/server";
    import { NsSheet } from "./app/(app)/app/orbit-ns/overlays/ns-overlay";
    import { NsMeMenuContent } from "./app/(app)/app/orbit-ns/global/NsMeMenuContent";
    const noop = () => {};
    export const sheet = props => renderToStaticMarkup(<NsSheet title="Account" sub="Details" onClose={noop} {...props}>Body</NsSheet>);
    export const menu = () => renderToStaticMarkup(<NsSheet title="Account" hideHeader scope="ns-x-mwg" onClose={noop}><NsMeMenuContent me={{name:"Person",email:"person@example.test",seed:null}} onProfile={noop} onEditHome={noop} onSettings={noop} onSignOut={noop} /></NsSheet>);
  `, loader: "tsx", resolveDir: process.cwd() },
  bundle: true, write: false, platform: "node", format: "cjs", packages: "external",
  loader: { ".css": "empty", ".module.css": "empty" }, jsx: "automatic",
});
const require = createRequire(`${process.cwd()}/package.json`);
const wrapper = { exports: {} as { sheet(props: object): string; menu(): string } };
new Function("require", "module", "exports", compiled.outputFiles[0]!.text)(
  (id: string) => id === "next/font/google" ? { Inter: () => ({}), Noto_Sans_JP: () => ({}), Noto_Sans_SC: () => ({}) } : require(id), wrapper, wrapper.exports,
);

test("sheet options preserve the existing header, scope and body by default", () => {
  const html = wrapper.exports.sheet({});
  assert.equal(html, wrapper.exports.sheet({ hideHeader: false, scope: "ns-x-mwn2", manageFocus: false }));
  assert.match(html, /class="mw-sheet ns-x-mwn2" role="dialog" aria-modal="true" aria-label="Account"/);
  assert.match(html, /<span class="gr"><\/span><div class="sh"><div class="t"><b>Account<\/b><span>Details<\/span>/);
  assert.match(html, /Body<\/div>$/);
});

test("avatar sheet omits only the visual header and retains its accessible name and ordered actions", () => {
  const html = wrapper.exports.menu();
  assert.match(html, /class="mw-sheet ns-x-mwg" role="dialog" aria-modal="true" aria-label="Account"/);
  assert.ok(!html.includes('class="sh"'));
  assert.match(html, /<span class="gr"><\/span><div class="mw-obj"/);
  assert.ok(html.indexOf("person@example.test") < html.indexOf('class="mw-ml"'));
  assert.equal((html.match(/class="mw-mi"/g) ?? []).length, 3);
  assert.equal((html.match(/role="button"/g) ?? []).length, 4);
  const separator = html.indexOf('class="mw-sep full"');
  const items = [...html.matchAll(/class="mw-mi"/g)].map(match => match.index!);
  assert.ok(items[1]! < separator && separator < items[2]!);
});
