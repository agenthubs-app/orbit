import type { NsSearchViewProps } from "../src/ns/pages/search/NsSearchView";
import type { NsSearchRow } from "../src/ns/pages/search/ns-search-model";

const names: NsSearchRow[] = [
  { id: "takahashi", href: "", initial: "高", title: "高橋 美咲", detail: "青葉ベンチャーズ · パートナー", status: "推進中", highlights: [{ field: "title", start: 0, end: 2 }] },
  { id: "shota", href: "", initial: "高", title: "高橋 翔太", detail: "北辰製作所 · 購買", status: "知り合い", highlights: [{ field: "title", start: 0, end: 2 }] },
];
const semanticPeople: NsSearchRow[] = [
  { id: "takahashi", href: "", initial: "高", title: "高橋 美咲", organization: "青葉ベンチャーズ", detail: "役職：パートナー（VC）" },
  { id: "wang", href: "", initial: "王", title: "王 浩然", organization: "北辰キャピタル", detail: "投資" },
  { id: "higashi", href: "", initial: "東", title: "東 健", organization: "星海資本", detail: "アソシエイト" },
  { id: "hayashi", href: "", initial: "林", title: "林 美穂", organization: "ソラノテ", detail: "メモ：エンジェル投資もしている" },
  { id: "nakamura", href: "", initial: "中", title: "中村 健", organization: "Kitchen Lab", detail: "紹介可能：VC 2 人" },
];
const networkPeople: NsSearchRow[] = [
  { id: "ito", href: "", initial: "伊", title: "伊藤 直子", organization: "ハルモニア", detail: "メモ：製造業の販路を探している" },
  { id: "suzuki", href: "", initial: "鈴", title: "鈴木 大輔", organization: "北辰製作所", detail: "業界：製造業" },
  { id: "matsui", href: "", initial: "松", title: "松井 遥", organization: "ソラノテ", detail: "紹介可能：製造業 3 社" },
];
const nameEvent: NsSearchRow = { id: "exchange", href: "", title: "第4回 中日创业交流会", icon: "ticket", detail: "6/21（土）18:30 · 勝どき · 参加者から" };
const semanticEvent: NsSearchRow = { id: "cfo", href: "", title: "CFO Night 2026 冬", icon: "ticket", detail: "12/11（木）19:00 · 渋谷 · 参加者から" };
const conversation: NsSearchRow = { id: "reply", href: "", title: "高橋さんへの返信を考える", icon: "sparkle", detail: "iOrbit · 水曜", highlights: [{ field: "title", start: 0, end: 2 }] };
const recent = ["高橋", "製造業 販路", "CFO Night", "投資家", "伊藤 直子"];

type SearchFixture = Pick<NsSearchViewProps, "query" | "groups" | "recent" | "status">;
export const nsSearchBoards: Readonly<Partial<Record<number, SearchFixture>>> = {
  1: { query: "", recent, status: "idle", groups: [] },
  2: { query: "高橋", recent, status: "ready", groups: [{ label: "人", rows: names }, { label: "イベント", rows: [nameEvent] }, { label: "会話", rows: [conversation] }] },
  3: { query: "投資家", recent, status: "ready", groups: [{ label: "人", rows: semanticPeople }, { label: "イベント", rows: [semanticEvent] }] },
  4: { query: "半導体 商社", recent, status: "ready", groups: [] },
  5: { query: "伊藤", recent, status: "searching", groups: [] },
  6: { query: "伊藤", recent, status: "failed", groups: [] },
  7: { query: "製造業の販路を探している人", recent, status: "ready", groups: [{ label: "人", rows: networkPeople }] },
};
