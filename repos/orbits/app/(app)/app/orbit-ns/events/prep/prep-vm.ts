// 会う準備（NSW4-D · events-detail 稿 #9 / 手机 10–11）的视图数据。界面文字 = NsMsg（{ ja, zh, en }），数据 = string。
import type { EventPrepChecklistKey } from "../../../../../../shared/contract/event-prep";
import type { NsMsg } from "../../ns-text";

export type NsPrepFixtureVariant = "default" | "topic";

export interface NsPrepPerson {
  id: string;
  /** 头像字。 */
  a: string;
  /** 头像 seed（联系人 ID）；示例数据 = null（按设计稿规则挑人像）。 */
  seed: string | null;
  /** 电脑显示的名字（全名）。 */
  name: string;
  /** 手机显示的名字（开场前：不认识的人只显示姓 + ●●，11-30 参加者可见性）。 */
  nameM: string;
  sub: string;
  tag: { k: string; l: NsMsg } | null;
  /** なぜ（一句）。 */
  why: string;
  /** これまで：图标 + 一句 + 日期；没有 = 「—」。 */
  hist: { icon: string; l: string; d?: string } | null;
  /** 右栏 / 底部面板的「なぜ」一句（设计稿把计划类型与对方需求写成一句）。 */
  whyLong: string;
  whyBasis: NsMsg;
  opener: string;
  openerBasis: NsMsg;
}

export interface NsPrepCheck { key: EventPrepChecklistKey; label: NsMsg; done: boolean }

export interface NsPrepVM {
  eventId: string;
  backLabel: string;
  /** 「明日 18:30 · 勝どきビュータワー 2F」。 */
  sub: NsMsg;
  mapUrl: string | null;
  /** 开始まで：d 日 h 時間 / h 時間 m 分 / m 分。 */
  until: { big: number; unit: "dh" | "hm" | "m"; rest: number };
  /** 名刺：left = 本机记的残り（null = 没记）；rec = 推荐张数。 */
  cards: { left: number | null; rec: number };
  people: NsPrepPerson[];
  follow: { when: string } | null;
  seat: { publish: string | null; rounds: { l: string; v: string }[]; hint: string | null };
  checklist: NsPrepCheck[];
  /** 手机：打开的「話題」底部面板（示例数据画板 11）。 */
  sheetIndex: number | null;
}
