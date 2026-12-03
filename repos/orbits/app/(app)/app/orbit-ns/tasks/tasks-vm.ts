// Task 一级页（新风格 · To-do）的视图数据。设计稿：
//   电脑 task-new-style-proposal.html 的 build(fresh)（页头 / 页签 / 名单卡 trow2 / 次の一手 nm2 / あなたの判断待ち dec）
//   手机 task-mobile.html 的 page(fresh, o) / FILTER / ADD / TOAST
// 每个字段对应设计稿上的一处文字 / 数字；数据来源见 sprints/NS-new-style/WEB-1TO1-PLAN.md §10 P4。
// 界面文字 = NsText { ja, zh, en }（带参数 = { t, p }）；数据（任务名、人名、接口给的理由…）= string，原样显示。
// 设计稿示例数据在 shared/mock/ns-design/tasks.ts。
import type { NsMsg } from "../ns-text";
import type { NsAvatarTone, NsTagKind } from "../home/home-vm";

export type { NsMsg };

/** 名单一行（电脑 .crow.trow2 / 手机 .mw-row.t）。 */
export interface NsTaskRow {
  id: string;
  /** 行点开 = 任务详情（/app/tasks/<id>）。 */
  href: string;
  title: string;
  /** 种类：人脈のフォロー / タスク（电脑标题下一行；手机无要点时放在第二行）。 */
  kind: NsMsg;
  /** 要点标签 + 一句备忘（设计稿「ポイント」列）。现有接口没有 → 真实数据时为 null（只在演示数据里有）。 */
  point: { tag: NsMsg; kind: NsTagKind; mobileKind: NsTagKind; memo: string } | null;
  /** 関連：人（头像 + 名字）或 图标 + 名称。 */
  rel: { kind: "person"; initial: string; tone: NsAvatarTone; name: string; /** 头像 seed（联系人 ID） */ seed?: string } | { kind: "icon"; icon: string; label: NsMsg };
  /** 期限文字（今日 / 11/20 / —）；overdue = 过期（染红）。 */
  due: NsMsg;
  overdue: boolean;
  /** 完了的分流用（NSW4-E part 3）：关联人 ID、关系生命周期任务、任务类别。演示数据可不填。 */
  contactId?: string | null;
  relationship?: boolean;
  category?: string;
}

/** 次の一手 的一条。 */
export interface NsNextMove {
  key: string;
  /** AI 的一手 = 接口给的字（string）；退回项 = 界面文字。 */
  title: NsMsg;
  /** 依据一句（电脑 .rsn 图标 + 文字；手机 .mw-p / .np）。 */
  reason: NsMsg | null;
  reasonIcon: string;
  /** 手机的依据一句（演示数据里与电脑写法不同；真实数据 = reason）。 */
  mobileReason?: NsMsg | null;
  /** 草稿预览（设计稿 .draft）。现有接口不给草稿正文 → 真实数据为 null。 */
  draft: { subject: string; body: string } | null;
  /** 主按钮：draft = 下書きを開く（AI 的一手）；link = 跳转（没有 AI 推荐时的退回项，如 名刺をスキャン）。 */
  primary: { kind: "draft" } | { kind: "link"; href: string; icon: string; label: NsMsg };
  /** 完了：关联任务 id（AI 的一手带 taskId 时才有）。 */
  taskId: string | null;
  /** 手机缩略行（新用户「はじめての名刺 · いまの人脈 0 人」）。 */
  ctx: { title: NsMsg; sub: NsMsg } | null;
  /** 退回项（没有 AI 推荐时人人都有的下一步）：手机「あとで」在左、主按钮在右，不画 完了。 */
  fallback: boolean;
}

export type NsDecisionAction = "accept" | "dismiss" | "snooze";

/** あなたの判断待ち 的一条。 */
export interface NsDecision {
  key: string;
  /** 来源：电脑 .src 图标 + 文字；手机左侧圆图标 + 「来源 · 一句」。 */
  icon: string;
  mobileIcon: string;
  src: NsMsg;
  title: string;
  sub: string | null;
  /** 手机示例数据的来源与理由模板；真实提案保留 src / sub 原文。 */
  mobileSub?: NsMsg;
  /** 主操作（浅主色）/ 次操作；href = 打开别处（会话 / 连络先下書き）。null = 这里不能处理（1日1問）。 */
  yes: { label: NsMsg; action: NsDecisionAction | null; href: string | null } | null;
  no: { label: NsMsg; action: NsDecisionAction } | null;
}

export type NsTaskScope = "all" | "relationship" | "personal";

export interface NsTasksVM {
  /** 页头：今日（期限超過 + 今日）件数、期限超過、今日中、今週の完了（null = 读不到，不画）。 */
  head: { today: number; overdue: number; todayOnly: number; doneWeek: number | null };
  /** 页签「To-do <i>n</i>」= 未完了件数。 */
  openTotal: number;
  /** 当前条件（種類 / 検索）下的件数（pager「/ N 件」、手机面板「N 件を表示」）。 */
  total: number;
  /** 已读到的行（按期限顺；电脑按页取 10 条显示，手机全部显示 + 滑到底加载）。 */
  rows: NsTaskRow[];
  /** 还有下一批（游标）。 */
  more: boolean;
  /** 名单很短（≤ 3）时：电脑 fewfoot / 手机说明一句（代替翻页）。 */
  few: boolean;
  nextMoves: NsNextMove[];
  decisions: { count: number; items: NsDecision[]; more: boolean };
  /** 演示数据专用（门禁）：设计稿上有、真实接口做不到的控件（期限順 以外的並び順、要点 / 関連 筛选、絞り込み 按钮、関連 字段）。真实数据时 false。 */
  designOnly: boolean;
  /** NSW4-E part 3：名单读取失败（横幅 + 骨架）/ 次の一手 读取失败 / 页头件数读不到（「–」）/ 一条都没有（淡色サンプル）。 */
  listFailed?: boolean;
  nextFailed?: boolean;
  headUnknown?: boolean;
  empty?: boolean;
  /** 页头「まとめて明日へ（n件）」：真实数据有期限超過时画；To-do 一级页稿没画这个按钮，P4 门禁示例数据不画。 */
  moveOverdue?: boolean;
}

/** 演示数据选画板：default 使用中 / fresh 新用户 / filter 手机絞り込み面板 / add 手机タスクを追加面板 / done 勾了一行 + Toast。 */
export type NsTasksFixtureVariant = "default" | "fresh" | "filter" | "add" | "done";
