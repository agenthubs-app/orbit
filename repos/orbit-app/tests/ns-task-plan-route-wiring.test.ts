import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import ts from "typescript";
import { renderToHtml } from "./helpers/render";

type Params = Record<string, string | string[]>;
type Screen = React.ComponentType<Record<string, unknown>>;
const marker = (name: string): Screen => props => React.createElement("div", {
  "data-screen": name, "data-plan": props.planId, "data-item": props.itemId, "data-design": props.design,
  "data-next": Boolean(props.next), "data-actor": props.actorId, "data-entry": props.entry,
});

function renderRoute(file: string, params: Params, options: { focused?: boolean; dev?: boolean } = {}) {
  const sources: Record<string, unknown> = {
    react: React, "react/jsx-runtime": jsxRuntime,
    "expo-router": {
      useGlobalSearchParams: () => params, useLocalSearchParams: () => params, useIsFocused: () => options.focused !== false,
    },
    ApiBaseUrlProvider: { useOrbitApiBaseUrl: () => ({ ready: true, baseUrl: "http://test.local" }) },
    AuthSessionProvider: { useOrbitAuthSession: () => ({ ready: true, signedIn: true, actorId: "actor", cookieHeader: "cookie" }) },
    OrbitRouteAccessBoundary: { withOrbitPrivateRoute: (component: Screen): Screen => props =>
      React.createElement("main", { "data-private": "true" }, React.createElement(component, props)) },
    OnlineOnlyBoundary: { withOnlineOnlyRoute: (component: Screen): Screen => props =>
      React.createElement("main", { "data-online": "true" }, React.createElement(component, props)) },
    NsRouteErrorBoundary: { NsRouteErrorBoundary: marker("NsRouteErrorBoundary") },
    "design-state": { designState: (value: string | string[] | undefined) => options.dev ? (Array.isArray(value) ? value[0] : value) : null },
  };
  for (const name of ["TaskScreen", "NsTaskScreen", "NsTaskCalendarScreen", "NsTaskPlanScreen", "NsPlanTypeScreen", "NsPlanDoneScreen", "NsMemoListScreen", "NsPlanGoalScreen"]) {
    sources[name] = { [name]: marker(name) };
  }
  const module = { exports: {} as { default?: Screen } };
  const code = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText;
  vm.runInNewContext(code, { module, exports: module.exports, require(name: string) {
    const binding = sources[name] ?? sources[name.split("/").at(-1)!];
    if (!binding) throw new Error(`Unexpected dependency ${name}`);
    return binding;
  } });
  return renderToHtml(React.createElement(module.exports.default!));
}

test("task segment switches C4 screens and opens the NS C5 creation page (premise preview stays legacy)", () => {
  const file = "app/task.tsx";
  assert.match(renderRoute(file, { seg: ["plan", "memo"], plan: "p1" }), /data-screen="NsTaskPlanScreen"/u);
  assert.match(renderRoute(file, { seg: "memo" }), /data-screen="NsMemoListScreen"[^>]*data-actor="actor"/u);
  assert.match(renderRoute(file, { seg: "plan", new: ["1", "0"] }), /data-screen="NsPlanGoalScreen"/u);
  assert.match(renderRoute(file, { seg: "plan", design: "premise" }, { dev: true }), /data-screen="TaskScreen"/u);
  assert.match(renderRoute(file, { seg: "plan", design: "premise" }), /data-screen="NsTaskPlanScreen"/u);
  assert.match(renderRoute(file, { seg: "calendar" }), /data-screen="NsTaskCalendarScreen"/u);
  assert.match(renderRoute(file, { view: "suggestions", entry: "e1" }), /data-screen="NsTaskScreen"[^>]*data-entry="e1"/u);
  assert.doesNotMatch(renderRoute(file, { seg: "memo" }, { focused: false }), /data-screen/u);
});

test("plan detail routes retain route parameters and their private and online boundaries", () => {
  for (const [route, next] of [["done", false], ["next", true]] as const) {
    const html = renderRoute(`app/plans/[planId]/${route}.tsx`, { planId: ["plan:1", "ignored"] });
    assert.match(html, /data-private="true".*data-online="true"/u);
    assert.match(html, /data-screen="NsPlanDoneScreen"[^>]*data-plan="plan:1"/u);
    assert.ok(html.includes(`data-next="${next}"`));
  }
  const file = "app/plans/[planId]/types/[itemId].tsx";
  const params = { planId: ["p1", "p2"], itemId: ["i1", "i2"], design: ["record", "skip"] };
  assert.match(renderRoute(file, params, { dev: true }), /data-screen="NsPlanTypeScreen"[^>]*data-plan="p1"[^>]*data-item="i1"[^>]*data-design="record"/u);
  assert.doesNotMatch(renderRoute(file, params), /data-design/u);
});
