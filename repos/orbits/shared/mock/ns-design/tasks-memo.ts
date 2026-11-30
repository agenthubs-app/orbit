// Task › メモ（新风格 · NSW4-E）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-taskMemo，非生产）用。
// 设计稿：task-detail-new-style.html 的 MEMOS / MEMO_VIEW（电脑 10 行 · 今週 2 / 先週 2 / それ以前 44 · 共 48），
// task-detail-mobile.html 的 MEMOS（手机同一份前 8 行 + 读取中骨架行）/ メモ · 詳細。页头与 To-do 示例同一份（tasks.ts）。
import type { NsMsg } from "../../../app/(app)/app/orbit-ns/ns-text";
import type { NsMemoDetail, NsMemoFixtureVariant, NsMemoRow, NsMemoVM } from "../../../app/(app)/app/orbit-ns/tasks/memo/memo-vm";
import { nsTasksDesignFixture } from "./tasks";

const PLAN: NsMsg = { ja: "プラン", zh: "计划", en: "Plan" };
const VOICE: NsMsg = { ja: "音声由来", zh: "来自语音", en: "From voice" };
const NONE: NsMsg = { ja: "関連なし", zh: "无关联", en: "None" };
const person = (initial: string, name: string): NsMemoRow["rel"] => ({ kind: "person", initial, name });
const icon = (name: string, label: NsMsg): NsMemoRow["rel"] => ({ kind: "icon", icon: name, label });
const row = (id: string, title: string, kind: NsMemoRow["kind"], tag: NsMemoRow["tag"], excerpt: string, rel: NsMemoRow["rel"], date: string, group: NsMemoRow["group"]): NsMemoRow => ({ id, title, kind, tag, excerpt, rel, date, group });

const ROWS: NsMemoRow[] = [
  row("m1", "高橋さんとの面談", "meeting", { label: PLAN, kind: "goal" }, "ARR 1億円がリードの目安。製造業 DX の案件はほかに 2 件", person("高", "高橋 美咲"), "11/27", "week"),
  row("m2", "王 浩然さんとの面談", "meeting", { label: PLAN, kind: "goal" }, "CVC は事業部の推薦が先。年明けに担当を紹介", person("王", "王 浩然"), "11/24", "week"),
  row("m3", "山本 彩さん · DD 資料", "meeting", null, "最新版を来週までに送る約束。財務モデルの前提も", person("山", "山本 彩"), "11/18", "last"),
  row("m4", "ピッチの構成", "free", null, "課題 → 解決 → 市場 → トラクションの順に組み替える", icon("note", NONE), "11/16", "last"),
  row("m5", "SaaS Summit で会った人", "free", null, "石川さん（元 CFO）、王さん（CVC）、佐藤さん（GP）", icon("ticket", "SaaS Summit"), "11/13", "older"),
  row("m6", "伊藤 直子さんとの面談", "meeting", { label: PLAN, kind: "goal" }, "製造業の販路を探している。商社の知り合いを紹介", person("伊", "伊藤 直子"), "11/12", "older"),
  row("m7", "採用の要件", "free", null, "CFO 候補：上場準備の経験。社外からでもよい", icon("note", NONE), "11/10", "older"),
  row("m8", "松井 遥さんとランチ", "meeting", null, "起業家の会を毎月主催。紹介を頼めそう", person("松", "松井 遥"), "11/10", "older"),
  row("m9", "鈴木 大輔さん", "voice", { label: VOICE, kind: "plain" }, "名刺交換のみ。来月の勉強会でまた会える", person("鈴", "鈴木 大輔"), "11/08", "older"),
  row("m10", "投資家リスト", "free", null, "20 社。リード実績の多い順に並べ替える", icon("note", NONE), "11/02", "older"),
];

const DETAIL: NsMemoDetail = {
  id: "m1", title: "高橋さんとの面談", kind: "meeting", updated: "11/27",
  body: [{ at: "@高橋 美咲", href: null }, { text: "さんと 30 分。ARR 1億円がリードの目安とのこと。製造業 DX の案件は、ほかに 2 件見ている。リードを取るときは、先にほかの VC 1 社に声をかけるそう。次は " }, { at: "@CFO Night Tokyo vol.18", href: null }, { text: " で会えそう。" }],
  links: [{ kind: "person", id: "c1", initial: "高", name: "高橋 美咲" }, { kind: "event", id: "e1", name: "CFO Night Tokyo vol.18" }],
  plan: { on: true, sub: { ja: "VC パートナー · 3 問中 2 問 · +10点", zh: "VC 合伙人 · 3 个问题聊到 2 个 · +10 分", en: "VC partner · 2 of 3 questions · +10 pts" } },
};

export function nsMemoDesignFixture(variant: NsMemoFixtureVariant = "many"): NsMemoVM {
  const todo = nsTasksDesignFixture("default");
  const side = { head: todo.head, openTotal: todo.openTotal, designOnly: true };
  if (variant === "empty") return { rows: [], total: 0, more: false, selected: null, empty: true, side, designOnly: true };
  return { rows: ROWS, total: 48, more: true, selected: DETAIL, empty: false, side, designOnly: true, mobileShown: 8,
    fromMemo: [{ icon: "task", title: "高橋さんに DD 資料を送る", sub: null, mobileSub: { ja: "タスク", zh: "任务", en: "Task" }, date: { ja: "今日", zh: "今天", en: "Today" } },
      { icon: "flag", title: "VC パートナー +10", sub: { ja: "確認待ち", zh: "待确认", en: "Awaiting confirmation" }, mobileSub: { ja: "確認待ち", zh: "待确认", en: "Awaiting confirmation" }, date: "11/27" }] };
}
