// Task › カレンダー（NSW4-E · task-detail 稿 カレンダー 段）的视图数据。设计稿：
//   电脑 task-detail-new-style.html 的 MONTH / CALCARD / AG / STRIP / WK / 日视图（tk2-day）
//   手机 task-detail-mobile.html 的 MONTH / CALCARD / AG / STRIP / TL / WEEKCARD / DAYCARD
// 每条予定只带数据（种类、时刻、标题、地点）；各处一句（「オンライン · 13:00–14:00」「個人 · 自分だけに表示」…）由页面按种类拼，见 NsCalendarScreen。
// 设计稿示例数据在 shared/mock/ns-design/tasks-calendar.ts。
import type { NsTasksVM } from "../tasks-vm";

export type NsCalMode = "month" | "week" | "day";
/** mt = 面談 / ev = 参加予定のイベント / pv = 個人 / gg = Google（只读）/ cand = 日程提案の候補（只在演示数据里）。 */
export type NsCalKind = "mt" | "ev" | "pv" | "gg" | "cand";

export interface NsCalEntry {
  key: string;
  kind: NsCalKind;
  title: string;
  /** 只在演示数据里：设计稿月格写简称、当天卡写全名（真实数据两处同一个标题）。 */
  agendaTitle?: string;
  allDay: boolean;
  /** 当天 0:00 起的分钟（allDay 时 0）。 */
  start: number;
  end: number;
  /** 「13:00」/「13:00」–「14:00」。 */
  startText: string;
  endText: string;
  /** 地点（面談 = オンライン / 会場名；イベント = 会場）。 */
  location: string | null;
  /** 点开去处（参加予定のイベント = イベント詳細）；null = 不可点。 */
  href: string | null;
  /** 读详情用（NSW4-E part 3 予定の詳細）：日历条目 id 与来源 id（面談 = appointmentId，個人 = 予定 id）。演示数据可不填。 */
  source?: { id: string; sourceId: string };
}

export interface NsCalDay {
  /** YYYY-MM-DD */
  date: string;
  dayNumber: number;
  month: number;
  /** 不在当前月（月视图前后补的格）。 */
  out: boolean;
  weekday: number;
  entries: NsCalEntry[];
}

/** 卡顶横幅：未連携 / 一条都没有 / Google 要再連携 / Google 读取失败 / 全部读取失败。 */
export type NsCalBanner = "notConnected" | "empty" | "reconnect" | "googleFailed" | "failed" | null;

export interface NsCalendarVM {
  mode: NsCalMode;
  /** 选中的日子（月视图浅底 + 右栏 / 下方当天卡）。 */
  date: string;
  today: string;
  /** 今天此刻（当天 0:00 起的分钟）：日程条 / 週・日 时间轴的当前时刻线。 */
  nowMinute: number;
  days: NsCalDay[];
  banner: NsCalBanner;
  /** Google 予定读到了（当天卡「面談 1 · … · Google 1」细分只在全部来源都读到时写）。 */
  complete: boolean;
  /** 还能连 Google（未連携 / 要再連携）：空状态横幅才画「Google と連携」。 */
  canConnect: boolean;
  /** 月里一条予定都没有（新用户）：当天卡画淡色「サンプル」。 */
  monthEmpty: boolean;
  /** 读取中（首屏）。 */
  loading: boolean;
  side: Pick<NsTasksVM, "head" | "openTotal" | "nextMoves" | "decisions" | "designOnly"> | null;
  designOnly: boolean;
}

/** 演示数据选画板：月（多い / 少ない / 空 / 一部読めない）· 週 · 日。 */
export type NsCalendarFixtureVariant = "many" | "few" | "empty" | "partial" | "week" | "day";
