import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

import { settlePull } from "../src/ns/pull-refresh";

// 12-06 TAB-NOANIM: switching to タスク pulled the whole page down (RefreshControl got the
// background sync's `syncing` on every visit). The spinner now only follows the user's own pull.
const root = new URL("..", import.meta.url).pathname;

test("a background read never shows the pull-to-refresh spinner", () => {
  assert.deepEqual(settlePull({ pulled: false, sawBusy: false }, true), { pulled: false, sawBusy: false, wait: false });
  assert.deepEqual(settlePull({ pulled: false, sawBusy: false }, false), { pulled: false, sawBusy: false, wait: false });
});

test("a pull keeps spinning until the read it started ends", () => {
  const pulled = { pulled: true, sawBusy: false };
  assert.deepEqual(settlePull(pulled, false), { pulled: true, sawBusy: false, wait: true }, "read not started yet: wait, then give up");
  const reading = settlePull(pulled, true);
  assert.deepEqual(reading, { pulled: true, sawBusy: true, wait: false });
  assert.deepEqual(settlePull(reading, false), { pulled: false, sawBusy: false, wait: false }, "read done: spinner goes away");
});

test("タスク hands RefreshControl the pull state, not the background sync flag", () => {
  const screen = readFileSync(join(root, "src/ns/pages/task/NsTaskScreen.tsx"), "utf8");
  assert.match(screen, /usePullRefresh\(source\.refreshing,/u);
  assert.match(screen, /refreshing=\{pull\.refreshing\}/u);
  assert.doesNotMatch(screen, /refreshing=\{source\.refreshing\}/u);
});

test("カレンダー / メモ (タスク's own tiles) do the same", () => {
  const calendar = readFileSync(join(root, "src/ns/pages/task-calendar/NsTaskCalendarScreen.tsx"), "utf8");
  assert.match(calendar, /<RefreshControl refreshing=\{pull\.refreshing\} onRefresh=\{pull\.onRefresh\}\/>/u);
  const memo = readFileSync(join(root, "src/ns/pages/task-memo/NsMemoListScreen.tsx"), "utf8");
  assert.match(memo, /refresh=\{\{ refreshing: pull\.refreshing, onRefresh: pull\.onRefresh \}\}/u);
});
