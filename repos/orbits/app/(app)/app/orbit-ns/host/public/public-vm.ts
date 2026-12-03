// 主催者の公開ページ（/o/<slug>，NSW4-H · H6）的视图数据 + 由公开接口回答整理成视图数据（纯函数，不引 React）。
// 数据 = `GET /api/organizers/by-slug/[slug]` 同一个服务（organizer-profile 契约，页面 server component 读好传进来）；
// 数字口径同旧页 OrganizerPublic.tsx：開催回数 = 已结束场次；累計参加者 = 受付人数合计；「参加 N名」= 受付人数。
import type { OrganizerPublicResponse, OrganizerPublicUpcoming } from "../../../../../../shared/contract/organizer-profile";
import { hostTime, tokyoParts } from "../../../orbit-2026/host/host-model";
import type { NsMsg } from "../../ns-text";
import { PB, PB_WD } from "./public-copy";

export interface NsOrgUpcoming {
  id: string;
  /** 封面图：公开接口不带（缺）→ 真实数据下 null（.cv 只画底色 + 日期方块）；设计稿示例数据才有。 */
  cover: string | null;
  month: NsMsg;
  day: string;
  title: string;
  when: NsMsg | null;
  venue: string | null;
  fee: NsMsg;
  /** 「残り N 席」/「申込受付前」；有名额不限的活动 = null（不画）。 */
  seat: NsMsg | null;
  href: string;
}

export interface NsOrgPast { id: string; cover: string | null; title: string; line: NsMsg | null; href: string }

export interface NsOrgPublicVM {
  slug: string;
  organizerKey: string;
  /** 头像 seed：user:<organizerKey>（与 フォロー中の主催 行同一张）；示例数据 = null（按设计稿规则挑）。 */
  seed: string | null;
  initial: string;
  name: string;
  bio: string | null;
  stats: { held: number; attendees: number; followers: number };
  following: boolean;
  upcoming: readonly NsOrgUpcoming[];
  past: readonly NsOrgPast[];
  /** 过去活动总数（电脑「すべて見る」：超过 6 场才出）。 */
  pastTotal: number;
}

/** 示例数据的画板：多い / 少ない（ログイン済み・フォロー中）/ 空 / フォローするにはログイン / 通報する。 */
export type NsOrgPublicFixtureVariant = "many" | "few" | "empty" | "follow" | "report";
export interface NsOrgPublicFixture { vm: NsOrgPublicVM; signedIn: boolean; overlay: "follow" | "report" | null; urlLabel: string }

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const first = (s: string) => [...s.trim()][0]?.toUpperCase() ?? "·";
const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

/** 「12/6（土）18:30」（en：12/6 (Sat) 18:30）。 */
export const nsOrgWhen = (m: number, d: number, wd: number, time: string): NsMsg => ({ t: PB.when, p: { m, d, wd: PB_WD[wd]!, time } });
/** 日期方块上的月：「12月」/「Dec」。 */
export const nsOrgMonth = (m: number): NsMsg => ({ t: PB.month, p: { m, mon: MONTHS[m - 1] ?? "" } });
/** 「6/21（土） · 参加 41名」。 */
export const nsOrgPastLine = (m: number, d: number, wd: number, n: number): NsMsg => ({ t: PB.pastLine, p: { m, d, wd: PB_WD[wd]!, n: n.toLocaleString("ja-JP") } });
export const nsOrgSeats = (n: number): NsMsg => ({ t: PB.seats, p: { n } });

/** 参加費（同旧页 feeLabel）：無料 / ¥金额 / 当日払い（¥金额）/ 参加費あり（外部链接或金额未填）。 */
export function nsOrgFee(item: Pick<OrganizerPublicUpcoming, "feeKind" | "feeAmountYen">): NsMsg {
  switch (item.feeKind) {
    case "free": return PB.free;
    case "amount": return item.feeAmountYen == null ? PB.paid : yen(item.feeAmountYen);
    case "pay_at_door": return item.feeAmountYen == null ? PB.atDoor : { t: { ja: "{a} {p}", zh: "{a} {p}", en: "{a} {p}" }, p: { a: PB.atDoor, p: yen(item.feeAmountYen) } };
    case "external_link": return PB.paid;
  }
}

export function buildOrgPublicVM(data: OrganizerPublicResponse): NsOrgPublicVM {
  const { profile, stats } = data;
  return {
    slug: profile.slug,
    organizerKey: data.organizerKey,
    seed: `user:${data.organizerKey}`,
    initial: first(profile.displayName),
    name: profile.displayName,
    bio: profile.bio?.trim() || null,
    stats: { held: stats.eventsHeld, attendees: stats.attendeesTotal, followers: stats.followers },
    following: Boolean(data.following),
    upcoming: data.upcoming.map((item) => {
      const p = tokyoParts(item.startsAt);
      return {
        id: item.eventId,
        cover: null,
        month: p ? nsOrgMonth(p.month) : "",
        day: p ? String(p.day) : "",
        title: item.title,
        when: p ? nsOrgWhen(p.month, p.day, p.wd, hostTime(item.startsAt)) : null,
        venue: item.venue?.trim() || null,
        fee: nsOrgFee(item),
        seat: !item.registrationOpen ? PB.notOpen : item.remainingSeats != null ? nsOrgSeats(item.remainingSeats) : null,
        href: item.href,
      };
    }),
    past: data.past.map((item) => {
      const p = tokyoParts(item.startsAt);
      return { id: item.eventId, cover: null, title: item.title, line: p ? nsOrgPastLine(p.month, p.day, p.wd, item.attended) : null, href: `/app/events/${encodeURIComponent(item.eventId)}` };
    }),
    pastTotal: Math.max(data.pastTotal, data.past.length),
  };
}

/**
 * 公開ページの login / signup の戻り先（同旧页 OrganizerPublic.tsx）：`normalizeOrbitAuthReturnPath` は /app 配下だけ通すので、
 * /app/o/<slug>（→ 302 /o/<slug>）を使う。follow=1 = 登录回来自动关注一次。
 */
export const orgReturnPath = (slug: string, follow: boolean) => `/app/o/${encodeURIComponent(slug)}${follow ? "?follow=1" : ""}`;
export const orgAuthHref = (kind: "login" | "signup", slug: string, follow = true) => `/app/account/${kind}?next=${encodeURIComponent(orgReturnPath(slug, follow))}`;
