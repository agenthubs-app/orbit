/** RSI p1 (R0 harness problem 1): every result URL of a named search has a recorded page in the case's replay set. */
import assert from "node:assert/strict";
import test from "node:test";

import { loadWorld, withCompanionPages, type ReplayDefinition } from "./lib/world";

test("a named search brings the companion page of each result URL; a named fetch of that URL wins", () => {
  const all: Record<string, ReplayDefinition> = {
    s: { kind: "search", match: "x", results: [{ title: "a", url: "https://a.test/1" }, { title: "b", url: "https://b.test/2/" }] },
    special: { kind: "fetch", url: "https://a.test/1", text: "named" },
    a1: { companion: true, kind: "fetch", url: "https://a.test/1", text: "companion a" },
    b2: { companion: true, kind: "fetch", url: "https://b.test/2", text: "companion b" },
  };
  const named = (names: string[]) => names.map((name) => ({ ...all[name], name }));
  assert.deepEqual(withCompanionPages(named(["s"]), all).map((r) => r.name), ["s", "a1", "b2"]);
  assert.deepEqual(withCompanionPages(named(["s", "special"]), all).map((r) => r.name), ["s", "special", "b2"]);
  assert.deepEqual(withCompanionPages(named(["special"]), all).map((r) => r.name), ["special"]);
});

test("every search-result URL of the worlds has a recorded page (named or companion)", () => {
  for (const name of ["base-v1", "regular-v1", "large-v1"]) {
    const world = loadWorld(name);
    const fetched = new Set(Object.values(world.webReplay).filter((r) => r.kind === "fetch").map((r) => String(r.url).replace(/\/$/u, "")));
    for (const [replayName, replay] of Object.entries(world.webReplay)) {
      for (const result of replay.results ?? []) assert.ok(fetched.has(result.url.replace(/\/$/u, "")), `${name} ${replayName}: no page for ${result.url}`);
    }
  }
});

test("a fallback search replay comes along with every case, after the named ones; every world has one", () => {
  const all: Record<string, ReplayDefinition> = {
    named: { kind: "search", match: "x", results: [] },
    catchAll: { fallback: true, kind: "search", match: "*", results: [] },
  };
  assert.deepEqual(withCompanionPages([], all).map((r) => r.name), ["catchAll"]);
  assert.deepEqual(withCompanionPages([{ ...all.named, name: "named" }], all).map((r) => r.name), ["named", "catchAll"]);
  for (const name of ["base-v1", "regular-v1", "large-v1", "zh-first-v1", "ja-first-v1", "en-first-v1"]) {
    assert.ok(Object.values(loadWorld(name).webReplay).some((r) => r.kind === "search" && r.fallback === true && r.match === "*"), `${name} has a fallback search`);
  }
});
