import assert from "node:assert/strict";
import test from "node:test";

import { createAccountAppearancePreferenceRouteHandlers } from "../../app/api/account/appearance-preference/handlers";
import {
  ACCOUNT_APPEARANCE_PREFERENCE_ERROR_DEFINITIONS,
  type AccountAppearancePreferenceService,
} from "../../features/account-appearance/contract";

function request(method: "GET" | "PUT", { body, cookie }: { body?: unknown; cookie?: string } = {}) {
  return new Request("https://orbit.example/api/account/appearance-preference", {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

const readsDefault: AccountAppearancePreferenceService = {
  async read() { return { success: true, data: { accent: "indigo", background: "accent", updatedAt: null } }; },
  async save() { throw new Error("unused"); },
};

test("the route requires an actor and fails visibly without storage", async () => {
  const anonymous = createAccountAppearancePreferenceRouteHandlers({ createService: () => readsDefault, resolveActor: async () => null });
  assert.equal((await anonymous.GET(request("GET"))).status, 401);
  assert.equal((await anonymous.PUT(request("PUT", { body: {} }))).status, 401);
  const unconfigured = createAccountAppearancePreferenceRouteHandlers({ createService: () => null, resolveActor: async () => ({ id: "a" }) });
  assert.equal((await unconfigured.GET(request("GET"))).status, 503);
});

test("GET returns the standard appearance and refreshes the cookie only when it differs", async () => {
  const route = createAccountAppearancePreferenceRouteHandlers({ createService: () => readsDefault, resolveActor: async () => ({ id: "a" }) });
  const response = await route.GET(request("GET"));
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).data, { accent: "indigo", background: "accent", updatedAt: null });
  const setCookie = response.headers.get("set-cookie") ?? "";
  assert.match(setCookie, /^orbit-appearance=indigo\.accent;/);
  assert.match(setCookie, /Path=\//);
  assert.match(setCookie, /Max-Age=31536000/);
  assert.match(setCookie, /SameSite=lax/i);

  const same = await route.GET(request("GET", { cookie: "orbit-lang=ja; orbit-appearance=indigo.accent" }));
  assert.equal(same.headers.get("set-cookie"), null);
  const stale = await route.GET(request("GET", { cookie: "orbit-appearance=teal.neutral" }));
  assert.match(stale.headers.get("set-cookie") ?? "", /^orbit-appearance=indigo\.accent;/);
});

test("PUT saves for the authenticated actor and sets the cookie; failures leave it alone", async () => {
  const saves: unknown[] = [];
  const service: AccountAppearancePreferenceService = {
    read: readsDefault.read,
    async save({ actorId, input }) {
      saves.push({ actorId, input });
      if ((input as { mutationId?: string }).mutationId === "conflict") {
        return { success: false, error: ACCOUNT_APPEARANCE_PREFERENCE_ERROR_DEFINITIONS.APPEARANCE_PREFERENCE_VERSION_CONFLICT };
      }
      return { success: true, data: { accent: "teal", background: "neutral", updatedAt: "2026-12-01T00:00:00.000Z", mutationId: "m1" } };
    },
  };
  const route = createAccountAppearancePreferenceRouteHandlers({ createService: () => service, resolveActor: async () => ({ id: "actor:put" }) });
  const body = { accent: "teal", background: "neutral", expectedUpdatedAt: null, mutationId: "m1" };
  const response = await route.PUT(request("PUT", { body }));
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).data, { accent: "teal", background: "neutral", updatedAt: "2026-12-01T00:00:00.000Z", mutationId: "m1" });
  assert.match(response.headers.get("set-cookie") ?? "", /^orbit-appearance=teal\.neutral;.*Secure/i);
  assert.deepEqual(saves[0], { actorId: "actor:put", input: body });

  const conflict = await route.PUT(request("PUT", { body: { ...body, mutationId: "conflict" } }));
  assert.equal(conflict.status, 409);
  assert.equal(conflict.headers.get("set-cookie"), null);
});
