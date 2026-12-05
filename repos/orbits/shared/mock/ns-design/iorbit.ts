// iOrbit 一级页（新风格 P6）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-agent）用。
// 设计稿：iorbit-new-style-proposal.html（电脑 build('chat' | 'home' | 'fresh')）、inbox-iorbit-mobile.html（手机 ioChat / ioHome / ioList / ioHome(fresh)）、
// iorbit-cards-new-style.html（回答卡一览：卡片用产品的映射函数 iorbit-cards.ts 从接口同形的数据画出来）。
// 界面文字写成 { ja, zh, en }（ja = 设计稿原文，zh / en = kit/i18n/iorbit-*.json）；数据（会话标题、回答正文、人名…）是 string。
import type { AgentActionPreviewContract, AgentCardOperationPreviewContract } from "../../contract/agent-v1";
import type { AnswerRecordsBlock } from "../../compute/agent-answer-blocks";
import type { IOrbitEntityDraft } from "../../../app/(app)/app/orbit-2026/iorbit/entity-draft";
import type { AgentTaskInteractionView } from "../../../app/(app)/app/agent/agent-task-interaction-view-model";
import type { NsMsg } from "../../../app/(app)/app/orbit-ns/ns-text";
import type { NsAtt, NsConvGroup, NsIOrbitVM, NsPart } from "../../../app/(app)/app/orbit-ns/iorbit/iorbit-vm";

export type NsIOrbitFixtureVariant = "chat" | "home" | "fresh" | "list";

const WAITING: NsMsg = { ja: "確認待ち", zh: "待确认", en: "Pending" };
const ADD: NsMsg = { ja: "追加", zh: "添加", en: "Add" };
const noop = () => undefined;

const CONV: [NsConvGroup["key"], [string, string, boolean?][]][] = [
  ["pinned", [["毎週の振り返り", "月"], ["シリーズA の進め方", "11/12"]]],
  ["today", [["今、誰に連絡すべき？", "10:12", true], ["CFO Night に行く価値は？", "09:30"]]],
  ["week", [["高橋さんへの返信を考える", "水"], ["製造業の販路を探している人", "火"], ["第4回 交流会の振り返り", "月"]]],
  ["older", [["投資家リストの見直し", "11/20"], ["名刺 3 枚の整理", "11/18"], ["プランの最初の一歩", "11/15"]]],
];
const groups = (): NsConvGroup[] => CONV.map(([key, rows]) => ({ key, rows: rows.map(([title, stamp, on], i) => ({ id: `${key}-${i}`, on: Boolean(on), pinned: key === "pinned", stamp, title })) }));
/** 新しい会話（电脑画板 5–12）：右栏没有「当前会话」那一行（今日 只剩 CFO Night）。 */
const homeGroups = (): NsConvGroup[] => groups().map((g) => ({ ...g, rows: g.rows.filter((r) => !r.on) }));

