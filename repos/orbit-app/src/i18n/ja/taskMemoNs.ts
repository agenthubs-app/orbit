export const taskMemoNsJa = {
  title: "メモ", back: "タスク", search: "メモを検索", filter: "絞り込み", kind: "種類", order: "並び順", updatedOrder: "更新が新しい順",
  all: "すべて", meeting: "面談", free: "自由メモ", voice: "音声由来", plan: "プラン",
  week: "今週", last: "先週", older: "それ以前", add: "メモを追加", edit: "編集", editTitle: "メモを編集",
  titleField: "タイトル", body: "本文", related: "関連", none: "関連なし", updated: "{date} 更新",
  range: "1–{count} / {total} 件", people: "{count} 人", events: "{count} 件のイベント",
  planUse: "プランの話せたに使う", planRequirements: "面談メモと連絡先1人が必要です",
  mentionChoose: "@ のあとに入れる相手を選ぶ", mentionPerson: "人", mentionEvent: "イベント",
  mentionHint: "本文で @ を入力して選ぶと、メモから直接開けます",
  fromMemo: "このメモから", sample: "サンプル", canDo: "メモでできること",
  sampleInfo: "会った人と話したこと、約束したことを書くと、タスクやプランの加点につながります。",
  samples: [
    ["高橋さんとの面談", "@高橋 美咲 · 約束したこと"],
    ["SaaS Summit で会った人", "@SaaS Summit · 名前のリスト"],
    ["伊藤さんとの面談", "プランの話せたに使う"],
  ],
  tiles: [
    ["面談", "会った人と話したこと、約束したことを書く"],
    ["自由メモ", "特定の人に限らないアイデアやリスト"],
    ["人とイベントをつなぐ", "本文で @ を入力して選ぶと、メモから直接開けます"],
    ["プランに数える", "連絡先が1人だけの面談は「話せた」として記録できます"],
  ],
} as const;

const flatten = (value: unknown, path: string): [string, string][] =>
  typeof value === "string" ? [[path, value]]
    : value && typeof value === "object" ? Object.entries(value).flatMap(([key, entry]) => flatten(entry, `${path}.${key}`))
      : [];
export const taskMemoNs = Object.fromEntries(flatten(taskMemoNsJa, "taskMemoNs"));
