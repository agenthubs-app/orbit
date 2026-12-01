import type { AccountDeletionRequestContract } from "../../../../../../shared/contract/account";
import type { AccountDeletionSummaryContract } from "../../../../../../shared/contract/account-deletion-summary";
import type { ProfilePayload } from "../../../../../../features/profile/contract";
import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import { nsText } from "../../ns-text";
import type { NsSettingsMe } from "../NsSettingsFrame";
import { ST_G1B as C } from "../settings-copy";
import type { NsAccountFixture } from "./account-vm";

export interface NsAccountAnswer {
  summary: AccountDeletionSummaryContract | null;
  deletion: AccountDeletionRequestContract | null;
  profile: ProfilePayload | null;
  method: "credentials" | "google";
}

/** Presentation only. No sample quantities, people, dates or providers. */
export function nsAccountLiveVM(answer: NsAccountAnswer, me: NsSettingsMe, language: OrbitLanguage, now = new Date()): NsAccountFixture {
  const date = (value: string | Date) => new Intl.DateTimeFormat(language, { timeZone: "Asia/Tokyo", month: "long", day: "numeric" }).format(new Date(value));
  const s = answer.summary, d = answer.deletion, profile = answer.profile?.profile;
  const requested = d ? date(d.requestedAt) : date(now);
  const purgeAt = d ? new Date(d.purgeAfter) : new Date(now.getTime() + 30 * 86_400_000);
  const purgeOn = date(purgeAt);
  const services = (s?.connections ?? []).map(provider => provider === "google_calendar" ? nsText(C.calendarService, language) : provider === "gmail" ? "Gmail" : "Microsoft");
  const blocker = s?.hostBlockers[0];
  const eventDate = blocker?.startsAt ? new Intl.DateTimeFormat(language, { timeZone: "Asia/Tokyo", month: "short", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(blocker.startsAt)) : "";
  return {
    me: { ...me, name: profile?.displayName || me.name }, organizationRole: [profile?.organization, profile?.role].filter(Boolean).join(" · "),
    loginMethod: answer.method === "google" ? C.googleLogin : C.passwordLogin,
    rows: s ? [
      { label: C.people, sub: { t: s.contacts.withCardImages ? C.peopleCardCount : C.peopleCount, p: { n: s.contacts.count, images: s.contacts.withCardImages } } },
      { label: C.memo, sub: { t: s.memos.voice ? C.memoVoiceCount : C.memoCount, p: { n: s.memos.count, voice: s.memos.voice } } },
      { label: C.plan, sub: { t: C.planCount, p: { goals: s.plans.goals, logs: s.plans.progressLogs, tasks: s.plans.tasks } } },
      { label: C.links, sub: services.length ? { t: C.linksCount, p: { services: services.join(" · ") } } : C.noLinks },
      { label: C.eventsHost, sub: { t: C.eventCount, p: { n: s.events.attended, hosted: s.events.hosted } } },
    ] : [],
    requested, purgeOn, purgeStatus: { t: C.purgeDate, p: { date: purgeOn } },
    requestedStatus: { t: C.requestedDate, p: { date: requested } }, deletedStatus: { t: C.deletedDate, p: { date: purgeOn } },
    daysLeft: Math.max(0, Math.ceil((purgeAt.getTime() - now.getTime()) / 86_400_000)),
    progressPercent: d ? Math.min(100, Math.max(0, 100 * (now.getTime() - Date.parse(d.requestedAt)) / (Date.parse(d.purgeAfter) - Date.parse(d.requestedAt)))) : 0,
    host: { name: blocker?.title ?? "", status: { t: C.hostRegistered, p: { n: blocker?.registered ?? 0 } }, sub: { j: [...(eventDate ? [eventDate] : []), { t: C.hostRegistered, p: { n: blocker?.registered ?? 0 } }] } },
  };
}
