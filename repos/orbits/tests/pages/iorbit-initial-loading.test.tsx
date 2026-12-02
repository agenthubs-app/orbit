import assert from "node:assert/strict";
import test from "node:test";
import { act } from "react-test-renderer";
import { useNsIOrbitLive } from "../../app/(app)/app/orbit-ns/iorbit/iorbit-live";
import { mountAgent } from "./app-agent-characterization-harness";

for (const result of ["conversation", "missing", "failure"] as const) {
  test(`iOrbit keeps its initial skeleton until the requested session settles: ${result}`, async (t) => {
    let screen!: ReturnType<typeof useNsIOrbitLive>;
    function Probe() {
      screen = useNsIOrbitLive({ accountName: null, agentV1: false, initialHistoryOpen: false });
      return null;
    }
    let finish!: (response: Response) => void;
    let fail!: (error: Error) => void;
    const harness = await mountAgent(t, {
      element: <Probe />,
      search: "?session=session%3Aopening",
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
