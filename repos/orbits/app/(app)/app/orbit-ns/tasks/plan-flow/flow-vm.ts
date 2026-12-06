// プランを作る（新风格 · task-detail 稿 #37–#44、#48–#56、#59；手机 37–44、49–57、60）的视图数据。
// 界面只画这里给的东西：flow-live.ts（接 /api/agent/plans/intakes · drafts，与旧 PlanFlowScreen 同一套接口与写入）与
// 设计稿示例数据（shared/mock/ns-design/tasks-plan-flow.ts）都产出同一份 VM，所以同一份 DOM 既过像素门禁也接真实数据。
// 字段来源（计划页规则：骨架固定、随目标自适应；缺的不编造）：
//   わかったこと = 背景三块 + 回答（系统汇总）；背景 = AI 下书 + 用户改；必要な力 = 目标类型模板（固定 8 项）；
//   質問 = 题库里 AI 选的 ≤5 问；前提 = AI 整理（出处：背景 / Q 编号 / 推測）；初版 = AI（结论 / 类型 / 阶段 / 来源），人数与配点用户可调。
import type { NsMsg } from "../../ns-text";

export type FlowStance = "owner" | "cofounder" | "employee" | "individual";
export const FLOW_STANCES: readonly FlowStance[] = ["owner", "cofounder", "employee", "individual"];
export type FlowRelation = "cofounder" | "employee" | "contractor" | "advisor";
export const FLOW_RELATIONS: readonly FlowRelation[] = ["cofounder", "employee", "contractor", "advisor"];
export type FlowStage = "bg" | "questions" | "premise" | "generating" | "failed" | "draft" | "planned";
export type FlowOverlay = "reopen" | "discard" | "addNet" | "addMan" | null;

/** わかったこと 一行：1 = ✓ 已确认，0 = 確認中 / 質問中，-1 = これから。 */
export interface FlowKnownRow { label: NsMsg; value: NsMsg; s: 1 | 0 | -1 }
export interface FlowKnown { rows: FlowKnownRow[]; asking: boolean; /** 卡头「背景を直す」（出题之后）。 */ reopen: boolean }

export interface FlowMember { id: string; t: string; name: string; src: "profile" | "network" | "manual"; self: boolean; seed: string | null }
export interface FlowCap { id: string; label: NsMsg }
export interface FlowRung { level: number; text: string; sub: NsMsg; icon: string }

export interface FlowBg {
  /** 正在展开的块。 */
  block: "me" | "team" | "purpose";
  /** 展开的是已确认、重新打开的块（キャンセル | 保存）。 */
  editing: boolean;
  /** 第一屏（わたし 下書き）上面的一段说明。 */
  intro: boolean;
  me: { name: string; t: string; seed: string | null; sub: string | null; stance: FlowStance | null; was: FlowStance | null; wants: string; done: NsMsg };
  team: {
    solo: boolean; kind: NsMsg; caps: FlowCap[]; members: FlowMember[];
    /** caps × members（列 = members 的顺序）。 */ ck: boolean[][];
    /** 每行能力：与已确认值相比改过（「変更」）。 */ changed: boolean[];
    done: NsMsg; doneM: NsMsg; draft: NsMsg;
  };
  purpose: { rungs: FlowRung[]; selected: number | null; draft: NsMsg };
  /** 主按钮可点（立場选了 · 有改动等）。 */
  canGo: boolean;
  /** 旧画板 ②（目的確認中）的手机写法：已确认行 = 「わたし · …」。 */
  doneMeM: NsMsg; doneTeamM: NsMsg;
}

export interface FlowOption { v: string; label: NsMsg }
export interface FlowQuestion { id: string; prompt: NsMsg; why: NsMsg; kind: "radio" | "chips" | "check"; options: FlowOption[]; values: string[]; guessed: boolean; text: string | null }
export interface FlowQuestions { bank: NsMsg; items: FlowQuestion[]; /** 设计稿 54：压在确认框下的主列只画前两问、没有底部条。 */ bare?: boolean }

