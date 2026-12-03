import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { readNsIOrbitInformation, useNsIOrbitInformation } from "../../app/(app)/app/orbit-ns/iorbit/iorbit-empty-live";
import { clearAnswers, markAllAnswersStale } from "../../app/(app)/app/orbit-last-answer";
import { setSharedReadAccount } from "../../app/(app)/app/orbit-shared-read";

const reply = (data: unknown) => Response.json({ success: true, data });
const information = { goal: "goal", asks: ["investor", "customer"] };
const responses = (url: string) => reply(url === "/api/profile" ? { profile: { seeking: information.asks, bio: "not displayed" } } : { current: { goal: information.goal }, other: "not displayed" });

test("new-user information reads only the settings goal and seeking sources, without writes", async () => {
  const urls: string[] = [];
  const fetcher = (async (url, init) => {
    urls.push(String(url));
    assert.equal(init?.method, undefined);
    assert.equal(init?.cache, "no-store");
    return responses(String(url));
  }) as typeof fetch;
  assert.deepEqual(await readNsIOrbitInformation(fetcher), information);
  assert.deepEqual(urls.sort(), ["/api/agent/plans/v2/summary", "/api/profile"]);
});

test("either failed or malformed displayed source rejects the whole information card", async () => {
  for (const data of [{ profile: { seeking: 42 } }, { profile: { seeking: [null] } }, {}]) {
    await assert.rejects(readNsIOrbitInformation((async url => String(url) === "/api/profile" ? reply(data) : responses(String(url))) as typeof fetch));
  }
  await assert.rejects(readNsIOrbitInformation((async () => Response.json({ success: false }, { status: 503 })) as typeof fetch));
  await assert.rejects(readNsIOrbitInformation((async url => String(url) === "/api/profile" ? responses(String(url)) : reply({ current: { goal: 42 } })) as typeof fetch));
});

test("absent plan or profile remains absent instead of inventing user data", async () => {
  assert.deepEqual(await readNsIOrbitInformation((async url => reply(String(url) === "/api/profile" ? { profile: null } : { current: null })) as typeof fetch), { goal: null, asks: [] });
});

test("the information hook reads only in empty history, hides failed refreshes, and isolates accounts", async () => {
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  const target = new EventTarget();
  globalThis.window = target as unknown as Window & typeof globalThis;
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  let reads = 0;
  let failing = false;
  let shown: ReturnType<typeof useNsIOrbitInformation>;
  globalThis.fetch = (async url => {
    reads++;
    if (failing) throw Error("unavailable");
    return responses(String(url));
  }) as typeof fetch;
  function Probe({ active }: { active: boolean }) { shown = useNsIOrbitInformation(active); return null; }
  let root: ReactTestRenderer | undefined;
  const settle = () => new Promise<void>(resolve => setTimeout(resolve, 10));
  try {
    clearAnswers(); setSharedReadAccount("empty-user");
    await act(async () => { root = create(React.createElement(Probe, { active: false })); await settle(); });
    assert.equal(reads, 0);
    await act(async () => { root!.update(React.createElement(Probe, { active: true })); });
    await act(settle);
    assert.deepEqual(shown!, information);
    assert.equal(reads, 2);
    await act(async () => { root!.update(React.createElement(Probe, { active: false })); });
    assert.equal(shown!, null, "the first conversation removes the empty-state information");
    assert.equal(reads, 2);
    await act(async () => { root!.update(React.createElement(Probe, { active: true })); });
    assert.equal(reads, 2, "fresh account-scoped answer is reused");
    failing = true;
    await act(async () => { markAllAnswersStale(); await settle(); });
    assert.equal(shown!, null, "failed refresh hides the entire card, including an old answer");
    await act(async () => { root!.update(React.createElement(Probe, { active: false })); });
    failing = false;
    const beforeRetry = reads;
    await act(async () => { root!.update(React.createElement(Probe, { active: true })); await settle(); });
    assert.ok(reads > beforeRetry, "a failed answer is never reused as fresh on remount");
    assert.deepEqual(shown!, information);
    failing = true;
    setSharedReadAccount("another-user");
    await act(async () => { root!.update(React.createElement(Probe, { active: true })); });
    assert.equal(shown!, null, "previous account content is never visible");
  } finally {
    await act(async () => root?.unmount());
    globalThis.fetch = originalFetch;
    globalThis.window = originalWindow;
    clearAnswers(); setSharedReadAccount(null);
  }
});
