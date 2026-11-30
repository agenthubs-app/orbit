import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";

import { createIntegrationOAuthStateStore } from "../../features/integrations/oauth-state-store";
import {
  createOrbitIntegrationService,
  googleAccountEmailFromIdToken,
  integrationCapabilitiesFor,
} from "../../features/integrations/service";
import {
  validateIntegrationScopes,
  withRequiredIdentityScopes,
} from "../../features/integrations/service-factory";
import { createEncryptedIntegrationTokenVault } from "../../features/integrations/token-vault";
import { createMemoryLiveRecordStore } from "../../shared/storage/live-record-store";

const CLIENT_ID = "client-id.apps.googleusercontent.com";

function idToken(claims: Record<string, unknown>): string {
  const part = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${part({ alg: "RS256", typ: "JWT" })}.${part(claims)}.signature`;
}

const validClaims = {
  iss: "https://accounts.google.com",
  aud: CLIENT_ID,
  sub: "1234567890",
  email: "owner@example.com",
  email_verified: true,
};

test("id_token email is read only when aud, iss and email_verified check out", () => {
  assert.equal(
    googleAccountEmailFromIdToken(idToken(validClaims), CLIENT_ID),
    "owner@example.com",
  );
  assert.equal(
    googleAccountEmailFromIdToken(
      idToken({ ...validClaims, iss: "accounts.google.com" }),
      CLIENT_ID,
    ),
    "owner@example.com",
  );
  assert.equal(
    googleAccountEmailFromIdToken(
      idToken({ ...validClaims, email_verified: undefined }),
      CLIENT_ID,
    ),
    "owner@example.com",
  );
  assert.equal(
    googleAccountEmailFromIdToken(
      idToken({ ...validClaims, aud: "someone-else" }),
      CLIENT_ID,
    ),
    undefined,
  );
  assert.equal(
    googleAccountEmailFromIdToken(
      idToken({ ...validClaims, aud: [CLIENT_ID, "other"] }),
      CLIENT_ID,
    ),
    undefined,
  );
  assert.equal(
    googleAccountEmailFromIdToken(
      idToken({ ...validClaims, iss: "https://evil.example" }),
      CLIENT_ID,
    ),
    undefined,
  );
  assert.equal(
    googleAccountEmailFromIdToken(
      idToken({ ...validClaims, email_verified: false }),
      CLIENT_ID,
    ),
    undefined,
  );
  assert.equal(
    googleAccountEmailFromIdToken(
      idToken({ ...validClaims, email_verified: "false" }),
      CLIENT_ID,
    ),
    undefined,
  );
  assert.equal(googleAccountEmailFromIdToken("not-a-jwt", CLIENT_ID), undefined);
  assert.equal(googleAccountEmailFromIdToken("a.%%%.c", CLIENT_ID), undefined);
  assert.equal(googleAccountEmailFromIdToken(undefined, CLIENT_ID), undefined);
});

test("google calendar scope policy accepts identity-only scopes and always requests them", () => {
  assert.deepEqual(
    validateIntegrationScopes("google_calendar", [
      "openid",
      "email",
      "https://www.googleapis.com/auth/userinfo.email",
      "https://www.googleapis.com/auth/calendar.events",
    ]),
    ["openid", "email", "userinfo.email", "calendar.events"],
  );
  assert.throws(
    () =>
      validateIntegrationScopes("google_calendar", [
        "https://www.googleapis.com/auth/userinfo.profile",
      ]),
    /metadata\/calendar-only/,
  );
  assert.throws(() => validateIntegrationScopes("gmail", ["openid"]));
  assert.deepEqual(
    withRequiredIdentityScopes("google_calendar", [
      "https://www.googleapis.com/auth/calendar.events",
    ]),
    ["openid", "email", "https://www.googleapis.com/auth/calendar.events"],
  );
  assert.deepEqual(
    withRequiredIdentityScopes("google_calendar", [
      "openid",
      "https://www.googleapis.com/auth/userinfo.email",
      "calendar.events",
    ]),
    ["openid", "https://www.googleapis.com/auth/userinfo.email", "calendar.events"],
  );
  assert.deepEqual(withRequiredIdentityScopes("gmail", ["gmail.metadata"]), [
    "gmail.metadata",
  ]);
  assert.deepEqual(
    integrationCapabilitiesFor("google_calendar", [
      "openid",
      "https://www.googleapis.com/auth/userinfo.email",
      "https://www.googleapis.com/auth/calendar.events.readonly",
    ]),
    ["calendar.read"],
  );
});

function harness() {
  const store = createMemoryLiveRecordStore<Record<string, unknown>>();
  const workspaceId = "integration-account-email";
  const userId = "user:integration-account-email";
  const vault = createEncryptedIntegrationTokenVault({
    encryptionKeyBase64: randomBytes(32).toString("base64"),
    store,
    workspaceId,
    userId,
  });
  const service = createOrbitIntegrationService({
    oauthStates: createIntegrationOAuthStateStore({ store, workspaceId, userId }),
    vault,
    configs: {
      google_calendar: {
        authorizationEndpoint: "https://accounts.example/authorize",
        tokenEndpoint: "https://accounts.example/token",
        apiBaseUrl: "https://calendar.example/api",
        clientId: CLIENT_ID,
        clientSecret: "client-secret",
        redirectUri: "https://orbit.example/callback",
        scopes: ["openid", "email", "calendar.events"],
      },
    },
  });
  return { service, store, vault };
}

async function withFetch<T>(
  handler: (url: string) => Response,
  run: () => Promise<T>,
): Promise<T> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (request) => handler(String(request));
  try {
    return await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("exchange stores the id_token email encrypted and listAuthorizations exposes it", async () => {
  const { service, store, vault } = harness();
  assert.match(
    service.authorizationUrl({ provider: "google_calendar", state: "s" }),
    /scope=openid\+email\+calendar.events/,
  );
  const before = (await service.listAuthorizations("2026-12-01T00:00:00.000Z"))
    .find((item) => item.provider === "google_calendar");
  assert.equal(before?.status, "pending");
  assert.equal(before?.accountEmail, null);

  await withFetch(
    () =>
      Response.json({
        access_token: "access",
        refresh_token: "refresh",
        expires_in: 3600,
        scope: "openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/calendar.events",
        token_type: "Bearer",
        id_token: idToken(validClaims),
      }),
    () =>
      service.exchangeCode({
        provider: "google_calendar",
        code: "code",
        now: "2026-12-01T00:00:00.000Z",
      }),
  );
  assert.equal((await vault.get("google_calendar"))?.accountEmail, "owner@example.com");
  const raw = await store.listRecords({
    limit: "unbounded",
    workspaceId: "integration-account-email",
    collectionName: "integrationTokens",
  });
  assert.equal(JSON.stringify(raw).includes("owner@example.com"), false);
  const after = (await service.listAuthorizations("2026-12-01T00:00:01.000Z"))
    .find((item) => item.provider === "google_calendar");
  assert.equal(after?.status, "active");
  assert.equal(after?.accountEmail, "owner@example.com");
  assert.deepEqual(after?.capabilities, ["calendar.read", "calendar.write"]);
  const gmail = (await service.listAuthorizations("2026-12-01T00:00:01.000Z"))
    .find((item) => item.provider === "gmail");
  assert.equal(gmail?.accountEmail, null);
});

test("exchange with a mismatched id_token stores no email", async () => {
  const { service, vault } = harness();
  await withFetch(
    () =>
      Response.json({
        access_token: "access",
        expires_in: 3600,
        id_token: idToken({ ...validClaims, aud: "other-client" }),
      }),
    () =>
      service.exchangeCode({
        provider: "google_calendar",
        code: "code",
        now: "2026-12-01T00:00:00.000Z",
      }),
  );
  const token = await vault.get("google_calendar");
  assert.equal(token?.accessToken, "access");
  assert.equal(token?.accountEmail, undefined);
});

test("old connections without an email expose null until reconnect", async () => {
  const { service, vault } = harness();
  await vault.save(
    "google_calendar",
    {
      accessToken: "old",
      expiresAt: "2099-01-01T00:00:00.000Z",
      scopes: ["calendar.events"],
      tokenType: "Bearer",
    },
    "2026-07-25T00:00:00.000Z",
  );
  const record = (await service.listAuthorizations("2026-12-01T00:00:00.000Z"))
    .find((item) => item.provider === "google_calendar");
  assert.equal(record?.status, "active");
  assert.equal(record?.accountEmail, null);
});

test("refresh keeps the stored email, and a refreshed id_token updates it", async () => {
  const { service, vault } = harness();
  await vault.save(
    "google_calendar",
    {
      accessToken: "expired",
      refreshToken: "refresh",
      expiresAt: "2020-01-01T00:00:00.000Z",
      scopes: ["openid", "email", "calendar.events"],
      tokenType: "Bearer",
      accountEmail: "owner@example.com",
    },
    "2026-07-25T00:00:00.000Z",
  );
  const apiCalls: string[] = [];
  const handler = (idTokenValue?: string) => (url: string) => {
    if (url.endsWith("/token")) {
      return Response.json({
        access_token: "fresh",
        expires_in: 3600,
        ...(idTokenValue ? { id_token: idTokenValue } : {}),
      });
    }
    apiCalls.push(url);
    return Response.json({ items: [] });
  };
  await withFetch(handler(), () => service.checkHealth("google_calendar"));
  let token = await vault.get("google_calendar");
  assert.equal(token?.accessToken, "fresh");
  assert.equal(token?.refreshToken, "refresh");
  assert.equal(token?.accountEmail, "owner@example.com");
  assert.equal(apiCalls.length, 1);

  await vault.save(
    "google_calendar",
    { ...token!, expiresAt: "2020-01-01T00:00:00.000Z" },
    "2026-07-25T00:00:00.000Z",
  );
  await withFetch(
    handler(idToken({ ...validClaims, email: "renamed@example.com" })),
    () => service.checkHealth("google_calendar"),
  );
  token = await vault.get("google_calendar");
  assert.equal(token?.accountEmail, "renamed@example.com");
});
