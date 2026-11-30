import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const repoRoot = new URL("..", import.meta.url).pathname;
const appLayoutSource = readFileSync(
  join(repoRoot, "app", "(app)", "_layout.tsx"),
  "utf8"
);
const aiScreenSource = readFileSync(
  join(repoRoot, "src", "screens", "ai", "AiScreen.tsx"),
  "utf8"
);
const aiStartSource = readFileSync(
  join(repoRoot, "src", "ns", "pages", "iorbit", "NsIOrbitViews.tsx"),
  "utf8"
);
const badgeHookSource = readFileSync(
  join(repoRoot, "src", "hooks", "useRelationshipInboxBadgeCount.ts"),
  "utf8"
);
const appInboxPath = join(repoRoot, "app", "(app)", "inbox.tsx");
const rootInboxPath = join(repoRoot, "app", "inbox.tsx");
const tabGroupPath = join(repoRoot, "app", "(tabs)");

test("app destinations live in a stack group without bottom tabs", () => {
  assert.equal(existsSync(tabGroupPath), false);
  assert.match(appLayoutSource, /Stack/u);
  assert.doesNotMatch(appLayoutSource, /Tabs|tabBar/u);
});

test("NS iOrbit draws the shared shell (受信箱 in the shell) and its own iOrbit tab bar", () => {
  // 2026-11-30 NS：iOrbit = 底部胶囊的一页（壳层里有受信箱图标，未读点来自 useRelationshipInboxBadgeCount）。
  assert.match(aiStartSource, /tab="iorbit"/u);
  assert.match(aiScreenSource, /inboxUnread: Boolean\(inboxBadge\)/u);
});

test("NS iOrbit no longer lists plan intakes and goals among conversations", () => {
  assert.doesNotMatch(aiStartSource, /planIntakes|planGoals/u);
  assert.doesNotMatch(aiScreenSource, /planFlowHref\("app", intake\.intakeId\)/u);
});

test("the inbox badge delegates native lifecycle wiring to the shared scoped resource", () => {
  // Native subscription wiring only. Count-only HTTP reads, refresh and late
  // responses are exercised in home-dashboard-interactions and inbox-summary.
  assert.match(badgeHookSource, /subscribeInboxBadge/u);
  assert.match(badgeHookSource, /AppState\.addEventListener/u);
  assert.match(badgeHookSource, /server\.baseUrl, actorId, auth\.cookieHeader/u);
  assert.doesNotMatch(badgeHookSource, /ORBIT_API_ENDPOINTS\.proactiveTurns/u);
  assert.doesNotMatch(badgeHookSource, /relationshipCommunicationConversationsPath|ORBIT_API_ENDPOINTS\.notifications/u);
});

test("inbox route lives inside the app group without a duplicate root route", () => {
  assert.equal(existsSync(appInboxPath), true);
  assert.equal(existsSync(rootInboxPath), false);

  const appInboxSource = readFileSync(appInboxPath, "utf8");
  assert.match(appInboxSource, /RelationshipInboxScreen/u);
});

test("the three-step guide returns to Home from the D navigation shell", async () => {
  const { parentForPath } = await import("../src/view-models/app-navigation");
  assert.equal(parentForPath("/start").href, "/home");
});
