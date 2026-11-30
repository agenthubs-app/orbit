"use client";

// 会う準備 · 真实数据：与旧 PrepPage 同一接口（GET /api/events/[id]/prep，规则，不调 AI）与同样的本机名刺残り（localStorage）。
// 读写：清单勾选 = PATCH prep/checklist（只翻这一项，失败翻回）；フォロー時間 = 用户点「追加する」才 POST /api/schedule-items。
import { useCallback, useEffect, useState } from "react";

import type { EventPrepChecklistItem, EventPrepPerson, EventPrepResponse } from "../../../../../../shared/contract/event-prep";
import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import { eventRange, parts } from "../../../orbit-2026/events/EventDetail";
import { newIdempotencyKey } from "../../../orbit-2026/events/events-api";
import { journeyApi } from "../../../orbit-2026/events/journey-api";
import type { NsMsg } from "../../ns-text";
import { PX } from "./prep-copy";
import type { NsPrepCheck, NsPrepPerson, NsPrepVM } from "./prep-vm";

const CARDS_KEY = (eventId: string) => `orbit.events.cardsLeft.${eventId}`;
function readCards(eventId: string): number | null {
  try { const v = window.localStorage.getItem(CARDS_KEY(eventId)); return v === null ? null : Number(v); } catch { return null; }
}
export function writeCards(eventId: string, value: number): void {
  try { window.localStorage.setItem(CARDS_KEY(eventId), String(value)); } catch { /* private mode */ }
}

const tokyoDay = (iso: string) => Math.floor((Date.parse(iso) + 9 * 3_600_000) / 86_400_000);
const hm = (iso: string | null | undefined) => parts(iso)?.hm ?? "";
/** 「明日 18:30」（同旧页 prepWhen）。 */
function when(startsAt: string, now: string): NsMsg {
  const diff = tokyoDay(startsAt) - tokyoDay(now);
  const time = hm(startsAt);
  if (diff === 0) return { t: Number(time.slice(0, 2)) >= 17 ? PX.tonightAt : PX.todayAt, p: { time } };
  if (diff === 1) return { t: PX.tomorrowAt, p: { time } };
  const s = parts(startsAt);
  return s ? `${s.month}/${s.day} ${time}` : time;
}
function until(startsAt: string, nowMs: number): NsPrepVM["until"] {
  const left = Math.max(0, Date.parse(startsAt) - nowMs);
  const d = Math.floor(left / 86_400_000);
  const h = Math.floor((left % 86_400_000) / 3_600_000);
  const m = Math.floor((left % 3_600_000) / 60_000);
  if (d > 0) return { big: d, unit: "dh", rest: h };
  if (h > 0) return { big: h, unit: "hm", rest: m };
  return { big: m, unit: "m", rest: 0 };
}
/** 开场前：不认识的人只显示姓（11-30 参加者可见性）。 */
export function familyOnly(name: string): string {
  const first = name.trim().split(/\s+/u)[0] ?? name;
  return first === name.trim() ? `${[...name.trim()][0] ?? ""} ●●` : `${first} ●●`;
}
const HIST_ICON: Record<EventPrepPerson["relation"], string> = { working: "msg", met: "card", none: "clock" };

function person(p: EventPrepPerson, beforeStart: boolean): NsPrepPerson {
  const known = p.relation !== "none";
  return {
    id: p.attendeeId, a: p.initial, seed: p.contactId ? p.contactId : `attendee:${p.attendeeId}`,
    name: p.name, nameM: known || !beforeStart ? p.name : familyOnly(p.name),
    sub: [p.org, p.role].filter(Boolean).join(" · "),
    tag: known ? { k: "offer", l: PX.known } : { k: "goal", l: PX.goal },
    why: p.why, hist: p.history?.trim() ? { icon: HIST_ICON[p.relation], l: p.history.trim() } : null,
    whyLong: p.why, whyBasis: PX.fromSignup, opener: p.opener, openerBasis: PX.opener,
  };
}

function check(item: EventPrepChecklistItem, data: EventPrepResponse): NsPrepCheck {
  const label: NsMsg = item.key === "cards" ? { t: PX.clCards, p: { n: data.cardsRecommended } }
    : item.key === "intro" ? (data.selfIntro?.source === "registration_draft" ? { j: [PX.clIntro, PX.clIntroAi] } : data.selfIntro ? PX.clIntro : { j: [PX.clIntro, PX.clIntroWrite] })
    : item.key === "materials" ? (item.label?.trim() ? { j: [PX.clMaterials, item.label.trim()] } : PX.clMaterials)
    : item.key === "qr" ? PX.clQr
    : data.endsAt ? { j: [PX.clReturn, { t: PX.ends, p: { time: hm(data.endsAt) } }] } : PX.clReturn;
  return { key: item.key, label, done: item.done };
}

