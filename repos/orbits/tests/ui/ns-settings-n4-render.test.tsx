import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import test from "node:test";
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { build } from "esbuild";

const require = createRequire(import.meta.url);
type Resource = { answer: any; account: string; failed: boolean; busy: boolean; refresh(): Promise<void>; mutate(work: () => Promise<void>): Promise<void> };
const state = globalThis as typeof globalThis & { __n4Resource: Resource; __n4Mobile?: boolean };
async function component(file: string, name: string) {
  const dir = await mkdtemp(join(tmpdir(), "orbit-n4-render-")), output = join(dir, "screen.cjs");
  await build({ entryPoints: [file], outfile: output, bundle: true, platform: "node", format: "cjs", jsx: "automatic", logLevel: "silent", loader: { ".css": "empty" }, plugins: [{ name: "test-app-boundaries", setup(b) {
    b.onResolve({ filter: /^react(?:\/.*)?$/ }, args => ({ path: require.resolve(args.path), external: true }));
    b.onResolve({ filter: /(?:NsShell|ns-ui|ns-avatar|ns-overlay|tk-ui|orbit-language-context|orbit-shared-read|orbit-sign-out|use-settings-answer|NsSettingsFrame|next\/navigation|next\/link)$/ }, args => ({ path: args.path, namespace: "n4-stub" }));
    b.onLoad({ filter: /.*/, namespace: "n4-stub" }, args => {
      const path = args.path;
      const imports = `import React from 'react';`;
      const text = `(copy,p={})=>typeof copy==='string'?copy:copy.en.replace(/\\{([^}]+)\\}/g,(_,k)=>String(p[k]??''))`;
      const body = path.endsWith("ns-ui") ? `export const useNsText=()=>${text};export const I=()=>null;`
        : path.endsWith("NsShell") ? `export const NsShell=p=><main>{globalThis.__n4Mobile?p.mobile:p.main}{globalThis.__n4Mobile?p.mobileOverlay:p.layers?.desktop}</main>;`
        : path.endsWith("ns-avatar") ? `export const Av=()=>null;`
        : path.endsWith("ns-overlay") ? `export const go=(f,disabled=false)=>({role:'button',tabIndex:disabled?-1:0,'aria-disabled':disabled,onClick:disabled?undefined:f});export const useMobile=()=>Boolean(globalThis.__n4Mobile);export const NsModal=p=><section role='dialog'><h2>{p.title}</h2>{p.children}{p.foot}</section>;export const NsSheet=p=><section role='dialog'>{p.children}</section>;export const NsToast=()=>null;`
        : path.endsWith("tk-ui") ? `export const useTkPlace=()=>{};export const useTkDismiss=()=>{};`
        : path.endsWith("orbit-language-context") ? `export const useOrbitLanguage=()=>({language:'en'});`
        : path.endsWith("orbit-shared-read") ? `export const getSharedReadAccount=()=>globalThis.__n4Resource.account;`
        : path.endsWith("orbit-sign-out") ? `export const signOutAndForget=async()=>{};`
        : path.endsWith("use-settings-answer") ? `export const useSettingsAnswer=()=>globalThis.__n4Resource;`
        : path.endsWith("NsSettingsFrame") ? `export const useNsSettingsMe=()=>({name:'Real User',email:'real@example.test',tier:'Free',seed:'user:real'});export const NsSettingsPage=p=><main>{p.body}</main>;`
        : path === "next/navigation" ? `export const useRouter=()=>({push(){}});`
        : `export default p=><a {...p}>{p.children}</a>;`;
      return { contents: imports + body, loader: "tsx" };
    });
  } }] });
  return { Screen: require(output)[name], close: () => rm(dir, { recursive: true, force: true }) };
}
const summary = { categoryCounts: { contacts: 0, notes: 0, plans: 0, tasks: 0, events: 0 }, planBreakdown: { goals: 0, logs: 0 }, asOf: "2026-12-02T00:00:00Z" };
function resource(answer: any) { state.__n4Resource = { answer, account: "owner", failed: false, busy: false, async refresh() {}, async mutate(work) { await work(); } }; }
function click(root: TestRenderer.ReactTestRenderer, text: string) {
  const node = root.root.findAll(node => typeof node.props.onClick === "function" && node.children.some(child => child === text))[0];
  assert.ok(node, `clickable ${text}`); node.props.onClick();
}

