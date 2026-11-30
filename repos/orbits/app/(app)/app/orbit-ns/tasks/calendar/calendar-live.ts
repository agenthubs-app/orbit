"use client";

// Task › カレンダー 新风格页 ← 现有接口（WEB-1TO1-PLAN §10 NSW4-E「接现有数据」）。与旧 CalendarWorkspace 同一套读取：
//   Orbit 予定 = /api/schedule-items?scope=calendar（面談 / 参加予定のイベント / 個人）· Google = /api/calendar/external-events（只读）
//   useCalendarPage（同一缓存与重读：写后 / 别处改了日历时按区重读）+ calendarDaysView（按本地日子切分、终日、跨日）。
// 页头 / 右栏 = useNsTaskChrome（与 To-do 同一批接口）。
import { useMemo } from "react";

import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import { calendarDaysView, type CalendarDayEntry } from "../../../orbit-2026/calendar/calendar-view-model";
import { useCalendarPage } from "../../../orbit-2026/calendar/useCalendarPage";
import { nsTaskClock, useNsTaskChrome, type NsTaskChrome } from "../tasks-live";
import type { NsCalBanner, NsCalDay, NsCalEntry, NsCalKind, NsCalMode, NsCalendarVM } from "./calendar-vm";

const KIND: Record<CalendarDayEntry["kind"], NsCalKind> = { meeting: "mt", event: "ev", personal: "pv", external: "gg" };
const pad = (n: number) => String(n).padStart(2, "0");
const hm = (minute: number) => `${pad(Math.floor(minute / 60) % 25)}:${pad(Math.round(minute % 60))}`;

function toEntry(item: CalendarDayEntry): NsCalEntry {
  return {
    key: item.key, kind: KIND[item.kind], title: item.title, allDay: item.allDay,
    start: item.startMinute, end: Math.max(item.endMinute, item.startMinute), startText: item.allDay ? "" : item.timeLabel || hm(item.startMinute), endText: item.allDay ? "" : hm(Math.max(item.endMinute, item.startMinute)),
    location: item.location?.trim() || null,
    href: item.kind === "event" ? `/app/events/${encodeURIComponent(item.sourceId)}` : null,
    source: { id: item.id, sourceId: item.sourceId },
  };
}

export interface NsCalendarLive { vm: NsCalendarVM; chrome: NsTaskChrome; refresh: () => void }

export function useNsCalendarLive(date: string, mode: NsCalMode, language: OrbitLanguage): NsCalendarLive {
  const clock = useMemo(() => nsTaskClock(), []);
  const chrome = useNsTaskChrome();
  const page = useCalendarPage(clock.timeZone, date, mode, language);
  const connection = page.external.data?.connection ?? "unavailable";
  const vm = useMemo((): NsCalendarVM => {
    const internalReady = page.internal.state === "ready";
    const externalOk = page.external.state === "ready" && connection === "connected";
    let raw: ReturnType<typeof calendarDaysView> = [];
    try {
      raw = calendarDaysView({ date, mode, timeZone: clock.timeZone, language, internal: internalReady ? page.internal.data?.items ?? [] : [], external: externalOk ? page.external.data?.events ?? [] : [] });
    } catch { raw = []; }
    const days: NsCalDay[] = raw.map((d) => ({ date: d.date, dayNumber: d.dayNumber, month: Number(d.date.slice(5, 7)), out: mode === "month" && !d.inMonth, weekday: new Date(`${d.date}T12:00:00Z`).getUTCDay(), entries: d.items.map(toEntry) }));
    const monthEmpty = internalReady && page.external.state !== "loading" && days.every((d) => d.out || d.entries.length === 0);
    let banner: NsCalBanner = null;
    if (page.denied || page.internal.state === "failed") banner = "failed";
    else if (page.external.state === "ready" && connection === "needs_reconnect") banner = "reconnect";
    else if (page.external.state === "failed" || (page.external.state === "ready" && connection === "unavailable")) banner = "googleFailed";
    else if (monthEmpty && mode === "month") banner = "empty";
    else if (page.external.state === "ready" && connection === "not_connected") banner = "notConnected";
    const now = new Date();
    return {
      mode, date, today: clock.today, nowMinute: now.getHours() * 60 + now.getMinutes(), days, banner,
      canConnect: page.external.state === "ready" && (connection === "not_connected" || connection === "needs_reconnect"),
      complete: internalReady && externalOk, monthEmpty: monthEmpty && mode === "month",
      loading: page.internal.state === "loading" || page.internal.state === "idle",
      side: chrome.side, designOnly: false,
    };
  }, [page.internal, page.external, page.denied, connection, date, mode, language, clock, chrome.side]);
  return { vm, chrome, refresh: () => { void page.refresh(); } };
}
