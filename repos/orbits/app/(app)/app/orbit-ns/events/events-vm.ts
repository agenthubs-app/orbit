// イベント一级页（新风格 · 探す）的视图数据。设计稿：
//   电脑 events-new-style-proposal.html 的 html（card / EV / 右列 prep · assess · フォロー中の主催）
//   手机 events-mobile.html 的 page(fresh) / sheetPage()
// 每个字段对应设计稿上的一处文字 / 数字；数据来源见 sprints/NS-new-style/WEB-1TO1-PLAN.md §10 P3。
// 界面文字 = NsText { ja, zh, en }（带参数 = { t, p }）；数据与已按语言排好的字（日期、活动标题…）= string，原样显示。
// 设计稿示例数据在 shared/mock/ns-design/events.ts。
import type { EventDiscoverQuery } from "../../../../../shared/contract/event-discover";
import type { NsMsg } from "../ns-text";
import type { NsAvatarTone } from "../home/home-vm";

export type { NsMsg };

/** 卡上的一条事实（设计稿 fx：图标 + 名称 + 「<b>n</b> 人」；n = null 时只有名称，如「参加しました」）。 */
export interface NsEventFact { icon: string; label: NsMsg; n: number | null; /** 单位：people = 人（默认）/ companies = 社（展示社）。 */ unit?: "people" | "companies" }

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
  /** 首次读取按卡独立；不把其他卡的慢请求当成本卡的 loading。 */
  pending?: { head: boolean; cards: boolean; prep: boolean; follows: boolean; assessment: boolean };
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
