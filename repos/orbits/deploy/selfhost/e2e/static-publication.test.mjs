import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { brotliDecompressSync, zstdDecompressSync } from "node:zlib";
import { precompressStatic } from "../precompress-static.mjs";
import { publishStatic } from "../publish-static.mjs";

test("two releases, retry, collision and rollback preserve immutable chunks", async () => {
  const work = await mkdtemp(join(tmpdir(), "orbit-static-test-"));
  try {
    const source = join(work, "source");
    const target = join(work, "static");
    await mkdir(source);
    const old = Buffer.from("console.log('old');\n".repeat(100));
    await writeFile(join(source, "old.js"), old);
    await precompressStatic(source);
    assert.deepEqual(brotliDecompressSync(await readFile(join(source, "old.js.br"))), old);
    assert.deepEqual(zstdDecompressSync(await readFile(join(source, "old.js.zst"))), old);
    await publishStatic(source, target, "blue");
    await publishStatic(source, target, "blue");
    await rm(source, { recursive: true });
    await mkdir(source);
    await writeFile(join(source, "new.js"), "console.log('new');");
    await precompressStatic(source);
    await publishStatic(source, target, "green");
    assert.deepEqual(await readFile(join(target, "merged/_next/static/old.js")), old);
    assert.equal(await readFile(join(target, "merged/_next/static/new.js"), "utf8"), "console.log('new');");
    await writeFile(join(source, "old.js"), "collision");
    await assert.rejects(publishStatic(source, target, "bad"), /Immutable static collision/);
    assert.deepEqual(await readFile(join(target, "merged/_next/static/old.js")), old);
    await assert.rejects(publishStatic(source, target, "../escape"), /Invalid static release/);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
});

test("Next compression is disabled only in selfhost production", () => {
  const app = new URL("../../../", import.meta.url);
  for (const [target, mode, expected] of [["selfhost", "production", false], ["selfhost", "development", true], ["", "production", true]]) {
    const result = spawnSync(process.execPath, ["-e", "process.stdout.write(JSON.stringify(require('./next.config.js').compress !== false))"], {
      cwd: app, encoding: "utf8", env: { ...process.env, ORBIT_RUNTIME_TARGET: target, NODE_ENV: mode },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, JSON.stringify(expected));
  }
});