test("N4 export component submits real scopes, renders zero data and 409 without advancing a fake job", async () => {
  const { Screen, close } = await component("app/(app)/app/orbit-ns/settings/misc/NsExportsLive.tsx", "NsExportsLive");
  const previous = globalThis.fetch; let body: any, fail = true;
  resource({ history: [], summary });
  globalThis.fetch = async (_url, init) => { body = JSON.parse(String(init?.body)); return fail
    ? Response.json({ success: false, error: { context: { reason: "EXPORT_IN_PROGRESS" } } }, { status: 409 })
    : Response.json({ success: true, data: { id: "real-job", status: "queued", scope: body.scope, requestedAt: summary.asOf } }, { status: 202 }); };
  let view!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => { view = TestRenderer.create(<Screen/>); });
    assert.match(JSON.stringify(view.toJSON()), /0 people/); assert.doesNotMatch(JSON.stringify(view.toJSON()), /286|148|orbit-export-20261129/);
    await act(async () => { click(view, "Prepare export"); await new Promise(resolve => setImmediate(resolve)); });
    assert.deepEqual(body.scope, ["contacts", "notes", "plans", "tasks"]); assert.equal(body.contactsFormat, "csv");
    assert.match(JSON.stringify(view.toJSON()), /Another export is in progress/);
    assert.equal(state.__n4Resource.answer.history.length, 0);
    const key = body.idempotencyKey; fail = false;
    await act(async () => { click(view, "Prepare export"); await new Promise(resolve => setImmediate(resolve)); });
    assert.equal(body.idempotencyKey, key);
    assert.doesNotMatch(JSON.stringify(view.toJSON()), /Another export is in progress/);
    assert.equal(state.__n4Resource.answer.history.length, 0, "only a backend read may add a history row");
  } finally { if (view) act(() => view.unmount()); globalThis.fetch = previous; await close(); }
});

const meeting = () => ({ appointmentId: "meeting:1", contactId: "contact:other", eventId: null, confirmed: { candidateId: "c1", proposalRevision: 1, durationMinutes: 45, medium: { kind: "video", provider: "google_meet", joinUrl: "https://meet.google.com/example" }, startsAtUtc: "2030-12-03T01:00:00.000Z", timezone: "Asia/Tokyo" }, details: "shared note", detailsUpdatedAt: null, detailsUpdatedBy: null, pendingProposalRevision: null,
  proposals: [{ createdAt: "2030-12-01T00:00:00.000Z", durationMinutes: 45, medium: { kind: "video", provider: "google_meet", joinUrl: "https://meet.google.com/example" }, note: "", proposedBy: "you", revision: 1, timezone: "Asia/Tokyo", candidateTimes: [3, 4, 5].map((day, i) => ({ candidateId: `c${i + 1}`, startsAtUtc: `2030-12-0${day}T01:00:00.000Z` })) }], status: "confirmed", title: "Meeting", updatedAt: "2030-12-01T00:00:00.000Z", version: 3, visibility: "participants", talkingPoints: [] });

test("N4 cancellation component creates a local apology only after verified success; 409 retains the meeting", async () => {
  const { Screen, close } = await component("app/(app)/app/orbit-ns/settings/meeting/NsMeetingLive.tsx", "NsMeetingLive");
  const previous = globalThis.fetch; const paths: string[] = []; let fail = true, current: any = meeting();
  resource(current);
  globalThis.fetch = async (url, init) => {
    paths.push(String(url));
    if (init?.method === "POST") {
      if (fail) return Response.json({ success: false }, { status: 409 });
      current = { ...current, status: "cancelled", version: 4 }; return Response.json({ success: true, data: { ...current, replayed: false } });
    }
    return Response.json({ success: true, data: current });
  };
  let view!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => { view = TestRenderer.create(<Screen appointmentId="meeting:1"/>); });
    assert.match(JSON.stringify(view.toJSON()), /No talking points recorded/);
    await act(async () => { click(view, "Cancel meeting"); });
    await act(async () => { click(view, "Cancel and draft"); await new Promise(resolve => setImmediate(resolve)); });
    assert.equal(current.status, "confirmed"); assert.match(JSON.stringify(view.toJSON()), /Updated elsewhere/);
    assert.equal(view.root.findAllByProps({ role: "dialog" }).length, 1);
    fail = false;
    await act(async () => { click(view, "Cancel and draft"); await new Promise(resolve => setImmediate(resolve)); });
    assert.equal(current.status, "cancelled"); assert.equal(view.root.findAllByProps({ role: "dialog" }).length, 1);
    assert.match(JSON.stringify(view.toJSON()), /Draft only · Not sent/); assert.match(JSON.stringify(view.toJSON()), /Cancelled/);
    assert.ok(paths.every(path => path.startsWith("/api/appointments/")));
  } finally { if (view) act(() => view.unmount()); globalThis.fetch = previous; await close(); }
});

