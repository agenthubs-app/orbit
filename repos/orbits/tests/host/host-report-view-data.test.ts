import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { nsText } from "../../app/(app)/app/orbit-ns/ns-text";
import { nsHostReportDesignFixture } from "../../shared/mock/ns-design/host-report";
import { nsHostCohostsDesignFixture } from "../../shared/mock/ns-design/host-cohosts";

const require = createRequire(import.meta.url);
const element = (tag: string) => (p: { children?: React.ReactNode }) => React.createElement(tag, null, p.children);
const mocks: Record<string, unknown> = {
  "../../ns-avatar": { Av: element("span") },
  "../../ns-ui": { I: element("i"), useNsText: () => (m: Parameters<typeof nsText>[0], p?: Parameters<typeof nsText>[2]) => nsText(m, "ja", p) },
  "../../overlays/ns-overlay": { go: () => ({}), useMobile: () => false, NsInput: element("input"), NsSelect: element("select") },
  "../console/ConsoleOverview": { ConsoleTrend: element("section") },
  "next/link": { default: (p: { children?: React.ReactNode; href: string }) => React.createElement("a", { href: p.href }, p.children) },
  "./cohosts-live": { cohostRoleText: { manager: "Manager", check_in: "Check-in", read_only_analyst: "Viewer" } },
};
function load(file: string) {
  const source = readFileSync(new URL(`../../app/(app)/app/orbit-ns/host/${file}`, import.meta.url), "utf8");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} as Record<string, React.ComponentType<any>> };
  vm.runInNewContext(output, { module, exports: module.exports, require: (name: string) => name in mocks ? mocks[name] : require(new URL(`../../app/(app)/app/orbit-ns/host/${file.split('/')[0]}/${name}`, import.meta.url).pathname) }, { filename: file });
  return module.exports;
}
// Keep real React and real H5 copy; stub only the CSS/framework boundary.
const boundaryRequire = createRequire(import.meta.url);
for (const name of ["react", "react/jsx-runtime"]) mocks[name] = boundaryRequire(name);
const report = load("report/ReportView.tsx");
mocks["../report/ReportView"] = report;
const cohosts = load("cohosts/CohostsView.tsx");

test("H5 live report hides unavailable rows and empty cards; design fixtures retain all rows", () => {
  const fixture = nsHostReportDesignFixture("all");
  const live = { ...fixture, fixture: undefined, checkedIn: null, checkInRate: null, exchanges: null, exchangeRate: null,
    funnel: [null, null, null, null], standing: [], people: [], contributions: [] };
  for (const mobile of [false, true]) {
    const empty = renderToStaticMarkup(React.createElement(report.ReportBody, { vm: live, mobile }));
    assert.doesNotMatch(empty, /会後フォロー|参加者の立場|mw-mini|hs3-ring/);
    const some = renderToStaticMarkup(React.createElement(report.ReportBody, { vm: { ...live, funnel: [8, null, 5, null] }, mobile }));
    assert.match(some, /名刺交換した人/);
    assert.match(some, /フォロー済み/);
    assert.doesNotMatch(some, /フォローの下書き|面談を設定/);
    const design = renderToStaticMarkup(React.createElement(report.ReportBody, { vm: fixture, mobile }));
    assert.match(design, /フォローの下書き/);
    assert.match(design, /面談を設定/);
    const mine = renderToStaticMarkup(React.createElement(report.ReportBody, { vm: { ...live, state: "mine" }, mobile }));
    assert.doesNotMatch(mine, /まだフォロー|プランへの貢献|求めている人|<a/);
  }
});

test("H5 live cohosts hides unsupported account lookup and empty history, while retaining members and permission table", () => {
  const fixture = nsHostCohostsDesignFixture("found");
  for (const mobile of [false, true]) {
    const props = { vm: { ...fixture, fixture: undefined, history: [], found: null }, mobile, target: "", role: "manager", onTarget() {}, onRole() {}, onAdd() {}, onEdit() {} };
    const live = renderToStaticMarkup(React.createElement(cohosts.CohostsBody, props));
    assert.doesNotMatch(live, /<input|アカウントを追加|変更履歴/);
    assert.match(live, /メンバー/);
    assert.match(live, /役割でできること/);
    const design = renderToStaticMarkup(React.createElement(cohosts.CohostsBody, { ...props, vm: fixture }));
    assert.match(design, /アカウントを追加/);
    assert.match(design, /変更履歴/);
  }
});
