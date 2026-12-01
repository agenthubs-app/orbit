// 主催 一级页（新风格 · host-new-style #0–#4 / 手机 auth-host-mobile 稿内 39–43）的设计稿示例数据。
// 只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-hostCenter，非生产）用；`?nsfx=empty|few|many|loading|error` 选画板（默认 few）。
// 界面文字写成 { ja, zh, en }（ja = 设计稿原文）；活动名、数字是数据。封面 = 设计稿用的外站示例图（电脑 w=400 / 手机 w=800）。
import { CX } from "../../../app/(app)/app/orbit-ns/host/center/center-copy";
import type { HcRow, HcTodo, HcVM } from "../../../app/(app)/app/orbit-ns/host/center/center-vm";

export type NsHostCenterFixture = "empty" | "few" | "many" | "loading" | "error";
export const NS_HOST_CENTER_FIXTURES: readonly NsHostCenterFixture[] = ["empty", "few", "many", "loading", "error"];

const px = (id: number, w: 400 | 800) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;
const A = 29241211, B = 19020778, C = 31409472, D = 31558042;
const W = (ja: string, zh: string, en: string) => ({ ja, zh, en });

type R = [id: string, title: string, when: ReturnType<typeof W>, cover: number | null, off: boolean, tag: HcRow["tag"], applied: string, sub: HcRow["appliedSub"], next: HcRow["next"], mut: boolean, checkIn?: boolean];
const row = ([id, title, when, cover, off, tag, applied, appliedSub, next, nextMut, checkIn = false]: R): HcRow => ({
  id, title, when, cover: cover ? px(cover, 400) : null, coverM: cover ? px(cover, 800) : null, off, tag, applied, appliedSub, next, nextMut, checkIn, href: `/app/events/${id}/operations`, checkInHref: `/app/events/${id}/operations/check-in`,
});
const PUB = { k: "goal", l: CX.sPublished } as const;
const LIVE = { k: "offer", l: CX.sLive } as const;
const END = { k: "plain", l: CX.sEnded } as const;
const DRAFT = { k: "plain", l: CX.sDraft } as const;
const CANC = { k: "todo", l: CX.sCancelled } as const;
const ARCH = { k: "plain", l: CX.sArchived } as const;
const fu = (r: string) => ({ t: CX.nFollowup, p: { r } });
const ci = (n: number) => ({ t: CX.checkedIn, p: { n } });

const VOL5: R = ["fx-vol5", "日中創業交流会 Vol.5", W("12/6（土）18:30 · 勝どき", "12/6（周六）18:30 · 勝どき", "12/6 (Sat) 18:30 · Kachidoki"), A, false, PUB, "48 / 60", { t: CX.seatsLeft, p: { n: 12 } }, { t: CX.nMatching, p: { d: "12/6 17:30" } }, false];
const VOL4: R = ["fx-vol4", "第4回 中日创业交流会", W("6/21（土）18:30 · 勝どき", "6/21（周六）18:30 · 勝どき", "6/21 (Sat) 18:30 · Kachidoki"), B, true, END, "41 / 50", ci(36), fu("42%"), true];
const MANY: R[] = [
  ["fx-ai", "日中 AI 創業ナイト", W("本日 19:00 · 渋谷", "今天 19:00 · 涩谷", "Today 19:00 · Shibuya"), C, false, LIVE, "52 / 60", { t: CX.arrived, p: { n: 31 } }, { t: CX.nNewcomers, p: { n: 2 } }, false, true],
  VOL5,
  ["fx-ec8", "越境 EC 勉強会 #8", W("12/13（土）14:00 · オンライン", "12/13（周六）14:00 · 线上", "12/13 (Sat) 14:00 · Online"), D, false, PUB, "23", CX.capNone, { t: CX.nThreshold, p: { n: 6 } }, false],
  ["fx-bonen", "日中創業 忘年会 2026", W("12/20（日）18:00 · 新宿", "12/20（周日）18:00 · 新宿", "12/20 (Sun) 18:00 · Shinjuku"), null, false, DRAFT, "—", { t: CX.cap, p: { n: 40 } }, CX.nDraft, true],
  VOL4,
  ["fx-ec7", "越境 EC 勉強会 #7", W("11/8（土）14:00 · オンライン", "11/8（周六）14:00 · 线上", "11/8 (Sat) 14:00 · Online"), A, true, END, "31", ci(27), fu("38%"), true],
  ["fx-ai10", "日中 AI 創業ナイト（10月）", W("10/25（土）19:00 · 渋谷", "10/25（周六）19:00 · 涩谷", "10/25 (Sat) 19:00 · Shibuya"), C, true, END, "58 / 60", ci(49), fu("51%"), true],
  ["fx-osaka", "大阪 出張交流会", W("11/2（日）15:00 · 梅田", "11/2（周日）15:00 · 梅田", "11/2 (Sun) 15:00 · Umeda"), null, false, CANC, "24 / 40", { t: CX.cancelledOn, p: { d: "11/2" } }, { t: CX.nNotified, p: { n: 24 } }, true],
  ["fx-vol3", "第3回 中日创业交流会", W("5/24（日）14:00 · 銀座", "5/24（周日）14:00 · 银座", "5/24 (Sun) 14:00 · Ginza"), D, true, END, "36 / 40", ci(33), fu("36%"), true],
  ["fx-ec6", "越境 EC 勉強会 #6", W("10/11（土）14:00 · オンライン", "10/11（周六）14:00 · 线上", "10/11 (Sat) 14:00 · Online"), B, true, END, "27", ci(22), fu("41%"), true],
  ["fx-vol2", "第2回 中日创业交流会", W("4/25（土）18:30 · 勝どき", "4/25（周六）18:30 · 勝どき", "4/25 (Sat) 18:30 · Kachidoki"), A, true, ARCH, "33 / 40", ci(30), CX.nArchived, true],
  ["fx-ec5", "越境 EC 勉強会 #5", W("9/13（土）14:00 · オンライン", "9/13（周六）14:00 · 线上", "9/13 (Sat) 14:00 · Online"), C, true, END, "19", ci(17), fu("29%"), true],
];

