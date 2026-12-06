import assert from "node:assert/strict";
import test from "node:test";
import { createRumClient } from "../../app/rum/rum-client";

function browser(t: any, beacon: "ok" | "false" | "absent" | "throw" = "ok") {
  const document = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const window = new EventTarget();
  const location = { href: "https://orbit.test/app/home", pathname: "/app/home", origin: "https://orbit.test" };
  const sent: Blob[] = [], fetched: RequestInit[] = [], frames: (() => void)[] = [];
  const restore: (() => void)[] = [];
  let time = 0;
  for (const [key, value] of Object.entries({ document, window, location, innerWidth: 390,
    navigator: { connection: { effectiveType: "4g" }, ...(beacon === "absent" ? {} : { sendBeacon: (_: string, body: Blob) => { if (beacon === "throw") throw Error("disabled"); if (beacon === "ok") sent.push(body); return beacon === "ok"; } }) },
    fetch: async (_: string, init: RequestInit) => { fetched.push(init); return new Response(null, { status: 204 }); },
    requestAnimationFrame: (fn: () => void) => { frames.push(fn); return frames.length; },
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    restore.push(() => { if (previous) Object.defineProperty(globalThis, key, previous); else delete (globalThis as any)[key]; });
  }
  t.mock.method(performance, "now", () => time);
  const client = createRumClient();
  const stop = client.listen();
  t.after(() => { stop(); for (const reset of restore.reverse()) reset(); });
  return { client, document, window, location, sent, fetched, frames, time: (value: number) => { time = value; } };
}
const vital = { name: "LCP", value: 123.45, rating: "good", navigationType: "navigate" };
test("hidden pages use Beacon, round values and send only anonymous metadata", async t => {
  const b = browser(t);
  b.client.vital(vital);
  b.document.visibilityState = "hidden";
  b.document.dispatchEvent(new Event("visibilitychange"));
  await Promise.resolve();
  const [r] = JSON.parse(await b.sent[0].text());
  assert.deepEqual(Object.keys(r).sort(), ["metric", "value", "rating", "route", "navType", "device", "effectiveType", "build", "ts"].sort());
  assert.equal(r.value, 123.5);
  assert.equal(r.route, "/app/home");
  assert.equal(r.device, "mobile");
  assert.equal(b.fetched.length, 0);
});
test("unavailable, rejected and throwing Beacon fall back to keepalive fetch", async t => {
  for (const mode of ["false", "absent", "throw"] as const) await t.test(mode, async t => {
    const b = browser(t, mode);
    b.client.vital(vital);
    b.window.dispatchEvent(new Event("pagehide"));
    assert.equal(b.fetched.length, 1);
    assert.equal(b.fetched[0].keepalive, true);
    assert.equal(b.fetched[0].credentials, "omit");
    assert.equal(JSON.parse(b.fetched[0].body as string)[0].metric, "LCP");
  });
});
test("batches contain at most 20 metrics and a repeated flush does not resend", async t => {
  const b = browser(t);
  for (let i = 0; i < 45; i++) b.client.vital(vital);
  b.client.flush(); b.client.flush();
  assert.deepEqual(await Promise.all(b.sent.map(async blob => JSON.parse(await blob.text()).length)), [20, 20, 5]);
  for (const blob of b.sent) assert.ok(blob.size <= 8192);
});
test("late Web Vitals callbacks at page hide join the batch; navigationURL is normalized immediately", async t => {
  const b = browser(t);
  b.document.visibilityState = "hidden";
  b.document.dispatchEvent(new Event("visibilitychange"));
  b.client.vital({ ...vital, navigationType: "soft-navigation", navigationURL: "https://orbit.test/e/private-slug?token=secret" });
  await Promise.resolve();
  const [r] = JSON.parse(await b.sent[0].text());
  assert.equal(r.route, "/e/[slug]"); assert.equal(r.navType, "soft");
  b.client.vital({ ...vital, navigationURL: "https://orbit.test/unknown-private-path" });
  b.client.flush(); assert.equal(b.sent.length, 1);
});
function linkEvent(kind: string, path: string, options: Record<string, unknown> = {}) {
  const event = new Event(kind);
  const anchor = { href: new URL(path, "https://orbit.test").href, target: "", hasAttribute: () => false, relList: { contains: () => false } };
  Object.defineProperties(event, Object.fromEntries(Object.entries({ button: 0, target: { closest: () => anchor }, ...options }).map(([key, value]) => [key, { value }])));
  return event;
}
test("only a matching soft pathname change completes after two animation frames", async t => {
  const b = browser(t);
  b.time(10); b.document.dispatchEvent(linkEvent("pointerdown", "/app/contacts/private-id?secret=1"));
  b.time(20); b.document.dispatchEvent(linkEvent("click", "/app/contacts/private-id?secret=1"));
  b.client.navigate("/app/contacts/private-id");
  b.time(90); b.frames.shift()!();
  b.client.flush(); assert.equal(b.sent.length, 0);
  b.time(110); b.frames.shift()!(); b.client.flush();
  const [r] = JSON.parse(await b.sent[0].text());
  assert.equal(r.metric, "route-change"); assert.equal(r.value, 100);
  assert.equal(r.route, "/app/contacts/[id]"); assert.equal(r.navType, "soft");
});
test("external, modified, same-path and hard navigations and superseded frames do not emit", t => {
  const b = browser(t);
  for (const [path, options] of [["https://other.test/app/contacts", {}], ["/app/home#anchor", {}], ["/app/contacts", { ctrlKey: true }], ["/app/contacts", { button: 1 }], ["/privacy", {}]] as const) {
    b.document.dispatchEvent(linkEvent("click", path, options)); b.client.navigate("/app/contacts");
  }
  assert.equal(b.frames.length, 0);
  b.document.dispatchEvent(linkEvent("click", "/app/contacts"));
  b.client.flush(); assert.equal(b.sent.length, 0, "a click alone is not a soft navigation");
  b.client.navigate("/app/contacts"); b.client.navigate("/app/events");
  while (b.frames.length) b.frames.shift()!();
  b.client.flush(); assert.equal(b.sent.length, 0);
});
