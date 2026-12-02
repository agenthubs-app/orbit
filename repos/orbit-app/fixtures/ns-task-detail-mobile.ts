import type { NsTaskDetailData } from "../src/ns/pages/task-detail/ns-task-detail-model";
// The design's sample content is fixture-only; the live model never fabricates a promise tag or history subtitle.
export const nsTaskDetailFixture: NsTaskDetailData = {
  id: "design-task", title: "山本 彩さんに資料を再送", kind: "人脈のフォロー", notes: "DD 資料の最新版を送ると伝えた。財務モデルの前提（解約率 1.2%）も添える。", completed: false,
  contact: { id: "design-contact", initial: "山", name: "山本 彩", sub: "Sora Ventures" }, tag: "約束",
  due: "11月20日（金）", dueShort: "11/20", overdue: true, time: null, reminder: null, event: "Japan SaaS Summit 2026 秋",
  source: { id: "design-note", title: "山本 彩さん · DD 資料", excerpt: "最新版を来週までに送る約束。財務モデルの前提も", date: "11/18" },
  history: [{ id: "created", icon: "plus", label: "作成", sub: "面談メモから", date: "11/18" }, { id: "rescheduled", icon: "clock", label: "日付を変更", sub: "11/19 → 11/20", date: "11/19" }],
};
