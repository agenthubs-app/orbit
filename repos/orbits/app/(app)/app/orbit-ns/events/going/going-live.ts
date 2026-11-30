"use client";

// 参加イベント（NSW4-D）← 现有接口（与旧 参加イベント 页签同一组读取；路径与 探す 新页 events-live.ts 相同 = 共用 useHomeResource 缓存）：
//   /api/events/mine?range=upcoming · /api/events/mine?range=past&limit=50 · /api/profile（准备清单）。
// 设计稿上有、接口没有的不显示（见 WEB-1TO1-PLAN §10 NSW4-D「缺」）：人列的「知り合い N」（只有 会いたい人 的人数与头像字 → 写「会いたい人 N」）、
//   过去行的「次の一手 n / m」「会った人 N」。
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";

import { myEventsResponseSchema } from "../../../../../../shared/api-schema/events-mine";
import type { MyEventItem, MyEventsResponse } from "../../../../../../shared/contract/events-mine";
import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { eventsCopy as EC } from "../../../orbit-2026/copy/events";
import { nextGoing } from "../../../orbit-2026/events/events-model";
import { useHomeResource } from "../../../orbit-2026/home/use-home-resource";
import { nsText, type NsText } from "../../ns-text";
import { nsDay, nsDaysLeft, nsWhen } from "../events-live";
import type { NsEventsVM } from "../events-vm";
import { GX } from "./going-copy";
import type { NsEventsHead, NsGoingRow, NsGoingVM } from "./going-vm";

const UPCOMING_PATH = "/api/events/mine?range=upcoming";
const PAST_PATH = "/api/events/mine?range=past&limit=50";
const profileSchema = z.object({
  completeness: z.object({
    card: z.object({ items: z.array(z.object({ key: z.string(), done: z.boolean() }).passthrough()) }).passthrough().optional().catch(undefined),
  }).passthrough().optional().catch(undefined),
}).passthrough();
type ProfileAnswer = z.infer<typeof profileSchema>;

const CHECK_SIGNUP: NsText = { ja: "申し込み", zh: "报名", en: "Sign-up" };
const CHECK_INTRO: NsText = { ja: "自己紹介", zh: "自我介绍", en: "Introduction" };
const CHECK_SEEKING: NsText = { ja: "「求めていること」を書く", zh: "填写「想找什么」", en: "Write what you're looking for" };
const CHECK_SEATS: NsText = { ja: "席とおすすめ（開始 1 時間前に公開）", zh: "座位和推荐（开始前 1 小时公开）", en: "Seats & picks (shown 1 hour before)" };

const TOKYO = 9 * 3_600_000;
export function nsMonthDay(iso: string | null | undefined): { m: number; d: number } | null {
  const ms = Date.parse(iso ?? "");
  if (!Number.isFinite(ms)) return null;
  const t = new Date(ms + TOKYO);
  return { m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}
const attended = (item: MyEventItem) => item.status === "attended" || Boolean(item.selfAttendance);
/** Orbit 的活动（不是外部评估 `assessment:` / 私人活动）：有详情、会う準備、ふりかえり。 */
const orbitEvent = (item: MyEventItem) => !item.privateEvent && !item.eventId.startsWith("assessment:");
const enc = encodeURIComponent;
/** 点行去的地方：私人活动 = 旧页面的私人活动面板；其余 = 接口给的地址。 */
const rowHref = (item: MyEventItem) => (item.privateEvent ? `/app/events?privateEvent=${enc(item.eventId)}` : item.href.startsWith("/app/") ? item.href : `/app${item.href}`);

type Ready<T> = { kind: string; data?: T };
const ready = <T,>(r: Ready<T>): T | null => (r.kind === "ready" ? (r as { data: T }).data : null);

/** 页头（参加予定 / 参加 N 回 / 次）——探す / 参加イベント / 評価 共用；读同一份缓存。 */
export function useNsEventsMine() {
  const upcoming = useHomeResource(UPCOMING_PATH, myEventsResponseSchema as z.ZodType<MyEventsResponse>);
  const past = useHomeResource(PAST_PATH, myEventsResponseSchema as z.ZodType<MyEventsResponse>);
  return { upcoming, past, loading: upcoming.kind === "loading" || past.kind === "loading" };
}

export function headOf(up: MyEventsResponse | null, before: MyEventsResponse | null, nowMs: number, lang: OrbitLanguage): NsEventsHead {
  const items = (up?.items ?? []).filter((i) => i.status !== "cancelled" && i.status !== "rejected");
  const goingCount = up?.upcomingCount ?? items.length;
  const attendedCount = new Set((before?.items ?? []).filter(attended).map((i) => i.eventId)).size;
  const next = nextGoing(items);
  return {
    going: goingCount, attended: attendedCount, tabCount: goingCount + attendedCount,
    next: next ? { date: nsDay(next.startsAt, lang), rest: `${next.title} · ${nsDaysLeft(next.startsAt, nowMs, lang)}` } : null,
  };
}

export function useNsNow(): number {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => { const id = window.setInterval(() => setNowMs(Date.now()), 60_000); return () => window.clearInterval(id); }, []);
  return nowMs;
}

