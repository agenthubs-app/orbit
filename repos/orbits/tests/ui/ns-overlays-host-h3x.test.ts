import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { buildSync } from "esbuild";

// Render the real overlay DOM; next/font is a build-time transform in the app.
const compiled = buildSync({
  stdin: { contents: `
    import React from "react";
    import { renderToStaticMarkup } from "react-dom/server";
    import { NsDrawer, NsToast } from "./app/(app)/app/orbit-ns/overlays/ns-overlay";
    export const toast = (props) => renderToStaticMarkup(<NsToast msg="Saved" {...props} />);
    export const drawer = (slots) => renderToStaticMarkup(<NsDrawer title="Person" sub="Details" onClose={() => {}} foot="Footer"
      {...(slots ? { headerStart: <span data-slot="avatar" />, headerEnd: <span data-slot="status" /> } : {})}>Body</NsDrawer>);
  `, loader: "tsx", resolveDir: process.cwd() },
  bundle: true, write: false, platform: "node", format: "cjs", packages: "external",
  loader: { ".css": "empty" }, jsx: "automatic",
});
const require = createRequire(`${process.cwd()}/package.json`);
const wrapper = { exports: {} as { toast: (props: object) => string; drawer: (slots: boolean) => string } };
new Function("require", "module", "exports", compiled.outputFiles[0]!.text)(
  (id: string) => id === "next/font/google" ? { Inter: () => ({}), Noto_Sans_JP: () => ({}), Noto_Sans_SC: () => ({}) } : require(id),
  wrapper, wrapper.exports,
);
const { toast, drawer } = wrapper.exports;

test("Toast keeps the existing mobile and desktop defaults, including undo", () => {
  for (const mobile of [false, true]) {
    const props = { mobile, undo: () => {}, undoLabel: "Undo" };
    const html = toast(props);
    assert.equal(html, toast({ ...props, low: false }));
    assert.ok(html.includes(`class="tst${mobile ? " mw-tst" : ""} ns-fixed"`));
    assert.ok(!html.includes("style="));
    assert.match(html, /role="status"/);
    assert.match(html, /class="ta2"[^>]*>Undo<\/span>/);
  }
});

test("Toast low positioning is opt-in and applies only to mobile", () => {
  assert.match(toast({ mobile: true, low: true }), /class="tst mw-tst lo ns-fixed" style="bottom:24px"/);
  assert.equal(toast({ mobile: false, low: true }), toast({ mobile: false }));
});

test("Drawer preserves its default header and places optional slots without wrappers", () => {
  const defaultHtml = drawer(false);
  assert.match(defaultHtml, /class="drw" role="dialog" aria-modal="true" aria-label="Person"/);
  assert.match(defaultHtml, /<div class="mh"><div class="t"><b>Person<\/b><span>Details<\/span><\/div><span class="ib3 xs"/);
  assert.match(drawer(true), /<div class="mh"><span data-slot="avatar"><\/span><div class="t"><b>Person<\/b><span>Details<\/span><\/div><span data-slot="status"><\/span><span class="ib3 xs"/);
  assert.match(defaultHtml, /<div class="mb">Body<\/div><div class="mf">Footer<\/div>/);
});
