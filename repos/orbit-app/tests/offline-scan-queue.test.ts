import assert from "node:assert/strict";
import { mkdtemp, copyFile, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { createServerReachability } from "../src/api/server-reachability";
import type { IngestCardImage } from "../src/view-models/business-card-ingest";
import * as queueModule from "../src/screens/add/scan-upload-queue";

test("offline cards survive a new queue instance and reconnect processes them in order", async (t) => {
  assert.ok(queueModule.createOfflineScanQueue, "scan queue must support durable offline cards");
  const root = await mkdtemp(join(tmpdir(), "orbit-9a-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const image = async (name: string): Promise<IngestCardImage> => {
    const uri = join(root, name);
    await writeFile(uri, name);
    return { uri, cardId: name, side: "front", fileName: name, mimeType: "image/jpeg", rawSize: name.length, clientDigest: name };
  };
  const storage: queueModule.OfflineScanStorage = {
    load: async () => JSON.parse(await readFile(join(root, "queue.json"), "utf8").catch(() => "[]")),
    save: async (rows) => writeFile(join(root, "queue.json"), JSON.stringify(rows)),
    copy: async (uri, key) => copyFile(uri, join(root, key)),
    uri: (key) => join(root, key),
    remove: async (key) => rm(join(root, key), { force: true }),
  };
  const first = await image("first.jpg");
  const second = await image("second.jpg");
  const queue = queueModule.createOfflineScanQueue(storage);
  await queue.finishCapture("batch-a", [first, second], () => 1234);
  await rm(first.uri);
  await rm(second.uri);
  assert.deepEqual(queue.snapshot().map(({ batchId, sequence, capturedAt, status }) => ({ batchId, sequence, capturedAt, status })), [
    { batchId: "batch-a", sequence: 1, capturedAt: 1234, status: "waiting" },
    { batchId: "batch-a", sequence: 2, capturedAt: 1234, status: "waiting" },
  ]);
  const reopened = queueModule.createOfflineScanQueue(storage);
  await reopened.load();
  const files = reopened.snapshot().map((card) => card.images[0]!.uri);
  assert.deepEqual(await Promise.all(files.map((file) => readFile(file, "utf8"))), ["first.jpg", "second.jpg"]);
  let online = false;
  const seen: number[] = [];
  const recognize: queueModule.OfflineScanRecognition = async (card) => {
    seen.push(card.sequence);
    return card.sequence === 2 ? { state: "failed", reason: "image" } : { state: "done" };
  };
  await reopened.drain(() => online, recognize);
  assert.deepEqual(seen, []);
  online = true;
  await Promise.all([reopened.drain(() => online, recognize), reopened.drain(() => online, recognize)]);
  assert.deepEqual(seen, [1, 2]);
  await assert.rejects(readFile(files[0]!), { code: "ENOENT" });
  assert.equal(await readFile(files[1]!, "utf8"), "second.jpg");
  const failed = reopened.snapshot()[0]!;
  assert.equal(failed.reason, "image");
  assert.equal(failed.status, "failed");
  await reopened.retry(failed.id);
  await reopened.drain(() => online, recognize);
  assert.deepEqual(seen, [1, 2, 2]);
  await reopened.remove(failed.id);
  assert.deepEqual(reopened.snapshot(), []);
  await assert.rejects(readFile(files[1]!), { code: "ENOENT" });
  const afterDelete = queueModule.createOfflineScanQueue(storage);
  await afterDelete.load();
  assert.deepEqual(afterDelete.snapshot(), []);
});

test("captures are durable before Done and a crash releases an interrupted capture", async () => {
  const files = new Map<string, string>();
  let rows: readonly queueModule.StoredOfflineScan[] = [];
  const storage: queueModule.OfflineScanStorage = {
    load: async () => [...rows],
    save: async (next) => { rows = next; },
    copy: async (uri, key) => { files.set(key, uri); },
    uri: (key) => key,
    remove: async (key) => { files.delete(key); },
  };
  const queue = queueModule.createOfflineScanQueue(storage);
  assert.equal(typeof queue.saveCapture, "function", "shutter must persist before Done");
  const front = { cardId: "card", side: "front" as const, uri: "temp-front", fileName: "front.jpg", clientDigest: "front", mimeType: "image/jpeg" as const, rawSize: 12 };
  const back = { ...front, side: "back" as const, uri: "temp-back", clientDigest: "back" };
  await queue.saveCapture("interrupted", [front], (image) => image.side === "front" ? 100 : 200);
  await queue.saveCapture("interrupted", [front, back], (image) => image.side === "front" ? 100 : 200);
  assert.equal(files.size, 2);
  assert.equal(rows[0]?.capturedAt, 100);
  await queue.drain(() => true, async () => assert.fail("current camera tray must stay editable until Done"));
  const reopened = queueModule.createOfflineScanQueue(storage);
  const read: string[][] = [];
  await reopened.drain(() => true, async (item) => {
    read.push(item.images.map((image) => image.side!));
    return { state: "done" };
  });
  assert.deepEqual(read, [["front", "back"]]);
  assert.equal(files.size, 0);
});

test("a server reconnect drains the queue without reopening the capture screen", async (t) => {
  const baseUrl = "http://fixture.invalid";
  const reachability = createServerReachability();
  reachability.markUnreachable(baseUrl);
  const files = new Map<string, string>();
  let rows: readonly queueModule.StoredOfflineScan[] = [];
  const queue = queueModule.createOfflineScanQueue({
    load: async () => [...rows],
    save: async (next) => { rows = next; },
    copy: async (uri, key) => { files.set(key, uri); },
    uri: (key) => key,
    remove: async (key) => { files.delete(key); },
  });
  await queue.finishCapture("auto", [{ uri: "photo", fileName: "front.jpg", clientDigest: "front", mimeType: "image/jpeg", rawSize: 12 }], () => 1);
  const recognized: string[] = [];
  assert.equal(typeof queueModule.connectOfflineScanQueue, "function", "reconnect must wire the durable queue to the existing outbox triggers");
  const stop = queueModule.connectOfflineScanQueue({
    queue, baseUrl, reachability,
    appState: { currentState: "active", addEventListener: () => ({ remove() {} }) },
    recognize: () => async (card) => { recognized.push(card.batchId); return { state: "done" }; },
    onError: (error) => assert.fail(String(error)),
  });
  t.after(stop);
  assert.deepEqual(recognized, []);
  const empty = new Promise<void>((resolve) => {
    const unsubscribe = queue.subscribe(() => {
      if (!queue.snapshot().length) { unsubscribe(); resolve(); }
    });
  });
  reachability.markReachable("http://another.invalid");
  assert.deepEqual(recognized, []);
  reachability.markReachable(baseUrl);
  await empty;
  await queue.drain(() => false, async () => assert.fail("reconnect already processed the card"));
  assert.deepEqual(recognized, ["auto"]);
  assert.equal(files.size, 0);
});

test("a failed removal write leaves the failed card and its photo available", async () => {
  const files = new Map<string, string>();
  let rows: readonly queueModule.StoredOfflineScan[] = [];
  let denyWrite = false;
  const storage: queueModule.OfflineScanStorage = {
    load: async () => [...rows],
    save: async (next) => {
      if (denyWrite) throw new Error("manifest write failed");
      rows = next;
    },
    copy: async (uri, key) => { files.set(key, uri); },
    uri: (key) => key,
    remove: async (key) => { files.delete(key); },
  };
  const queue = queueModule.createOfflineScanQueue(storage);
  await queue.finishCapture("failure", [{ uri: "photo", fileName: "front.jpg", clientDigest: "front", mimeType: "image/jpeg", rawSize: 12 }], () => 1);
  await queue.drain(() => true, async () => ({ state: "failed", reason: "image" }));
  const failed = queue.snapshot()[0]!;
  denyWrite = true;
  await assert.rejects(queue.remove(failed.id), /manifest write failed/);
  assert.equal(files.get(failed.images[0]!.uri), "photo");
  assert.equal(queue.snapshot()[0]?.status, "failed");
});
