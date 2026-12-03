import assert from "node:assert/strict";
import test from "node:test";
import { act } from "react-test-renderer";
import { sendAgentV1, type AgentV1SendInput } from "../../app/(app)/app/orbit-2026/iorbit/action-preview-client";
import { useAgentChat } from "../../app/(app)/app/agent/iorbit-0918/use-agent-chat";
import { useAgentHistory } from "../../app/(app)/app/agent/iorbit-0918/use-agent-history";
import { useNsIOrbitLive } from "../../app/(app)/app/orbit-ns/iorbit/iorbit-live";
import { mountAgent, successReply } from "./app-agent-characterization-harness";

const input: AgentV1SendInput = { sessionId: "session:failure", clientMessageId: "message:failure", locale: "en", message: "Previous question" };
const receiptFor = (body: Record<string, unknown>) => ({ acceptedAt: "2026-12-02T00:00:00.000Z", clientMessageId: body.clientMessageId, protocolVersion: 3, receivedSeq: 1, replayed: false, requestId: "agreq_123abc", sessionId: body.sessionId, status: "queued" });
const failures = [
  { kind: "network", response: () => { throw new TypeError("Failed to fetch"); } },
  { kind: "server5xx", response: () => Response.json({ success: false }, { status: 500 }) },
  { kind: "unavailable503", response: () => Response.json({ success: false }, { status: 503 }) },
  { kind: "other", response: () => Response.json({ success: false }, { status: 400 }) },
] as const;

for (const failure of failures) {
  test(`sendAgentV1 adds ${failure.kind} only when requested; default callers retain their result`, async (t) => {
    t.mock.method(globalThis, "fetch", failure.response);
    assert.deepEqual(await sendAgentV1(input, undefined, { includeFailure: true }), { receipt: null, failureKind: failure.kind });
    if (failure.kind === "network") await assert.rejects(sendAgentV1(input), TypeError);
    else assert.equal(await sendAgentV1(input), null);
  });
}

test("sendAgentV1 retains successful receipts, invalid-body nulls and abort rejections", async (t) => {
  const receipt = receiptFor(input as unknown as Record<string, unknown>);
  t.mock.method(globalThis, "fetch", async () => Response.json({ data: { agentRequest: receipt } }));
  assert.deepEqual(await sendAgentV1(input), receipt);
  assert.deepEqual(await sendAgentV1(input, undefined, { includeFailure: true }), { receipt });
  // Even an unusual non-2xx valid receipt was returned before N1c; keep that value.
  t.mock.method(globalThis, "fetch", async () => Response.json({ data: { agentRequest: receipt } }, { status: 503 }));
  assert.deepEqual(await sendAgentV1(input), receipt);
  assert.deepEqual(await sendAgentV1(input, undefined, { includeFailure: true }), { receipt });
  t.mock.method(globalThis, "fetch", async () => new Response("invalid JSON"));
  assert.equal(await sendAgentV1(input), null);
  assert.deepEqual(await sendAgentV1(input, undefined, { includeFailure: true }), { receipt: null, failureKind: "other" });
  const abort = new DOMException("Aborted", "AbortError");
  t.mock.method(globalThis, "fetch", async () => { throw abort; });
  await assert.rejects(sendAgentV1(input), error => error === abort);
  assert.deepEqual(await sendAgentV1(input, undefined, { includeFailure: true }), { receipt: null, failureKind: "other" });
  const cyclic: any = {};
  cyclic.self = cyclic;
  const invalid = { ...input, pageContext: cyclic };
  assert.deepEqual(await sendAgentV1(invalid, undefined, { includeFailure: true }), { receipt: null, failureKind: "other" }, "local serialization errors are not network failures");
  await assert.rejects(sendAgentV1(invalid), TypeError);
});

