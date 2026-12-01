import test from "node:test";
import assert from "node:assert/strict";
import { nsInboxDesignFixture } from "./inbox";
import { nsInbox2DesignFixture } from "./inbox-2";

test("N2 few fixture is a complete two-item list with no implicit selection", () => {
  const base = nsInboxDesignFixture();
  const before = structuredClone(base);
  const result = nsInbox2DesignFixture(base, "few");
  assert.equal(result.notifTotal, 2);
  assert.equal(result.notifsMore, false);
  assert.equal(result.detail, null);
  assert.equal(result.selectedNotif, null);
  assert.equal(result.decisions.length, 0);
  assert.deepEqual(result.notifs.map(n => n.id), ["n1", "n3"]);
  assert.deepEqual(base, before, "fixture transformations cannot mutate the existing P5 fixture");
});

test("source unavailable keeps the notification and its independent target action", () => {
  const result = nsInbox2DesignFixture(nsInboxDesignFixture(), "source-error");
  assert.equal(result.detail?.sourceUnavailable, true);
  assert.equal(result.detail?.source, null);
  assert.equal(result.detail?.id, result.selectedNotif);
  assert.deepEqual(result.detail?.buttons.map(b => b.key), ["open", "dismiss"]);
  assert.equal(result.notifs.length, 7);
});

test("message fixtures retain messages and do not mutate the P5 appointment illustration", () => {
  const base = nsInboxDesignFixture();
  const result = nsInbox2DesignFixture(base, "thread-notifications");
  assert.equal(result.thread?.aptFixture, null);
  assert.deepEqual(result.thread?.days, base.thread?.days);
  assert.notEqual(base.thread?.aptFixture, null);
});
