import test from "node:test";
import assert from "node:assert/strict";
import { S3Client } from "@aws-sdk/client-s3";
import { createS3Storage, storageKey, s3Configuration } from "../../shared/runtime-target/s3-storage";
import { isSelfhost } from "../../shared/runtime-target";
import { resolveDatabaseRuntimeProfile } from "../../shared/storage/database-runtime-profile";

test("selfhost requires exact opt-in; default runtime profiles stay unchanged", () => {
  assert.equal(isSelfhost({}), false);
  assert.equal(isSelfhost({ ORBIT_RUNTIME_TARGET: "vercel" }), false);
  assert.equal(isSelfhost({ ORBIT_RUNTIME_TARGET: "selfhost" }), true);
  assert.equal(resolveDatabaseRuntimeProfile({ VERCEL: "1" }).poolMax, 5);
  assert.equal(resolveDatabaseRuntimeProfile({}).kind, "local");
  const profile = resolveDatabaseRuntimeProfile({ ORBIT_RUNTIME_TARGET: "selfhost" });
  assert.equal(profile.kind, "selfhost"); assert.equal(profile.poolMax, 4);
  assert.equal(profile.transactionalPoolMax, 3); assert.equal(profile.idleTimeoutMillis, 300000);
});

test("storage preserves keys, scopes historical Blob URLs and rejects traversal/foreign URLs", () => {
  assert.equal(storageKey("orbit-card-images/abc.jpg"), "orbit-card-images/abc.jpg");
  assert.equal(storageKey("https://abc.private.blob.vercel-storage.com/a/b.jpg"), "a/b.jpg");
  for (const key of ["../secret", "/secret", "a/../b", "https://foreign.test/a"]) assert.throws(() => storageKey(key));
  assert.throws(() => s3Configuration({}), /COS_BUCKET/);
});

test("private S3 upload, streamed read, delete and pagination preserve provider semantics", async () => {
  const calls: { name: string; input: Record<string, unknown> }[] = [];
  const storage = createS3Storage({ send: async (command) => {
    calls.push({ name: command.constructor.name, input: command.input });
    if (command.constructor.name === "GetObjectCommand") return { Body: { transformToWebStream: () => new ReadableStream({ start(controller) { controller.enqueue(Buffer.from("image")); controller.close(); } }) } };
    if (command.constructor.name === "ListObjectsV2Command") return { Contents: [{ Key: "a/b", Size: 5 }], IsTruncated: true, NextContinuationToken: "next" };
    return {};
  } } as unknown as Pick<S3Client, "send">, "test-bucket");
  await storage.put("a/b", Buffer.from("image"), { allowOverwrite: false, contentType: "image/jpeg" });
  assert.equal(calls[0].input.IfNoneMatch, "*"); assert.equal(calls[0].input.ACL, undefined);
  const result = await storage.get("a/b"); assert.equal(await new Response(result!.stream).text(), "image");
  await storage.del(["a/b", "a/c"]);
  const page = await storage.list({ prefix: "a/", cursor: "previous" });
  assert.equal(page.cursor, "next"); assert.equal(page.hasMore, true); assert.equal(page.blobs[0].pathname, "a/b");
  assert.equal(calls.at(-1)!.input.ContinuationToken, "previous");
  assert.ok(calls.every(call => call.input.Bucket === "test-bucket"));
});

test("missing private object returns null; access denied fails closed", async () => {
  let status = 404;
  const storage = createS3Storage({ send: async () => { throw { $metadata: { httpStatusCode: status } }; } } as unknown as S3Client, "test");
  assert.equal(await storage.get("a"), null); status = 403;
  await assert.rejects(storage.get("a"));
});

test("COS defaults to virtual-hosted addressing; local substitutes explicitly opt into path-style", async () => {
  const env = { COS_BUCKET: "orbit-files-1552079014", COS_ACCESS_KEY_ID: "test-only", COS_SECRET_ACCESS_KEY: "test-only" };
  for (const style of [undefined, "false", "true"]) {
    const config = s3Configuration({ ...env, COS_FORCE_PATH_STYLE: style });
    assert.equal(config.client.forcePathStyle, style === "true");
    const client = new S3Client(config.client);
    try {
      const storage = createS3Storage(client, config.bucket);
      const url = new URL(await storage.signedReadUrl("private/a.jpg", 120));
      assert.equal(url.hostname, style === "true" ? "cos.ap-tokyo.myqcloud.com" : `${env.COS_BUCKET}.cos.ap-tokyo.myqcloud.com`);
      assert.equal(url.pathname, style === "true" ? `/${env.COS_BUCKET}/private/a.jpg` : "/private/a.jpg");
      assert.equal(url.searchParams.get("X-Amz-Expires"), "120");
      assert.ok(url.searchParams.get("X-Amz-Signature"));
      await assert.rejects(storage.signedReadUrl("a", 0));
    } finally { client.destroy(); }
  }
  assert.throws(() => s3Configuration({ ...env, COS_FORCE_PATH_STYLE: "treu" }), /COS_FORCE_PATH_STYLE/);
});