for (const agentV1 of [false, true]) for (const failure of failures) {
  test(`chat protocol ${agentV1 ? 3 : 2}: ${failure.kind} is additive and retry resends the previous request`, async (t) => {
    let chat!: ReturnType<typeof useAgentChat>;
    function Probe() {
      const history = useAgentHistory();
      chat = useAgentChat({ agentV1, history, suggests: [] });
      return null;
    }
    let attempts = 0;
    let finish!: (response: Response) => void;
    const harness = await mountAgent(t, { element: <Probe />, conversation: (body) => {
      if (++attempts === 1) return failure.response();
      return new Promise<Response>(resolve => { finish = resolve; });
    } });
    const references = [{ type: "contact" as const, id: "contact:a", start: 0, end: 6 }];
    await act(async () => { await chat.ask("@Alpha previous question", undefined, undefined, undefined, references); });
    const failed = chat.messages.at(-1)!;
    assert.equal(failed.role, "assistant");
    assert.equal(failed.failureKind, failure.kind);
    if (failed.role !== "assistant") throw new Error("Expected failure");
    assert.equal(failed.retryRequest, "@Alpha previous question");
    assert.deepEqual(failed.items, []);
    assert.equal(failed.kind, "people");
    assert.equal(failed.panelTitle, "");
    assert.equal(failed.text, "iOrbit 暂时无法完成这次回复，请稍后再试。");
    const index = chat.messages.length - 1;
    await act(async () => { void chat.ask(failed.retryRequest!, index); void chat.ask(failed.retryRequest!, index); });
    assert.equal(harness.conversationRequests.length, 2, "retry is single-flight even before React paints");
    assert.equal(chat.messages.filter(message => message.role === "user").length, 1);
    assert.equal(harness.conversationRequests[1].clientMessageId, harness.conversationRequests[0].clientMessageId);
    if (agentV1) assert.deepEqual(harness.conversationRequests[1], harness.conversationRequests[0], "protocol 3 retains origin, locale and references");
    else assert.equal(harness.conversationRequests[1].requestId, harness.conversationRequests[0].requestId);
    finish(agentV1 ? Response.json({ data: { agentRequest: receiptFor(harness.conversationRequests[1]) } }) : successReply("Recovered", harness.conversationRequests[1]));
    await harness.settle();
    assert.equal(chat.messages.at(-1)?.failureKind, undefined);
    assert.equal(chat.retryingSend, false);
    await act(async () => chat.newChat());
    assert.deepEqual(chat.messages, []);
  });
}

test("protocol 3 failed retries remain retryable and their busy state stays in the original conversation", async (t) => {
  let chat!: ReturnType<typeof useAgentChat>;
  function Probe() { const history = useAgentHistory(); chat = useAgentChat({ agentV1: true, history, suggests: [] }); return null; }
  let attempts = 0;
  let finish!: (response: Response) => void;
  const harness = await mountAgent(t, { element: <Probe />, conversation: () => {
    attempts += 1;
    if (attempts < 3) return Response.json({ success: false }, { status: attempts === 1 ? 503 : 500 });
    return new Promise<Response>(resolve => { finish = resolve; });
  } });
  await act(async () => { await chat.ask("Previous question"); });
  await act(async () => { await chat.ask("Previous question", 1); });
  assert.equal(chat.messages.at(-1)?.failureKind, "server5xx");
  assert.equal(chat.messages.length, 2);
  assert.deepEqual(harness.conversationRequests[1], harness.conversationRequests[0]);
  await act(async () => { void chat.ask("Previous question", 1); });
  assert.equal(chat.retryingSend, true);
  await act(async () => chat.newChat());
  assert.equal(chat.retryingSend, false);
  finish(Response.json({ success: false }, { status: 503 }));
  await harness.settle();
  assert.deepEqual(chat.messages, []);
});

for (const agentV1 of [false, true]) for (const failure of failures) {
  test(`NS protocol ${agentV1 ? 3 : 2}: ${failure.kind} drives #21 only for transport unavailability`, async (t) => {
    let screen!: ReturnType<typeof useNsIOrbitLive>;
    function Probe() { screen = useNsIOrbitLive({ accountName: null, agentV1, initialHistoryOpen: false }); return null; }
    let attempts = 0;
    const harness = await mountAgent(t, { element: <Probe />, conversation: body => {
      if (++attempts === 1) return failure.response();
      return agentV1 ? Response.json({ data: { agentRequest: receiptFor(body) } }) : successReply("Recovered", body);
    } });
    await act(async () => screen.act.composer.set("Previous question"));
    await act(async () => screen.act.composer.send());
    await harness.settle();
    assert.equal(Boolean(screen.act.composer.unavailable), failure.kind !== "other");
    if (failure.kind === "other") return;
    assert.equal(screen.act.composer.disabled, true);
    await act(async () => screen.act.composer.unavailable!.retry());
    await harness.settle();
    assert.equal(harness.conversationRequests.length, 2);
    assert.equal(harness.conversationRequests[1].message, "Previous question");
    assert.equal(screen.act.composer.unavailable, undefined);
    assert.equal(screen.act.composer.disabled, false);
  });
}
