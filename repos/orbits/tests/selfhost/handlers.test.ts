import test from "node:test";
import assert from "node:assert/strict";
import { handler as cards } from "../../shared/runtime-target/handlers/business-card";
import { handler as actions } from "../../shared/runtime-target/handlers/agent-action";
import { handler as passwords } from "../../shared/runtime-target/handlers/password-reset";
import { handler as events } from "../../shared/runtime-target/handlers/event-operations";
import { handler as reminders } from "../../shared/runtime-target/handlers/maintenance";
import { CardWorkPending } from "../../features/acquisition/business-card-queue-worker";
import { AgentActionExecutionPending } from "../../features/agent/runtime/action-queue-worker";
import { PasswordResetDeliveryPending } from "../../features/auth/password-reset-queue-worker";
import { POST } from "../../app/api/queues/business-card/route";

const metadata = { messageId: "local-test-only", deliveryCount: 1 };
test("shared consumers drop malformed wakes without touching providers", async () => {
  for (const handler of [cards, actions, passwords, events, reminders]) {
    await handler.handle({}, metadata);
    assert.equal(handler.retry(new Error("failed"), metadata).afterSeconds, 60);
  }
});
test("shared retry policy preserves business waits and event-operations backoff", () => {
  assert.equal(cards.retry(new CardWorkPending(17), metadata).afterSeconds, 17);
  assert.equal(actions.retry(new AgentActionExecutionPending(23), metadata).afterSeconds, 23);
  assert.equal(passwords.retry(new PasswordResetDeliveryPending(31), metadata).afterSeconds, 31);
  assert.deepEqual([1,2,3,4,5,99].map(deliveryCount => events.retry(new Error(), { ...metadata, deliveryCount }).afterSeconds), [60,120,240,300,300,300]);
});
test("selfhost cannot publicly invoke a queue callback", async () => {
  const previous = process.env.ORBIT_RUNTIME_TARGET;
  process.env.ORBIT_RUNTIME_TARGET = "selfhost";
  try { assert.equal((await POST(new Request("http://localhost/api/queues/business-card", { method: "POST" }))).status, 404); }
  finally { if (previous === undefined) delete process.env.ORBIT_RUNTIME_TARGET; else process.env.ORBIT_RUNTIME_TARGET = previous; }
});

test("selfhost advertises existing server upload and never issues a Blob client token", async () => {
  const { createCardUploadHandlers } = await import("../../app/api/contact-drafts/business-card/uploads/handlers");
  const previous = process.env.ORBIT_RUNTIME_TARGET;
  process.env.ORBIT_RUNTIME_TARGET = "selfhost";
  try {
    const handlers = createCardUploadHandlers({
      resolveActor: async () => ({ id: "local-test-actor" }) as never,
      configured: async () => { assert.fail("selfhost must not configure a Blob token"); },
    });
    const mode = await handlers.mode();
    assert.equal((await mode.json()).data.directUpload, false);
    const response = await handlers.token(new Request("http://localhost/api/contact-drafts/business-card/uploads/token", {
      method: "POST", headers: { origin: "http://localhost", "content-type": "application/json" },
      body: JSON.stringify({ type: "blob.generate-client-token", payload: { pathname: "unused", multipart: true, clientPayload: "00000000-0000-0000-0000-000000000000" } }),
    }));
    assert.equal(response.status, 404);
  } finally { if (previous === undefined) delete process.env.ORBIT_RUNTIME_TARGET; else process.env.ORBIT_RUNTIME_TARGET = previous; }
});
