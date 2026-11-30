// 像素门禁用：与 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/events-mobile.html 画板同一份示例数据
// （const UP / card / page(fresh) / sheetPage / GRP），只在开发包的 /showcase/ns/events 里用。
// 封面图 = 设计稿引用的同一组 Pexels 图片（Pexels License：可免费使用，无需署名），只从网上读，不打进包里。
import type { EventDiscoverQuery } from "../src/api/contract/event-discover";
import type { NsCoverCardData } from "../src/ns/events-components";
import type { NsRichPart } from "../src/ns/home-components";
import type { NsFollowRowData } from "../src/ns/pages/events/NsEventsView";

const PX = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800`;

/** 「あなたの業界の人 <b>12</b> 人 · 投資家 <b>4</b> 人」 */
const fx = (items: readonly (readonly [string, number])[]): NsRichPart[] =>
  items.flatMap(([label, n], i) => [{ t: `${i ? " · " : ""}${label} ` }, { b: String(n) }, { t: " 人" }]);

const UP: readonly NsCoverCardData[] = [
  { id: "ev-vol5", cover: PX(29241211), month: "12月", day: "6", title: "日中創業交流会 Vol.5 · 東京", when: "12/6（土）18:30 · 勝どき", badge: "参加予定",
    facts: fx([["あなたの業界の人", 12], ["投資家", 4], ["前回会った人", 2]]), count: "参加 48 名", host: "日中创新创业协会" },
  { id: "ev-cfo", cover: PX(19020778), month: "12月", day: "11", title: "CFO Night Tokyo vol.19", when: "12/11（木）19:00 · 丸の内", badge: null,
    facts: fx([["投資家", 9], ["あなたの業界の人", 6]]), count: "参加 62 名", host: "CFO Night 実行委員会" },
  { id: "ev-saas", cover: PX(31409472), month: "1月", day: "15", title: "SaaS Summit 2027", when: "1/15（木）終日 · 品川", badge: "早割あと 2 日",
    facts: fx([["あなたの業界の人", 38], ["投資家", 21]]), count: "参加 410 名", host: "SaaS Summit" },
];

const FOLLOWS: readonly NsFollowRowData[] = [
  { key: "org-cn", initial: "日", name: "日中创新创业协会", sub: "次回 12/6 · 申込受付中" },
  { key: "org-cfo", initial: "C", name: "CFO Night 実行委員会", sub: "次回 12/11 · 申込受付中" },
];

/** 画板 2 的面板草稿：時期 これから · 場所 すべて · テーマ 資金調達 + SaaS（按钮上「2」）· 「5件を表示」。 */
export const nsEventsSheetDraft: EventDiscoverQuery = { period: "upcoming", areas: [], themes: ["funding", "saas"], formats: [] };
export const nsEventsSheetCount = 5;

export function nsEventsFixture(board: number) {
  const fresh = board === 3;
  return {
    meInitial: "佐",
    going: fresh ? null : { count: 1, card: UP[0]! },
    // 画板 3：参加予定 那场不出区，照常在これから里，没有牌、事实只有两项。
    cards: fresh ? [{ ...UP[0]!, badge: null, facts: fx([["あなたの業界の人", 12], ["投資家", 4]]) }, UP[1]!, UP[2]!] : [UP[1]!, UP[2]!],
    follows: fresh ? [] : FOLLOWS,
    filterCount: board === 2 ? 2 : 0,
    sheetOpen: board === 2,
  };
}
