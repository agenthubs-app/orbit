// 主催 一级页（NSW4-H · H1）的视图数据。界面文字 = NsMsg（{ ja, zh, en } 或带参数）；活动名、会場、数字 = 数据（string）。
// 示例数据（shared/mock/ns-design/host-center.ts）与真实数据（center-live.ts）产出同一形状，页面只认这个形状。
import type { NsMsg, NsText } from "../../ns-text";
import type { HostCenterFilter } from "../../../../../../shared/contract/host-events";

export type HcTone = "goal" | "offer" | "plain" | "todo";

/** 列表一行（电脑 .crow / 手机 .mw-row）。 */
export interface HcRow {
  id: string;
  title: string;
  /** 「12/6（土）18:30 · 勝どき」。手机稿个别示例行的地点较短，whenM 不给时同 when。 */
  when: NsMsg;
  whenM?: NsMsg;
  /** 封面（没有 = 灰底 + 图片图标）；off = 已结束的场次封面淡显。 */
  cover: string | null;
  /** 手机稿的封面图（示例数据：同一张图的大尺寸地址）；不给 = cover。 */
  coverM?: string | null;
  off: boolean;
  tag: { k: HcTone; l: NsText };
  /** 申込格：主数字（「48 / 60」「23」「—」）+ 一句。 */
  applied: string;
  appliedSub: NsMsg;
  /** 次にやること（mut = 灰字）。 */
  next: NsMsg;
  nextMut: boolean;
  /** 开催中：行尾「受付を開く」。 */
  checkIn: boolean;
  href: string;
  checkInHref: string;
}

/** 対応が必要なこと 一条。 */
export interface HcTodo {
  key: string;
  icon: string;
  /** 图标底色：acc = 主色 / bad = 警示 / 空 = 灰。手机稿只有 acc / 灰（bad → acc）。 */
  tone: "" | "acc" | "bad";
  title: NsMsg;
  sub: NsMsg;
  btn: NsText;
  href: string;
}

export interface HcVM {
  state: "empty" | "list" | "loading" | "error";
  /** 開催予定 N（null = 读取失败 →「—」）。 */
  upcoming: number | null;
  /** 今月の申込 N（0 / null 不画箭头胶囊）。 */
  appliedMonth: number | null;
  /** 页头第二行：次 / 本日 的那一场。 */
  ctx: { lb: NsText; strong: NsMsg; rest: NsMsg } | null;
  /** 手机：页名下的「次」一行（点了进那场的運営）。 */
  nextM: { title: string; line: NsMsg; cover: string | null; coverM?: string | null; href: string } | null;
  counts: Record<HostCenterFilter, number> | null;
  rows: HcRow[];
  /** 手机列表（示例数据：手机稿第一批只画 8 行）；不给 = rows。 */
  rowsM?: HcRow[];
  /** 电脑：表内滚动 + 底部翻页。 */
  pager: { from: number; to: number; total: number; page: number; pageCount: number; size: number } | null;
  /** 手机：还有下一批（列表末尾骨架行，滑到底读下一批）。 */
  more: boolean;
  todo: HcTodo[];
  /** 集客（活动少的时候）：给那一场取込招待名单。 */
  outreach: { eventTitle: string; href: string } | null;
  /** 新しいイベント › 主催者ページ（null = 还没有主催者ページ）。 */
  org: { name: string; events: number } | null;
  /** 終了したイベント 卡（没有结束的场次 = null）。 */
  ended: { note: NsMsg; checkIn: number | null; follow: number | null } | null;
  /** はじめて（空）：样例表的三张封面（真实数据不放外站图片 = null）。 */
  sampleCovers: (string | null)[];
  sampleCoversM?: (string | null)[];
}

export const HC_EMPTY_COUNTS: Record<HostCenterFilter, number> = { all: 0, upcoming: 0, live: 0, ended: 0, inactive: 0 };
