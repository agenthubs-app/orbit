// 像素门禁用：与 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/task-mobile.html 画板同一份示例数据
// （const TASKS / FRESH / hero / nextMove / DEC / FILTER / ADD / TOAST），只在开发包的 /showcase/ns/task 里用。
import type { NsRichPart } from "../src/ns/home-components";
import type { NsTaskRowData } from "../src/ns/pages/task/ns-task-model";
import type { NsTaskMoveView } from "../src/ns/pages/task/NsTaskView";
import type { NsDecisionRowData } from "../src/ns/task-components";

type Tone = "plain" | "goal" | "todo";
// [タスク, 要点タグ, kind, 備忘, 期限, 期限切れ]（設計稿 TASKS と同じ並び・文言）
const T = (id: string, title: string, tag: string, tone: Tone, memo: string, due: string, overdue = false): NsTaskRowData =>
  ({ id, title, tag: { label: tag, tone }, memo, kind: "", due, overdue, relationship: false });
const TASKS: NsTaskRowData[] = [
  T("t1", "山本 彩さんに資料を再送", "約束", "todo", "DD 資料の最新版を送ると伝えた", "11/20", true),
  T("t2", "伊藤 直子さんにお礼を送る", "お礼", "plain", "3 日前の面談 · 下書きあり", "今日"),
  T("t3", "高橋さんに DD 資料を送る", "プラン", "goal", "Step 3 · 10/20 までと言われている", "今日"),
  T("t4", "SaaS Summit の早割に申し込む", "申込", "plain", "早割あと 2 日 · 参加予定に入っています", "12/1"),
  T("t5", "VC 5 社にメール", "プラン", "goal", "Step 3 · 投資家リストの上位 5 社", "12/4"),
  T("t6", "鈴木 大輔さんにお礼を送る", "お礼", "plain", "名刺交換のあと未連絡", "12/5"),
  T("t7", "CFO Night の参加者を見ておく", "準備", "plain", "12/11 の交流会", "12/10"),
  T("t8", "松井 遥さんに伊藤さんを紹介", "紹介", "plain", "iOrbit の提案から · 共通の関心", "12/12"),
  T("t9", "王 浩然さんと面談の日程を決める", "日程", "goal", "交換リクエストを承認済み", "12/15"),
  T("t10", "ピッチ資料を英語版にする", "プラン", "goal", "Step 2 · 海外 VC 向け", "—"),
];
const FRESH: NsTaskRowData[] = [T("f1", "プロフィールの「求めていること」を書く", "準備", "plain", "イベントの席決めとおすすめに使われます", "今日")];

const noop = () => undefined;
const MOVE: NsTaskMoveView = {
  key: "m1", headline: "伊藤 直子さんにお礼を送る",
  paragraph: "ハルモニア · 3 日前の面談 ·「製造業の販路を探している」と話していた",
  draft: { subject: "件名：先日はありがとうございました", body: "伊藤さん、先日は面談のお時間をいただきありがとうございました。お話にあった製造業の販路について…" },
  buttons: [{ key: "later", label: "あとで", onPress: noop }, { key: "done", label: "完了", icon: "check", onPress: noop }, { key: "draft", label: "下書きを開く", icon: "pen", primary: true, onPress: noop }],
};
const MOVE_FRESH: NsTaskMoveView = {
  key: "fb", ctx: { title: "はじめての名刺", sub: "いまの人脈 0 人" }, headline: "最初の名刺をスキャンする",
  line: { icon: "card", text: "撮るだけで連絡先になります" },
  buttons: [{ key: "later", label: "あとで", onPress: noop }, { key: "scan", label: "名刺をスキャン", icon: "scan", primary: true, onPress: noop }],
};
const DEC: NsDecisionRowData[] = [
  { key: "d1", icon: "users", title: "松井さんに伊藤さんを紹介する", sub: "iOrbit の提案 · 共通の関心：製造業の販路", action: { label: "タスクにする", onPress: noop } },
  { key: "d2", icon: "target", title: "高橋さんを「VC・投資家」に入れる", sub: "プランの確認 · Step 3 の候補", action: { label: "入れる", onPress: noop } },
  { key: "d3", icon: "card", title: "鈴木さんの役職は？", sub: "1日1問 · 名刺に役職がありません", action: { label: "答える", onPress: noop } },
];
const SUB: NsRichPart[] = [{ t: "今日 " }, { b: "3" }, { t: " 件 · " }, { b: "期限超過 1 件" }, { t: " · 今週の完了 5" }];
const SUB_FRESH: NsRichPart[] = [{ t: "今日 1 件 · 今週の完了 0" }];

export function nsTaskFixture(board: number) {
  const fresh = board === 2;
  return {
    meInitial: "佐",
    sub: fresh ? SUB_FRESH : SUB,
    move: fresh ? MOVE_FRESH : MOVE,
    moveDots: fresh ? null : { count: 3, index: 0 },
    decisions: fresh ? { count: 0, rows: [] } : { count: 3, rows: DEC },
    rows: (fresh ? FRESH : TASKS).map((r) => ({ ...r, done: board === 5 && r.id === "t3" })),
    few: fresh,
    more: !fresh,
    filterOpen: board === 3,
    addOpen: board === 4,
    toast: board === 5 ? { text: "完了にしました", actionLabel: "元に戻す", onAction: noop } : null,
  };
}

/** 画板 3：12 件を表示；画板 4：投資家向けの月次レポートを送る · 今週中。 */
export const nsTaskFilterCount = 12;
export const nsTaskAddDraft = { title: "投資家向けの月次レポートを送る", due: "week" as const };
