import test from "node:test";
import assert from "node:assert/strict";
import { S3Client, CreateBucketCommand, DeleteBucketCommand } from "@aws-sdk/client-s3";
import { createS3Storage } from "../../shared/runtime-target/s3-storage";

const endpoint = process.env.ORBIT_SELFHOST_TEST_S3_ENDPOINT;
if (endpoint && !["127.0.0.1", "localhost"].includes(new URL(endpoint).hostname)) throw new Error("S3 integration tests must be local");
test("local S3-compatible service supports private upload/read/list/delete and signed GET", { skip: !endpoint }, async () => {
  const client = new S3Client({ endpoint, region: "ap-tokyo", forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED",
    credentials: { accessKeyId: "local-test-user", secretAccessKey: "local-test-password" } });
  const bucket = `selfhost-01-${Date.now()}`;
  const storage = createS3Storage(client, bucket);
  await client.send(new CreateBucketCommand({ Bucket: bucket }));
  try {
    await storage.put("private/card.jpg", Buffer.from("local-card-fixture"), { contentType: "image/jpeg", allowOverwrite: false });
    const result = await storage.get("private/card.jpg");
    assert.equal(await new Response(result!.stream).text(), "local-card-fixture");
    await assert.rejects(storage.put("private/card.jpg", Buffer.from("conflict"), { allowOverwrite: false }));
    const page = await storage.list({ prefix: "private/" }); assert.equal(page.blobs.length, 1);
    const signed = await storage.signedReadUrl("private/card.jpg", 60);
    const signedResponse = await fetch(signed); assert.equal(await signedResponse.text(), "local-card-fixture");
    const unsigned = new URL(signed); unsigned.search = "";
    assert.equal((await fetch(unsigned)).status, 403);
    await storage.del("private/card.jpg"); assert.equal(await storage.get("private/card.jpg"), null);
  } finally {
    await storage.del("private/card.jpg");
    await client.send(new DeleteBucketCommand({ Bucket: bucket })); client.destroy();
  }
});
