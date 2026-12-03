import type { PublicEventCard, PublicOrganizer } from "../src/ns/pages/public/ns-public-model";

const photo = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800`;
const upcoming: PublicEventCard[] = [
  { id: "vol5", title: "日中創業交流会 Vol.5 · 東京", cover: photo(29241211), month: "12月", day: "6", when: "12/6（土）18:30", venue: "勝どき", fee: "当日払い", seats: "残り 12 席", href: "/e/vol5" },
  { id: "pitch", title: "忘年会ピッチナイト 2026", cover: photo(19020778), month: "12月", day: "20", when: "12/20（土）19:00", venue: "銀座", fee: "参加費あり", seats: "残り 4 席", href: "/e/pitch" },
  { id: "vol6", title: "第6回 中日创业交流会", cover: photo(31409472), month: "1月", day: "24", when: "1/24（土）14:00", venue: "品川", fee: "無料", seats: "申込受付前", href: "/e/vol6" },
];
const past = [
  { id: "vol4", title: "第4回 中日创业交流会", line: "6/21（土） · 参加 41名", cover: photo(19020778) },
  { id: "vol3", title: "第3回 中日创业交流会", line: "5/24（日） · 参加 36名", cover: photo(31409472) },
  { id: "vol2", title: "第2回 中日创业交流会", line: "4/25（土） · 参加 33名", cover: photo(29241211) },
  { id: "spring", title: "春の起業家ミートアップ", line: "3/29（土） · 参加 52名", cover: photo(31558042) },
];

export function nsPublicFixture(board: number): PublicOrganizer | null {
  if (board === 33) return null;
  const few = board === 29;
  const empty = board === 30;
  return {
    name: "日中创新创业协会",
    bio: empty ? "日本と中国の起業家・投資家をつなぐ交流会を東京で開いています。" :
      "日本と中国の起業家・投資家をつなぐ交流会を、東京で毎月開いています。テーブルごとに話の合う人と同席できるよう、席は事前に決めています。",
    held: empty ? 0 : few ? 3 : 18,
    attendees: empty ? 0 : few ? 96 : 612,
    followers: empty ? 4 : few ? 21 : 148,
    following: few,
    upcoming: empty ? [] : few ? upcoming.slice(0, 1) : upcoming,
    past: empty ? [] : few ? past.slice(0, 2) : past,
    pastTotal: empty ? 0 : few ? 2 : 6,
  };
}
