import type { HostCreateData } from "../src/ns/pages/host-create/ns-host-create-model";

const cover = "https://images.pexels.com/photos/29241211/pexels-photo-29241211.jpeg?auto=compress&cs=tinysrgb&w=800";

export function nsHostCreateFixture(board: number): HostCreateData {
  const read = board === 45 || board === 46;
  const partial = board === 45;
  return {
    title: read ? "日中創業交流会 Vol.5 · 東京" : "",
    date: read ? { ja: "2026/12/6（土）", zh: "2026/12/6（周六）", en: "12/6/2026 (Sat)" } : "",
    start: read ? "18:30" : "19:00",
    end: partial ? "" : "21:30",
    venue: read ? "勝どきサンスクエア 3F ホール" : "",
    capacity: read ? 60 : null,
    fee: read ? { ja: "2,000円", zh: "2,000 日元", en: "¥2,000" } : "",
    organizer: { name: "日中创新创业协会", url: "orbit.app/o/nicchu", followers: 214 },
    cover: read ? cover : null,
    description: read ? "## こんな方に\n- 日本で事業を始めた・始めたい中国出身の起業家\n- 日中のスタートアップに投資する方\n## 当日の流れ\n受付・ネットワーキングのあと、**テーブルトークを 2ラウンド**。" : "",
    descriptionCount: read ? 286 : 0,
    agenda: read ? [
      { time: "18:30", label: "受付・ネットワーキング" },
      { time: "19:20", label: "テーブルトーク 第1ラウンド" },
      { time: "20:10", label: "テーブルトーク 第2ラウンド" },
    ] : [],
    wechat: read ? "nicchu_startup" : "",
    import: read ? { source: "peatix.com/event/4310288", seconds: 6, savedAt: "18:42", missingEnd: partial } : null,
    previewWhen: read ? { ja: "12/6（土）18:30 · 勝どき", zh: "12/6（周六）18:30 · 勝どき", en: "12/6 (Sat) 18:30 · Kachidoki" } : "",
    previewMonth: { ja: "12月", zh: "12月", en: "Dec" },
    previewDay: "6",
    publishWhen: { ja: "12/6（土）18:30–21:30", zh: "12/6（周六）18:30–21:30", en: "12/6 (Sat) 18:30–21:30" },
    confirmation: board === 46,
  };
}
