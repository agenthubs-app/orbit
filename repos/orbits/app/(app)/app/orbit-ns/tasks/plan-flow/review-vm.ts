// 方案を見直す（新风格 · task-detail 稿 #57 #58 #60；手机 58 59 61）的视图数据。
// review-live.ts（与旧 orbit-2026/plan/PlanReviewScreen 同一套接口）与设计稿示例数据（shared/mock/ns-design/tasks-plan-review.ts）都产出这一份 VM。
// 字段来源：前提 = 确定的计划（AI 整理）+ AI 标的「変わったかも」（根拠 = 系统记录）；修正案 = AI（✓ / ✕ 用户选）；次数 / 参考数据 = 系统。
import type { NsMsg } from "../../ns-text";

export interface RevPremRow {
  key: string;
  label: string;
  /** 确定的值。 */
  value: string;
  /** 出处（背景 / Q2 · 推測 / 記録）。 */
  src: NsMsg;
  /** 这次改成的值（没改 = null）：显示「旧 → 新」。 */
  edited: string | null;
  /** AI 标「変わったかも」（改过之后不再标）。 */
  mark: { suggest: string | null; /** 根拠（系统记录 · AI 理由）；没有字就写「記録 n件」。 */ basis: string | null; records: number } | null;
  /** 正在就地改。 */
  editing: { value: string } | null;
}

export interface RevTypeRow {
  key: string;
  letter: string;
  icon: string;
  name: string;
  /** 「Step 2 · 理由」。 */
  sub: NsMsg;
  count: NsMsg;
  points: NsMsg;
  /** 这一轮改到这一类：✓ / ✕（accepted = 当前采用）。没改 = null。 */
  toggle: { accepted: boolean } | null;
}

export interface RevKv { label: NsMsg; value: NsMsg }

export interface ReviewVM {
  goal: string;
  stage: "send" | "turn" | "done";
  quota: { left: number; limit: number };
  data: { talked: number; events: number; steps: number };
  send: {
    /** 「前回の確定（10/04）から 8週間です。」：days < 1 = 今日；≥ 14 按周。没有确定时刻 = null。 */
    since: { date: string; days: number } | null;
    rows: RevPremRow[];
    other: string;
    canSend: boolean;
    /** 次数用完（monthly / ai_budget）。 */
    usedUp: NsMsg | null;
  } | null;
  turn: {
    k: number;
    m: number;
    /** 横幅「変わらない点：…」（AI）；獲得済み 由 earned 接在后面。 */
    unchanged: string[];
    noChange: boolean;
    rows: RevTypeRow[];
    total: number;
    earned: number | null;
    manual: boolean;
    left: number;
    canConfirm: boolean;
    sent: RevKv[];
  } | null;
  done: {
    earned: number | null;
    date: string;
    changes: RevKv[];
    accepted: number;
    k: number;
    left: number;
    /** この会話の記録（缺省 = 只有「見直し 今月 k 回目 · あと n 回」；「前提 n 行を直した」接口里没有，确定后算不出）。 */
    log?: RevKv[];
  } | null;
  notice: { text: NsMsg; action: "reload" | "retry" | null } | null;
  busy: boolean;
  designOnly: boolean;
}
