import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import test from "node:test";
import { createElement, type ComponentType } from "react";
import * as jsxRuntime from "react/jsx-runtime";
import ts from "typescript";
import { renderToHtml } from "./helpers/render";

// Evaluate the actual route with only the data screen and access boundaries replaced.
function routeHtml(flag: boolean | undefined): string {
  const compiled = ts.transpileModule(readFileSync("app/settings/api.tsx", "utf8"), { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS } }).outputText;
  const module = { exports: {} as { default: ComponentType } };
  const requireBoundary = (name: string) => {
    if (name === "react/jsx-runtime") return jsxRuntime;
    if (name.endsWith("/NsPreferenceScreens")) return { NsExternalAiSettingsScreen: () => createElement("div", {}, "external-ai-connections") };
    if (name.endsWith("/OrbitRouteAccessBoundary")) return { withOrbitPrivateRoute: (Screen: ComponentType) => () => createElement("section", { "data-private-route": "true" }, createElement(Screen)) };
    if (name.endsWith("/OnlineOnlyBoundary")) return { withOnlineOnlyRoute: (Screen: ComponentType) => () => createElement("section", { "data-online-route": "true" }, createElement(Screen)) };
    throw new Error(`Unexpected route dependency ${name}`);
  };
  vm.runInNewContext(compiled, { module, exports: module.exports, require: requireBoundary, ...(flag === undefined ? {} : { __DEV__: flag }) });
  return renderToHtml(createElement(module.exports.default));
}

test("D3b external assistant route retains private and online boundaries in every build mode", () => {
  for (const flag of [undefined, false, true]) {
    const html = routeHtml(flag);
    assert.ok(html.includes('data-private-route="true"'), html);
    assert.ok(html.includes('data-online-route="true"'), html);
    assert.ok(html.includes("external-ai-connections"), html);
    assert.ok(!html.includes("api-settings-form"), html);
    assert.ok(!html.includes("data-redirect"), html);
  }
});
