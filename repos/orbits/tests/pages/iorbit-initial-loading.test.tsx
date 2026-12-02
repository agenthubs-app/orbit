import assert from "node:assert/strict";
import test from "node:test";
import { act, create } from "react-test-renderer";
import { useNsIOrbitInformation } from "../../app/(app)/app/orbit-ns/iorbit/iorbit-empty-live";
import { clearAnswers } from "../../app/(app)/app/orbit-last-answer";
import { setSharedReadAccount } from "../../app/(app)/app/orbit-shared-read";
import { useNsIOrbitLive } from "../../app/(app)/app/orbit-ns/iorbit/iorbit-live";
import { mountAgent } from "./app-agent-characterization-harness";

for (const query of ["session", "c"]) for (const result of ["conversation", "missing", "failure"] as const) {
  test(`iOrbit keeps its initial skeleton until the requested session settles: ${query} / ${result}`, async (t) => {
    let screen!: ReturnType<typeof useNsIOrbitLive>;
    function Probe() {
      screen = useNsIOrbitLive({ accountName: null, agentV1: false, initialHistoryOpen: false });
      return null;
    }
    let finish!: (response: Response) => void;
    let fail!: (error: Error) => void;
    const harness = await mountAgent(t, {
      element: <Probe />,
      search: `?${query}=session%3Aopening`,
      sessionReader: () => new Promise<Response>((resolve, reject) => { finish = resolve; fail = reject; }),
    });
    assert.equal(screen.vm.inChat, false, "the thread is not available yet");
    const before = screen.initializing;
    assert.equal(harness.conversationRequests.length, 0, "opening is read-only");
    if (result === "failure") fail(new Error("offline"));
    else if (result === "missing") finish(Response.json({ success: false }, { status: 404 }));
    else finish(Response.json({ success: true, data: { session: {
      id: "session:opening", title: "Saved conversation", createdAt: "2026-12-02T00:00:00Z", updatedAt: "2026-12-02T00:00:00Z",
      messages: [{ id: "message:opening", role: "user", text: "Saved question" }],
    } } }));
    await harness.settle();
    const after = screen.initializing;
    assert.equal(screen.vm.inChat, result === "conversation");
    if (result === "conversation") assert.equal(screen.vm.turns[0]?.who, "me");
    assert.equal(before, true, "unresolved session must not expose the default welcome page");
    assert.equal(after, false, "success, missing and failed reads all leave the skeleton");
    assert.equal(harness.conversationRequests.length, 0);
  });
}

test("searching an empty history after opening keeps the ready page mounted", async (t) => {
  let screen!: ReturnType<typeof useNsIOrbitLive>;
  function Probe() { screen = useNsIOrbitLive({ accountName: null, agentV1: false, initialHistoryOpen: false }); return null; }
  const harness = await mountAgent(t, { element: <Probe /> });
  assert.equal(screen.initializing, false);
  const originalFetch = globalThis.fetch;
  let finish!: (response: Response) => void;
  t.mock.method(globalThis, "fetch", (input, init) => String(input).startsWith("/api/ai/conversations/sessions?")
    ? new Promise<Response>(resolve => { finish = resolve; }) : originalFetch(input, init));
  await act(async () => screen.act.setSearch("missing"));
  const debounce = harness.timers.find(timer => timer.delay === 250);
  assert.ok(debounce);
  await act(async () => debounce.fire());
  assert.equal(screen.vm.listState, "loading");
  assert.equal(screen.initializing, false, "a later list read must not replace the whole page with the initial skeleton");
  finish(Response.json({ success: true, data: { items: [], hasMore: false, nextCursor: null } }));
  await harness.settle();
  assert.equal(screen.initializing, false);
});

for (const result of ["present", "absent", "failure"] as const) {
  test(`information card reserves its slot until both sources settle: ${result}`, async (t) => {
    const previousWindow = globalThis.window;
    globalThis.window = new EventTarget() as unknown as Window & typeof globalThis;
    clearAnswers(); setSharedReadAccount("U5-loading");
    let shown!: { information: { goal: string | null; asks: string[] } | null; pending: boolean };
    const releases: Array<(value: Response) => void> = [];
    t.mock.method(globalThis, "fetch", () => new Promise<Response>(resolve => releases.push(resolve)));
    function Probe() { shown = useNsIOrbitInformation(true, true); return null; }
    let root: ReturnType<typeof create> | undefined;
    t.after(async () => { await act(async () => root?.unmount()); clearAnswers(); setSharedReadAccount(null); globalThis.window = previousWindow; });
    await act(async () => { root = create(<Probe />); });
    assert.equal(shown.pending, true);
    assert.equal(shown.information, null);
    assert.equal(releases.length, 2);
    await act(async () => releases[0]!(Response.json({ success: true, data: { current: result === "present" ? { goal: "Goal" } : null } })));
    assert.equal(shown.pending, true, "one response must not remove the reserved information card");
    await act(async () => releases[1]!(Response.json(result === "failure" ? { success: false } : { success: true, data: { profile: result === "present" ? { seeking: ["People"] } : null } }, { status: result === "failure" ? 503 : 200 })));
    assert.equal(shown.pending, false, "absent and failed information must also settle");
    assert.deepEqual(shown.information, result === "present" ? { goal: "Goal", asks: ["People"] } : result === "absent" ? { goal: null, asks: [] } : null);
  });
}
