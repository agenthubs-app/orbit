// イベント新风格页（探す）的条件选项文字（{ ja, zh, en }；zh / en 沿用产品 eventsJourney 文案与设计稿词典）。
// 页面（NsEventsScreen）的条件面板与数据层（events-live 的「条件を広げると」）共用。
import type { EventDiscoverArea, EventDiscoverFormat, EventDiscoverPeriod, EventDiscoverTheme } from "../../../../../shared/contract/event-discover";
import type { NsText } from "../ns-text";

export const NS_PERIOD_LABEL: Record<EventDiscoverPeriod, NsText> = {
  upcoming: { ja: "これから", zh: "即将开始", en: "Upcoming" }, this_week: { ja: "今週", zh: "本周", en: "This week" }, this_month: { ja: "今月", zh: "本月", en: "This month" },
  next_month: { ja: "来月", zh: "下月", en: "Next month" }, past: { ja: "開催済み", zh: "已结束", en: "Past" }, custom: { ja: "日付を指定", zh: "指定日期", en: "Pick dates" },
};
export const NS_AREA_LABEL: Record<EventDiscoverArea, NsText> = {
  tokyo: { ja: "東京", zh: "东京", en: "Tokyo" }, osaka: { ja: "大阪", zh: "大阪", en: "Osaka" }, nagoya: { ja: "名古屋", zh: "名古屋", en: "Nagoya" }, online: { ja: "オンライン", zh: "线上", en: "Online" },
};
export const NS_THEME_LABEL: Record<EventDiscoverTheme, NsText> = {
  funding: { ja: "資金調達", zh: "融资", en: "Fundraising" }, saas: { ja: "SaaS", zh: "SaaS", en: "SaaS tools" }, manufacturing_dx: { ja: "製造業 DX", zh: "制造业 DX", en: "Manufacturing DX" }, hiring: { ja: "採用", zh: "招聘", en: "Hiring" },
  management: { ja: "経営管理", zh: "经营管理", en: "Management" }, networking: { ja: "ネットワーキング", zh: "交流", en: "Networking" }, ipo: { ja: "IPO 準備", zh: "IPO 准备", en: "IPO prep" }, global: { ja: "海外展開", zh: "出海", en: "Going global" },
};
export const NS_FORMAT_LABEL: Record<EventDiscoverFormat, NsText> = {
  speakers: { ja: "登壇あり", zh: "有演讲", en: "With talks" }, networking: { ja: "交流会", zh: "交流会", en: "Mixer" }, small: { ja: "少人数（〜30名）", zh: "小规模（30 人以内）", en: "Small (up to 30)" },
};
