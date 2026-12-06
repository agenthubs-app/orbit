// Raw URLs stay in memory only. Payloads always use the route allowlist.
export type ContentNavigation = { id: number; url: string; start: number; navType: string; reported: boolean };
let current: ContentNavigation | undefined;
let sequence = 0;
const listeners = new Set<() => void>();
const notify = () => { for (const listener of listeners) listener(); };
export function subscribeContentNavigation(listener: () => void) {
  listeners.add(listener);
  contentNavigation();
  return () => { listeners.delete(listener); };
}
export function contentNavigationSnapshot(): string {
  return current ? `${current.id}:${urlKey(location.href)}` : "";
}
let interaction: { url: string; start: number } | undefined;
const urlKey = (url: string) => { const u = new URL(url, location.href); const search = u.searchParams.toString(); return u.pathname + (search ? `?${search}` : ""); };
export function contentNavigation(): ContentNavigation {
  if (!current) {
    const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    current = { id: ++sequence, url: urlKey(location.href), start: 0, navType: entry?.type === "back_forward" ? "back-forward" : entry?.type ?? "navigate", reported: false };
    document.addEventListener("click", event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      interaction = { url: urlKey(location.href), start: performance.now() };
      const click = interaction;
      queueMicrotask(() => { if (interaction === click) interaction = undefined; });
      const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (anchor && !anchor.hasAttribute("download") && (!anchor.target || anchor.target === "_self")) {
        const url = new URL(anchor.href, location.href);
        if (url.origin === location.origin && urlKey(url.href) !== urlKey(location.href)) begin(urlKey(url.href), "soft", interaction.start);
      }
    }, true);
    for (const method of ["pushState", "replaceState"] as const) {
      const original = history[method];
      history[method] = function (...args: Parameters<History[typeof method]>) {
        const before = urlKey(location.href);
        const result = original.apply(this, args);
        const after = urlKey(location.href);
        if (before !== after && current?.url !== after) begin(after, "soft", interaction?.url === before ? interaction.start : performance.now());
        notify();
        return result;
      };
    }
    window.addEventListener("popstate", () => begin(urlKey(location.href), "back-forward", performance.now()));
  }
  return current;
}
function begin(url: string, navType: string, start: number) {
  current = { id: ++sequence, url, start, navType, reported: false };
  interaction = undefined;
  notify();
}

// Observe public router methods so imperative pushes start before RSC commits.
// This also separates programmatic navigations from an unrelated earlier click.
export function observeRumRouter(router: { push: (href: string, options?: { scroll?: boolean }) => void; replace: (href: string, options?: { scroll?: boolean }) => void }) {
  contentNavigation();
  const restores: (() => void)[] = [];
  for (const method of ["push", "replace"] as const) {
    const original = router[method];
    const observed: typeof original = function (href, options) {
      try {
        const url = new URL(href, location.href);
        const key = urlKey(url.href);
        if (url.origin === location.origin && key !== urlKey(location.href) && current?.url !== key) begin(key, "soft", interaction?.url === urlKey(location.href) ? interaction.start : performance.now());
      } catch { /* Observing an invalid href must not change router behavior. */ }
      return original.call(router, href, options);
    };
    router[method] = observed;
    restores.push(() => { if (router[method] === observed) router[method] = original; });
  }
  return () => { for (const restore of restores) restore(); };
}
