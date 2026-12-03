import assert from "node:assert/strict";
import test from "node:test";

test("participant deep links retain all four admission buckets", async () => {
  const { peopleBucket } = await import("../src/ns/pages/host-people/people-model");
  for (const bucket of ["pending", "approved", "waitlisted", "rejected"]) {
    assert.equal(peopleBucket(bucket), bucket);
  }
  assert.equal(peopleBucket("unknown"), null);
  assert.equal(peopleBucket(undefined), null);
});

test("admission actions require an application version and an eligible status", async () => {
  const { peopleDecisions } = await import("../src/ns/pages/host-people/people-model");
  assert.deepEqual(peopleDecisions("pending", 3), ["reject", "waitlist", "approve"]);
  assert.deepEqual(peopleDecisions("waitlisted", 4), ["reject", "approve"]);
  assert.deepEqual(peopleDecisions("approved", 4), []);
  assert.deepEqual(peopleDecisions("pending", 0), []);
  assert.deepEqual(peopleDecisions("pending", null), []);
});

test("participant pages merge by actor id in server order", async () => {
  const { appendPeople } = await import("../src/ns/pages/host-people/people-model");
  const first = { actorId: "first", applicationVersion: 5 };
  const second = { actorId: "second", applicationVersion: 1 };
  assert.deepEqual(appendPeople([first], [{ ...first, applicationVersion: 4 }, second]), [first, second]);
});

test("seat grid preserves capacity at large event sizes", async () => {
  const { hostSeatGrid } = await import("../src/ns/pages/host-people/people-model");
  assert.deepEqual(hostSeatGrid(0, 0), { cells: 0, columns: 0, filled: 0, per: 1 });
  assert.deepEqual(hostSeatGrid(60, 18), { cells: 30, columns: 15, filled: 9, per: 2 });
  assert.deepEqual(hostSeatGrid(63, 70), { cells: 32, columns: 16, filled: 32, per: 2 });
});

test("participant answer measurement can retain the first part of a long word", async () => {
  const { peopleAnswerBoundaries } = await import("../src/ns/pages/host-people/people-model");
  const text = "越境 EC向け";
  assert.deepEqual(peopleAnswerBoundaries(text).map((end) => text.slice(0, end)), [
    "", "越", "越境", "越境 E", "越境 EC", "越境 EC向", "越境 EC向け",
  ]);
});
