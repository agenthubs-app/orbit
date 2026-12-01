import assert from "node:assert/strict";
import test from "node:test";
import { GET, dynamic } from "../../app/api/version/route";

test("deployment identity is uncached, read-only and falls back to dev locally", async () => {
  const previous = process.env.VERCEL_DEPLOYMENT_ID;
  try {
    delete process.env.VERCEL_DEPLOYMENT_ID;
    assert.equal(dynamic, "force-dynamic");
    const local = GET();
    assert.equal(local.status, 200);
    assert.equal(local.headers.get("cache-control"), "no-store, max-age=0");
    assert.deepEqual(await local.json(), { deploymentId: "dev" });
    process.env.VERCEL_DEPLOYMENT_ID = "dpl_n3b_test";
    assert.deepEqual(await GET().json(), { deploymentId: "dpl_n3b_test" });
    process.env.VERCEL_DEPLOYMENT_ID = "";
    assert.deepEqual(await GET().json(), { deploymentId: "dev" });
  } finally {
    if (previous === undefined) delete process.env.VERCEL_DEPLOYMENT_ID;
    else process.env.VERCEL_DEPLOYMENT_ID = previous;
  }
});
