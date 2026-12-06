import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

import { isTabPageHref, openMainTab, poppableLevels, resetStackTo, stackHolding, TAB_PAGE_PATHS, tabPageRoute, trackRootNavigation, trackRootNavigationState } from "../src/components/shell-navigation";
import { MAIN_TAB_PATHS } from "../src/view-models/app-navigation";

// R05 review M1: a tab page always ends up alone at the bottom of the stack.
const root = new URL("..", import.meta.url).pathname;
const stack = (...routes: { state?: unknown }[]) => ({ type: "stack", index: routes.length - 1, routes });

test("counts the stacks on the focused path that still have pages to pop", () => {
  assert.equal(poppableLevels(undefined), 0);
  assert.equal(poppableLevels(stack({})), 0, "one tab page alone");
  assert.equal(poppableLevels(stack({}, {})), 1, "home with Task pushed on top");
  assert.equal(poppableLevels(stack({ state: stack({}, {}) })), 1, "(app) group with a detail page");
  assert.equal(poppableLevels(stack({}, { state: stack({}, {}) })), 2, "a tab page, then the (app) group with two pages");
});

test("without a navigation container, opening a tab page pops every level first, then replaces", () => {
  const calls: string[] = [];
  const router = { dismissAll: () => calls.push("dismissAll"), replace: (href: never) => calls.push("replace " + String(href)) };
  trackRootNavigationState(stack({}, { state: stack({}, {}) }));
  openMainTab(router, "/home");
  assert.deepEqual(calls, ["dismissAll", "dismissAll", "replace /home"]);
  calls.length = 0;
  trackRootNavigationState(stack({}));
  openMainTab(router, "/task?seg=todo");
  assert.deepEqual(calls, ["replace /task?seg=todo"]);
  trackRootNavigationState(undefined);
});

test("the shell's tab-page list is the navigation model's", () => {
  assert.deepEqual([...TAB_PAGE_PATHS].sort(), Object.values(MAIN_TAB_PATHS).sort());
  assert.equal(isTabPageHref("/task?seg=todo"), true);
  assert.equal(isTabPageHref("/tasks/1"), false);
});

test("every way into a tab page goes through openMainTab", () => {
  const read = (file: string) => readFileSync(join(root, file), "utf8");
  assert.match(read("src/ns/NsTabBar.tsx"), /openMainTab\(router, MAIN_TAB_PATHS\[tab\.id\]\)/u, "tab bar (NS: OrbitTabBar draws src/ns/NsTabBar)");
  assert.match(read("app/_layout.tsx"), /trackRootNavigationState\(useRootNavigationState\(\)\)/u, "the root layout mirrors the root state, signed in or out");
  assert.match(read("src/screens/home/HomeDashboardScreen.tsx"), /if \(isTabPageHref\(href\)\) openMainTab\(router, href\)/u, "home shortcuts");
  assert.match(read("src/components/OrbitNotificationsCoordinator.tsx"), /openMainTab\(router, href\)/u, "notifications");
  assert.match(read("src/components/LegacyTaskRedirect.tsx"), /openMainTab\(router, target\)/u, "old Task addresses pushed by old screens");
  assert.match(read("app/followups.tsx"), /withOrbitPrivateRoute\(LegacyTaskRedirect\)/u, "/followups");
});

// O2: an auth change (sign-in, sign-up, onboarding done, sign-out, session ended) leaves the new
// root page alone in the stack: no back to login, to pre-sign-in pages or to the previous account's pages.
test("resetStackTo pops every level, then replaces, so the target is the only page", () => {
  const calls: string[] = [];
  const router = { dismissAll: () => calls.push("dismissAll"), replace: (href: never) => calls.push("replace " + String(href)) };
  // Signed in as A: home, a note detail, then settings — then sign out.
  trackRootNavigationState(stack({}, {}, { state: stack({}, {}) }));
  resetStackTo(router, "/account/login");
  assert.deepEqual(calls, ["dismissAll", "dismissAll", "replace /account/login"]);
  trackRootNavigationState(undefined);
});

