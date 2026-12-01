import type { NsText } from "../../ns-text";

/** 設定 › プロフィール 接真实数据时才用到的句子（示例数据里是写死的件数）。 */
export const PL = {
  nLeft: { ja: "あと{n}項目で、提案が具体的になります", zh: "再填 {n} 项，建议会更具体", en: "Fill {n} more for sharper suggestions" },
  oneLeft: { ja: "あと1項目で完成です", zh: "还差 1 项就完成了", en: "1 item left" },
  allDone: { ja: "プロフィールは完成しています", zh: "资料已经完整", en: "Your profile is complete" },
  hostedSum: { ja: "{n}件 · 運営中 {a}件", zh: "{n} 场 · 进行中 {a} 场", en: "{n} · {a} running" },
  hostedSumNone: { ja: "{n}件", zh: "{n} 场", en: "{n}" },
  pendingReview: { ja: "審査中", zh: "审核中", en: "Under review" },
  waitlisted: { ja: "キャンセル待ち", zh: "候补中", en: "Waitlisted" },
  planned: { ja: "予定に追加", zh: "已加入计划", en: "In your plan" },
  upcoming: { ja: "公開中", zh: "已发布", en: "Published" },
  draft: { ja: "下書き", zh: "草稿", en: "Draft" },
  ended: { ja: "終了", zh: "已结束", en: "Ended" },
  loadFail: { ja: "プロフィールを読み込めませんでした", zh: "无法读取资料", en: "Couldn't load your profile" },
  retry: { ja: "再読み込み", zh: "重新加载", en: "Reload" },
} satisfies Record<string, NsText>;