function upcomingRow(item: MyEventItem, nowMs: number, lang: OrbitLanguage): NsGoingRow {
  const p = nsMonthDay(item.startsAt);
  const orbit = orbitEvent(item);
  const tag: NsGoingRow["tag"] = item.status === "registered" || item.status === "attended" ? { k: "offer", l: GX.confirmed }
    : item.status === "pending_review" ? { k: "ask", l: EC.statusPending }
      : item.status === "waitlisted" ? { k: "ask", l: EC.statusWaitlisted }
        : item.status === "planned" ? { k: "plain", l: EC.statusPlanned } : null;
  return {
    id: item.eventId, href: rowHref(item), month: p?.m ?? 0, day: p?.d ?? 0, past: false, title: item.title,
    sub: `${nsWhen(item.startsAt, item.venue, lang, item.allDay === true)} · ${nsDaysLeft(item.startsAt, nowMs, lang)}`,
    tag,
    mm: orbit && (item.status === "registered" || item.status === "attended") ? GX.seatsLater : null,
    people: item.meetCount ? { initials: (item.meetInitials ?? []).slice(0, 3), label: { t: GX.wantN, p: { n: item.meetCount } } } : null,
    act: orbit ? { label: GX.prep, href: `/app/events/${enc(item.eventId)}/prep` } : null,
  };
}

function pastRow(item: MyEventItem, lang: OrbitLanguage): NsGoingRow {
  const p = nsMonthDay(item.startsAt);
  const did = attended(item);
  const tag: NsGoingRow["tag"] = did ? { k: "plain", l: GX.attended }
    : item.status === "cancelled" ? { k: "plain", l: EC.statusCancelled }
      : item.status === "registered" || item.status === "pending_review" ? { k: "plain", l: EC.notCheckedIn } : null;
  const day = nsDay(item.startsAt, lang);
  return {
    id: item.eventId, href: rowHref(item), month: p?.m ?? 0, day: p?.d ?? 0, past: true, title: item.title,
    sub: item.venue ? `${day}${lang === "en" ? " " : ""}· ${item.venue}` : day,
    tag, mm: null, people: null,
    act: did && orbitEvent(item) ? { label: GX.recap, href: `/app/events/${enc(item.eventId)}/after` } : null,
  };
}

/** 参加イベント 的全部读取；没读完 = null（外壳照常，主区先空）。 */
export function useNsGoingLive(): NsGoingVM | null {
  const { language } = useOrbitLanguage();
  const lang = language as OrbitLanguage;
  const { upcoming, past, loading } = useNsEventsMine();
  const profile = useHomeResource("/api/profile", profileSchema);
  const nowMs = useNsNow();
  return useMemo(() => {
    if (loading || profile.kind === "loading") return null;
    const up = ready<MyEventsResponse>(upcoming);
    const before = ready<MyEventsResponse>(past);
    const prof = ready<ProfileAnswer>(profile);
    const items = (up?.items ?? []).filter((i) => i.status !== "cancelled" && i.status !== "rejected");
    const next = nextGoing(items);
    const done = (key: string) => prof?.completeness?.card?.items.find((i) => i.key === key)?.done === true;
    // 右列「参加予定」卡：与 探す 新页同一规则（events-live.ts）。
    const prep: NsEventsVM["prep"] = next ? (() => {
      const p = nsMonthDay(next.startsAt);
      const intro = done("intro"), seeking = done("seeking");
      return {
        month: p?.m ?? 0, day: p?.d ?? 0, title: next.title, href: next.href, total: up?.upcomingCount ?? items.length,
        sub: `${nsWhen(next.startsAt, next.venue, lang, next.allDay === true)} · ${nsDaysLeft(next.startsAt, nowMs, lang)}`,
        checks: orbitEvent(next) ? [
          { state: next.status === "registered" || next.status === "pending_review" || next.status === "attended" ? "d" : "", label: CHECK_SIGNUP, edit: null },
          { state: intro ? "d" : "", label: CHECK_INTRO, edit: intro ? null : "/app/profile?edit=card" },
          { state: seeking ? "d" : "", label: CHECK_SEEKING, edit: seeking ? null : "/app/profile?edit=tags" },
          { state: "wait", label: CHECK_SEATS, edit: null },
        ] : null,
      };
    })() : null;
    return {
      head: headOf(up, before, nowMs, lang),
      upcoming: items.map((i) => upcomingRow(i, nowMs, lang)),
      past: (before?.items ?? []).map((i) => pastRow(i, lang)),
      prep,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, nowMs, lang, profile.kind, ...[upcoming, past, profile].map((r) => (r.kind === "ready" ? (r as { data: unknown }).data : r.kind))]);
}

/** 参加コード：8 位英数（同旧 ParticipationCodeModal）；空格与连字符忽略。 */
export function normalizeCode(raw: string): string { return raw.toUpperCase().replace(/[\s-]/gu, ""); }
export const codeValid = (raw: string) => /^[A-Z0-9]{8}$/u.test(normalizeCode(raw));
export const codeHref = (raw: string) => `/app/register/${enc(normalizeCode(raw))}`;
/** nsText 的再导出（assess-live 用）。 */
export { nsText };
