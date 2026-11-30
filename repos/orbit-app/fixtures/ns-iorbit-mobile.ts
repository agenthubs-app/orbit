// 像素门禁用：与 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/inbox-iorbit-mobile.html iOrbit 画板同一份示例数据
// （const SUG / CAN / CONV / item / ioChat），只在开发包的 /showcase/ns/iorbit 里用。画板 7 会話中 / 8 新しい会話 / 9 会話一覧 / 10 新用户。
import type { NsConvGroup, NsConvItem } from "../src/ns/pages/iorbit/NsIOrbitViews";

const C = (id: string, title: string, when: string, pinned = false, current = false): NsConvItem => ({ id, title, when, pinned, current });
export const nsIOrbitGroups: NsConvGroup[] = [
  { key: "pinned", label: "ピン留め", items: [C("p1", "毎週の振り返り", "月", true), C("p2", "シリーズA の進め方", "11/12", true)] },
  { key: "today", label: "今日", items: [C("d1", "今、誰に連絡すべき？", "10:12", false, true), C("d2", "CFO Night に行く価値は？", "09:30")] },
  { key: "week", label: "今週", items: [C("w1", "高橋さんへの返信を考える", "水"), C("w2", "製造業の販路を探している人", "火"), C("w3", "第4回 交流会の振り返り", "月")] },
  { key: "older", label: "それ以前", items: [C("o1", "投資家リストの見直し", "11/20"), C("o2", "名刺 3 枚の整理", "11/18"), C("o3", "プランの最初の一歩", "11/15")] },
];
export const nsIOrbitRecent: NsConvItem[] = [...nsIOrbitGroups[0]!.items, ...nsIOrbitGroups[1]!.items].map((it) => ({ ...it, current: false }));
export const nsIOrbitSuggestions = [
  { key: "contact", icon: "users" as const, label: "今、誰に連絡すべき？" },
  { key: "event", icon: "ticket" as const, label: "参加する価値があるイベントは？" },
  { key: "next", icon: "task" as const, label: "関係の次の行動を整理して" },
  { key: "plan", icon: "flag" as const, label: "新しいプランを考えたい" },
];
export const nsIOrbitChat = {
  title: "今、誰に連絡すべき？", sub: "今日 10:12 から · 確認待ち 1",
  question: "今、誰に連絡すべきか、理由と次の一歩を教えて。",
  conclusion: [{ t: "今週連絡したいのは " }, { b: "3 人" }, { t: "です。いちばん先は山本 彩さん——約束した資料の再送が 24 日止まっています。伊藤さんにはお礼の下書きを用意しました。" }],
  tasks: [
    { initial: "山", title: "山本 彩さんに DD 資料を再送", meta: "期限 今日 · 11/20 の約束から 24 日" },
    { initial: "伊", title: "伊藤 直子さんにお礼を送る", meta: "期限 今日 · 下書きあり（下）" },
    { initial: "高", title: "高橋 美咲さんに DD 資料を送る", meta: "期限 10/20 · プラン Step 3" },
  ],
  draft: { subject: "件名：先日はありがとうございました", body: "伊藤さん、先日は面談のお時間をいただきありがとうございました。お話にあった製造業の販路について、関連しそうな資料をお送りします…", to: "伊藤 直子さん宛" },
  refs: "参照：人脈 3 人 · Task 5 件 · メモ「6/21 交流会」",
};

/** 画板 7 附件卡与按钮上的字（设计稿原文）。 */
export const nsIOrbitChatCopy = {
  tasksTitle: "タスクに追加", tasksCount: "3 件", waiting: "確認待ち", keep: "変更しない", confirm: "以上 3 件を確定", add: "追加",
  draftTitle: "フォローアップの下書き", unsent: "未送信", rewrite: "書き直す", copy: "コピー", open: "開く", close: "×", layers: "参照の詳細",
};
export const nsIOrbitMe = { initial: "佐", name: "佐藤" };
