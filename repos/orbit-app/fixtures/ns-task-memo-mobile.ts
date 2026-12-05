import type { MemoLink, MemoPart, MemoRow } from "../src/ns/pages/task-memo/ns-task-memo-model";

export const memoListFixture: readonly MemoRow[] = [
  { id: "m1", icon: "users", title: "高橋さんとの面談", excerpt: "ARR 1億円がリードの目安。製造業 DX の案件はほかに 2 件", date: "11/27", association: "高橋 美咲", tag: { label: "プラン", tone: "goal" } },
  { id: "m2", icon: "users", title: "王 浩然さんとの面談", excerpt: "CVC は事業部の推薦が先。年明けに担当を紹介", date: "11/24", association: "王 浩然", tag: { label: "プラン", tone: "goal" } },
  { id: "m3", icon: "users", title: "山本 彩さん · DD 資料", excerpt: "最新版を来週までに送る約束。財務モデルの前提も", date: "11/18", association: "山本 彩" },
  { id: "m4", icon: "note", title: "ピッチの構成", excerpt: "課題 → 解決 → 市場 → トラクションの順に組み替える", date: "11/16", association: "関連なし" },
  { id: "m5", icon: "note", title: "SaaS Summit で会った人", excerpt: "石川さん（元 CFO）、王さん（CVC）、佐藤さん（GP）", date: "11/13", association: "SaaS Summit" },
  { id: "m6", icon: "users", title: "伊藤 直子さんとの面談", excerpt: "製造業の販路を探している。商社の知り合いを紹介", date: "11/12", association: "伊藤 直子", tag: { label: "プラン", tone: "goal" } },
  { id: "m7", icon: "note", title: "採用の要件", excerpt: "CFO 候補：上場準備の経験。社外からでもよい", date: "11/10", association: "関連なし" },
  { id: "m8", icon: "users", title: "松井 遥さんとランチ", excerpt: "起業家の会を毎月主催。紹介を頼めそう", date: "11/10", association: "松井 遥" },
];

const contact: MemoLink = { id: "takahashi", kind: "contact", label: "高橋 美咲" };
const event: MemoLink = { id: "cfo-night", kind: "event", label: "CFO Night Tokyo vol.18" };

export const memoDetailFixture = {
  title: memoListFixture[0]!.title,
  sub: "面談 · 11/27 更新",
  parts: [
    { text: "@高橋 美咲", link: contact },
    { text: "さんと 30 分。ARR 1億円がリードの目安とのこと。製造業 DX の案件は、ほかに 2 件見ている。リードを取るときは、先にほかの VC 1 社に声をかけるそう。次は " },
    { text: "@CFO Night Tokyo vol.18", link: event },
    { text: " で会えそう。" },
  ] satisfies MemoPart[],
  links: [contact, event],
  plan: { checked: true, sub: "VC パートナー · 3 問中 2 問 · +10点" },
  derived: [
    { id: "d1", icon: "task", title: "高橋さんに DD 資料を送る", excerpt: "タスク", association: "今日" },
    { id: "d2", icon: "flag", title: "VC パートナー +10", excerpt: "確認待ち", association: "11/27" },
  ] satisfies MemoRow[],
};

export const memoEditFixture = {
  date: "11月29日（日）",
  title: memoListFixture[0]!.title,
  body: "",
  mentions: [],
  kind: "meeting" as const,
  links: [contact],
  planEligible: true,
  planChecked: true,
  previewParts: [
    { text: "@高橋 美咲", link: contact },
    { text: "さんと 30 分。ARR 1億円がリードの目安とのこと。\nCVC は " },
    { text: "@松", link: { id: "query", kind: "contact", label: "松" } },
  ] satisfies MemoPart[],
  candidates: [
    { id: "one", kind: "contact", label: "松井 遥", detail: "起業家" },
    { id: "two", kind: "contact", label: "松本 健", detail: "CVC" },
    { id: "three", kind: "event", label: "松山 起業家ナイト", detail: "12/9" },
  ] satisfies MemoLink[],
};