test("every auth change resets the stack instead of replacing one page", () => {
  const read = (file: string) => readFileSync(join(root, file), "utf8");
  const auth = read("src/screens/profile/AccountAuthScreen.tsx");
  // Password sign-in has two: pending deletion, and the landing after the mustChangePassword check.
  assert.equal((auth.match(/resetStackTo\(router, /gu) ?? []).length, 5, "password sign-in (×2), sign-up (×2: with and without the mail popup), Google");
  assert.equal((read("src/screens/profile/ChangePasswordScreen.tsx").match(/resetStackTo\(router, /gu) ?? []).length, 2, "after the change (signed in again or back to login); skip");
  assert.doesNotMatch(auth, /router\.replace\([^)]*nextHrefForAccountAuthSubmit\(\{\s*mode(?!: "forgot")/u, "no plain replace after signing in");
  const provider = read("src/api/AuthSessionProvider.tsx");
  assert.equal((provider.match(/resetStackTo\(router, loginHrefReturningTo\(currentHref\(\)\)\)/gu) ?? []).length, 2, "session rejected; offline window over: back to the same page after signing in");
  assert.doesNotMatch(provider, /router\.replace\("\/account\/login"/u);
  for (const file of ["src/account/useAccountSignOut.ts", "src/screens/profile/AccountScreen.tsx", "src/ns/pages/settings/NsRightsScreens.tsx"]) {
    assert.match(read(file), /resetStackTo\(router, "\/account\/login"\)/u, file + " signs out to login as the only page");
  }
  // The finish navigation lives in the shared flow (old view and the new-style NsOnboardingScreen use the same hook).
  const onboarding = read("src/screens/profile/onboarding/use-onboarding-flow.ts");
  assert.match(onboarding, /if \(isTabPageHref\(href\)\) openMainTab\(router, href\);/u, "onboarding done: Home is the only page");
  assert.doesNotMatch(onboarding, /\.replace\(destination/u);
  assert.match(read("src/screens/public/WelcomeScreen.tsx"), /resetStackTo\(router, signedInHref\(/u, "Google from the welcome page");
});

test("first-level pages open by tap only: tab pages appear at once, iOrbit slides up as a full-screen layer, other pages keep their slide", async () => {
  const shell = await import("../src/components/shell-navigation");
  const { isIOrbitRoute, isTabPageRoute, rootStackScreenOptions } = shell;
  assert.equal(isTabPageRoute({ name: "home" }), true);
  assert.equal(isTabPageRoute({ name: "task", params: { seg: "todo" } }), true);
  assert.equal(isTabPageRoute({ name: "(app)", params: { screen: "contacts" } }), true);
  assert.equal(isTabPageRoute({ name: "(app)", params: { screen: "events", params: {} } }), true);
  assert.equal(isTabPageRoute({ name: "(app)", params: { screen: "ai" } }), false, "iOrbit opens as a pushed page");
  assert.equal(isTabPageRoute({ name: "contacts/[id]", params: { id: "1" } }), false);
  assert.deepEqual(rootStackScreenOptions({ key: "settings-1", name: "settings" }), {});
  const tab = { animation: "none" };
  assert.deepEqual(rootStackScreenOptions({ key: "home-1", name: "home" }), tab);
  assert.deepEqual(rootStackScreenOptions({ key: "task-1", name: "task", params: { seg: "memo" } }), tab);
  assert.deepEqual(rootStackScreenOptions({ key: "contacts-1", name: "(app)", params: { screen: "contacts" } }), tab);
  assert.deepEqual(rootStackScreenOptions({ key: "events-1", name: "(app)", params: { screen: "events" } }), tab);
  assert.equal(isIOrbitRoute({ name: "(app)", params: { screen: "ai" } }), true);
  assert.equal(isIOrbitRoute({ name: "ai" }), true, "inside the (app) stack");
  assert.equal(isIOrbitRoute({ name: "ai/[id]", params: { id: "1" } }), false);
  const up = { animation: "slide_from_bottom", animationDuration: 300, gestureEnabled: false };
  assert.deepEqual(rootStackScreenOptions({ key: "ai-1", name: "(app)", params: { screen: "ai", params: { layer: "open" } } }), up, "tab bar opens the layer: slides up 300ms, no edge swipe back");
  assert.deepEqual(rootStackScreenOptions({ key: "ai-3", name: "(app)", params: { screen: "ai", params: { layer: "swap" } } }), { animation: "none", gestureEnabled: false }, "swapped in place inside the layer");
  assert.deepEqual(rootStackScreenOptions({ key: "ai-4", name: "ai/[id]", params: { id: "1", layer: "swap" } }), { animation: "none", gestureEnabled: false });
  assert.deepEqual(rootStackScreenOptions({ key: "ai-5", name: "ai/[id]", params: { id: "1", layer: "open" } }), up, "reopening a generating / drafted conversation");
  assert.deepEqual(rootStackScreenOptions({ key: "ai-2", name: "ai/[id]", params: { id: "1" } }), {}, "a conversation reached from elsewhere keeps the slide");
  for (const gone of ["swipeToMainTab", "swipeDirection", "adjacentTabPath"]) assert.equal(gone in shell, false, `${gone} is gone: no swipe between first-level pages`);
});

test("12-06 TAB-NOANIM: the (app) stack gives 人脈 / イベント the default, so pages pushed over them still slide", async () => {
  const { appGroupScreenOptions } = await import("../src/components/shell-navigation");
  for (const name of ["contacts", "events", "inbox", "profile", "schedule"]) assert.deepEqual(appGroupScreenOptions({ key: `${name}-1`, name }), {}, `${name}: default options`);
  const up = { animation: "slide_from_bottom", animationDuration: 300, gestureEnabled: false };
  assert.deepEqual(appGroupScreenOptions({ key: "ai-1", name: "ai", params: { layer: "open" } }), up, "iOrbit pushed into this stack is still the full-screen layer");
  assert.deepEqual(appGroupScreenOptions({ key: "ai-2", name: "ai", params: { layer: "swap" } }), { animation: "none", gestureEnabled: false });
  const layout = readFileSync(join(root, "app/(app)/_layout.tsx"), "utf8");
  assert.match(layout, /appGroupScreenOptions\(route\)/u, "the (app) stack uses these options");
});

test("no sideways swipe leaves a first-level page", () => {
  const read = (file: string) => readFileSync(join(root, file), "utf8");
  assert.equal(existsSync(join(root, "src/components/MainTabSwipe.native.tsx")), false);
  assert.equal(existsSync(join(root, "src/components/MainTabSwipe.tsx")), false);
  assert.doesNotMatch(read("src/components/AppScreen.tsx"), /MainTabSwipe/u);
  assert.doesNotMatch(read("src/components/ui/Segmented.tsx"), /onSwipePastEdge|onScrollEndDrag/u, "pulling past the last segment does not open the next tab");
  assert.doesNotMatch(read("src/screens/events/v2/EventsHome.tsx"), /onSwipePastEdge|swipeToMainTab/u);
  assert.doesNotMatch(read("src/screens/task/TaskScreen.tsx"), /onSwipePastEdge|swipeToMainTab/u);
  assert.doesNotMatch(read("src/ns/pages/iorbit/NsIOrbitViews.tsx"), /edgeExit/u, "iOrbit has no left-edge swipe");
  assert.match(read("app/(app)/_layout.tsx"), /appGroupScreenOptions\(route\)/u, "(app) stack: tab pages at once, iOrbit layer, others slide");
});

test("12-06 TAB-NOANIM: opening a tab page resets the root stack to that tab (no back slide, no side slide)", () => {
  assert.deepEqual(tabPageRoute("/home"), { name: "home" });
  assert.deepEqual(tabPageRoute("/task?seg=todo"), { name: "task", params: { seg: "todo" } });
  assert.deepEqual(tabPageRoute("/contacts"), { name: "(app)", params: { screen: "contacts" } });
  assert.deepEqual(tabPageRoute("/events?tab=going&q=a%20b"), { name: "(app)", params: { screen: "events", params: { tab: "going", q: "a b" } } });
  assert.equal(tabPageRoute("/contacts/new"), null);

  const rootNames = ["home", "task", "(app)", "contacts/new", "events/[id]"];
  const appStack = { key: "app-1", type: "stack", index: 0, routeNames: ["contacts", "events", "ai", "inbox"], routes: [{}] };
  const rootState = { key: "root-1", type: "stack", index: 1, routeNames: rootNames, routes: [{ state: appStack }, {}] };
  assert.equal(stackHolding(rootState, "(app)")?.key, "root-1");
  assert.equal(stackHolding(rootState, "nowhere"), null);

  const calls: string[] = [];
  const router = { dismissAll: () => calls.push("dismissAll"), replace: (href: never) => calls.push("replace " + String(href)) };
  const actions: unknown[] = [];
  trackRootNavigation({ dispatch: (action) => actions.push(action), isReady: () => true });
  try {
    trackRootNavigationState(rootState);
    openMainTab(router, "/events?tab=going");
    assert.deepEqual(calls, [], "no dismissAll: popping would play the page's back slide");
    const full = { key: "root-1", type: "stack", routeNames: rootNames, preloadedRoutes: [], stale: false, index: 0 };
    assert.deepEqual(actions, [{ type: "RESET", target: "root-1", payload: { ...full, routes: [{ name: "(app)", params: { screen: "events", params: { tab: "going" } } }] } }], "a complete state: the stack keeps its key for the next tap");

    // tab ↔ tab (人脈 → イベント too): the same reset, never a replace inside the (app) stack.
    actions.length = 0;
    trackRootNavigationState({ ...rootState, index: 0, routes: [{ state: appStack }] });
    openMainTab(router, "/contacts");
    assert.deepEqual(actions, [{ type: "RESET", target: "root-1", payload: { ...full, routes: [{ name: "(app)", params: { screen: "contacts" } }] } }]);
    assert.deepEqual(calls, []);
  } finally {
    trackRootNavigation(null);
    trackRootNavigationState(undefined);
  }
  assert.match(readFileSync(join(root, "app/_layout.tsx"), "utf8"), /trackRootNavigation\(useRootContainer\(\)\)/u, "the root layout hands over the container");
});