const taskItem = (initial: string, title: string, meta: string) => ({ add: { label: ADD, onClick: noop }, initial, key: title, meta, remove: noop, title });
const TASK_CARD: NsAtt = {
  chip: { kind: "plain", label: WAITING },
  foot: {
    buttons: [{ label: { ja: "変更しない", zh: "不改动", en: "Keep as is" }, onClick: noop }, { label: { ja: "以上 3 件を確定", zh: "确认这 3 项", en: "Confirm all 3" }, onClick: noop, primary: true }],
    note: { ja: "確定するまで、何も変更しません。", zh: "确认之前不会改动任何内容。", en: "Nothing changes until you confirm." }, noteIcon: "lock",
  },
  icon: "task",
  items: [
    taskItem("山", "山本 彩さんに DD 資料を再送", "期限 今日 · 11/20 の約束から 24 日"),
    taskItem("伊", "伊藤 直子さんにお礼を送る", "期限 今日 · 下書きあり（下）"),
    taskItem("高", "高橋 美咲さんに DD 資料を送る", "期限 10/20 · プラン Step 3"),
  ],
  key: "tasks",
  // 手机稿：脚左的一句不写（留一个空行）。
  mobile: { foot: { buttons: [{ label: { ja: "変更しない", zh: "不改动", en: "Keep as is" }, onClick: noop }, { label: { ja: "以上 3 件を確定", zh: "确认这 3 项", en: "Confirm all 3" }, onClick: noop, primary: true }], note: "" } },
  n: { ja: "3 件", zh: "3 项", en: "3 items" },
  title: { ja: "タスクに追加", zh: "加入 Task", en: "Add to Task" },
};
const DRAFT_CARD: NsAtt = {
  chip: { kind: "plain", label: { ja: "下書きのみ · 未送信", zh: "仅草稿 · 未发送", en: "Draft only · not sent" } },
  draft: { body: "伊藤さん、先日は面談のお時間をいただきありがとうございました。お話にあった製造業の販路について、関連しそうな資料をお送りします…", subject: "件名：先日はありがとうございました" },
  foot: { buttons: [{ label: { ja: "書き直す", zh: "重写", en: "Rewrite" } }, { label: { ja: "下書きをコピー", zh: "复制草稿", en: "Copy draft" } }, { icon: "pen", label: { ja: "下書きを開く", zh: "打开草稿", en: "Open draft" }, primary: true }] },
  icon: "mail",
  key: "draft",
  mobile: {
    chip: { kind: "plain", label: { ja: "未送信", zh: "未发送", en: "Unsent" } },
    foot: { buttons: [{ label: { ja: "書き直す", zh: "重写", en: "Rewrite" } }, { label: { ja: "コピー", zh: "复制", en: "Copy" } }, { icon: "pen", label: { ja: "開く", zh: "打开", en: "Open" }, primary: true }], note: "伊藤 直子さん宛" },
    n: undefined,
  },
  n: "伊藤 直子さん宛",
  title: { ja: "フォローアップの下書き", zh: "跟进草稿", en: "Follow-up draft" },
};
const CHAT_PARTS: NsPart[] = [
  { t: "concl", text: ["今週連絡したいのは ", { b: "3 人" }, "です。いちばん先は山本 彩さん——約束した資料の再送が 24 日止まっています。伊藤さんにはお礼の下書きを用意しました。"] },
  { att: TASK_CARD, t: "att" },
  { att: DRAFT_CARD, t: "att" },
  { copy: "今週連絡したいのは 3 人です。", t: "refs", text: "参照：人脈 3 人 · タスク 5 件 · メモ「6/21 交流会」" },
];

/** 12-05 建议叠放 / 手机全屏的示例状态（URL nsst）：open = 展开（画板 6 / 10 / 20）、one = 只有 1 张（7 / 21）、none = 没有建议（8）、
 *  low = 没有建议 + 本月只剩 6 次（手机 22）、fs = 手机全屏会話中（23：会话名放不下，回答只有结论 + タスク卡）。 */
export type NsIOrbitFixtureState = "open" | "one" | "none" | "low" | "fs" | null;
const FS_TASK_CARD: NsAtt = {
  ...TASK_CARD,
  items: [
    taskItem("山", "山本 彩さんに DD 資料を再送", "期限 今日 · 11/20 の約束から 24 日"),
    taskItem("伊", "伊藤 直子さんにお礼を送る", "期限 今日 · 下書きあり"),
    taskItem("高", "高橋 美咲さんに DD 資料を送る", "期限 10/20 · プラン Step 3"),
  ],
};

