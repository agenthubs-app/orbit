// 会場モード（NSW4-D）视图数据：设计稿示例（shared/mock/ns-design/events-venue.ts）与真实接口（venue-live.ts）都整理成这一份，
// NsVenueScreen 只按它画。界面文字 = NsMsg（{ ja, zh, en }）；人名、公司、理由、活动名等数据 = string。
import type { NsMsg } from "../../ns-text";

export type NsVenueFixtureVariant = "before" | "r1" | "recs" | "all" | "r2" | "late" | "map" | "person" | "agenda";

/** 行尾：人脈に追加（XS 按钮）/ ✓ 人脈にいます / ✓ 人脈に追加済み / ＋新しく + 追加済み / 話題（XS）。 */
export type NsVenueAct = "add" | "in" | "added" | "newAdded" | "topic" | null;

export interface NsVenuePerson {
  id: string;
  /** 头像字。 */
  a: string;
  seed?: string | null;
  name: string;
  /** 会社 · 役職（或「Round 1 から同じ席」）。 */
  sub: NsMsg;
  tag: { k: "goal" | "offer" | "plain"; l: NsMsg } | null;
  /** 話のきっかけ（去掉前缀的那一句）。 */
  hook?: string | null;
  /** 为什么（推荐理由一句）。 */
  why?: string | null;
  /** 在哪桌（「テーブル 5 · Round 2 で隣のテーブル」）。 */
  where?: NsMsg | null;
  act: NsVenueAct;
  /** 全員 页签：第几桌（行的第二行）。 */
  table?: NsMsg | null;
}

export interface NsVenueFlowItem { at: string; label: string; flex: number; round: boolean }

export interface NsVenueTable {
  round: number;
  /** 「Round 1」。 */
  roundLabel: string;
  /** 「19:45–20:25」。 */
  range: string;
  table: string;
  theme: NsMsg | null;
  mates: NsVenuePerson[];
  self: { a: string; seed?: string | null };
  banner?: { icon: "refresh" | "check"; title: NsMsg; sub?: NsMsg | null; /** 手机不画 sub（当日参加：手机稿只写「テーブル 4 に入りました」）。 */ subDesktopOnly?: boolean } | null;
}

export interface NsVenueWantRow { id: string; a: string; seed?: string | null; name: string; status: NsMsg; ok: boolean; off: boolean }

export interface NsVenueQr { cells: boolean[]; size: number; number: string | null; name: string | null }

export type NsVenueMobileCard = "table" | "want" | "next" | "qr" | "later";

export interface NsVenueVM {
  record?: { full: import("./record-vm").RecordVM; empty: import("./record-vm").RecordVM; /** 12-04 #48：陳 思遠 面板带メモ。 */ memo?: import("./record-vm").RecordVM;
    /** 12-06 #48 / #50：横幅示例与预选的人（只给设计门禁用）。 */ banner?: { n: number; people: import("./record-vm").RecordPerson[] }; select?: string[] };
  eventId: string;
  /** 活动全名（现場卡）。 */
  title: string;
  /** 返回标签（活动短名）。 */
  short: string;
  /** before = 受付前；live = 現場；late = 当日参加（席は決まった、受付はまだ）；msg = 一句状态（未报名 / 找不到 / 结束）。 */
  mode: "before" | "live" | "late" | "msg";
  sub: NsMsg;
  qr: NsVenueQr | null;
  flow: { range: string; start: string; end: string; items: NsVenueFlowItem[] } | null;
  seats: { round: string; table: NsMsg; small: NsMsg }[];
  recBrief: { count: NsMsg; people: NsVenuePerson[] } | null;
  live: { cover: string | null; /** 手机缩略（设计稿用 200 宽的图）。 */ coverM?: string | null; place: NsMsg | null; added: number | null; now: number; pct: number; remain: number | null } | null;
  counts: { recs: number; all: number };
  /** 现在这一轮的席（電脑 現場；手机默认页签）。 */
  table: NsVenueTable | null;
  /** 手机 Round 1 / Round 2 页签（每轮一张席卡）。 */
  rounds: NsVenueTable[];
  next: { title: NsMsg; sub: NsMsg; see: NsMsg; people: NsVenuePerson[]; rich: boolean } | null;
  wanted: { met: number; total: number; rows: NsVenueWantRow[] } | null;
  later: { at: string; label: string; small: NsMsg; note: NsMsg | null } | null;
  /** おすすめ 页签（手机行 / 電脑卡）。 */
  recs: NsVenuePerson[];
  /** 全員 / 参加者 页签。 */
  all: NsVenuePerson[];
  /** 全員 页签末尾的读取中骨架行数（示例数据画 2 行）。 */
  allSkeleton: number;
  /** 手机现在这一页显示哪些卡（示例数据按画板裁；真实数据 = 全部）。 */
  mobileCards: NsVenueMobileCard[];
  /** 手机默认页签：0 = Round 1，1 = Round 2，2 = おすすめ，3 = 全員。 */
  mobileTab: number;
  toast: NsMsg | null;
  /** mode = msg：一句 + 去处。 */
  msg: { text: NsMsg; after: boolean } | null;
  /** 12-04 補画 #46 関係マップ（全員 页签「マップ」）。 */
  map: NsVenueMap | null;
  /** 12-04 補画 #49 今夜の予定（点进度卡开面板）；主办方没填议程 = null（进度卡不可点）。 */
  agenda: { sub: string; rows: NsVenueAgendaRow[] } | null;
  /** 12-04 補画 #47 人のページ（会場）用的每人事实：同席 / 备忘。 */
  facts: Record<string, NsVenuePersonFacts>;
  /** 示例数据：一打开就是哪一页（map = 全員·マップ；person = 人のページ；agenda = 予定面板）。 */
  open?: { view: "map" } | { view: "person"; id: string; detail: NsVenuePersonDetail } | { view: "agenda" };
}

export type NsVenueMapKind = "me" | "in" | "mate" | "want" | "other";
export interface NsVenueMapNode { id: string; x: number; y: number; a: string; k: NsVenueMapKind; name: string }
export interface NsVenueMap {
  /** 「あなたから見た N名」。 */
  total: number;
  nodes: NsVenueMapNode[];
  links: { a: number; b: number; k: "in" | "mate" | "want" | "mutual" }[];
  legend: { in: number; mate: number; want: number; other: number };
  /** 共通の知り合い（mutualHint）：a と b は知り合い → b に紹介してもらえる。 */
  mutual: { a: string; b: string } | null;
}
export interface NsVenueAgendaRow { at: string; title: string; detail: string | null; state: "done" | "now" | "round" | ""; myTable: NsMsg | null }
export interface NsVenuePersonFacts { shared: NsMsg | null; memo: string | null }
/** 人のページ的内容（真实数据 = 人物资料接口；示例 = 设计稿）。 */
export interface NsVenuePersonDetail {
  id: string; name: string; sub: string;
  fit: { main: string | NsMsg; basis: NsMsg | null } | null;
  rows: { icon: string; l: string | NsMsg; v: string }[];
  /** 示例数据才有（AI 话题未授权）。 */
  topic: string[] | null;
  memo: string | null;
  memoAt: string | null;
  contact: { text: NsMsg; href?: string } | null;
  /** 示例数据才有（会場の「人脈に追加」未授权）。 */
  addBar: boolean;
}
