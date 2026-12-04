import assert from "node:assert/strict";
import test from "node:test";

import type { NotificationPermission } from "../src/api/contract/reminders";
import { EMPTY_PUSH_PROMPT, type PushPromptMemory } from "../src/ns/pages/app-diff/ns-app-diff-model";
import { pushAfterRegistered, pushAsk, type PushPromptDeps } from "../src/ns/pages/app-diff/push-prompt-flow";

function device(permission: NotificationPermission, choice: "on" | "later", granted: NotificationPermission = "granted") {
  const log = { primers: 0, requests: 0, memory: EMPTY_PUSH_PROMPT as PushPromptMemory };
  const deps: PushPromptDeps = {
    read: async () => permission,
    request: async () => { log.requests += 1; permission = granted; return granted; },
    load: async () => log.memory,
    save: async (memory) => { log.memory = memory; },
    primer: async () => { log.primers += 1; return choice; },
  };
  return { deps, log };
}

test("F board 3: 今はしない never opens the system prompt", async () => {
  const { deps, log } = device("undetermined", "later");
  assert.equal(await pushAsk(deps), "undetermined");
  assert.equal(log.primers, 1);
  assert.equal(log.requests, 0);
  assert.equal(log.memory.asked, true);
});

test("F board 3: 通知をオンにする opens the system prompt once and returns its answer", async () => {
  const { deps, log } = device("undetermined", "on", "provisional");
  assert.equal(await pushAsk(deps), "provisional");
  assert.equal(log.requests, 1);
});

test("F board 3: a decided permission skips the primer (the reminder flow keeps its old result)", async () => {
  for (const permission of ["granted", "denied", "provisional"] as const) {
    const { deps, log } = device(permission, "on");
    assert.equal(await pushAsk(deps), permission);
    assert.equal(log.primers + log.requests, 0);
  }
});

test("F board 3: the card trigger waits for 3 registered cards and asks only once", async () => {
  const { deps, log } = device("undetermined", "later");
  assert.equal(await pushAfterRegistered(deps, 1), null);
  assert.equal(await pushAfterRegistered(deps, 1), null);
  assert.equal(log.primers, 0);
  assert.equal(await pushAfterRegistered(deps, 1), "undetermined");
  assert.equal(log.primers, 1);
  assert.equal(await pushAfterRegistered(deps, 2), null);
  assert.equal(log.primers, 1);
  assert.equal(log.requests, 0);
  assert.equal(log.memory.registered, 5);
  assert.equal(await pushAfterRegistered(deps, 0), null);
});

test("F board 3: the card trigger never asks when the system already decided", async () => {
  const { deps, log } = device("denied", "on");
  assert.equal(await pushAfterRegistered(deps, 5), null);
  assert.equal(log.primers, 0);
});
