// 参加者一覧 / 人のページ（NSW4-D · events-detail 稿 #5，手机 6）的视图数据。界面文字 = NsMsg，数据 = string。
import type { NsMsg, NsText } from "../../ns-text";

export type NsPeopleFixtureVariant = "default" | "person";
export type NsPeopleFilter = "planFit" | "known" | "all";
export type NsPeopleGroup = "goal" | "known" | "other";

export interface NsPeoplePerson {
  id: string; a: string; seed: string | null;
  name: string;
  /** 开场前：不认识的人只显示姓 + ●●（11-30 参加者可见性）。 */
  nameM: string;
  sub: string;
  group: NsPeopleGroup;
  tag: { k: string; l: string | NsText };
  note: string;
  /** あなたとの接点（图标 + 一句 + 日期）；没有 = 「—」。 */
  hist: { icon: string; l: string; d?: string } | null;
  /** 行尾：add = 人脈に追加（E4，只在示例数据）/ in = 人脈にいます。 */
  act: "add" | "in" | null;
}

export interface NsPeopleDetail {
  id: string; a: string; seed: string | null; name: string; nameM: string; sub: string;
  fit: { main: string | NsMsg; mainM: string | NsMsg; basis: NsMsg; basisM: NsMsg } | null;
  rows: { icon: string; l: string | NsText; v: string }[];
  /** 手机的顺序 / 词（设计稿手机把「話題」写成「話したいテーマ」并排在最后）；没有 = 同 rows。 */
  rowsM?: { icon: string; l: string | NsText; v: string }[];
  /** 手机「話題をつくる」（押したときに AI が作る → 只在示例数据画）。 */
  topic: boolean;
  /** 連絡先一行：会のあとに表示 / 人脈で開く；null = 不画。 */
  contact: { text: NsMsg; href?: string } | null;
}

export interface NsPeopleVM {
  eventId: string;
  backLabel: string;
  counts: { planFit: number; known: number; all: number };
  /** 参加者の構成（申込时的身份分布；接口没有 → 只在示例数据画）。 */
  mix: { say: { n: number }; parts: { l: string | NsText; n: number; c: string }[] } | null;
  /** 「参加者をまとめて人脈に追加」（E4 后端待授权 → 只在示例数据画）。 */
  bulk: boolean;
  people: NsPeoplePerson[];
  /** 示例数据：总人数大于名单（设计稿画第 1 页，共 48 名）。 */
  totalForPager: number | null;
  detail: NsPeopleDetail | null;
  /** 手机：打开人のページ。 */
  personOpen: boolean;
  /** 名单锁着（没报名 / 未公开）：一句。 */
  locked: NsMsg | null;
}
