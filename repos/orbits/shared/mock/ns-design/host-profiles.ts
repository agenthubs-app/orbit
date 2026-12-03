import type { ProfilesVM } from "../../../app/(app)/app/orbit-ns/host/profiles/profiles-vm";
const bio = "日本で起業する中国出身の創業者と、日中のスタートアップを応援する投資家・事業会社をつなぐ協会です。毎月、東京で交流会を開いています。";
const image = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=400`;
export function nsHostProfilesDesignFixture(): ProfilesVM {
 return { selectedId: "nicchu", draft: { displayName: "日中创新创业协会", slug: "nicchu", bio, emoji: "", visibility: "public" }, profiles: [{ id: "nicchu", name: "日中创新创业协会", slug: "nicchu", events: 12, emoji: null }, { id: "ec", name: "越境 EC 勉強会", slug: "ec-benkyokai", events: 8, emoji: null }], followers: 214, events: 12, upcomingCount: 2,
 upcoming: [{ id: "1", title: "日中創業交流会 Vol.5", when: "12/6（土）18:30 · 勝どき", cover: image(29241211), coverM: image(29241211).replace("w=400", "w=800"), href: "/app/events/ns-event-design" }, { id: "2", title: "越境 EC 勉強会 #8", when: "12/13（土）14:00 · オンライン", cover: image(31558042), coverM: image(31558042).replace("w=400", "w=800"), href: "/app/events/ns-event-design" }], previewBio: "日本で起業する中国出身の創業者と、日中のスタートアップを応援する投資家・事業会社をつなぐ協会です。" };
}
