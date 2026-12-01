import assert from "node:assert/strict";
import test from "node:test";
import { returnFromProfile } from "../../app/(app)/app/orbit-ns/global/memenu-navigation";

test("profile returns through the existing history without inserting settings", () => {
  for (const source of ["/app/home", "/app/contacts", "/app/events", "/app/tasks", "/app/agent", "/app/settings"]) {
    const entries = [source, "/app/profile"];
    returnFromProfile({ back: () => { entries.pop(); }, replace: href => { entries[entries.length - 1] = href; } }, entries.length);
    assert.deepEqual(entries, [source]);
  }
});

test("a profile opened without history replaces itself with home", () => {
  const entries = ["/app/profile"];
  returnFromProfile({ back: () => assert.fail("no previous entry"), replace: href => { entries[0] = href; } }, entries.length);
  assert.deepEqual(entries, ["/app/home"]);
});
