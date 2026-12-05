export const taskMemoNsZh = {
  title: "备忘录", back: "任务", search: "搜索备忘录", filter: "筛选", kind: "类型", order: "排序", updatedOrder: "最近更新",
  all: "全部", meeting: "面谈", free: "自由备忘录", voice: "来自语音", plan: "计划",
  week: "本周", last: "上周", older: "更早", add: "添加备忘录", edit: "编辑", editTitle: "编辑备忘录",
  titleField: "标题", body: "正文", related: "关联", none: "无关联", updated: "更新于{date}",
  range: "1–{count} / {total}条", people: "{count}人", events: "{count}场活动",
  planUse: "计入计划的已聊人数", planRequirements: "需要面谈备忘录，且仅关联1位联系人",
  mentionChoose: "选择要用 @ 关联的人或活动", mentionPerson: "联系人", mentionEvent: "活动",
  mentionHint: "在正文输入 @ 并选择，就能从备忘录直接打开",
  fromMemo: "来自这条备忘录", sample: "示例", canDo: "备忘录可以做什么",
  sampleInfo: "记下聊过的话和答应的事，方便安排任务，也能计入计划积分。",
  samples: [
    ["与高桥的面谈", "@高桥 美咲 · 约定事项"],
    ["在 SaaS Summit 认识的人", "@SaaS Summit · 名单"],
    ["与伊藤的面谈", "计入计划的已聊人数"],
  ],
  tiles: [
    ["面谈", "记下和对方聊过的话、答应的事"],
    ["自由备忘录", "记录想法或清单"],
    ["关联联系人和活动", "在正文输入 @ 并选择，就能从备忘录直接打开"],
    ["计入计划", "只关联1位联系人的面谈可记为已聊"],
  ],
} as const;

const flatten = (value: unknown, path: string): [string, string][] =>
  typeof value === "string" ? [[path, value]]
    : value && typeof value === "object" ? Object.entries(value).flatMap(([key, entry]) => flatten(entry, `${path}.${key}`))
      : [];
export const taskMemoNs = Object.fromEntries(flatten(taskMemoNsZh, "taskMemoNs"));
