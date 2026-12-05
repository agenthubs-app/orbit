import type { EventAttendeeProfile } from "../../../api/contract/event-attendee-profile";
import type { VenuePersonDetail } from "./NsVenuePersonView";
import { venueCopy } from "./venue-copy";

const answerIcons = ["flag", "users", "hand", "msg"] as const;

export function venuePersonDetail(profile: EventAttendeeProfile, language: "ja" | "zh" | "en"): VenuePersonDetail {
  const shared = profile.together.sharedRounds.map(({ round, table }) =>
    venueCopy(language, "personShared", {
      round: venueCopy(language, "round", { n: round }),
      table: venueCopy(language, "tableN", { n: table }),
    }),
  ).join(" · ");
  const reason = profile.together.why?.trim();
  const intro = profile.intro?.trim();
  return {
    name: profile.name,
    sub: [profile.org, profile.role].filter(Boolean).join(" · "),
    ...(reason ? { fit: { title: reason, detail: shared } } : shared ? { fit: { title: shared } } : {}),
    rows: [
      ...(intro ? [{ icon: "user" as const, label: venueCopy(language, "personIntro"), value: intro }] : []),
      ...profile.answers.filter(row => row.a.trim()).map((row, i) => ({
        icon: answerIcons[i % answerIcons.length]!, label: row.q, value: row.a,
      })),
    ],
    memo: profile.memo ?? null,
    contactId: profile.contactId ?? null,
  };
}
