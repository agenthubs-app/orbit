import { observeContentReady } from "./content-ready";
import { normalizeRumRoute } from "./rum-routes";

// Deliberately no storage, user identity, URLs or resource entries in a payload.
export const RUM_SAMPLE_RATE = 1;
type Vital = { name: string; value: number; rating: string; navigationType: string; navigationURL?: string };
type RecordValue = string | number;
export function createRumClient(build = "dev") {
  const queue: Record<string, RecordValue>[] = [];
  let landing: string | null;
  let pending: { path: string; start: number } | undefined;
  let pointer: { path: string; start: number } | undefined;
  let generation = 0;
  const sampled = Math.random() < RUM_SAMPLE_RATE;
  function add(metric: string, value: number, rating: string, navType: string, route: string | null, at = Date.now()) {
    if (!sampled || !route || !Number.isFinite(value) || value < 0 || value > (metric === "CLS" ? 10 : 120000)) return;
    const connection = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection?.effectiveType;
    queue.push({ metric, value: metric === "CLS" ? Math.round(value * 1000) / 1000 : Math.round(value * 10) / 10, rating, route, navType,
      device: innerWidth < 768 ? "mobile" : innerWidth < 1024 ? "tablet" : "desktop",
      ...(connection && /^(slow-2g|2g|3g|4g)$/.test(connection) ? { effectiveType: connection } : {}),
      build, ts: at });
    // Bound memory when a tab stays visible for days.
    if (queue.length > 100) queue.shift();
  }
  function flush() {
    while (queue.length) {
      const body = JSON.stringify(queue.splice(0, 20));
      let sent = false;
      try { sent = navigator.sendBeacon?.("/api/rum", new Blob([body], { type: "application/json" })) ?? false; } catch { /* try keepalive */ }
      if (!sent) void fetch("/api/rum", { method: "POST", body, keepalive: true, credentials: "omit", headers: { "Content-Type": "application/json" } }).catch(() => {});
    }
  }
  function target(event: MouseEvent | PointerEvent) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!anchor || anchor.hasAttribute("download") || (anchor.target && anchor.target !== "_self") || anchor.relList.contains("external")) return;
    const url = new URL(anchor.href, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith("/app") || url.pathname === location.pathname || !normalizeRumRoute(url.pathname)) return;
    return url.pathname;
  }
  function down(event: PointerEvent) {
    const path = target(event);
    pointer = path ? { path, start: performance.now() } : undefined;
    // Do not let an earlier navigation finish after a newer interaction.
    generation++;
    pending = undefined;
  }
  function click(event: MouseEvent) {
    const path = target(event);
    generation++;
    pending = path ? { path, start: pointer?.path === path ? pointer.start : performance.now() } : undefined;
    pointer = undefined;
    // Next Link prevents the native default, so defaultPrevented cannot identify a soft navigation.
    // Only a subsequent usePathname update can complete this measurement.
  }
  function navigate(path: string) {
    const nav = pending;
    pending = undefined;
    const token = ++generation;
    if (!nav || nav.path !== path) return;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (token !== generation) return;
      const value = performance.now() - nav.start;
      add("route-change", value, value <= 1000 ? "good" : value <= 2500 ? "needs-improvement" : "poor", "soft", normalizeRumRoute(path));
    }));
  }
  function listen() {
    landing = normalizeRumRoute(location.pathname);
    const stopContent = observeContentReady(mark => add(mark.metric, mark.value, mark.rating, mark.navType, mark.route, mark.at));
    const hidden = () => { if (document.visibilityState === "hidden") queueMicrotask(flush); };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("click", click, true);
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", flush);
    return () => {
      generation++;
      stopContent();
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("click", click, true);
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", flush);
    };
  }
  function vital(metric: Vital) {
    if (!["TTFB", "FCP", "LCP", "INP", "CLS"].includes(metric.name)) return;
    const type = metric.navigationType;
    const navType = type.startsWith("back-forward") ? "back-forward" : type === "soft-navigation" ? "soft" : ["navigate", "reload", "prerender"].includes(type) ? type : "navigate";
    const path = metric.navigationURL ? new URL(metric.navigationURL, location.href).pathname : navType === "soft" ? location.pathname : null;
    add(metric.name, metric.value, metric.rating, navType, path ? normalizeRumRoute(path) : landing ?? normalizeRumRoute(location.pathname));
  }
  return { vital, listen, navigate, flush };
}
