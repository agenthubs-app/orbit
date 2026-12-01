// 主催者の公開ページ（新风格 · auth-onboarding 稿 E #27–#32 / auth-host-mobile 稿 F 28–33）的设计稿示例数据。
// 只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-organizerPublic，非生产）用；`?nsfx=` 选画板：
//   many（默认，未登录）/ few（ログイン済み・フォロー中）/ empty（イベントなし）/ follow（フォローするにはログイン）/ report（通報する）/ missing（見つからない）。
// 界面文字是 { ja, zh, en }（public-copy.ts）；主办方名、活动标题等数据是 string（= 设计稿原文）。
import { PB } from "../../../app/(app)/app/orbit-ns/host/public/public-copy";
import { nsOrgMonth, nsOrgPastLine, nsOrgSeats, nsOrgWhen, type NsOrgPast, type NsOrgPublicFixture, type NsOrgPublicFixtureVariant, type NsOrgUpcoming } from "../../../app/(app)/app/orbit-ns/host/public/public-vm";

const PX = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800`;
const C1 = PX(29241211), C2 = PX(19020778), C3 = PX(31409472), C4 = PX(31558042);

const up = (id: string, cover: string, m: number, d: number, wd: number, time: string, title: string, venue: string, fee: NsOrgUpcoming["fee"], seat: NsOrgUpcoming["seat"]): NsOrgUpcoming =>
  ({ id, cover, month: nsOrgMonth(m), day: String(d), title, when: nsOrgWhen(m, d, wd, time), venue, fee, seat, href: `/app/events/${id}` });
const UP: NsOrgUpcoming[] = [
  up("fx-up-1", C1, 12, 6, 6, "18:30", "日中創業交流会 Vol.5 · 東京", "勝どき", PB.atDoor, nsOrgSeats(12)),
  up("fx-up-2", C2, 12, 20, 6, "19:00", "忘年会ピッチナイト 2026", "銀座", PB.paid, nsOrgSeats(4)),
  up("fx-up-3", C3, 1, 24, 6, "14:00", "第6回 中日创业交流会", "品川", PB.free, PB.notOpen),
];
const past = (id: string, cover: string, title: string, m: number, d: number, wd: number, n: number): NsOrgPast => ({ id, cover, title, line: nsOrgPastLine(m, d, wd, n), href: `/app/events/${id}` });
const PAST: NsOrgPast[] = [
  past("fx-past-4", C2, "第4回 中日创业交流会", 6, 21, 6, 41),
  past("fx-past-3", C3, "第3回 中日创业交流会", 5, 24, 0, 36),
  past("fx-past-2", C1, "第2回 中日创业交流会", 4, 25, 6, 33),
  past("fx-past-s", C4, "春の起業家ミートアップ", 3, 29, 6, 52),
  past("fx-past-1", C2, "第1回 中日创业交流会", 2, 22, 6, 28),
  past("fx-past-n", C3, "新年ネットワーキング 2026", 1, 18, 0, 64),
];
const BIO = "日本と中国の起業家・投資家をつなぐ交流会を、東京で毎月開いています。テーブルごとに話の合う人と同席できるよう、席は事前に決めています。";
const BIO_EMPTY = "日本と中国の起業家・投資家をつなぐ交流会を東京で開いています。";

export function nsOrgPublicDesignFixture(variant: NsOrgPublicFixtureVariant = "many"): NsOrgPublicFixture {
  const kind = variant === "follow" || variant === "report" ? "many" : variant;
  const base = { slug: "nicchu", organizerKey: "fx-organizer", seed: null, initial: "日", name: "日中创新创业协会" };
  const vm = kind === "empty"
    ? { ...base, bio: BIO_EMPTY, stats: { held: 0, attendees: 0, followers: 4 }, following: false, upcoming: [], past: [], pastTotal: 0 }
    : kind === "few"
      ? { ...base, bio: BIO, stats: { held: 3, attendees: 96, followers: 21 }, following: true, upcoming: UP.slice(0, 1), past: PAST.slice(0, 2), pastTotal: 2 }
      : { ...base, bio: BIO, stats: { held: 18, attendees: 612, followers: 148 }, following: false, upcoming: UP, past: PAST, pastTotal: 18 };
  return { vm, signedIn: kind === "few", overlay: variant === "follow" || variant === "report" ? variant : null, urlLabel: "orbit.app/o/nicchu" };
}

export const NS_ORG_PUBLIC_VARIANTS: readonly string[] = ["many", "few", "empty", "follow", "report", "missing"];
