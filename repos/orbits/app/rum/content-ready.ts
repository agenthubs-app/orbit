"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { contentNavigation, contentNavigationSnapshot, subscribeContentNavigation } from "./content-navigation";
import { normalizeRumRoute } from "./rum-routes";

type ReadyMark = { metric: string; value: number; rating: string; navType: string; route: string; at: number };
const marks: ReadyMark[] = [];
let sink: ((mark: ReadyMark) => void) | undefined;
export function observeContentReady(consumer: (mark: ReadyMark) => void) {
  sink = consumer;
  for (const mark of marks.splice(0)) consumer(mark);
  return () => { if (sink === consumer) sink = undefined; };
}
export function markContentReady(route: string, generation = contentNavigation().id) {
  const nav = contentNavigation();
  const url = new URL(route, location.href);
  const search = url.searchParams.toString();
  const key = url.pathname + (search ? `?${search}` : "");
  const actual = new URL(location.href);
  const actualSearch = actual.searchParams.toString();
  const actualKey = actual.pathname + (actualSearch ? `?${actualSearch}` : "");
  const normalized = normalizeRumRoute(url.pathname);
  if (nav.id !== generation || nav.url !== key || actualKey !== key || nav.reported || !normalized) return;
  const value = performance.now() - nav.start;
  if (value < 0 || value > 120000) return;
  nav.reported = true;
  const mark = { metric: "content-ready", value, rating: value <= 1000 ? "good" : value <= 2500 ? "needs-improvement" : "poor", navType: nav.navType, route: normalized, at: Date.now() };
  if (sink) sink(mark);
  else { marks.push(mark); if (marks.length > 20) marks.shift(); }
}

// A retained page with unchanged data cannot complete a newer navigation.
// Refreshes in the same generation never produce another sample.
export function useContentReady(route: string, content: unknown) {
  const navigation = useSyncExternalStore(subscribeContentNavigation, contentNavigationSnapshot, () => "");
  const previous = useRef<{ id: number; content: unknown }>();
  useEffect(() => {
    const nav = contentNavigation();
    const pathname = location.pathname;
    const search = new URL(location.href).searchParams.toString();
    const url = new URL(route, location.href);
    const matches = pathname === url.pathname && (!url.search || (new URLSearchParams(search).get("tab") ?? "todo") === url.searchParams.get("tab"));
    const stale = previous.current && previous.current.id !== nav.id && previous.current.content === content;
    // Keep the old generation while retained data is still on screen.
    if (stale && content) return;
    previous.current = { id: nav.id, content };
    if (!matches || !content) return;
    const key = pathname + (search ? `?${search}` : "");
    const frame = requestAnimationFrame(() => markContentReady(key, nav.id));
    return () => cancelAnimationFrame(frame);
  }, [route, navigation, content]);
}