/** 当日の席：公開 = 开始前 1 小时（11-29 用户定的公开时刻，E2 后端待授权）；Round 时间取议程里的 Round 项。 */
function seat(data: EventPrepResponse): NsPrepVM["seat"] {
  const start = Date.parse(data.startsAt);
  const pub = Number.isFinite(start) ? new Date(start - 3_600_000).toISOString() : null;
  const p = pub ? parts(pub) : null;
  const agenda = data.agenda ?? [];
  const rounds = agenda.flatMap((item, i) => {
    if (!/round|\u30e9\u30a6\u30f3\u30c9/iu.test(item.title)) return [];
    const m = /round\s*\d+|\u30e9\u30a6\u30f3\u30c9\s*\d+/iu.exec(item.title);
    const next = agenda[i + 1]?.at ?? (data.endsAt ? hm(data.endsAt) : "");
    return [{ l: m ? m[0] : item.title, v: next ? `${item.at}–${next}` : item.at }];
  });
  return { publish: p ? `${p.month}/${p.day} ${p.hm}` : null, rounds, hint: data.seatHint?.trim() || null };
}

export function nsPrepVM(data: EventPrepResponse, nowMs: number, cardsLeft: number | null, language: OrbitLanguage): NsPrepVM {
  const beforeStart = nowMs < Date.parse(data.startsAt);
  return {
    eventId: data.eventId,
    backLabel: data.title,
    sub: { j: [when(data.startsAt, data.now), ...(data.venue?.trim() ? [data.venue.trim()] : [])] },
    mapUrl: data.mapUrl ?? null,
    until: until(data.startsAt, nowMs),
    cards: { left: cardsLeft, rec: data.cardsRecommended },
    people: data.people.map((p) => person(p, beforeStart)),
    follow: data.followupSuggestion ? { when: eventRange(data.followupSuggestion.startsAt, null, language) } : null,
    seat: seat(data),
    checklist: data.checklist.map((item) => check(item, data)),
    sheetIndex: null,
  };
}

export type PrepMissing = "not_found" | "pending" | "unregistered" | "failed";

export function useNsPrepLive(eventId: string) {
  const [data, setData] = useState<EventPrepResponse | null>(null);
  const [missing, setMissing] = useState<PrepMissing | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [cards, setCards] = useState<number | null>(null);
  useEffect(() => {
    setMissing(null);
    void journeyApi.prep(eventId).then((result) => {
      if (result.ok === false) {
        const code = "code" in result ? result.code : undefined;
        setMissing(result.reason === "not_found" ? "not_found" : code === "PREP_PENDING_REVIEW" ? "pending" : code === "PREP_NOT_REGISTERED" ? "unregistered" : "failed");
        return;
      }
      setData(result.data);
      setNowMs(Date.parse(result.data.now));
    });
    setCards(readCards(eventId));
  }, [eventId, attempt]);
  const ticking = nowMs !== null;
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => setNowMs((v) => (v === null ? v : v + 60_000)), 60_000);
    return () => clearInterval(timer);
  }, [ticking]);
  const toggle = useCallback(async (key: EventPrepChecklistItem["key"]): Promise<boolean> => {
    const item = data?.checklist.find((entry) => entry.key === key);
    if (!item) return false;
    const flip = (done: boolean) => setData((cur) => (cur ? { ...cur, checklist: cur.checklist.map((e) => (e.key === key ? { ...e, done } : e)) } : cur));
    flip(!item.done);
    const saved = await journeyApi.checklist(eventId, [{ ...item, done: !item.done }]);
    if (saved.ok) { setData(saved.data); return true; }
    flip(item.done);
    return false;
  }, [data, eventId]);
  const addFollow = useCallback(async (): Promise<boolean> => {
    const s = data?.followupSuggestion;
    if (!s) return false;
    if (data?.sample) return true;
    const response = await fetch("/api/schedule-items", { body: JSON.stringify({ endsAt: s.endsAt, idempotencyKey: newIdempotencyKey(), startsAt: s.startsAt, timeZone: "Asia/Tokyo", title: s.title }), headers: { "content-type": "application/json" }, method: "POST" }).catch(() => null);
    return Boolean(response?.ok);
  }, [data]);
  const saveCards = useCallback((value: number) => { writeCards(eventId, value); setCards(value); }, [eventId]);
  return { data, missing, nowMs, cards, retry: () => setAttempt((v) => v + 1), toggle, addFollow, saveCards };
}
