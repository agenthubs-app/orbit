import assert from "node:assert/strict";
import test from "node:test";
import { rumRelease } from "../../app/rum/release";

test("release uses the injected commit prefix and falls back to dev", () => {
  assert.equal(rumRelease("ABCDEF1234567890"), "abcdef123456");
  assert.equal(rumRelease("abcdef1"), "abcdef1");
  for (const value of [undefined, "", "2026-12-06T00:00:00.000Z", "not-a-sha"]) assert.equal(rumRelease(value), "dev");
});
test("content-ready is once per navigation, cold starts at zero and soft starts at click; buffered marks survive lazy reporter", async t => {
  const document = new EventTarget();
  const window = new EventTarget();
  const location = { href: "https://orbit.test/app/home", pathname: "/app/home", search: "", origin: "https://orbit.test" };
  const history = Object.fromEntries(["pushState", "replaceState"].map(method => [method, (_data: unknown, _unused: string, path: string) => {
    const url = new URL(path, location.href); Object.assign(location, { href: url.href, pathname: url.pathname, search: url.search });
  }]));
  for (const [key, value] of Object.entries({ document, window, location, history })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, writable: true, configurable: true });
    t.after(() => { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete (globalThis as any)[key]; });
  }
  let now = 125;
  t.mock.method(performance, "now", () => now);
  t.mock.method(performance, "getEntriesByType", () => []);
  const { contentNavigation, observeRumRouter } = await import("../../app/rum/content-navigation");
  const { markContentReady, observeContentReady } = await import("../../app/rum/content-ready");
  const cold = contentNavigation();
  markContentReady("/app/home"); markContentReady("/app/home");
  const marks: any[] = [];
  const stop = observeContentReady(mark => marks.push(mark)); t.after(stop);
  assert.equal(marks.length, 1); assert.equal(marks[0].value, 125); assert.equal(marks[0].navType, "navigate");
  now = 200;
  const event = new Event("click");
  Object.defineProperties(event, { button: { value: 0 }, target: { value: { closest: () => ({ href: "https://orbit.test/app/tasks?tab=plan", hasAttribute: () => false, target: "" }) } } });
  document.dispatchEvent(event);
  markContentReady("/app/home", cold.id); assert.equal(marks.length, 1, "old page cannot complete new navigation");
  history.pushState(null, "", "/app/tasks?tab=plan");
  now = 850; markContentReady("/app/tasks?tab=plan"); markContentReady("/app/tasks?tab=plan");
  assert.equal(marks.length, 2); assert.equal(marks[1].value, 650); assert.equal(marks[1].navType, "soft"); assert.equal(marks[1].route, "/app/tasks");
  now = 900; history.pushState(null, "", "/app/tasks?tab=todo");
  now = 1000; markContentReady("/app/tasks?tab=plan"); assert.equal(marks.length, 2);
  markContentReady("/app/tasks?tab=todo"); assert.equal(marks[2].value, 100);
  now = 1100; window.dispatchEvent(new Event("popstate"));
  now = 1250; markContentReady("/app/tasks?tab=todo"); assert.equal(marks[3].navType, "back-forward"); assert.equal(marks[3].value, 150);
  history.pushState(null, "", "/app/events");
  assert.equal(marks.length, 4, "URL commit without data-ready does not emit");
  const router = { push(_href: string) {}, replace(_href: string) {} };
  const stopRouter = observeRumRouter(router); t.after(stopRouter);
  now = 1300;
  document.dispatchEvent(Object.assign(new Event("click"), {})); // no primary click metadata
  router.push("/app/contacts");
  now = 1900; history.pushState(null, "", "/app/contacts");
  now = 2000; markContentReady("/app/contacts");
  assert.equal(marks[4].value, 700, "router.push starts before its delayed history commit");
  await Promise.resolve();
  now = 2100; router.replace("/app/events?q=hello%20world");
  now = 2500; history.replaceState(null, "", "/app/events?q=hello%20world");
  markContentReady("/app/events?q=hello+world");
  assert.equal(marks[5].value, 400, "programmatic replace uses call time and canonical query encoding");
});

test("server release is passed as a prop without exposing private env to the client", async t => {
  const previous = process.env.ORBIT_RELEASE_SHA;
  process.env.ORBIT_RELEASE_SHA = "abcdef1234567890";
  t.after(() => { if (previous === undefined) delete process.env.ORBIT_RELEASE_SHA; else process.env.ORBIT_RELEASE_SHA = previous; });
  const { default: Rum } = await import("../../app/rum/rum");
  assert.equal(Rum().props.build, "abcdef123456");
  delete process.env.ORBIT_RELEASE_SHA;
  assert.equal(Rum().props.build, "dev");
});
