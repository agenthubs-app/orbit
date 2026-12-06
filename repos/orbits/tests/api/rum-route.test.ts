import assert from "node:assert/strict";
import test from "node:test";
import { rumStore } from "../../app/rum/rum-store";
import { POST } from "../../app/api/rum/route";

export const sample = { metric: "LCP", value: 123.4, rating: "good", route: "/app/contacts/[id]", navType: "navigate", device: "desktop", build: "2026-12-06T00:00:00.000Z", ts: 1796515200000 };
let ip = 0;
function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("https://orbit.test/api/rum", { method: "POST", headers: { origin: "https://orbit.test", "x-real-ip": `test-${++ip}`, ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });
}
test("valid anonymous metrics return 204 and log only the whitelisted fields", async (t) => {
  const logs: string[] = [];
  t.mock.method(console, "log", (line: string) => logs.push(line));
  assert.equal((await POST(request([sample]))).status, 204);
  assert.deepEqual(logs, [`[rum] ${JSON.stringify(sample)}`]);
});
test("oversized, malformed, cross-site, missing-origin and non-anonymous records are silently dropped", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const invalid = [
    request("x".repeat(8193)), request("{"), request([sample], { origin: "https://evil.test" }),
    request([sample], { origin: "" }), request([sample], { "sec-fetch-site": "cross-site" }),
    request([{ ...sample, email: "private@example.test" }]), request([{ ...sample, value: 120001 }]),
    request([{ ...sample, value: -1 }]), request([{ ...sample, value: 1.23 }]),
    request([{ ...sample, metric: "CLS", value: 10.1 }]), request([{ ...sample, route: "/app/contacts/private-id" }]),
    request([{ ...sample, route: "/app/contacts/[id]?email=private" }]),
    request([{ ...sample, effectiveType: "private" }]), request([{ ...sample, build: "private@example.test" }]),
    request([{ ...sample, rating: "invalid" }]), request([{ ...sample, ts: "today" }]),
    request(Array(21).fill(sample)), request([sample], { "content-length": "8193" }),
    request([sample], { "sec-fetch-site": "same-site", origin: "https://other.orbit.test" }),
  ];
  for (const req of invalid) assert.equal((await POST(req)).status, 204);
  assert.equal(log.mock.callCount(), 0);
});
test("CLS keeps three decimals; other metrics keep one", async (t) => {
  const logs: string[] = [];
  t.mock.method(console, "log", (line: string) => logs.push(line));
  assert.equal((await POST(request([{ ...sample, metric: "CLS", value: 0.037 }]))).status, 204);
  assert.equal((await POST(request([{ ...sample, metric: "CLS", value: 0.0371 }]))).status, 204);
  assert.equal((await POST(request([{ ...sample, value: 12.34 }]))).status, 204);
  assert.equal(logs.length, 1);
  assert.match(logs[0], /"value":0.037/);
});
test("stream limit applies to bytes even without content-length", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const stream = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(" ".repeat(8192))); c.enqueue(new TextEncoder().encode(JSON.stringify([sample]))); c.close(); } });
  const req = new Request("https://orbit.test/api/rum", { method: "POST", headers: { origin: "https://orbit.test" }, body: stream, duplex: "half" } as RequestInit);
  assert.equal((await POST(req)).status, 204);
  assert.equal(log.mock.callCount(), 0);
});
test("same-origin checks use the public host/protocol behind Next and TLS termination", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  for (const origin of ["https://public.orbit.test", "https://other.test", "http://public.orbit.test"]) {
    const req = new Request("http://localhost:3000/api/rum", { method: "POST", headers: { host: "public.orbit.test", "x-forwarded-proto": "https", origin, "x-real-ip": `proxy-${origin}` }, body: JSON.stringify([sample]) });
    assert.equal((await POST(req)).status, 204);
  }
  assert.equal(log.mock.callCount(), 1);
});
test("limits each IP to 60 records per minute; another IP and the next minute work", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  let now = 1796515200000;
  t.mock.method(Date, "now", () => now);
  for (let n = 0; n < 4; n++) await POST(request(Array(20).fill(sample), { "x-real-ip": "rate-test" }));
  assert.equal(log.mock.callCount(), 60);
  await POST(request([sample]));
  assert.equal(log.mock.callCount(), 61);
  now += 60000;
  await POST(request([sample], { "x-real-ip": "rate-test" }));
  assert.equal(log.mock.callCount(), 62);
});


test("content-ready is persisted as one asynchronous batch; write failure never delays or changes 204", async t => {
  const rows = [{ ...sample, metric: "content-ready", build: "abcdef123456" }];
  t.mock.method(console, "log", () => {});
  const write = t.mock.method(rumStore, "write", async () => { throw Error("database unavailable"); });
  assert.equal((await POST(request(rows))).status, 204);
  assert.equal(write.mock.callCount(), 1);
  assert.deepEqual(write.mock.calls[0].arguments[0], rows);
  write.mock.mockImplementation(() => new Promise<void>(() => {}));
  assert.equal(await Promise.race([POST(request(rows)).then(r => r.status), new Promise(resolve => setTimeout(() => resolve("blocked"), 250))]), 204);
});
