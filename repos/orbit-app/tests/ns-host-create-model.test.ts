import assert from "node:assert/strict";
import test from "node:test";
import { nsHostCreateFixture } from "../fixtures/ns-host-create-mobile";

test("the three create previews distinguish blank, partial read, and publish confirmation", () => {
  const blank = nsHostCreateFixture(44);
  const partial = nsHostCreateFixture(45);
  const confirmation = nsHostCreateFixture(46);
  assert.equal(blank.import, null);
  assert.equal(blank.confirmation, false);
  assert.ok(partial.import?.missingEnd);
  assert.equal(partial.end, "");
  assert.equal(confirmation.confirmation, true);
  assert.equal(confirmation.import?.missingEnd, false);
  assert.equal(confirmation.end, "21:30");
});
