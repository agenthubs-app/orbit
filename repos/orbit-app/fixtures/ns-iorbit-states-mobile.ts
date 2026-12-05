import type { AgentReferenceCandidateContract, AgentReferenceSearchResultContract } from "../src/api/contract/agent-v1";
import type { NsIOrbitEvidenceRow } from "../src/ns/pages/iorbit/NsIOrbitAnswerStates";
import type { NsConversationActionItem } from "../src/ns/pages/iorbit/NsIOrbitConversationActions";
import { nsIOrbitGroups } from "./ns-iorbit-mobile";

export const stateListGroups = nsIOrbitGroups.map(group => ({ ...group, items: group.items.slice(0, group.key === "older" ? 2 : group.items.length) }));
export const stateListItem: NsConversationActionItem = {
  id: "d2", pinned: false, source: "session", title: "CFO Night に行く価値は？",
  when: "今日 09:30", preview: "「行く価値は高いです。合いそうな人が 6 人いて…」",
};

const first: AgentReferenceCandidateContract = {
  type: "contact", id: "c1", name: "高橋 美咲", detail: { company: "青葉ベンチャーズ", role: "パートナー" },
};
export const stateReferences: AgentReferenceSearchResultContract["groups"] = [
  { type: "contact", items: [first, { type: "contact", id: "c2", name: "高橋 翔太", detail: { company: "北辰製作所", role: "購買" } }], more: false },
  { type: "memo", items: [{ type: "memo", id: "n1", name: "高橋さんとの面談メモ", detail: { date: "2026-11-28" } }], more: false },
  { type: "schedule", items: [{ type: "schedule", id: "a1", name: "高橋 美咲さんと面談", detail: { date: "2026-12-03" } }], more: false },
  { type: "todo", items: [{ type: "todo", id: "t1", name: "高橋 美咲さんに DD 資料を送る", detail: { date: "2026-12-03" } }], more: false },
];
export const stateInitialReference = [first];
export const stateEmptyReferences: AgentReferenceSearchResultContract["groups"] = [
  { type: "contact", items: [], more: false }, { type: "event", items: [], more: false },
];

export const stateEvidenceRows: readonly NsIOrbitEvidenceRow[] = [
  { id: "message", title: "山本 彩さんとのメッセージ", icon: "chat", href: "/chat/fixture", detail: "11/05「DD 資料の件、改めてご連絡します」" },
  { id: "task", title: "タスク「山本さんに資料を再送」", icon: "task", href: "/tasks/fixture", detail: "11/20 に作成 · 未完了 · 期限なし" },
  { id: "days", title: "最後のやり取りから 24 日", icon: "clock", href: "/contacts/fixture", detail: "人脈 · 最終接点 11/05" },
];
export const stateTimeline = [
  { date: "11/05", label: "メッセージ" }, { date: "11/20", label: "タスク 作成" }, { date: "今日", label: "" },
];
export const stateSearchPrompt = "製造業の販路を探している人";
export const stateGeneration = {
  title: "高橋さんとの次の面談", subtitle: "今日 11:02 から",
  question: "高橋 美咲さんとの次の面談で、話すことを整理して。",
  references: [{ kind: "連絡先", title: "高橋 美咲" }, { kind: "予定", title: "12/3 面談" }],
};
export const stateAnswerTitle = "タスクに追加しますか？";
export const stateAnswerQuestion = "今、誰に連絡すべき？";
export const stateAnswerParts = [
  { t: "いちばん先は " }, { b: "山本 彩さん" }, { t: "です。約束した DD 資料の再送が 24 日止まっています。" },
];

export const stateLayoutCopy = {
  moreCount: "1–9 / 24 件", more: "さらに表示", group: "投資家まわり", rename: "CFO Night 12/11 の判断",
  atTakahashi: "@高橋", atSemiconductor: "@半導体",
  pageContext: "人脈 · 業界 製造業 · 12人", contextInitials: ["伊", "鈴", "松"],
  selected: "選んだ記録", selectedChips: [{ kind: "連絡先", title: "高橋 美咲" }],
  context: "文脈", answerTaskMeta: "期限 今日 · 人脈のフォロー", decline: "今はしない", addTask: "タスクに追加",
};

export const statePickerAnswerParts = [
  { t: "今週連絡したいのは " }, { b: "3 人" }, { t: "です。いちばん先は山本 彩さん——約束した資料の再送が 24 日止まっています。" },
];
