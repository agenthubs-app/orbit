// B1 view data, adapted from Web NSW4-D. Live models leave unavailable facts null.
type NsMsg = string;

/** 这一页画哪一块：申込前 / 参加確定（含審査中・キャンセル待ち）/ 当日 / 終了。 */
export type NsEvDetailState = "open" | "going" | "today" | "ended";
export type NsEvBadge =
  | "open"
  | "going"
  | "pending"
  | "waitlisted"
  | "ended"
  | "live"
  | "closed"
  | "soon"
  | "cancelled"
  | "rejected"
  /** 12-06 主催者本人が開いた開催前（#60）。 */
  | "host";
export type NsEvPerson = {
  id: string;
  a: string;
  name: string;
  sub: string;
  seed?: string | null;
  tag?: { k: string; l: NsMsg } | null;
  note?: string | null;
};
/** 头卡数字条一格。 */
export type NsEvKpi =
  | { k: "until"; days: number }
  | { k: "starts"; hm: string }
  | { k: "deadline"; date: string; tail: string }
  | { k: "groups"; date: string; hm: string }
  | { k: "known"; n: number; avs: NsEvPerson[] }
  | { k: "applied"; n: number; cap: number }
  | { k: "going"; n: number; cap: number }
  | { k: "wanted"; n: number; avs: NsEvPerson[] }
  | { k: "met"; n: number; avs: NsEvPerson[] }
  | { k: "meetings"; n: number }
  | { k: "next"; done: number; total: number }
  /** 12-06 主催者・終了（#59）：参加 / 受付 / 名刺交換（null = 集計なし → —）。 */
  | { k: "hostCount"; l: "attend" | "checkin" | "exchanges"; n: number | null };
export type NsEvTimelineItem = {
  at: string;
  label: string;
  flex: number;
  round?: boolean;
  em?: string | null;
  seat?: string | null;
};
export type NsEvRel = {
  icon: string;
  main: string;
  bold?: string | null;
  basis?: string | null;
  warn?: boolean;
};

export interface NsEvDetailVM {
  eventId: string;
  state: NsEvDetailState;
  badge: NsEvBadge;
  /** 已报名且没结束、没开始：⋯ 菜单（カレンダー / プロフィール / 申込内容 / 取り消し）。 */
  menu: boolean;
  cover: string | null;
  month: number;
  day: number;
  title: string;
  host: {
    name: string | null;
    a: string;
    seed: string | null;
    editions: number | null;
    mine: number | null;
    organizerId: string | null;
    page: string | null;
    following: boolean | null;
    next: { date: string; title: string; open: boolean } | null;
    past: { date: string; title: string; n: number | null }[];
  };
  /** 头卡事实：日時 / 場所 / 参加費（null = 主催者が未入力）/ 定員（ended = 参加 N名）。 */
  when: string;
  whenShort: string;
  venue: string | null;
  fee: { yen: number | null };
  capacity: { kind: "cap" | "attended"; n: number } | null;
  kpis: NsEvKpi[];
  /** 手机头卡数字格（与电脑不同：只放前两三格）。 */
  kpisM: NsEvKpi[];
  intro: string | null;
  agenda: {
    at: string;
    title: string;
    detail?: string | null;
    cls: "" | "done" | "now";
  }[];
  agendaRange: string | null;
  /** 申込前右栏「参加登録」卡；null = 不出（受付終了且没报名）。 */
  join: {
    seats: { n: number; cap: number } | null;
    review: boolean;
    action: "register" | "waitlist" | "full";
  } | null;
  rel: NsEvRel[];
  /** 参加者：gate = 锁住（马赛克）；sample = 0 人（示例行）；list = 可见名单。 */
  people:
    | { kind: "gate"; total: number }
    | { kind: "sample" }
    | { kind: "list"; total: number; rows: NsEvPerson[] }
    | null;
  /** 参加確定 / 当日：あなたの参加 卡。 */
  mine: null | {
    say: "prep" | "confirmed" | "pending" | "waitlisted" | "published";
    prepLeft: number;
    timeline: {
      pub: { at: string; done: boolean } | null;
      items: NsEvTimelineItem[];
      end: string | null;
    } | null;
    note: "publish" | "host" | { data: string } | null;
    prep: { done: number; total: number; next: NsMsg | null } | null;
    venueMode: boolean;
    /** 「今日のレポート」：页面还没有（E5 待做）→ 真实数据 false。 */
    report: boolean;
    /** 公开时刻「12/6 17:30」（开始前 1 小时，用户 11-29 定）。 */
    publishAt: string | null;
    goPrep: boolean;
  };
  /** 参加確定：参加者卡（構成条只在有数据时）。 */
  ppl: null | {
    total: number;
    say: string | null;
    mix: { label: string; n: number }[] | null;
    picks: NsEvPerson[];
    picksM?: NsEvPerson[];
  };
  known: NsEvPerson[];
  /** 終了：参加卡 + 会った人。 */
  ended: null | {
    attended: boolean;
    date: string;
    checkInNo: string | null;
    record: boolean;
    recap: boolean;
    met: NsEvPerson[];
  };
  /** 手机名单底下的锁说明（「名前は開始 1 時間前まで姓だけ」，后端还没有这条规则 → 只在示例数据）。 */
  lockNote: boolean;
  /** 手机名单（设计稿手机 申込前 也画名单；真实数据 = people）。 */
  peopleM?: NsEvDetailVM["people"] | undefined;
  cancel: { fee: number | null; wanted: number; sub: string };
  /**
   * 12-06 主催者が自分のイベントを開いたとき（手机 #59 / #60，同 Web withHosting）：「あなたが主催」卡 + 終了后「あなたの参加」卡。
   * 数字来自 運営 overview（applied / checkedIn / reportSummary），没有的不编。
   */
  hosting?: NsEvHosting | null;
}

export interface NsEvHosting {
  /** 終了：レポート 一行（受付率 % / 名刺交換 件；null = 没有聚合，不写那一段）。 */
  report: { rate: number | null; exchanges: number | null } | null;
  applied: number;
  checkedIn: number | null;
  cap: number | null;
  /** 開催前：いま対応すること 第一条（同 運営 › 概要）；当日 = 受付。 */
  todo: { kind: "profile_incomplete" | "review_pending"; n: number } | { kind: "checkin" } | null;
  /** 終了且本人也参加了：ふりかえり 一句 + 会場の記録（本人被排了桌才有）。 */
  mine: null | { recap: { k: "recs" | "same"; n: number } | { k: "pick" } | { k: "plain" }; record: string | null };
}
