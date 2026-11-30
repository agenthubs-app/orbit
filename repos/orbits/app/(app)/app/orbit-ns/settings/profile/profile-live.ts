"use client";
// 設定 › プロフィール 的真实数据（行为同旧 AccountProfilePage：GET /api/profile、/api/events/mine、/api/events/center）。
// 不调 AI（「求めること」候补 = 旧页的 seek-suggestions 是付费 AI，这里不调，候补为空）；更新の提案 件数暂无轻量接口 → 不画横幅。
import { useCallback, useEffect, useState } from "react";

import type { ProfileFieldSourcesContract } from "../../../../../../shared/contract/profile";
import type { ProfilePayload } from "../../../../../../features/profile/contract";
import { eventsApi } from "../../../orbit-2026/events/events-api";
import type { NsMsg } from "../../ns-text";
import { ST } from "../settings-copy";
import type { NsSettingsMe } from "../NsSettingsFrame";
import { PL } from "./profile-live-copy";
import type { NsProfileEvent, NsProfileVM, ProfileSource } from "./profile-vm";

type Lang = "ja" | "zh" | "en";
const LOCALE: Record<Lang, string> = { ja: "ja-JP", zh: "zh-CN", en: "en-US" };

/** 「12月11日（木）19:00 · 渋谷」：日期 + 时间按语言，地点原样。 */
export function eventSubLine(startsAt: string | null | undefined, venue: string | null | undefined, lang: Lang, tail?: string): string {
  const parts: string[] = [];
  if (startsAt) {
    const d = new Date(startsAt);
    if (!Number.isNaN(d.getTime())) {
      const day = new Intl.DateTimeFormat(LOCALE[lang], { month: lang === "en" ? "short" : "numeric", day: "numeric" }).format(d);
      const wd = new Intl.DateTimeFormat(LOCALE[lang], { weekday: "short" }).format(d);
      const tm = new Intl.DateTimeFormat(LOCALE[lang], { hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
      parts.push(lang === "en" ? `${wd}, ${day} ${tm}` : `${day}（${wd}）${tm}`);
    }
  }
  if (venue) parts.push(venue);
  if (tail) parts.push(tail);
  return parts.join(" · ");
}

const SOURCE_OF = (s: ProfileFieldSourcesContract | undefined, k: keyof ProfileFieldSourcesContract): ProfileSource => s?.[k] ?? null;

/** /api/profile 的资料 → 视图（纯函数，测试直接用）。 */
export function nsProfileLiveVM(input: { payload: ProfilePayload; me: NsSettingsMe; attending: readonly NsProfileEvent[]; hosted: readonly NsProfileEvent[]; hostedSummary: NsMsg | null }): NsProfileVM {
  const p = input.payload.profile!;
  const fs = p.fieldSources;
  const offering = p.offering ?? [];
  const seeking = p.seeking ?? [];
  const bio = p.bio ?? "";
  const complete = [Boolean(p.organization && p.role), offering.length > 0, seeking.length > 0, Boolean(bio.trim())];
  const left = complete.filter((d) => !d).length;
  return {
    me: { ...input.me, name: p.displayName || input.me.name },
    organization: p.organization, role: p.role, offering, seeking, bio,
    contacts: { lineId: p.handles?.lineId ?? "", wechatId: p.handles?.wechatId ?? "", email: p.handles?.email ?? "", phone: p.handles?.phone ?? "" },
    sources: {
      name: SOURCE_OF(fs, "displayName"), organization: SOURCE_OF(fs, "organization"), role: SOURCE_OF(fs, "role"), bio: SOURCE_OF(fs, "bio"),
      lineId: SOURCE_OF(fs, "lineId"), wechatId: SOURCE_OF(fs, "wechatId"), email: SOURCE_OF(fs, "email"), phone: SOURCE_OF(fs, "phone"),
    },
    suggestions: [],
    score: 20 + 20 * (4 - left), complete,
    progress: left === 0 ? PL.allDone : left === 1 ? PL.oneLeft : { t: PL.nLeft, p: { n: left } },
    suggestionNotice: null,
    visibility: { companyRole: p.publicFields?.companyRole ?? true, offeringSeeking: p.publicFields?.offeringSeeking ?? true, intro: p.publicFields?.intro ?? false },
    attending: input.attending, hosted: input.hosted, hostedSummary: input.hostedSummary,
  };
}

export type NsProfileLiveState = { kind: "loading" } | { kind: "error" } | { kind: "ready"; vm: NsProfileVM };

export function useNsProfileLive(me: NsSettingsMe, lang: Lang): { state: NsProfileLiveState; reload: () => void } {
  const [payload, setPayload] = useState<ProfilePayload | null | "error">(null);
  const [attending, setAttending] = useState<NsProfileEvent[]>([]);
  const [hosted, setHosted] = useState<{ rows: NsProfileEvent[]; summary: NsMsg | null }>({ rows: [], summary: null });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => { setPayload(null); setTick((n) => n + 1); }, []);

  useEffect(() => {
    let alive = true;
    void fetch("/api/profile", { cache: "no-store" }).then(async (r) => {
      const body = (await r.json().catch(() => null)) as { success?: boolean; data?: ProfilePayload } | null;
      if (alive) setPayload(r.ok && body?.success && body.data?.profile ? body.data : "error");
    }).catch(() => { if (alive) setPayload("error"); });
    void eventsApi.mine("upcoming", 2).then((res) => {
      if (!alive || !res.ok) return;
      setAttending(res.data.items.slice(0, 2).map((e) => ({
        title: e.title, sub: eventSubLine(e.startsAt, e.venue, lang), href: e.href, icon: "ticket",
        status: e.status === "pending_review" ? PL.pendingReview : e.status === "waitlisted" ? PL.waitlisted : e.status === "planned" ? PL.planned : ST.going,
      })));
    });
    void fetch("/api/host/center", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((body) => {
      const data = body?.data as { events?: { eventId: string; title: string; status: string; startsAt: string | null; venue: string | null }[]; summary?: { eventCount?: number; activeCount?: number } } | undefined;
      if (!alive || !data?.events) return;
      const n = data.summary?.eventCount ?? data.events.length;
      const a = data.summary?.activeCount ?? 0;
      setHosted({
        rows: data.events.slice(0, 2).map((e) => ({
          title: e.title, sub: eventSubLine(e.startsAt, e.venue, lang), href: `/app/events/${encodeURIComponent(e.eventId)}/operations`, icon: "brief",
          status: e.status === "live" ? ST.running : e.status === "draft" ? PL.draft : e.status === "upcoming" ? PL.upcoming : PL.ended,
        })),
        summary: n ? (a ? { t: PL.hostedSum, p: { n, a } } : { t: PL.hostedSumNone, p: { n } }) : null,
      });
    }).catch(() => {});
    return () => { alive = false; };
  }, [tick, lang]);

  if (payload === null) return { state: { kind: "loading" }, reload };
  if (payload === "error") return { state: { kind: "error" }, reload };
  return { state: { kind: "ready", vm: nsProfileLiveVM({ payload, me, attending, hosted: hosted.rows, hostedSummary: hosted.summary }) }, reload };
}
