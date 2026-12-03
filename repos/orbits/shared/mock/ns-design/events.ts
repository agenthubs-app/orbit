// イベント一级页（新风格 · 探す）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-events）用。
// 设计稿：events-new-style-proposal.html（电脑）/ events-mobile.html（手机）。界面文字写成 { ja, zh, en }（ja = 设计稿原文）；数据（标题、主办、日期…）是 string。
// 从 app/(app)/app/orbit-ns/events/events-vm.ts 移来（11-30：app/ 下不放写死的示例文字）。
import type { NsMsg } from "../../../app/(app)/app/orbit-ns/ns-text";
import type { NsEventCard, NsEventFact, NsEventsFixtureVariant, NsEventsVM } from "../../../app/(app)/app/orbit-ns/events/events-vm";

const PX = (id: number, w = 800) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

/** `?nsfx=fresh`（手机画板 3）/ `sheet`（画板 2 底部面板）。 */
export function nsEventsDesignFixture(variant: NsEventsFixtureVariant = "default"): NsEventsVM {
  const fresh = variant === "fresh";
  const f = (icon: string, label: NsMsg, n: number | null): NsEventFact => ({ icon, label, n });
  const card = (id: string, img: number, month: number, day: number, title: string, when: string, badge: NsEventCard["badge"], facts: NsEventFact[], count: number, host: string, past = false): NsEventCard =>
    ({ id, href: "/app/events", cover: PX(img), month, day, title, when, badge, facts, count, host, past });
  const going = { kind: "going" as const, text: { ja: "参加予定", zh: "将参加", en: "Going" } };
  const ended = { kind: "ended" as const, text: { ja: "終了", zh: "已结束", en: "Ended" } };
  const UP = [
    card("e5", 29241211, 12, 6, "日中創業交流会 Vol.5 · 東京", "12/6（土）18:30 · 勝どき", fresh ? null : going, [f("users", { ja: "あなたの業界の人", zh: "你所在行业的人", en: "People in your industry" }, 12), f("target", { ja: "投資家", zh: "投资人", en: "Investors" }, 4), ...(fresh ? [] : [f("hand", { ja: "前回会った人", zh: "上次见过的人", en: "People you met before" }, 2)])], 48, "日中创新创业协会"),
    card("e6", 19020778, 12, 11, "CFO Night Tokyo vol.19", "12/11（木）19:00 · 丸の内", null, [f("target", { ja: "投資家", zh: "投资人", en: "Investors" }, 9), f("users", { ja: "あなたの業界の人", zh: "你所在行业的人", en: "People in your industry" }, 6)], 62, "CFO Night 実行委員会"),
    card("e7", 31409472, 1, 15, "SaaS Summit 2027", "1/15（木）終日 · 品川", { kind: "warn", text: { ja: "早割あと 2 日", zh: "早鸟价还剩 2 天", en: "Early bird: 2 days left" } }, [f("users", { ja: "あなたの業界の人", zh: "你所在行业的人", en: "People in your industry" }, 38), f("target", { ja: "投資家", zh: "投资人", en: "Investors" }, 21)], 410, "SaaS Summit"),
  ];
  const PAST = [
    card("e4", 19020778, 6, 21, "第4回 中日创业交流会", "6/21（土）18:30 · 勝どき", ended, [f("check", { ja: "参加しました", zh: "已参加", en: "Attended" }, null), f("hand", { ja: "会った人", zh: "见过的人", en: "People met" }, 3)], 41, "日中创新创业协会", true),
    card("e3", 31409472, 5, 24, "第3回 中日创业交流会", "5/24（日）14:00 · 銀座", ended, [f("check", { ja: "参加しました", zh: "已参加", en: "Attended" }, null), f("hand", { ja: "会った人", zh: "见过的人", en: "People met" }, 2)], 36, "日中创新创业协会", true),
    card("e2", 29241211, 4, 25, "第2回 中日创业交流会", "4/25（土）18:30 · 勝どき", ended, [f("users", { ja: "あなたの業界の人", zh: "你所在行业的人", en: "People in your industry" }, 5), f("hand", { ja: "会った人", zh: "见过的人", en: "People met" }, 0)], 33, "日中创新创业协会", true),
  ];
  if (fresh) PAST.slice(0, 2).forEach((item, index) => {
    item.facts = [f("users", { ja: "あなたの業界の人", zh: "你所在行业的人", en: "People in your industry" }, index === 0 ? 7 : 6)];
  });
  return {
    head: { going: 1, attended: 2, next: { date: "12/6（土）", rest: "日中創業交流会 Vol.5 · あと 7 日" } },
    tabCount: fresh ? 0 : 3,
    query: variant === "sheet" ? { period: "upcoming", areas: [], themes: ["funding", "saas"] } : { period: "upcoming", areas: [], themes: [] },
    total: variant === "sheet" ? 5 : 3,
    cards: UP,
    recentPast: { cards: PAST, more: true },
    empty: null,
    goingCard: fresh ? null : { count: 1, card: UP[0]! },
    mobileCards: fresh ? UP : UP.slice(1),
    mobileTitle: { ja: "これから", zh: "即将开始", en: "Upcoming" },
    prep: {
      month: 12, day: 6, title: "日中創業交流会 Vol.5", sub: "12/6（土）18:30 · 勝どき · あと 7 日", total: 1, href: "/app/events",
      checks: [
        { state: "d", label: { ja: "申し込み", zh: "报名", en: "Sign-up" }, edit: null },
        { state: "d", label: { ja: "自己紹介", zh: "自我介绍", en: "Introduction" }, edit: null },
        { state: "", label: { ja: "「求めていること」を書く", zh: "填写「想找什么」", en: "Write what you're looking for" }, edit: "/app/profile?edit=tags" },
        { state: "wait", label: { ja: "当日の席（前日に決まります）", zh: "当天座位（前一天确定）", en: "Seat on the day (set the day before)" }, edit: null },
      ],
    },
    follows: fresh ? [] : [
      { key: "o1", initial: "日", tone: "mc1", name: "日中创新创业协会", sub: "次回 12/6 · 申込受付中", href: null },
      { key: "o2", initial: "C", tone: "mc3", name: "CFO Night 実行委員会", sub: "次回 12/11 · 申込受付中", href: null },
    ],
    assessAi: true,
  };
}