export function nsIOrbitDesignFixture(variant: NsIOrbitFixtureVariant, state: NsIOrbitFixtureState = null): NsIOrbitVM {
  const fresh = variant === "fresh";
  const chat = variant === "chat";
  const all = [{ key: "follow" as const, n: 3 }, { key: "tasks" as const, n: 5 }, { key: "events" as const, n: 2 }, { key: "plan" as const, n: null }];
  const suggestions = state === "none" || state === "low" ? [] : state === "one" ? all.slice(0, 1) : all;
  if (state === "fs") {
    const title = "今、誰に連絡すべきか、理由と次の一歩を教えて";
    return { chat: { sub: null, title }, mobileChat: { sub: null, title }, groups: groups(), hasMore: true, inChat: true, latest: { stamp: "10:12", title: "今、誰に連絡すべき？" }, listState: "ready", name: "佐藤", noConversations: false,
      turns: [{ key: "q", text: "今、誰に連絡すべきか、理由と次の一歩を教えて。", who: "me" }, { key: "a", parts: [CHAT_PARTS[0]!, { att: FS_TASK_CARD, t: "att" }], who: "ai" }],
      usage: { left: 82, pct: 18, used: 18 }, suggestions };
  }
  return {
    suggestions,
    ...(state === "open" ? { suggestOpen: true } : {}),
    chat: chat ? { sub: { ja: "今日 10:12 から · 確認待ち 1", zh: "今天 10:12 开始 · 待确认 1", en: "Started today 10:12 · 1 pending" }, title: "今、誰に連絡すべき？" } : null,
    groups: fresh ? [] : variant === "home" ? homeGroups() : groups(),
    hasMore: variant === "list" || !fresh,
    inChat: chat,
    latest: fresh ? null : { stamp: "10:12", title: "今、誰に連絡すべき？" },
    listState: "ready",
    loadingMore: variant === "list",
    name: "佐藤",
    ...(fresh ? { information: { goal: "資金調達 · 製造業の販路", asks: ["投資家", "見込み顧客"] } } : {}),
    noConversations: fresh,
    turns: chat ? [{ key: "q", text: "今、誰に連絡すべきか、理由と次の一歩を教えて。", who: "me" }, { key: "a", parts: CHAT_PARTS, who: "ai" }] : [],
    usage: state === "low" ? { left: 6, pct: 94, used: 94 } : fresh ? { left: 100, pct: 0, used: 0 } : { left: 82, pct: 18, used: 18 },
  };
}

/* ── 回答卡一览（iorbit-cards-new-style.html）：用产品的映射从接口同形的数据画 ── */

export type NsIOrbitGalleryBody =
  | { k: "card"; card: AgentActionPreviewContract; initials?: readonly string[] }
  | { k: "task"; interaction: AgentTaskInteractionView; due: string; initials?: readonly string[] }
  | { k: "draft"; draft: IOrbitEntityDraft }
  | { k: "records"; block: AnswerRecordsBlock }
  | { k: "failed" }
  | { k: "part"; part: NsPart };
export interface NsIOrbitGalleryItem { n: number; head: string; when: string; body: NsIOrbitGalleryBody }

const op = (operationId: string, capability: string, change: "create" | "update" | "delete", record: string, rows: { field: string; label: string; before?: string; after: string }[], note?: string, status: AgentCardOperationPreviewContract["status"] = "pending"): AgentCardOperationPreviewContract => ({
  after: {}, capability, display: { change, record, rows, ...(note ? { note } : {}) }, operationId, status, text: record,
});
const preview = (actionId: string, title: string, status: AgentActionPreviewContract["status"], operations: AgentCardOperationPreviewContract[]): AgentActionPreviewContract => ({
  actionId, locale: "ja", operations, payloadHash: "h", revision: 1, revisions: [{ payloadHash: "h", revision: 1 }], status, summary: title, title, updatedAt: "2026-11-30T01:00:00Z",
});
const CONTACT_OPS = (status: AgentCardOperationPreviewContract["status"]) => [
  op("o1", "contact.update", "update", "高橋 美咲 · 役職", [{ after: "マネージングパートナー", before: "パートナー", field: "title", label: "役職" }], undefined, status),
  op("o2", "memo.create", "create", "メモ「DD 資料は 10/20 まで」", [], "11/29 のメッセージから", status),
  op("o3", "contact.delete", "delete", "鈴木 大輔 · 電話番号（重複）", [], "同じ番号が 2 件", status),
];