test("N4 mobile calendar proposes three covered slots and retains the original meeting on 409", async () => {
  const { Screen, close } = await component("app/(app)/app/orbit-ns/settings/meeting/NsMeetingLive.tsx", "NsMeetingLive");
  const previous = globalThis.fetch; let body: any;
  state.__n4Mobile = true;
  const current = meeting();
  resource({ ...current, scheduleContext: { visibility: "private", from: "2030-12-03T01:00:00.000Z", to: "2030-12-03T06:00:00.000Z", timezone: "Asia/Tokyo", coverage: "complete", external: "connected", conflicts: [{ source: "google_calendar", startsAt: "2030-12-03T01:30:00.000Z", endsAt: "2030-12-03T02:00:00.000Z", overlapMinutes: 15 }], free: [{ startsAt: "2030-12-03T02:00:00.000Z", endsAt: "2030-12-03T06:00:00.000Z" }] } });
  globalThis.fetch = async (_url, init) => {
    if (init?.method === "POST") { body = JSON.parse(String(init.body)); return Response.json({ success: false }, { status: 409 }); }
    return Response.json({ success: true, data: current });
  };
  let view!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => { view = TestRenderer.create(<Screen appointmentId="meeting:1"/>); });
    await act(async () => { click(view, "Move"); });
    const select = async (time: string) => act(async () => {
      const grid = view.root.findByProps({ className: "tm" });
      const slot = grid.findAll(node => node.type === "span" && node.children[0] === time)[0];
      assert.ok(slot); slot.props.onClick();
    });
    await select("11:00"); await select("12:00"); await select("13:00");
    await act(async () => { click(view, "Propose new time"); await new Promise(resolve => setImmediate(resolve)); });
    assert.equal(body.command, "propose"); assert.equal(body.expectedVersion, 3); assert.equal(body.proposal.candidateTimes.length, 3);
    assert.deepEqual(body.proposal.candidateTimes.map((slot: any) => slot.startsAtUtc), ["2030-12-03T02:00:00.000Z", "2030-12-03T03:00:00.000Z", "2030-12-03T04:00:00.000Z"]);
    assert.equal(state.__n4Resource.answer.status, "confirmed"); assert.match(JSON.stringify(view.toJSON()), /Updated elsewhere/);
    assert.equal(view.root.findAllByProps({ role: "dialog" }).length, 1);
  } finally { if (view) act(() => view.unmount()); state.__n4Mobile = false; globalThis.fetch = previous; await close(); }
});

test("N4 real day bars use the design window and actual private-calendar intervals", async () => {
  const { Screen, close } = await component("app/(app)/app/orbit-ns/settings/meeting/NsMeetingLive.tsx", "NsMeetingLive");
  resource({ ...meeting(), scheduleContext: { visibility: "private", from: "2030-12-03T00:00:00.000Z", to: "2030-12-03T04:00:00.000Z", timezone: "Asia/Tokyo", coverage: "complete", external: "connected", conflicts: [], free: [], dayWindow: { from: "2030-12-03T00:00:00.000Z", to: "2030-12-03T04:00:00.000Z" }, items: [{ source: "google_calendar", title: "Board meeting", startsAt: "2030-12-03T01:30:00.000Z", endsAt: "2030-12-03T03:00:00.000Z" }] } });
  let view!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => { view = TestRenderer.create(<Screen appointmentId="meeting:1"/>); });
    const plot = view.root.findByProps({ className: "st4-day" });
    assert.deepEqual(plot.findByProps({ className: "me" }).props.style, { left: "25%", width: "18.75%" });
    assert.deepEqual(plot.findByProps({ className: "ot" }).props.style, { left: "37.5%", width: "37.5%" });
    assert.match(JSON.stringify(view.toJSON()), /Board meeting/);
  } finally { if (view) act(() => view.unmount()); await close(); }
});

test("N4 ZIP download honors the existing configured public API origin and refreshes the grant", async () => {
  const { Screen, close } = await component("app/(app)/app/orbit-ns/settings/misc/NsExportsLive.tsx", "NsExportsLive");
  const previousFetch = globalThis.fetch, previousWindow = globalThis.window;
  const downloads: string[] = [];
  const job = { id: "export:real", scope: ["contacts"], status: "ready", requestedAt: summary.asOf, fileName: "real.zip", downloadUrl: "https://orbit.example.test/api/account/exports/export%3Areal/download?until=1&sig=old" };
  const fresh = { ...job, downloadUrl: job.downloadUrl.replace("sig=old", "sig=fresh") };
  resource({ history: [job], summary });
  Reflect.set(globalThis, "window", { location: { origin: "http://localhost:3043", assign(url: string) { downloads.push(url); } } });
  globalThis.fetch = async url => { assert.equal(url, "/api/account/exports"); return Response.json({ success: true, data: [fresh] }); };
  let view!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => { view = TestRenderer.create(<Screen/>); });
    await act(async () => { click(view, "Download ZIP"); await new Promise(resolve => setImmediate(resolve)); });
    assert.deepEqual(downloads, [fresh.downloadUrl]);
  } finally {
    if (view) act(() => view.unmount()); globalThis.fetch = previousFetch;
    if (previousWindow === undefined) Reflect.deleteProperty(globalThis, "window"); else Reflect.set(globalThis, "window", previousWindow);
    await close();
  }
});
