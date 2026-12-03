import type { FormVM } from "../../../app/(app)/app/orbit-ns/host/form/form-vm";
const cover = "https://images.pexels.com/photos/29241211/pexels-photo-29241211.jpeg?auto=compress&cs=tinysrgb&w=400";
export function nsHostFormDesignFixture(state: "blank" | "read" | "publish" = "blank"): FormVM {
 const read = state !== "blank";
 return {
  draft: { title: read ? "日中創業交流会 Vol.5 · 東京" : "", date: read ? "2026-12-06" : "", start: read ? "18:30" : "19:00", end: state === "read" ? "" : "21:30", venueName: read ? "勝どきサンスクエア 3F ホール" : "", online: false, capacity: read ? "60" : "", feeKind: read ? "pay_at_door" : "free", feeAmount: read ? "2000" : "", feeUrl: "", organizerProfileId: "nicchu", description: read ? "## こんな方に\n- 日本で事業を始めた・始めたい中国出身の起業家\n- 日中のスタートアップに投資する方\n## 当日の流れ\n受付・ネットワーキングのあと、**テーブルトークを 2ラウンド**。" : "", questions: [], templateId: null, wechatId: read ? "nicchu_startup" : "", lineId: "", contactNote: "", agenda: read ? [{ at: "18:30", title: "受付・ネットワーキング", detail: "" }, { at: "19:20", title: "テーブルトーク 第1ラウンド", detail: "" }, { at: "20:10", title: "テーブルトーク 第2ラウンド", detail: "" }] : [] },
  profiles: [{ id: "nicchu", name: "日中创新创业协会", slug: "nicchu", followers: 214 }], coverUrl: read ? cover : null, coverUrlM: read ? cover.replace("w=400", "w=800") : null,
  read: read ? { source: "peatix.com/event/4310288", seconds: 6, fields: ["cover", "title", "date", "venueName", "feeKind", "description"] } : null,
  showAgenda: read, canEdit: true, status: "draft", savedTime: read ? "18:42" : null, descriptionCount: read ? 286 : 0,
  dateLabel: read ? "2026/12/6（土）" : undefined, previewWhen: read ? "12/6（土）18:30 · 勝どき" : undefined,
  publishWhen: "12/6（土）18:30–21:30", publishOpen: state === "publish",
 };
}
