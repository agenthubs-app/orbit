import assert from "node:assert/strict";
import test from "node:test";

import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

test("a duplicate custom slug keeps the live server's error meaning through API localization", async (t) => {
  const script = await bundleScenarios(`
    import { createOrbitApiClient } from "./src/api/client";
    import { createProfilesApi } from "./src/ns/pages/host-profiles/profiles-api";
    import { profileWriteFetch } from "./src/ns/pages/host-profiles/profiles-transport";
    const serverError = { success: false, error: {
      code: "VALIDATION_ERROR", message: "SLUG_TAKEN", context: { reason: "VALIDATION" },
    } };
    const client = createOrbitApiClient({
      baseUrl: "https://profile-fixture.example",
      fetchImpl: profileWriteFetch(async () => new Response(JSON.stringify(serverError), {
        status: 400, headers: { "content-type": "application/json" },
      })),
    });
    const api = createProfilesApi(client);
    const signal = new AbortController().signal;
    window.uiFixture.results = Promise.all([
      api.create({ displayName: "Orbit", slug: "orbit" }, signal),
      api.update("example", { displayName: "Orbit" }, signal),
    ]);
  `, [{
    name: "e4d-profiles-client-boundary",
    setup(plugin) {
      plugin.onResolve({ filter: /\/(useOrbitApiClient|events-api)$/ },
        () => ({ path: "native-host-hooks", namespace: "e4d-profiles-client-boundary" }));
      plugin.onLoad({ filter: /.*/, namespace: "e4d-profiles-client-boundary" },
        () => ({ contents: "export const useOrbitApiClient = () => {}; export const newIdempotencyKey = () => '';" }));
    },
  }]);
  const browser = await launch();
  t.after(() => browser.close());
  const page = await openScenario(browser, script, {});
  assert.deepEqual(await page.evaluate(() => Reflect.get(window, "uiFixture").results), [
    { ok: false, reason: "invalid", code: "SLUG_TAKEN" },
    { ok: false, reason: "invalid", code: "VALIDATION" },
  ]);
});