export function nsIOrbitCardGallery(): NsIOrbitGalleryItem[] {
  return [
    { body: { due: "期限 今日 · 人脈のフォロー", initials: ["山"], k: "task", interaction: { category: "follow_up", state: "suggested", suggestionId: "s1", title: "山本 彩さんに DD 資料を再送" } }, head: "1 · タスク提案（1 件）", n: 1, when: "回答の中で「これをタスクにしますか？」と聞くとき" },
    { body: { card: preview("a3", "連絡先を更新", "awaiting_confirmation", CONTACT_OPS("pending")), initials: ["高", "高", "鈴"], k: "card" }, head: "3 · 変更確認", n: 3, when: "連絡先・メモを書き換える前に必ず出す。追加 / 変更 / 削除 が混ざる" },
    { body: { card: preview("a4", "連絡先を更新", "executing", CONTACT_OPS("pending")), k: "card" }, head: "4 · 実行中", n: 4, when: "「確定」を押した直後。ボタンは消えて進み具合だけ" },
    { body: { card: preview("a5", "タスクを 3 件追加しました", "completed", [op("t1", "todo.create", "create", "a", [], undefined, "succeeded"), op("t2", "todo.create", "create", "b", [], undefined, "succeeded"), op("t3", "todo.create", "create", "c", [], undefined, "succeeded")]), k: "card" }, head: "5 · 完了", n: 5, when: "確定のあと。結果と、そこへ行く入口だけ" },
    { body: { card: preview("a6", "下書きを作れませんでした", "failed", [op("f1", "todo.create", "create", "a", [], undefined, "failed")]), k: "card" }, head: "6 · 失敗", n: 6, when: "確定や作成ができなかったとき。理由 + やり直し" },
    { body: { draft: { draftId: "d1", fields: { 内容: "高橋 美咲さんと面談", 日時: "12/3（水）14:00–14:30 · オンライン" }, kind: "schedule", state: "pending_confirmation" }, k: "draft" }, head: "8 · 確認待ちの予定（タスク / メモ / イベントも同じ形）", n: 8, when: "1 件だけ新しく作るとき" },
    { body: { card: preview("a9", "定期タスク「毎週の振り返り」", "awaiting_confirmation", [{ ...op("r1", "rule.create", "create", "定期タスク「毎週の振り返り」", []), display: { change: "create", lines: [{ fields: ["schedule"], key: "when", label: "いつ", text: "毎週月曜 9:00" }, { fields: ["pick"], key: "pick", label: "内容", text: "先週会った人・止まっている約束・今週のイベントをまとめて、受信箱に届けます。" }], record: "定期タスク「毎週の振り返り」", rows: [] } }]), k: "card" }, head: "9 · 定期タスク（作る前）", n: 9, when: "毎週・毎月、自動でやることを提案するとき" },
    { body: { block: { caption: "紹介できそうな人", items: [{ id: "c1", kind: "contact", sub: "ソラノテ · 代表", title: "松井 遥", why: "伊藤さんと共通の知人" }, { id: "c2", kind: "contact", sub: "青葉ベンチャーズ", title: "高橋 美咲", why: "SaaS に投資 · Step 3 の候補" }, { id: "c3", kind: "contact", sub: "北辰キャピタル", title: "王 浩然", why: "製造業 × SaaS を探している" }], shown: 5, type: "records" }, k: "records" }, head: "11 · 人の候補", n: 11, when: "「誰が何の力になれる？」への答え。行を押すと人物ページへ" },
    { body: { k: "part", part: { note: { ja: "通常 1 分以内です", zh: "通常 1 分钟以内", en: "Usually under a minute" }, stop: noop, t: "prog", text: { ja: "メモを確認しています…", zh: "正在查看笔记…", en: "Checking your notes…" } } }, head: "14 · 進行中", n: 14, when: "答えを作っている間（メモ / ウェブ / まとめ の 3 段）" },
    { body: { k: "part", part: { options: ["シリーズA で 3 億円を調達", "製造業の販路を広げる", "プランなしで考える"].map((label, i) => ({ key: `o${i}`, label, on: false, onClick: noop })), question: "どちらのプランで考えますか？", t: "clar" } }, head: "15 · 確認の質問", n: 15, when: "答える前に聞き返すとき。選択肢がそのままボタン" },
    { body: { k: "failed" }, head: "16 · エラー", n: 16, when: "返信そのものが失敗したとき" },
    { body: { k: "part", part: { copy: "参照", t: "refs", text: "参照：人脈 3 人 · タスク 5 件 · メモ「6/21 交流会」" } }, head: "17 · 参照", n: 17, when: "回答の最後に 1 行。何を見て答えたか" },
  ];
}