const T_MATCH: HcTodo = { key: "m", icon: "layers", tone: "acc", title: CX.tMatching, sub: { t: CX.tMatchingSub, p: { title: "日中創業交流会 Vol.5", d: "12/6 17:30" } }, btn: CX.tGenerate, href: "/app/events/fx-vol5/operations?tab=matching" };
const T_PROF: HcTodo = { key: "p", icon: "user", tone: "", title: { t: CX.tProfile, p: { n: 7 } }, sub: CX.tProfileSub, btn: CX.tReview, href: "/app/events/fx-vol5/operations?notice=profile_incomplete" };
const T_NEW: HcTodo = { key: "n", icon: "users", tone: "bad", title: { t: CX.tNewcomers, p: { n: 2 } }, sub: { t: CX.tNewcomersSub, p: { title: "日中 AI 創業ナイト" } }, btn: CX.tMove, href: "/app/events/fx-ai/operations?tab=matching" };

const BASE: HcVM = { state: "list", upcoming: null, appliedMonth: null, ctx: null, nextM: null, counts: null, rows: [], pager: null, more: false, todo: [], outreach: null, org: null, ended: null, sampleCovers: [] };

export function nsHostCenterDesignFixture(name: NsHostCenterFixture = "few"): HcVM {
  switch (name) {
    case "empty":
      return { ...BASE, state: "empty", upcoming: 0, appliedMonth: 0, counts: { all: 0, upcoming: 0, live: 0, ended: 0, inactive: 0 }, sampleCovers: [px(B, 400), null, px(C, 400)], sampleCoversM: [px(B, 800), null, px(C, 800)] };
    case "few":
      return {
        ...BASE, upcoming: 1, appliedMonth: 12,
        ctx: { lb: CX.next, strong: W("12/6（土）", "12/6（周六）", "12/6 (Sat)"), rest: { t: CX.daysLeft, p: { title: "日中創業交流会 Vol.5", n: 7 } } },
        nextM: { title: "日中創業交流会 Vol.5", cover: px(A, 400), coverM: px(A, 800), href: "/app/events/fx-vol5/operations", line: { t: CX.mNext, p: { d: W("12/6（土）", "12/6（周六）", "12/6 (Sat)"), n: 7 } } },
        counts: { all: 2, upcoming: 1, live: 0, ended: 1, inactive: 0 },
        rows: [VOL5, VOL4].map(row), todo: [T_MATCH, T_PROF],
        outreach: { eventTitle: "日中創業交流会 Vol.5", href: "/app/events/fx-vol5/operations?tab=setup" },
        org: { name: "日中创新创业协会", events: 2 },
        ended: { note: { t: CX.endedOne, p: { n: 1 } }, checkIn: 88, follow: 42 },
      };
    case "many":
      return {
        ...BASE, upcoming: 3, appliedMonth: 46,
        ctx: { lb: CX.today, strong: "19:00", rest: { t: CX.todayLive, p: { title: "日中 AI 創業ナイト" } } },
        nextM: { title: "日中 AI 創業ナイト", cover: px(C, 400), coverM: px(C, 800), href: "/app/events/fx-ai/operations/check-in", line: { t: CX.mToday, p: { time: "19:00" } } },
        counts: { all: 28, upcoming: 3, live: 1, ended: 21, inactive: 3 },
        rows: MANY.map(row), rowsM: MANY.slice(0, 8).map(row),
        pager: { from: 1, to: 20, total: 28, page: 1, pageCount: 2, size: 20 }, more: true,
        todo: [T_NEW, T_MATCH, T_PROF],
        org: { name: "日中创新创业协会", events: 12 },
        ended: { note: { t: CX.endedRecent, p: { n: 8 } }, checkIn: 86, follow: 41 },
      };
    case "loading":
      return { ...BASE, state: "loading" };
    case "error":
      return { ...BASE, state: "error", org: { name: "日中创新创业协会", events: 12 } };
  }
}
