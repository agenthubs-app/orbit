// Task › タスクの詳細（新风格 · NSW4-E）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-taskDetail，非生产）用。
// 设计稿：task-detail-new-style.html「タスクの詳細（右側ドロワー）」「削除の確認」、task-detail-mobile.html DETAIL。底下的 To-do = tasks.ts。
import type { NsTaskDetailVM } from "../../../app/(app)/app/orbit-ns/tasks/detail/NsTaskDetail";

export const NS_TASK_DETAIL_DESIGN_ID = "t1";
export const nsTaskDetailDesignFixture = (): NsTaskDetailVM => ({
  id: "t1", title: "山本 彩さんに資料を再送", kind: { ja: "人脈のフォロー", zh: "人脉跟进", en: "Network follow-up" },
  contact: { id: null, initial: "山", name: "山本 彩", sub: "Sora Ventures" },
  tag: { label: { ja: "約束", zh: "约定", en: "Promise" }, kind: "todo" },
  dueDate: "2026-11-20", overdue: true, time: null, reminder: null, event: "Japan SaaS Summit 2026 秋",
  notes: "DD 資料の最新版を送ると伝えた。財務モデルの前提（解約率 1.2%）も添える。",
  source: { title: "山本 彩さん · DD 資料", excerpt: "最新版を来週までに送る約束。財務モデルの前提も", date: "11/18" },
  history: [
    { icon: "plus", label: { ja: "作成", zh: "创建", en: "Created" }, sub: { ja: "面談メモから", zh: "来自面谈笔记", en: "From meeting notes" }, date: "11/18" },
    { icon: "clock", label: { ja: "日付を変更", zh: "改日期", en: "Change date" }, sub: "11/19 → 11/20", date: "11/19" },
  ],
  task: null,
});
