import assert from "node:assert/strict";
import test from "node:test";

import * as recognition from "../src/screens/add/scan-offline-recognition";
import type { OfflineScanCard } from "../src/screens/add/scan-upload-queue";
import { batch, detail as batchDetail, item } from "./helpers/add-fixtures";

test("recognition checkpoints the existing batch before uploading and uses it again after cold start", async () => {
  assert.ok(recognition.recognizeOfflineScan, "offline scan must reuse the batch transport");
  const image = { uri: "file:///document/1.jpg", rawSize: 12, clientDigest: "sha256:" + "a".repeat(64), fileName: "1.jpg", mimeType: "image/jpeg" as const };
  const photo = item("remote", "card-1", "front", 1, {
    id: "image-1", status: "awaiting_upload", rawSize: image.rawSize, rawMimeType: image.mimeType, clientDigest: image.clientDigest,
  });
  const detail = batchDetail(batch("remote", "collecting", 1, { actorId: "owner" }), [photo]);
  const row: OfflineScanCard = { id: "local:1", batchId: "local", sequence: 1, capturedAt: 100, status: "waiting", reason: null, images: [image] };
  const steps: string[] = [];
  const api = {
    createBatch: async (intent) => {
      assert.equal(intent.idempotencyKey, "local:1");
      assert.equal(intent.manifest[0]?.clientDigest, image.clientDigest);
      steps.push("create");
      return { ok: true, data: detail };
    },
    getBatch: async (id, scope) => {
      assert.deepEqual([id, scope], ["remote", "owner"]);
      steps.push("read");
      return { ok: true, data: batchDetail(batch("remote", "completed", 1, { actorId: "owner" }), [
        { ...photo, status: "confirmed", confirmedContactId: "contact-1" },
      ]) };
    },
    uploadPending: async (batch, files) => {
      assert.equal(batch.batch.id, "remote");
      assert.equal(files.get("image-1")?.uri, image.uri);
      steps.push("upload");
      return { uploaded: [{ ...photo, status: "uploaded" }], failed: [], recovery: false, gone: false };
    },
    finalize: async () => {
      steps.push("finalize");
      return { ok: true, data: { ...detail.batch, status: "processing" } };
    },
    retryItem: async () => assert.fail("a completed card must not restart reading"),
    attribution: async () => assert.fail("a completed card has already read attribution"),
    duplicates: async () => assert.fail("a completed card has already checked duplicates"),
    confirmCard: async () => assert.fail("a completed card must not be confirmed twice"),
  } satisfies Parameters<typeof recognition.recognizeOfflineScan>[0]["api"];
  const checkpoint = async (id: string) => { assert.equal(id, "remote"); steps.push("checkpoint"); };
  const options = { api, ownerId: "owner", signal: new AbortController().signal, online: () => true };
  assert.deepEqual(await recognition.recognizeOfflineScan(options, row, checkpoint), { state: "pending" });
  assert.deepEqual(await recognition.recognizeOfflineScan(options, { ...row, remoteId: "remote" }, checkpoint), { state: "done" });
  assert.deepEqual(steps, ["create", "checkpoint", "upload", "finalize", "read"]);
});
