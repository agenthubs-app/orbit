// Task 浮层（NSW4-E part 3 · task-detail 稿 电脑 #6–#12、#15–#20、#46 / 手机 7–13、16–21、48）的视图数据。
// 每个字段对应设计稿上的一处文字 / 数字；界面文字 = NsText / NsMsg，数据（人名、件名、本文…）= string。
// 设计稿示例数据在 shared/mock/ns-design/tasks-overlays.ts（门禁 / 预览）；真实数据由各浮层的 live 部分填。
import type { NoteMentionContract } from "../../../../../../shared/contract/notes";
import type { NsMsg } from "../../ns-text";
import type { NsTagKind } from "../../home/home-vm";

/** 浮层里的人：头像（首字 + seed）+ 名字 + 一句（会社 · 关系等）。 */
export interface NsTkPerson { id: string | null; initial: string; name: string; sub: string }

/** 要点标签：电脑色 kind / 手机色 mobileKind（手机只有主色 + 灰）。 */
export interface NsTkTag { label: NsMsg; kind: NsTagKind; mobileKind: NsTagKind }

// ——— To-do ———
/** 示例数据选浮层（?nsov=）：下書き / 下書き·AI 不可 / 送りましたか / ひとこと / Toast / まとめて明日へ / フォロー完了 / 日程提案 ① / ③。 */
export type NsTodoOverlayKey = "draft" | "draftai" | "sent" | "note" | "toast" | "move" | "followup" | "propose1" | "propose3";

/** 下書き（电脑抽屉 560 / 手机整页）。 */
export interface NsDraftVM {
  /** 今日の一手 的 key（写回 / 送りましたか 用）。 */
  moveKey: string;
  contact: NsTkPerson | null;
  tag: NsTkTag | null;
  to: string;
  subject: string;
  body: string;
  /** AI 下書き 可用（false = 横幅 + 語調 / 書き直す 置灰）。 */
  ai: boolean;
  /** 正文是基本模板（「情報が少ないため…」一句）。 */
  basic: boolean;
}

/** 送りましたか？（今日の一手 卡原地换成轻确认）。 */
export interface NsSentVM { moveKey: string; name: string | null; initial: string; seed: string | null; subject: string; to: string; at: string; /** 手机一句的前半（「お礼のメール」）；null = 用件名。 */ kindLabel: NsMsg | null; taskId: string | null }

/** 完了 → ひとこと（电脑 Popover / 手机底部面板）。 */
export interface NsNoteVM { rowId: string; contact: NsTkPerson }

/** 期限超過をまとめて明日へ。 */
export interface NsMoveVM {
  rows: { id: string; title: string; kind: NsMsg; initial: string | null; seed: string | null; from: string }[];
  /** 明日（M/D）。 */
  to: string;
}

/** フォロー完了（电脑 Modal L 两列 / 手机整页）。 */
export type NsFollowKind = "next_task" | "active" | "nurture" | "archived";
export type NsFollowMedium = "email" | "phone" | "met" | "message";
export interface NsFollowVM {
  taskId: string;
  title: string;
  contact: NsTkPerson;
  /** 约定内容（电脑对象预览第二句后半 / 手机卡下一句）。 */
  promise: string | null;
  tag: NsTkTag | null;
  /** 期限 M/D；null = 没有期限。 */
  due: string | null;
  medium: NsFollowMedium | "";
  note: string;
  kind: NsFollowKind;
  nextTitle: string;
  nextDays: 3 | 7 | 14;
  goal: string;
  /** 归档时要一起结束的其他未完了フォロー件数。 */
  others: number;
}

/** 日程提案（电脑 Modal L 三步 / 手机整页）。step 2「形式と場所」设计稿未画（② 略）。 */
export type NsProposeCell = "" | "b" | "o" | "p";
export interface NsProposeVM {
  contact: NsTkPerson;
  /** 对方用 Orbit（Tag「Orbit」）。 */
  orbit: boolean;
  step: 1 | 2 | 3;
  /** 「あなたの空き時間：平日 10:00–18:00 · 4時間前まで」。 */
  rules: string;
  duration: number;
  durations: number[];
  /** 电脑格子：列头（12/1（火））+ 行（时刻，半点为空）× 列状态。 */
  days: string[];
  rows: { label: string; cells: NsProposeCell[] }[];
  /** 打开时已按空き時間预选（「空き時間から直近 3 件を選んであります」）。 */
  seeded: boolean;
  /** 手机月历：标题、前空格数、每天（数字、有空、选中、带候补点）、选中那天的空き時間、已选候补。 */
  month: { title: string; lead: number; days: { d: number; free: boolean; on: boolean; has: boolean }[]; dayTitle: string; times: { t: string; on: boolean }[] };
  /** 已选候补（手机 chip「12/2（水）10:00」/ 电脑确认页 chip「12/2（水）10:00–10:30」）。 */
  chosen: { short: string; range: string }[];
  /** 形式（オンライン · 30分）与会議リンク / 場所。 */
  format: string;
  place: string;
  formatKind: "video" | "in_person" | "phone";
}

// ——— カレンダー ———
/** 予定の詳細（电脑 Popover / 手机底部面板）。 */
export interface NsEventDetailVM {
  key: string;
  kind: "mt" | "pv" | "gg" | "ev";
  /** 日期方块（11月 / 26）。 */
  month: string;
  day: string;
  title: string;
  /** 「（木）13:00–14:00」。 */
  when: string;
  /** 形式一行（オンライン · 会議リンクあり / 場所）。 */
  medium: string | null;
  mediumIcon: string;
  /** 相手（面談）。 */
  person: { initial: string; seed: string | null; text: string } | null;
  /** 面談的变更说明一句（只面談）。 */
  note: boolean;
  /** 能做的动作（面談：詳細 / 動かす / 受信箱 / キャンセル；個人：編集 / 削除；Google：无）。 */
  actions: ("open" | "move" | "inbox" | "cancel" | "edit" | "delete")[];
}

/** 予定を追加（电脑 Modal M / 手机整页）。 */
export interface NsAddScheduleVM {
  title: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  location: string;
  reminder: string;
  repeat: string;
  /** 只示例数据：指定 .focus 的字段。 */
  focusTitle?: boolean;
}

// ——— メモ ———
export interface NsMemoCandidate { id: string; kind: "contact" | "event"; label: string; initial: string; sub: string }
export interface NsMemoAddVM {
  /** 编辑时的那条（id / version）；新建 null。 */
  id: string | null;
  version: number | null;
  /** 抽屉副标题（今天的日期 / 更新日）。 */
  dateTitle: string;
  kind: "meeting" | "free";
  title: string;
  body: string;
  mentions: NoteMentionContract[];
  /** 手动关联（不在正文 @ 里的人 / 活动）。 */
  contactIds: string[];
  eventIds: string[];
  /** 只示例数据：光标位置（正文里正在打的 @ = 主色字 + 候补贴在下面）。 */
  caret?: number;
  links: { id: string; kind: "contact" | "event"; initial: string; label: string }[];
  usedForPlan: boolean;
  /** 只示例数据：@ 候补（真实数据按输入读 /api/contacts/search + /api/events）。 */
  candidates?: NsMemoCandidate[];
}
