// イベント一级页（新风格 · 探す）的视图数据。设计稿：
//   电脑 events-new-style-proposal.html 的 html（card / EV / 右列 prep · assess · フォロー中の主催）
//   手机 events-mobile.html 的 page(fresh) / sheetPage()
// 每个字段对应设计稿上的一处文字 / 数字；数据来源见 sprints/NS-new-style/WEB-1TO1-PLAN.md §10 P3。
// 文字存日文原文（或带 {参数} 的日文模板），界面用 useNsT 查三语；日期等已按语言排好的字符串直接显示。
import type { EventDiscoverQuery } from "../../../../../shared/contract/event-discover";
import type { NsAvatarTone, NsMsg } from "../home/home-vm";

export type { NsMsg };

/** 卡上的一条事实（设计稿 fx：图标 + 名称 + 「<b>n</b> 人」；n = null 时只有名称，如「参加しました」）。 */
export interface NsEventFact { icon: string; label: NsMsg; n: number | null; /** 单位：人（默认）/ 社（展示社）。 */ unit?: "人" | "社" }

export interface NsEventCard {
  id: string;
  /** 站内地址（/app/events/<id>）。 */
  href: string;
  cover: string | null;
  month: number;
  day: number;
  title: string;
  /** 「12/6（土）18:30 · 勝どき」（已按语言排好）。 */
  when: string;
  /** 封面右上的牌：going = 参加予定 / warn / ended = 終了。 */
  badge: { kind: "going" | "warn" | "ended"; text: NsMsg } | null;
  facts: NsEventFact[];
  /** 参加 N 名（报名人数；没有 = null）。 */
  count: number | null;
  host: string | null;
  past: boolean;
}

export interface NsEventsWiden { icon: string; label: NsMsg; extra: number; action: NsMsg; patch: Partial<EventDiscoverQuery> }

export interface NsEventsVM {
  /** 页头：主数字 = 参加予定件数；pill = 参加 N 回（0 不显示）；ctx = 下一场。 */
  head: { going: number; attended: number; next: { date: string; rest: string } | null };
  /** 页签「参加イベント <i>n</i>」（0 不显示数字）。 */
  tabCount: number;
  /** 当前「探す」条件（时期 / 场所 / テーマ / 形式 / 無料のみ）。 */
  query: EventDiscoverQuery;
  /** 当前条件下的件数（底部面板「{n}件を表示」的初始值；演示数据时就用它）。 */
  total: number;
  /** 主网格：これから（或 開催済み / 搜索结果）。 */
  cards: NsEventCard[];
  /** 电脑：分隔线「最近終わったイベント」下面的 3 张；null = 不画这一段。 */
  recentPast: { cards: NsEventCard[]; more: boolean } | null;
  /** 主网格一张都没有时：該当なし + 条件を広げると（discover.widen）。 */
  empty: { widen: NsEventsWiden[] } | null;
  /** 手机「参加予定」区：下一场的活动卡 + 件数；null = 不画这一区。 */
  goingCard: { count: number; card: NsEventCard } | null;
  /** 手机「これから」区的卡（不重复参加予定那场）。 */
  mobileCards: NsEventCard[];
  /** 手机区标题：これから / 開催済み / 検索結果。 */
  mobileTitle: NsMsg;
  /** 电脑右列「参加予定」卡；null = 没有报名的活动（不画）。 */
  prep: {
    month: number; day: number; title: string; sub: string; total: number; href: string;
    /** 准备清单；null = 外部 / 私人活动（不是 Orbit 的活动，没有这几步）。 */
    checks: { state: "d" | "" | "wait"; label: NsMsg; edit: string | null }[] | null;
  } | null;
  /** フォロー中の主催；空 = 说明 + 两行淡色示例（手机稿画板 3）。 */
  follows: { key: string; initial: string; tone: NsAvatarTone; name: string; sub: string; href: string | null }[];
  /** URL で評価：AI 读取没开时按钮改去旧「評価」页手动输入。 */
  assessAi: boolean;
}

export type NsEventsFixtureVariant = "default" | "fresh" | "sheet";

const PX = (id: number, w = 800) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

/** 设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-events）用；`?nsfx=fresh`（手机画板 3）/ `sheet`（画板 2 底部面板）。 */
export function nsEventsDesignFixture(variant: NsEventsFixtureVariant = "default"): NsEventsVM {
  const fresh = variant === "fresh";
  const f = (icon: string, label: string, n: number | null): NsEventFact => ({ icon, label, n });
  const card = (id: string, img: number, month: number, day: number, title: string, when: string, badge: NsEventCard["badge"], facts: NsEventFact[], count: number, host: string, past = false): NsEventCard =>
    ({ id, href: "/app/events", cover: PX(img), month, day, title, when, badge, facts, count, host, past });
  const going = { kind: "going" as const, text: "参加予定" };
  const ended = { kind: "ended" as const, text: "終了" };
  const UP = [
    card("e5", 29241211, 12, 6, "日中創業交流会 Vol.5 · 東京", "12/6（土）18:30 · 勝どき", fresh ? null : going, [f("users", "あなたの業界の人", 12), f("target", "投資家", 4), ...(fresh ? [] : [f("hand", "前回会った人", 2)])], 48, "日中创新创业协会"),
    card("e6", 19020778, 12, 11, "CFO Night Tokyo vol.19", "12/11（木）19:00 · 丸の内", null, [f("target", "投資家", 9), f("users", "あなたの業界の人", 6)], 62, "CFO Night 実行委員会"),
    card("e7", 31409472, 1, 15, "SaaS Summit 2027", "1/15（木）終日 · 品川", { kind: "warn", text: "早割あと 2 日" }, [f("users", "あなたの業界の人", 38), f("target", "投資家", 21)], 410, "SaaS Summit"),
  ];
  const PAST = [
    card("e4", 19020778, 6, 21, "第4回 中日创业交流会", "6/21（土）18:30 · 勝どき", ended, [f("check", "参加しました", null), f("hand", "会った人", 3)], 41, "日中创新创业协会", true),
    card("e3", 31409472, 5, 24, "第3回 中日创业交流会", "5/24（日）14:00 · 銀座", ended, [f("check", "参加しました", null), f("hand", "会った人", 2)], 36, "日中创新创业协会", true),
    card("e2", 29241211, 4, 25, "第2回 中日创业交流会", "4/25（土）18:30 · 勝どき", ended, [f("users", "あなたの業界の人", 5), f("hand", "会った人", 0)], 33, "日中创新创业协会", true),
  ];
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
    mobileTitle: "これから",
    prep: {
      month: 12, day: 6, title: "日中創業交流会 Vol.5", sub: "12/6（土）18:30 · 勝どき · あと 7 日", total: 1, href: "/app/events",
      checks: [
        { state: "d", label: "申し込み", edit: null },
        { state: "d", label: "自己紹介", edit: null },
        { state: "", label: "「求めていること」を書く", edit: "/app/profile?edit=tags" },
        { state: "wait", label: "当日の席（前日に決まります）", edit: null },
      ],
    },
    follows: fresh ? [] : [
      { key: "o1", initial: "日", tone: "mc1", name: "日中创新创业协会", sub: "次回 12/6 · 申込受付中", href: null },
      { key: "o2", initial: "C", tone: "mc3", name: "CFO Night 実行委員会", sub: "次回 12/11 · 申込受付中", href: null },
    ],
    assessAi: true,
  };
}
