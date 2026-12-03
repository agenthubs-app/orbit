import { centerCopy as CX } from "../src/ns/pages/host-center/host-copy";
import { centerPending, type CenterData, type CenterRow, type CenterTodo } from "../src/ns/pages/host-center/ns-host-center-model";

const px = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800`;
const A = 29241211, B = 19020778, C = 31409472, D = 31558042;
const W = (ja: string, zh: string, en: string) => ({ ja, zh, en });

type R = [id: string, title: string, when: ReturnType<typeof W>, cover: number | null, tag: CenterRow["tag"], applied: string, sub: CenterRow["appliedSub"], next: CenterRow["next"], checkIn?: boolean];
const row = ([id, title, when, cover, tag, applied, appliedSub, next, checkIn = false]: R): CenterRow => ({
  id, title, when, cover: cover ? px(cover) : null, tag, applied, appliedSub, next, checkIn, href: `/events/${id}/operations`, checkInHref: `/events/${id}/operations/check-in`,
});
const PUB = { k: "goal", l: CX.sPublished } as const;
const LIVE = { k: "offer", l: CX.sLive } as const;
const END = { k: "plain", l: CX.sEnded } as const;
const DRAFT = { k: "plain", l: CX.sDraft } as const;
const CANC = { k: "todo", l: CX.sCancelled } as const;
const fu = (r: string) => ({ t: CX.nFollowup, p: { r } });
const ci = (n: number) => ({ t: CX.checkedIn, p: { n } });

const VOL5: R = ["fx-vol5", "日中創業交流会 Vol.5", W("12/6（土）18:30 · 勝どき", "12/6（周六）18:30 · 勝どき", "12/6 (Sat) 18:30 · Kachidoki"), A, PUB, "48 / 60", { t: CX.seatsLeft, p: { n: 12 } }, { t: CX.nMatching, p: { d: "12/6 17:30" } }];
const VOL4: R = ["fx-vol4", "第4回 中日创业交流会", W("6/21（土）18:30 · 勝どき", "6/21（周六）18:30 · 勝どき", "6/21 (Sat) 18:30 · Kachidoki"), B, END, "41 / 50", ci(36), fu("42%")];
const MANY: R[] = [
  ["fx-ai", "日中 AI 創業ナイト", W("本日 19:00 · 渋谷", "今天 19:00 · 涩谷", "Today 19:00 · Shibuya"), C, LIVE, "52 / 60", { t: CX.arrived, p: { n: 31 } }, { t: CX.nNewcomers, p: { n: 2 } }, true],
  VOL5,
  ["fx-ec8", "越境 EC 勉強会 #8", W("12/13（土）14:00 · オンライン", "12/13（周六）14:00 · 线上", "12/13 (Sat) 14:00 · Online"), D, PUB, "23", CX.capNone, { t: CX.nThreshold, p: { n: 6 } }],
  ["fx-bonen", "日中創業 忘年会 2026", W("12/20（日）18:00 · 新宿", "12/20（周日）18:00 · 新宿", "12/20 (Sun) 18:00 · Shinjuku"), null, DRAFT, "—", { t: CX.cap, p: { n: 40 } }, CX.nDraft],
  VOL4,
  ["fx-ec7", "越境 EC 勉強会 #7", W("11/8（土）14:00 · オンライン", "11/8（周六）14:00 · 线上", "11/8 (Sat) 14:00 · Online"), A, END, "31", ci(27), fu("38%")],
  ["fx-ai10", "日中 AI 創業ナイト（10月）", W("10/25（土）19:00 · 渋谷", "10/25（周六）19:00 · 涩谷", "10/25 (Sat) 19:00 · Shibuya"), C, END, "58 / 60", ci(49), fu("51%")],
  ["fx-osaka", "大阪 出張交流会", W("11/2（日）15:00 · 梅田", "11/2（周日）15:00 · 梅田", "11/2 (Sun) 15:00 · Umeda"), null, CANC, "24 / 40", { t: CX.cancelledOn, p: { d: "11/2" } }, { t: CX.nNotified, p: { n: 24 } }],
];

const T_MATCH: CenterTodo = { key: "m", icon: "layers", tone: "acc", title: CX.tMatching, sub: { t: CX.tMatchingSub, p: { title: "日中創業交流会 Vol.5", d: "12/6 17:30" } }, btn: CX.tGenerate, href: "/events/fx-vol5/operations?seg=matching" };
const T_PROF: CenterTodo = { key: "p", icon: "user", tone: "", title: { t: CX.tProfile, p: { n: 7 } }, sub: CX.tProfileSub, btn: CX.tReview, href: "/events/fx-vol5/operations?notice=profile_incomplete" };
const T_NEW: CenterTodo = { key: "n", icon: "users", tone: "bad", title: { t: CX.tNewcomers, p: { n: 2 } }, sub: { t: CX.tNewcomersSub, p: { title: "日中 AI 創業ナイト" } }, btn: CX.tMove, href: "/events/fx-ai/operations?seg=matching" };


export function nsHostCenterFixture(board: number): CenterData {
  switch (board) {
    case 39:
      return { ...centerPending, state: "empty", upcoming: 0, appliedMonth: 0, counts: { all: 0, upcoming: 0, live: 0, ended: 0, inactive: 0 }, sampleCovers: [px(B), null, px(C)] };
    case 40:
      return {
        ...centerPending, state: "list", upcoming: 1, appliedMonth: 12,
        nextM: { title: "日中創業交流会 Vol.5", cover: px(A), href: "/events/fx-vol5/operations", line: { t: CX.mNext, p: { d: W("12/6（土）", "12/6（周六）", "12/6 (Sat)"), n: 7 } } },
        counts: { all: 2, upcoming: 1, live: 0, ended: 1, inactive: 0 },
        rows: [VOL5, VOL4].map(row), todo: [T_MATCH, T_PROF],
        outreach: { eventTitle: "日中創業交流会 Vol.5", href: "/events/fx-vol5/operations?seg=setup" },
        org: { name: "日中创新创业协会", events: 2 },
        ended: { note: { t: CX.endedOne, p: { n: 1 } }, checkIn: 88, follow: 42 },
      };
    case 41:
      return {
        ...centerPending, state: "list", upcoming: 3, appliedMonth: 46,
        nextM: { title: "日中 AI 創業ナイト", cover: px(C), href: "/events/fx-ai/operations/check-in", line: { t: CX.mToday, p: { time: "19:00" } } },
        counts: { all: 28, upcoming: 3, live: 1, ended: 21, inactive: 3 },
        rows: MANY.map(row),
        more: true,
        todo: [T_NEW, T_MATCH, T_PROF],
        org: { name: "日中创新创业协会", events: 12 },
        ended: { note: { t: CX.endedRecent, p: { n: 8 } }, checkIn: 86, follow: 41 },
      };
    case 43:
      return { ...centerPending, state: "error", org: { name: "日中创新创业协会", events: 12 } };
    default:
      return centerPending;
  }
}
