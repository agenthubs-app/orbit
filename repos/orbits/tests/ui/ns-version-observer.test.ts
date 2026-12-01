import assert from "node:assert/strict";
import test from "node:test";
import { createNsVersionObserver, NS_VERSION_INTERVAL_MS } from "../../app/(app)/app/orbit-ns/global/version-live";

const settle = () => new Promise(resolve => setImmediate(resolve));
function environment() {
  const browser = new EventTarget();
  const document = Object.assign(new EventTarget(), { hidden: false });
  let tick: (() => void) | undefined;
  let response: () => Promise<Response> = async () => Response.json({ deploymentId: "dpl_a" });
  const requests: { url: unknown; init?: RequestInit }[] = [];
  let stopped = 0;
  const env = {
    window: browser, document,
    fetch: (async (url, init) => { requests.push({ url, init }); return response(); }) as typeof fetch,
    every: (callback: () => void, ms: number) => { assert.equal(ms, NS_VERSION_INTERVAL_MS); tick = callback; return () => { stopped++; tick = undefined; }; },
  };
  return { env, requests, browser, document, setResponse: (next: typeof response) => { response = next; }, tick: () => tick?.(), stopped: () => stopped };
}

test("focus, visibility and ten-minute polling compare with the initial deployment; remount preserves baseline", async () => {
  const observe = createNsVersionObserver();
  const h = environment();
  const targets: (string | null)[] = [];
  let stop = observe(id => targets.push(id), h.env);
  await settle();
  assert.equal(NS_VERSION_INTERVAL_MS, 600000);
  assert.deepEqual(targets.slice(), [null]);
  assert.equal(h.requests[0]!.url, "/api/version");
  assert.equal(h.requests[0]!.init!.cache, "no-store");
  h.setResponse(async () => Response.json({ deploymentId: "dpl_b" }));
  h.browser.dispatchEvent(new Event("focus"));
  await settle();
  assert.equal(targets.at(-1), "dpl_b");
  h.document.hidden = true;
  const before = h.requests.length;
  h.tick();
  assert.equal(h.requests.length, before);
  h.document.hidden = false;
  h.document.dispatchEvent(new Event("visibilitychange"));
  await settle();
  assert.equal(targets.at(-1), "dpl_b");
  h.setResponse(async () => Response.json({ deploymentId: "dpl_a" }));
  h.tick();
  await settle();
  assert.equal(targets.at(-1), null);
  stop();
  h.setResponse(async () => Response.json({ deploymentId: "dpl_c" }));
  stop = observe(id => targets.push(id), h.env);
  await settle();
  assert.equal(targets.at(-1), "dpl_c");
  stop();
  assert.equal(h.stopped(), 2);
});

test("failed or malformed reads do not set the baseline or erase a known update", async () => {
  const h = environment();
  const targets: (string | null)[] = [];
  h.setResponse(async () => new Response("unauthorized", { status: 401 }));
  const stop = createNsVersionObserver()(id => targets.push(id), h.env);
  await settle();
  assert.deepEqual(targets.slice(), []);
  for (const body of [{}, { deploymentId: " " }, { deploymentId: 1 }]) {
    h.setResponse(async () => Response.json(body)); h.tick(); await settle();
  }
  assert.deepEqual(targets.slice(), []);
  h.setResponse(async () => Response.json({ deploymentId: "first-good" })); h.tick(); await settle();
  assert.deepEqual(targets.slice(), [null]);
  h.setResponse(async () => Response.json({ deploymentId: "new" })); h.tick(); await settle();
  h.setResponse(async () => { throw new TypeError("network unavailable"); }); h.tick(); await settle();
  assert.deepEqual(targets.slice(), [null, "new"]);
  stop();
});

test("overlapping checks share the pending request and cleanup aborts/ignores late data", async () => {
  const h = environment();
  let answer!: (response: Response) => void;
  h.setResponse(() => new Promise(resolve => { answer = resolve; }));
  const targets: (string | null)[] = [];
  const stop = createNsVersionObserver()(id => targets.push(id), h.env);
  h.tick(); h.browser.dispatchEvent(new Event("focus"));
  assert.equal(h.requests.length, 1);
  stop();
  assert.equal(h.requests[0]!.init!.signal!.aborted, true);
  answer(Response.json({ deploymentId: "late" }));
  await settle();
  h.browser.dispatchEvent(new Event("focus"));
  h.document.dispatchEvent(new Event("visibilitychange"));
  h.tick();
  assert.equal(h.requests.length, 1);
  assert.deepEqual(targets.slice(), []);
});
