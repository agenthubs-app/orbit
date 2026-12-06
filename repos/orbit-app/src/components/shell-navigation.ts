// R05 review M1: the four tab pages always sit alone at the bottom of the stack
// (NAV-V3: five equal tabs). Opening one — from the tab bar, a shortcut, a
// notification or an old Task address pushed by an old screen — first pops every
// stack on the focused path back to its first page, then replaces that page.
// Pushing a tab page instead would pile tab pages up under each other.
// No expo-router import here: page code (and the tests that bundle pages) can use it.

type NavState = { type?: string; index?: number; routes?: readonly { state?: unknown }[] } | undefined;

let latestRootState: NavState;

/** The four tab pages (same as MAIN_TAB_PATHS in view-models/app-navigation; a test keeps them equal). */
export const TAB_PAGE_PATHS: readonly string[] = ["/home", "/contacts", "/events", "/task"];

export function isTabPageHref(href: string): boolean {
  return TAB_PAGE_PATHS.includes(href.split(/[?#]/u)[0] ?? "");
}

/** How many nested stacks on the focused path still have pages to pop (one POP_TO_TOP each). */
export function poppableLevels(state: unknown): number {
  let levels = 0;
  let node = state as NavState;
  while (node && Array.isArray(node.routes)) {
    if (node.type === "stack" && node.routes.length > 1) levels += 1;
    const index = node.index ?? node.routes.length - 1;
    node = node.routes[index]?.state as NavState;
  }
  return levels;
}

/** The root layout (UiRoot, mounted signed in or out) mirrors the root state here. */
export function trackRootNavigationState(state: unknown): void {
  latestRootState = state as NavState;
}

let latestHref: string | null = null;

/** The page being looked at, with its query (OnboardingGateRedirect mirrors it): where a sign-in forced from outside the pages comes back to. */
export function trackCurrentHref(href: string): void {
  latestHref = href;
}

export function currentHref(): string | null {
  return latestHref;
}

type ResetRouter = { dismissAll?: () => void; replace: (href: never) => void };

/**
 * Makes `href` the only page: pops every stack on the focused path, then replaces the first page.
 * Used for tab pages and for auth changes (sign-in, sign-up, onboarding done, sign-out), so no
 * page from before the change — or from the previous account — stays underneath to go back to.
 */
export function resetStackTo(router: ResetRouter, href: string): void {
  for (let level = poppableLevels(latestRootState); level > 0; level -= 1) router.dismissAll?.();
  router.replace(href as never);
}

export function openMainTab(router: ResetRouter, href: string): void {
  resetStackTo(router, href);
}

type StackRoute = { key?: string; name: string; params?: object | undefined };

/**
 * Whether a root-stack route is one of the four tab pages. /home and /task are root routes;
 * /contacts and /events live in the (app) group, whose root route names its page in `screen`.
 */
export function isTabPageRoute(route: StackRoute): boolean {
  if (route.name === "home" || route.name === "task") return true;
  const screen = (route.params as { screen?: unknown } | undefined)?.screen;
  return route.name === "(app)" && (screen === "contacts" || screen === "events");
}

/** iOrbit (/ai): the full-screen layer opened from the bar's centre button (12-05: slides up from the bottom). */
export function isIOrbitRoute(route: StackRoute): boolean {
  if (route.name === "ai") return true; // inside the (app) stack
  const screen = (route.params as { screen?: unknown } | undefined)?.screen;
  return route.name === "(app)" && screen === "ai";
}

type LayerOptions = { animation: "none" | "slide_from_bottom"; animationDuration?: number; gestureEnabled: false };

/**
 * 12-05 iOrbit full-screen layer: it slides up from the bottom (300ms) and closes back down with ✕ / a
 * swipe down on its top bar (no edge swipe). `layer=swap` = swapped in place inside the layer (new chat ↔
 * a conversation): no animation in (the screen sets the slide for its close once shown). A conversation
 * reached from elsewhere (no `layer`) keeps the stack's slide.
 */
export function iorbitLayerScreenOptions(route: StackRoute): LayerOptions | null {
  const params = route.params as { layer?: unknown; params?: { layer?: unknown } } | undefined;
  const conversation = route.name === "ai/[id]";
  if (!conversation && !isIOrbitRoute(route)) return null;
  const layer = conversation || route.name === "ai" ? params?.layer : params?.params?.layer;
  if (conversation && layer !== "open" && layer !== "swap") return null;
  return layer === "swap" ? { animation: "none", gestureEnabled: false } : { animation: "slide_from_bottom", animationDuration: 300, gestureEnabled: false };
}

/**
 * 2026-11-20: first-level pages are reached by tapping only. A tab page always arrives by replacing
 * the bottom page (openMainTab) and appears at once, with no slide. iOrbit is the full-screen layer
 * (iorbitLayerScreenOptions). Every other page keeps the stack's slide.
 */
type StackOptions = { animation?: "none" | "slide_from_bottom"; animationDuration?: number; gestureEnabled?: false };

/** 12-06 TAB-NOANIM: a tab page appears at once (it is always the bottom page of its stack: nothing to swipe back to). */
const TAB_PAGE_OPTIONS: StackOptions = { animation: "none" };

export function rootStackScreenOptions(route: StackRoute): StackOptions {
  if (isTabPageRoute(route)) return TAB_PAGE_OPTIONS;
  return iorbitLayerScreenOptions(route) ?? {};
}

/**
 * The (app) group's own stack. /contacts and /events are its bottom page, so 人脈 ↔ イベント is a
 * REPLACE inside this stack (openMainTab): without this the replace slid in from the side (12-06).
 * iOrbit pushed into this stack keeps the full-screen layer; every other page keeps the slide.
 */
export function appGroupScreenOptions(route: StackRoute): StackOptions {
  if (route.name === "contacts" || route.name === "events") return TAB_PAGE_OPTIONS;
  return iorbitLayerScreenOptions(route) ?? {};
}
