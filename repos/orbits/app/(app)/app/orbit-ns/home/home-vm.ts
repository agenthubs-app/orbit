// ホーム一级页（新风格）的视图数据。设计稿：home-new-style-proposal.html 的 homeHtml(o)（电脑）/ home-mobile.html 的 home()（手机）。
// 每个字段对应设计稿上的一处文字 / 数字；数据来源对照见 sprints/NS-new-style/WEB-1TO1-PLAN.md §10 P2。
// 界面文字 = NsText { ja, zh, en }（带参数 = { t, p }）；数据（人名、标题、已按语言排好的日期等）= string，原样显示。
// 设计稿示例数据在 shared/mock/ns-design/home.ts。
import type { NsMsg, NsText } from "../ns-text";

export type NsTagKind = "goal" | "offer" | "todo" | "ask" | "plain";
export type NsAvatarTone = "mc1" | "mc2" | "mc3" | "mc4" | "mc5";

export type { NsMsg };

export type NsHomeKpiKey = "network" | "cards" | "events" | "logs";
export interface NsHomeKpi {
  key: NsHomeKpiKey;
  value: number;
  /** 电脑迷你柱（百分比高度，>0 = 有）；手机 .mw-bars 另存（设计稿两边的示例柱不同）。 */
  spark: number[];
  bars: number[];
  /** 电脑：涨跌胶囊（up = 「↑ n」+ 尾字；flat = 一句）。 */
  pill: { kind: "up"; n: number; tail: NsMsg | null } | { kind: "flat"; text: NsMsg };
  note: NsMsg;
  /** 手机小格最后一行：up 胶囊（可带尾字）或一句文字。 */
  mobileSub: { kind: "up"; n: number; tail: NsMsg | null } | { kind: "text"; text: NsMsg };
}

export interface NsHomeEvent {
  id: string;
  href: string;
  cover: string | null;
  month: number;
  day: number;
  title: string;
  /** 「6/21（土）18:30 · 勝どき」 */
  when: NsMsg;
  organizer: string | null;
  /** 我的状态：past → attended = 参加済み / 其他 = 未参加；upcoming → registered = 参加予定 */
  mine: "attended" | "registered" | "none";
  /** 手机卡第三行（会いたい人 · 知り合い / 参加予定の人数）；没有 → null */
  note: NsMsg | null;
}

export interface NsHomeTodo {
  key: string;
  href: string;
  title: string;
  tag: NsText | null;
  tagKind: NsTagKind;
  memo: string;
  /** 右侧「人 + 期限」格：有联系人 = 头像；没有 = 图标 */
  lead: { initial: string; tone: NsAvatarTone; /** 头像 seed（联系人 ID） */ seed?: string } | { icon: string };
  who: NsMsg;
  due: NsMsg;
  overdue: boolean;
}

export interface NsHomeNudge {
  key: string;
  href: string;
  ctx: { cover: string | null; title: string; sub: NsMsg } | null;
  headline: string;
  /** 中间一行：头像叠 + 文字段（b = 粗体） */
  np: { avatars: string[]; parts: { b?: string; t?: string }[] } | null;
  /** 「話題を作る」交给 iOrbit 的一句 */
  prompt: NsMsg;
}

export interface NsHomeVM {
  /** 页头：问候（按时间）、称呼（姓）、日期；手机副标题用全名 */
  greeting: "morning" | "day" | "evening";
  surname: string;
  fullName: string;
  date: NsMsg;
  /** KPI：缺数据的格不出现（§10 P2「缺」） */
  kpis: NsHomeKpi[];
  /** 引导横条「はじめの 2 ステップ」：null = 不显示（已完成 / 关掉 / 老用户） */
  guide: { done: 0 | 1 | 2; href: string } | null;
  events: { mode: "upcoming" | "past"; total: number; href: string; items: NsHomeEvent[] };
  /** 手机稿的活动区（设计稿手机画板画的是「これからのイベント」，与电脑画板不同；真实数据下两端相同） */
  mobileEvents: NsHomeVM["events"];
  /** null = 今日やること 空状态；hasContacts 决定空状态是否带「名刺をスキャン」 */
  todo: { total: number; rows: NsHomeTodo[] } | null;
  mobileTodo: NsHomeTodo[];
  hasContacts: boolean;
  me: {
    initial: string;
    name: string;
    /** 电脑：「会社 · 役職」 */
    orgLine: string;
    company: string;
    role: string;
    offering: string | null;
    seeking: string | null;
    contacts: { icon: string; text: string }[];
    /** 紹介カード完成度（%）与还缺的项 */
    score: number;
    missing: NsText[];
    editHref: string;
    missingHref: string;
  };
  nudges: NsHomeNudge[];
  /** 手机：活动当天的会場モード横条；null = 今天没有 */
  venue: { pre: boolean; cover: string | null; sub: NsMsg; href: string } | null;
  /** 12-06：活动结束后 7 天内的「会った人を人脈に追加」横条候选；null / 缺 = 没有 */
  after?: NsHomeAfter | null;
}

/** sample = 设计稿示例直接给人数；live 不给，由 useNsHomeAfter 读会場の記録后算。 */
export interface NsHomeAfter { eventId: string; title: string; cover: string | null; href: string; sample?: { source: "recs" | "same" | "none"; n: number } }

export type NsHomeFixtureVariant = "default" | "fresh" | "noplan" | "pre" | "in" | "after";
