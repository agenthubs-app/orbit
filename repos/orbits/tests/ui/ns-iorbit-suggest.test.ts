import assert from "node:assert/strict";
import test from "node:test";

import { iorbitSuggestions } from "../../app/(app)/app/orbit-ns/iorbit/iorbit-suggest-live";

// 12-05（W4）画板 5–12 字段表：顺序固定；0 = 不出现；读不到 = 卡照常、不画说明；プラン 只在确认没有进行中的プラン 时出现。
test("iOrbit suggestion stack: fixed order, zero hides, unknown keeps card without count, plan only when confirmed absent", () => {
  assert.deepEqual(iorbitSuggestions(3, 5, 2, false).map((s) => s.key), ["follow", "tasks", "events", "plan"]);
  assert.deepEqual(iorbitSuggestions(0, 0, 0, true), []);
  assert.deepEqual(iorbitSuggestions(null, 0, 4, null), [{ key: "follow", n: null }, { key: "events", n: 4 }]);
  assert.deepEqual(iorbitSuggestions(0, 1, 0, false), [{ key: "tasks", n: 1 }, { key: "plan", n: null }]);
});