export interface FlowPremRow {
  key: string; label: string; value: string; src: NsMsg; guessed: boolean;
  /** 正在就地改：有选项 = chip；否则输入。 */
  edit: { options: FlowOption[] | null; value: string } | null;
}

export interface FlowType { key: string; letter: string; icon: string; name: string; /** 手机分段条图例用的短名。 */ short: string; sub: NsMsg; count: number; points: number; aiChanged: boolean; countChanged: boolean; pointsChanged: boolean; on: boolean }
export interface FlowDraft {
  draftId: string;
  banner: { n: number; m: number; unchanged: string | null } | null;
  verdict: "conditional" | "feasible" | "not_recommended" | null;
  confidence: "high" | "mid" | "low" | null;
  basedOn: { a: number; s: number };
  headline: string;
  /** 理由段：文字 + 来源号（插在 at 之后）。 */
  body: { text: string; refs: { at: number; n: number }[] };
  types: FlowType[];
  event: { count: number; points: number };
  people: number;
  total: number;
  stages: { title: string; done: string; letters: string[] }[];
  fix: { used: number; limit: number; history: string[] };
  /** 右栏 AI 修正输入框里正在写的字。 */
  fixInput: string;
  info: { headline: string | null; company: string | null; from: string | null; answers: string };
  sources: { title: string; sub: string; n: number }[];
  sourceCount: number;
  /** 作り直す 可用（还有 AI 修正次数 · 没手动编辑过）。 */
  canRedraft: boolean;
  /** 「手動で編集」可点（= manualEditAvailable，12-06b 补画）；不可点时灰掉 + Tooltip「手動編集はもう使いました」。 */
  manualEdit: boolean;
  /** 「プランが使ったあなたの情報」卡头的「前提を直す」。设计稿 #42–#44 没画（门禁示例 = false）；真实页面要能回前提 → true。 */
  premFix: boolean;
}

export interface FlowDone { date: string; headline: string; types: { letter: string; icon: string; name: string; count: number; points: number }[]; log: { label: NsMsg; value: NsMsg }[]; planHref: string | null }

export interface FlowCand { id: string; t: string; name: string; sub: string; seed: string | null; tag: { kind: "member" | "gap"; text: NsMsg } | null; state: "dis" | "on" | ""; mobileHide?: boolean }
export interface FlowAdd {
  query: string;
  cands: FlowCand[];
  preview: { name: string; t: string; seed: string | null; caps: string[] } | null;
  man: { name: string; relation: FlowRelation | null; caps: string[]; other: boolean; otherText: string; net: boolean };
  caps: FlowCap[];
  picked: number;
  empty: boolean;
}

export interface FlowVM {
  designOnly: boolean;
  goal: string;
  stage: FlowStage;
  known: FlowKnown | null;
  bg: FlowBg | null;
  questions: FlowQuestions | null;
  premise: { rows: FlowPremRow[]; /** 右栏摘要（生成中 / 失败）：说明句。 */ note: boolean } | null;
  draft: FlowDraft | null;
  done: FlowDone | null;
  add: FlowAdd | null;
  overlay: FlowOverlay;
  /** 页上的一句提示（失败 / 上限 / 别处改过），没有设计稿：用 kit 的 .bnr。 */
  notice: { text: NsMsg; tone: "bad" | "info"; retry: boolean } | null;
}

/** ① 目標 */
export interface FlowGoalVM {
  designOnly: boolean;
  text: string;
  kind: string | null;
  resume: { goal: string; stage: NsMsg; date: string; href: string } | null;
  canGo: boolean;
  notice: NsMsg | null;
}

/** 配点分段条的颜色（设计稿 SHD：主色深浅；イベント 灰）。 */
export const FLOW_SHADES = ["var(--acc)", "color-mix(in oklab, var(--acc) 72%, var(--card))", "color-mix(in oklab, var(--acc) 50%, var(--card))", "color-mix(in oklab, var(--acc) 32%, var(--card))", "var(--acc-2)"] as const;
