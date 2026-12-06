// プランを手動で編集（新风格 · task-detail 稿 #61 #62；手机 62 63）的视图数据。
// edit-live.ts（与旧 PlanManualEditScreen 同一套读取 /drafts/<id> 与写入 /drafts/<id>/manual-edit）与
// 设计稿示例数据（shared/mock/ns-design/tasks-plan-review.ts）都产出这一份 VM。
// 字段来源：ステップ / 人物タイプ / 配点 = AI 初版（draft.content），用户手动改；变更点 = 与 AI 方案比（plan-model.editChanges）。
import type { NsMsg, NsText } from "../../ns-text";

export interface EditStepRow {
  uid: string;
  n: number;
  title: string;
  /** 目安：… */
  done: string;
  /** 改过名：名字画成输入框（设计稿 .inp.focus + 元：…）。 */
  editTitle: boolean;
  /** 点开就地改：名字 + 目安 两个输入框。 */
  open: boolean;
  /** 新加的 Step（两个输入框 + 类型 chip）。 */
  isNew: boolean;
  /** 改过名：原名。 */
  was: string | null;
  /** 右侧 tk4-mv：「追加」 或 「2 → 3」。 */
  mv: NsMsg | null;
  /** 新 Step 的类型 chip。 */
  chips: { key: string; label: string; letter: string; on: boolean }[];
}

export interface EditTypeRow {
  key: string;
  /** null = イベント（日历图标）。 */
  letter: string | null;
  /** 手机 LT 图标（イベント = calendar）。 */
  icon: string;
  name: string;
  sub: NsMsg;
  count: number;
  isEvent: boolean;
  countChanged: boolean;
  points: number;
  /** 输入框里的字（可能还没提交）。 */
  input: string;
  pointsChanged: boolean;
  /** AI の方案 → 今：原配点（变了才有）。 */
  p0: number | null;
  /** 原人数（变了才有）。 */
  c0: number | null;
  canDec: boolean;
  canInc: boolean;
  removable: boolean;
  skipped: boolean;
  error: NsText | null;
}

export interface EditChangeRow { anchor: string; tag: NsText; text: NsMsg }

export type EditOverlay =
  | { kind: "remove"; letter: string; name: string; points: number; body: NsMsg; rows: { key: string; name: string; from: number | null; to: number }[]; total: number; note: NsMsg }
  | { kind: "add"; options: { slot: string; label: string }[] }
  | null;

export interface EditVM {
  kind: "initial" | "review";
  purpose: string;
  /** manualEditAvailable = false（或草稿已关闭）→ 设计稿 #62 / 手机 63。 */
  used: boolean;
  steps: EditStepRow[];
  canAddStep: boolean;
  types: EditTypeRow[];
  canAddType: boolean;
  total: number;
  changes: EditChangeRow[];
  canStart: boolean;
  busy: boolean;
  /** 保存失败 / 读取失败。 */
  notice: { text: NsMsg; retry: boolean; reload: boolean } | null;
  overlay: EditOverlay;
  designOnly: boolean;
}
