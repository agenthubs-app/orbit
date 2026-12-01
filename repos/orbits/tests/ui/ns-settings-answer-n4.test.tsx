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
const state = globalThis as typeof globalThis & { __n4Owner: string; __n4Ready?: boolean };
const deferred = <T,>() => { let resolve!: (value: T) => void; const promise = new Promise<T>(r => { resolve = r; }); return { promise, resolve }; };

test("N4 settings answers hide previous route/account data and late writes cannot unlock another actor's mutation", async () => {
  const dir = await mkdtemp(join(tmpdir(), "orbit-n4-answer-")), output = join(dir, "hook.cjs");
  const oldWindow = globalThis.window;
  const listeners = new Map<string, Set<unknown>>();
  Reflect.set(globalThis, "window", { addEventListener(name: string, listener: unknown) { const set = listeners.get(name) ?? new Set(); set.add(listener); listeners.set(name, set); }, removeEventListener(name: string, listener: unknown) { listeners.get(name)?.delete(listener); } });
  state.__n4Owner = "a";
  state.__n4Ready = true;
  await build({ entryPoints: ["app/(app)/app/orbit-ns/settings/misc/use-settings-answer.ts"], outfile: output, bundle: true, platform: "node", format: "cjs", logLevel: "silent", plugins: [{ name: "read-boundaries", setup(b) {
    b.onResolve({ filter: /^react$/ }, () => ({ path: require.resolve("react"), external: true }));
    b.onResolve({ filter: /orbit-(?:last-answer|shared-read-account|shared-read)$/ }, args => ({ path: args.path, namespace: "answer-stub" }));
    b.onLoad({ filter: /.*/, namespace: "answer-stub" }, args => ({ contents: args.path.endsWith("orbit-last-answer")
      ? `const cache=new Map();const k=x=>globalThis.__n4Owner+':'+x;export const lastAnswer=x=>cache.get(k(x));export const rememberAnswer=(x,v)=>cache.set(k(x),v);export const answerFresh=()=>false;export const FRESH={list:60000};export const onAnswersStale=()=>()=>{};`
      : args.path.endsWith("orbit-shared-read-account") ? `export const useSharedReadAccount=()=>({account:globalThis.__n4Ready?globalThis.__n4Owner:null,ready:globalThis.__n4Ready});`
      : `export const getSharedReadAccount=()=>globalThis.__n4Owner;`, loader: "js" }));
  } }] });
  const { useSettingsAnswer } = require(output);
  let hook: any, view!: TestRenderer.ReactTestRenderer;
  const seen: unknown[] = [];
  function Harness({ name, read }: { name: string; read: () => Promise<string> }) {
    hook = useSettingsAnswer(name, read); seen.push(hook.answer); return <span>{hook.answer ?? "empty"}</span>;
  }
  try {
    await act(async () => { view = TestRenderer.create(<Harness name="first" read={async () => "first-a"}/>); });
    assert.equal(hook.answer, "first-a");
    const delayed = deferred<string>(); seen.length = 0;
    await act(async () => { view.update(<Harness name="second" read={() => delayed.promise}/>); });
    assert.equal(hook.answer, null); assert.ok(!seen.includes("first-a"));
    const oldWork = deferred<void>(); let newCalls = 0;
    const oldMutation = hook.mutate(() => oldWork.promise);
    state.__n4Owner = "b"; seen.length = 0;
    await act(async () => { view.update(<Harness name="second" read={async () => "second-b"}/>); });
    assert.equal(hook.answer, "second-b"); assert.ok(!seen.includes("first-a"));
    await act(async () => { delayed.resolve("late-a"); });
    assert.equal(hook.answer, "second-b");
    const newWork = deferred<void>();
    const newMutation = hook.mutate(() => { newCalls++; return newWork.promise; });
    await act(async () => { oldWork.resolve(); await oldMutation; });
    await hook.mutate(async () => { newCalls++; });
    assert.equal(newCalls, 1, "old actor completion must not unlock the new mutation");
    await act(async () => { newWork.resolve(); await newMutation; });
    assert.equal(hook.answer, "second-b");
    const oldAction = hook.mutate; let unknownWrites = 0, loadingReads = 0;
    state.__n4Ready = false;
    await act(async () => { view.update(<Harness name="second" read={async () => { loadingReads++; return "unknown"; }}/>); });
    await hook.refresh(); await oldAction(async () => { unknownWrites++; });
    assert.equal(hook.answer, null); assert.equal(loadingReads, 0); assert.equal(unknownWrites, 0);
    act(() => view.unmount());
    state.__n4Ready = false; seen.length = 0; let unknownReads = 0;
    await act(async () => { view = TestRenderer.create(<Harness name="second" read={async () => { unknownReads++; return "unknown"; }}/>); });
    assert.equal(hook.answer, null, "a loading session must not relabel a previous actor's cached answer as anonymous");
    assert.ok(!seen.includes("second-b")); assert.equal(unknownReads, 0);
  } finally {
    if (view) act(() => view.unmount());
    assert.equal(listeners.get("focus")?.size ?? 0, 0);
    if (oldWindow === undefined) Reflect.deleteProperty(globalThis, "window"); else Reflect.set(globalThis, "window", oldWindow);
    state.__n4Ready = true;
    await rm(dir, { recursive: true, force: true });
  }
});
