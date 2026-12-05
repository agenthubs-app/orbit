// 会場モード（NSW4-D）视图数据：设计稿示例（shared/mock/ns-design/events-venue.ts）与真实接口（venue-live.ts）都整理成这一份，
// NsVenueScreen 只按它画。界面文字 = string（{ ja, zh, en }）；人名、公司、理由、活动名等数据 = string。
export type NsVenueFixtureVariant =
  | "before"
  | "r1"
  | "recs"
  | "all"
  | "r2"
  | "late";
/** 行尾：人脈に追加（XS 按钮）/ ✓ 人脈にいます / ✓ 人脈に追加済み / ＋新しく + 追加済み / 話題（XS）。 */
export type NsVenueAct = "add" | "in" | "added" | "newAdded" | "topic" | null;
export interface NsVenuePerson {
  id: string;
  /** 头像字。 */
  a: string;
  seed?: string | null;
  name: string;
  /** 会社 · 役職（或「Round 1 から同じ席」）。 */
  sub: string;
  tag: {
    k: "goal" | "offer" | "plain";
    l: string;
  } | null;
  /** 話のきっかけ（去掉前缀的那一句）。 */
  hook?: string | null;
  /** 为什么（推荐理由一句）。 */
  why?: string | null;
  /** 在哪桌（「テーブル 5 · Round 2 で隣のテーブル」）。 */
  where?: string | null;
  act: NsVenueAct;
  /** 全員 页签：第几桌（行的第二行）。 */
  table?: string | null;
}
export interface NsVenueFlowItem {
  at: string;
  label: string;
  flex: number;
  round: boolean;
}
export interface NsVenueTable {
  round: number;
  /** 「Round 1」。 */
  roundLabel: string;
  /** 「19:45–20:25」。 */
  range: string;
  table: string;
  theme: string | null;
  mates: NsVenuePerson[];
  self: {
    a: string;
    seed?: string | null;
  };
  banner?: {
    icon: "refresh" | "check";
    title: string;
    sub?:
      | string
      | null /** 手机不画 sub（当日参加：手机稿只写「テーブル 4 に入りました」）。 */;
    subDesktopOnly?: boolean;
  } | null;
}
export interface NsVenueWantRow {
  id: string;
  a: string;
  seed?: string | null;
  name: string;
  status: string;
  ok: boolean;
  off: boolean;
}
export interface NsVenueQr {
  cells: boolean[];
  size: number;
  number: string | null;
  name: string | null;
}
export type NsVenueMobileCard = "table" | "want" | "next" | "qr" | "later";
export interface NsVenueVM {
  eventId: string;
  /** 活动全名（现場卡）。 */
  title: string;
  /** 返回标签（活动短名）。 */
  short: string;
  /** before = 受付前；live = 現場；late = 当日参加（席は決まった、受付はまだ）；msg = 一句状态（未报名 / 找不到 / 结束）。 */
  mode: "before" | "live" | "late" | "msg";
  sub: string;
  qr: NsVenueQr | null;
  flow: {
    range: string;
    start: string;
    end: string;
    items: NsVenueFlowItem[];
  } | null;
  seats: {
    round: string;
    table: string;
    small: string;
  }[];
  recBrief: {
    count: string;
    people: NsVenuePerson[];
  } | null;
  live: {
    cover: string | null /** 手机缩略（设计稿用 200 宽的图）。 */;
    coverM?: string | null;
    place: string | null;
    added: number | null;
    now: number;
    pct: number;
    remain: number | null;
  } | null;
  counts: {
    recs: number;
    all: number;
  };
  /** 现在这一轮的席（電脑 現場；手机默认页签）。 */
  table: NsVenueTable | null;
  /** 手机 Round 1 / Round 2 页签（每轮一张席卡）。 */
  rounds: NsVenueTable[];
  next: {
    title: string;
    sub: string;
    see: string;
    people: NsVenuePerson[];
    rich: boolean;
  } | null;
  wanted: {
    met: number;
    total: number;
    rows: NsVenueWantRow[];
  } | null;
  later: {
    at: string;
    label: string;
    small: string;
    note: string | null;
  } | null;
  /** おすすめ 页签（手机行 / 電脑卡）。 */
  recs: NsVenuePerson[];
  map?: NsVenueMap;
  agenda?: NsVenueAgenda | null;
  /** 全員 / 参加者 页签。 */
  all: NsVenuePerson[];
  /** 全員 页签末尾的读取中骨架行数（示例数据画 2 行）。 */
  allSkeleton: number;
  /** 手机现在这一页显示哪些卡（示例数据按画板裁；真实数据 = 全部）。 */
  mobileCards: NsVenueMobileCard[];
  /** 手机默认页签：0 = Round 1，1 = Round 2，2 = おすすめ，3 = 全員。 */
  mobileTab: number;
  toast: string | null;
  /** mode = msg：一句 + 去处。 */
  msg: {
    text: string;
    after: boolean;
  } | null;
}

export type NsVenueMapKind = "me" | "in" | "mate" | "want" | "other";
export interface NsVenueMap {
  total: number;
  nodes: {
    id: string;
    x: number;
    y: number;
    initial: string;
    kind: NsVenueMapKind;
    name: string;
  }[];
  links: { from: number; to: number; kind: "in" | "mate" | "want" | "mutual" }[];
  legend: Record<Exclude<NsVenueMapKind, "me">, number>;
  mutual: { name: string; via: string } | null;
}
export interface NsVenueAgenda {
  subtitle: string;
  rows: {
    at: string;
    title: string;
    detail: string | null;
    table: string | null;
    state: "done" | "now" | "round" | "later";
  }[];
}
