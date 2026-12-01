import type { NsText } from "../ns-text";

export const IO2 = {
  dailyUsage: {"ja": "今日 {used} / {limit}", "zh": "今天 {used} / {limit}", "en": "Today {used} / {limit}"},
  goalUsage: {"ja": "新しいプラン", "zh": "新计划", "en": "New plans"},
  eventUsage: {"ja": "イベントの判定", "zh": "活动评估", "en": "Event checks"},
  scanUsage: {"ja": "名刺の読み取り", "zh": "名片识别", "en": "Reading cards"},
  chatUsage: {"ja": "iOrbit との会話", "zh": "iOrbit 对话", "en": "iOrbit conversation"},
  resets: {"ja": "{date} に戻ります · これまでの内容はいつでも見られます", "zh": "{date}恢复 · 以往内容可随时查看", "en": "Resets {date} · Previous content is always available"},
  monthUsage: {"ja": "今月の利用", "zh": "本月用量", "en": "Usage this month"},
  more: { ja: "さらに表示", zh: "显示更多", en: "Show more" },
  save: {"ja": "保存", "zh": "保存", "en": "Save"},
  cancel: {"ja": "キャンセル", "zh": "取消", "en": "Cancel"},
  limit: {"ja": "今月の上限に達しました", "zh": "已达本月上限", "en": "Monthly limit reached"},
  limitNote: {"ja": "今月の利用回数を使い切りました。来月1日に戻ります。これまでの内容はいつもどおりご覧いただけます。", "zh": "本月次数已用完，下月 1 日恢复。已有内容照常可以查看。", "en": "You've used this month's allowance. It resets on the 1st. Everything you already have stays viewable."},
  progressNote: {"ja": "通常 1 分以内 · 外部への操作は行いません", "zh": "通常不到 1 分钟 · 不会对外执行任何操作", "en": "Usually under a minute · nothing is sent outside"},
} satisfies Record<string, NsText>;
