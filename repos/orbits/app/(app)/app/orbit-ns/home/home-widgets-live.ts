"use client";
import { useEffect, useState } from "react";
import { todoPageSchema } from "../../../../../shared/api-schema/todo-page";
import { myEventsResponseSchema } from "../../../../../shared/api-schema/events-mine";
import { contactCardSummarySchema } from "../../../../../shared/api-schema/contact-card-page";
import { useHomeResource } from "../../orbit-2026/home/use-home-resource";
import { todoPageView } from "../../orbit-2026/todo/todo-view-model";
import { homeTodoPagePath } from "../../orbit-2026/home/home-model";
import { homeDecisions, homeWeek, homeWeekPath, homeWeekSchema, homeNotes, homeNotesSchema, homeFallbackMoves, homeNextMove, homeWidgetProfileSchema, type HomeWidgetState } from "./home-widgets-model";

export function useHomePending() {
  const read = useHomeResource(homeTodoPagePath(), todoPageSchema);
  const mapped = read.kind === "ready" ? homeDecisions(read.data) : null;
  const state: HomeWidgetState = mapped ? mapped.failed ? { kind: "error" } : { kind: "ready", value: { key: "pending", total: mapped.total, items: mapped.items } } : { kind: read.kind === "error" ? "error" : "loading" };
  return { state, retry: read.retry, page: read.kind === "ready" ? read.data : null };
}
export function useHomeWeek(language: string) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = window.setInterval(() => setNow(new Date()), 60_000); return () => window.clearInterval(id); }, []);
  const read = useHomeResource(homeWeekPath(now, language), homeWeekSchema);
  const state: HomeWidgetState = read.kind === "ready" ? { kind: "ready", value: { key: "week", ...homeWeek(read.data, new Date()) } } : { kind: read.kind };
  return { state, retry: read.retry };
}
export function useHomeNotes() {
  const read = useHomeResource("/api/notes?limit=3&noteKind=all", homeNotesSchema);
  const state: HomeWidgetState = read.kind === "ready" ? { kind: "ready", value: { key: "memo", ...homeNotes(read.data) } } : { kind: read.kind };
  return { state, retry: read.retry };
}
export function useHomeNext() {
  const read = useHomeResource(homeTodoPagePath(), todoPageSchema);
  const item = read.kind === "ready" ? read.data.nextMoves.items[0] : null;
  return { read, item, state: read.kind === "ready" && todoPageView(read.data).nextMoves.state === "failed" ? { kind: "error" } as HomeWidgetState : item && read.kind === "ready" ? { kind: "ready", value: { key: "nextAction", total: read.data.counts.nextMoves, items: read.data.nextMoves.items.map(homeNextMove) } } as HomeWidgetState : null };
}
export function useHomeFallback() {
  const profile = useHomeResource("/api/profile", homeWidgetProfileSchema);
  const upcoming = useHomeResource("/api/events/mine?range=upcoming", myEventsResponseSchema);
  const summary = useHomeResource("/api/contacts/summary", contactCardSummarySchema);
  const sources = [profile, upcoming, summary];
  const state: HomeWidgetState = sources.some(r => r.kind === "loading") ? { kind: "loading" } : sources.some(r => r.kind === "error") ? { kind: "error" } : {
    kind: "ready", value: { key: "nextAction", total: 0, items: homeFallbackMoves(profile.kind === "ready" ? profile.data : null, upcoming.kind === "ready" ? upcoming.data : null, summary.kind === "ready" ? summary.data : null, new Date()) },
  };
  return { state, retry: () => sources.forEach(r => r.retry()) };
}
