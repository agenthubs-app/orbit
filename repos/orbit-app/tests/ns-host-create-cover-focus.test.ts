import assert from "node:assert/strict";
import test from "node:test";

import { dragFocus } from "../src/ns/pages/host-create/host-create-cover-focus";

test("cover focus matches Web dragFocus for tall images, bounds, and missing dimensions", () => {
  const box = { width: 44, height: 44 };
  const tall = { width: 100, height: 300 };
  assert.equal(dragFocus(0.5, 22, box, tall), 0.25);
  assert.equal(dragFocus(0.5, -22, box, tall), 0.75);
  assert.equal(dragFocus(0.25, 88, box, tall), 0);
  assert.equal(dragFocus(0.75, -88, box, tall), 1);
  for (const natural of [{ width: 0, height: 300 }, { width: 100, height: 0 }, box, { width: 100, height: 50 }]) {
    assert.equal(dragFocus(0.4, 22, box, natural), 0.4);
  }
  assert.equal(dragFocus(0.4, 22, { width: 0, height: 44 }, tall), 0.4);
});
