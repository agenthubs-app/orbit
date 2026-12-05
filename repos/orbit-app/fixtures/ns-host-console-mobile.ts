import type { HostOverviewResponse } from "../src/api/contract/host-console";
import type { HostEventView } from "../src/api/contract/host-events";
import type { HostNoticePreview } from "../src/api/contract/host-notices";
import type { OverviewSample } from "../src/ns/pages/host-console/NsHostOverviewView";

const cover = "https://images.pexels.com/photos/29241211/pexels-photo-29241211.jpeg?auto=compress&cs=tinysrgb&w=800";
const title = "日中創業交流会 Vol.5";
const venue = "勝どきサンスクエア 3F";

const event: HostEventView = {
  eventId: "showcase-vol5", lifecycle: "published", status: "upcoming", title, emoji: null,
  startsAt: "2025-12-06T09:30:00.000Z", endsAt: "2025-12-06T12:30:00.000Z", timezone: "Asia/Tokyo",
  venueName: venue, venueArea: "勝どき", online: false, feeKind: "amount", feeAmountYen: 2000, feeUrl: null,
  capacity: 60, description: "", organizerProfileId: "showcase-nicchu", organizerName: "日中创新创业协会",
  organizerEmoji: null, organizerSlug: "nicchu", publicSlug: "nicchu-vol5", participationCode: "NC5-8Q2",
  admissionMode: "first_come", registrationClosesAt: null, followerCount: 214, appliedCount: 48,
  approvedCount: 48, waitlistedCount: 0, cohostCount: 2, cohosts: [], myRole: "owner",
  capabilities: ["event.edit", "event.cancel", "generation.run", "generation.publish"],
  cancelledAt: null, archivedAt: null, version: 1, coverUrl: cover, sample: true,
};

export const consoleNoticeSample: HostNoticePreview = {
  kind: "profile_incomplete", recipients: 7, channels: ["inbox", "email"],
  title: "プロフィールの入力のお願い",
  body: "「日中創業交流会 Vol.5」のテーブル編成のため、プロフィール（会社・役職・話したいテーマ）の入力をお願いします。",
  hostNote: null, remainingSends: 2, sample: true,
};
export const consoleChangeTimes = { before: ["18:30", "21:30"], after: ["19:00", "22:00"] } as const;

export const consoleNoticePeople = {
  initials: ["伊", "李", "張"], names: "伊藤 直子・李 明・張 亮 ほか", organizer: "日中创新创业协会 · いま",
};

const trend = [2, 1, 4, 3, 2, 9, 5, 1, 2, 3, 1, 2, 1, 2];
const overview: HostOverviewResponse = {
  event, applied: 48, capacity: 60, matchable: 41, checkedIn: 0, arrivalRate: null, doorsOpenAt: event.startsAt,
  pendingReview: 0, recommendationRate: null, recommendationsPerPerson: 0,
  trend, trendStartDate: "2025-11-16", currentStep: "generation", completedSteps: ["registration"],
  todos: [{ kind: "profile_incomplete", count: 7 }],
  matching: { state: "none", roundCount: 0, tableCount: 0, unplaced: 0 }, reportSummary: null, sample: true,
};

const before = "12/6（土）18:30 · 勝どきサンスクエア 3F";
const day = "本日 18:30 開場 · 勝どきサンスクエア 3F";

export function consoleFixture(board: number): { data: HostOverviewResponse; sample: OverviewSample; now: number; link: string | null } {
  if (board === 49) return {
    data: { ...overview, event: { ...event, title: "日中創業 忘年会 2026", startsAt: "2026-12-20T09:00:00.000Z",
      venueName: "新宿", lifecycle: "draft", status: "draft", capacity: 40, coverUrl: null, publicSlug: null, participationCode: null },
      capacity: 40, completedSteps: [], currentStep: "registration", todos: [], trend: [] },
    sample: { when: "12/20（日）18:00 · 新宿" }, now: Date.parse("2026-11-29T09:00:00.000Z"), link: null,
  };
  if (board === 48 || board === 58) return {
    data: { ...overview, event: { ...event, status: "live", appliedCount: 53 }, applied: 53,
      checkedIn: 31, arrivalRate: 58, todos: [], currentStep: "check_in", completedSteps: ["registration", "generation", "review_groups", "publish"],
      matching: { state: "published", roundCount: 2, tableCount: 6, unplaced: 3 } },
    sample: { when: day, minutes: 28, hideTrend: true, newcomers: { initials: ["石", "范", "金"], count: 3, devices: 2, time: "18:41" },
      absent: { initial: "岡", name: "岡田 真理子", detail: "テーブル 5 · 15:20 連絡 · 席はそのまま" } },
    now: Date.parse("2025-12-06T09:58:00.000Z"), link: "https://orbit.app/e/nicchu-vol5",
  };
  return {
    data: overview, sample: { when: before, changeWhen: "12/6（土）· 勝どきサンスクエア 3F", minApplied: 6, mix: [
      { label: "創業者", count: 18, color: "#4f5bd5", dark: "#6a7bdf" }, { label: "事業会社", count: 12, color: "#7a8be4", dark: "#515da2" },
      { label: "投資家", count: 7, color: "#9dacee", dark: "#3f4979" }, { label: "士業", count: 4, color: "#afbcf2", dark: "#2e3668" },
      { label: "学生・研究者", count: 4, color: "#cdd5f8", dark: "#2a2f47" }, { label: "その他", count: 3, color: "#EBEBE7", dark: "#2a2a2f" },
    ] },
    now: Date.parse("2025-11-29T09:30:00.000Z"), link: "https://orbit.app/e/nicchu-vol5",
  };
}
