import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import test from "node:test";
import { createElement } from "react";
import { act, create } from "react-test-renderer";
import { transform } from "esbuild";
import ts from "typescript";

// Compile the actual hook declaration, excluding unrelated chat/provider owners.
// This exercises pending/settled transitions without calling any remote service.
async function usageHook() {
  const source = readFileSync("app/(app)/app/orbit-ns/iorbit/iorbit-live.tsx", "utf8");
  const file = ts.createSourceFile("iorbit-live.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const declaration = file.statements.find(s => ts.isFunctionDeclaration(s) && s.name?.text === "useChatUsage");
  assert.ok(declaration);
  const { code } = await transform(`import {useState,useEffect} from 'react';${declaration.getText(file)};export {useChatUsage};`, { loader: "tsx", format: "cjs" });
  const mod = { exports: {} as { useChatUsage: (key: string) => { usage: unknown; pending: boolean } } };
  new Function("require", "module", "exports", code)(createRequire(resolve("package.json")), mod, mod.exports);
  return mod.exports.useChatUsage;
}

for (const answer of ["success", "empty", "error"] as const) {
  test(`iOrbit usage ${answer} settles the initial skeleton`, async () => {
    const useChatUsage = await usageHook();
    const originalFetch = globalThis.fetch;
    let finish!: (response: Response) => void;
    let fail!: (error: Error) => void;
    globalThis.fetch = () => new Promise<Response>((resolve, reject) => { finish = resolve; fail = reject; });
    let value!: ReturnType<typeof useChatUsage>;
    function Sample() { value = useChatUsage("initial"); return null; }
    let view: ReturnType<typeof create> | undefined;
    try {
      act(() => { view = create(createElement(Sample)); });
      assert.equal(value.pending, true);
      assert.equal(value.usage, null);
      await act(async () => {
        if (answer === "error") fail(new Error("offline"));
        else finish(Response.json({ data: { items: answer === "empty" ? [] : [{ feature: "agent_chat", used: 3, limit: 10 }] } }));
      });
      assert.equal(value.pending, false);
      assert.deepEqual(value.usage, answer === "success" ? { used: 3, left: 7, pct: 30 } : null);
    } finally { act(() => view?.unmount()); globalThis.fetch = originalFetch; }
  });
}
