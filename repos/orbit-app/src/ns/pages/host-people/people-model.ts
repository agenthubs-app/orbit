import type { HostAdmissionDecision, HostPeopleBucket, HostPersonResponse } from "../../../api/contract/host-console";

import { hostDateShort, type HostT } from "../../../screens/host/host-model";

export const peopleBuckets = ["pending", "approved", "waitlisted", "rejected"] as const;

export function peopleBucket(value: unknown): HostPeopleBucket | null {
  return peopleBuckets.find((bucket) => bucket === value) ?? null;
}

export function peopleDecisions(status: HostPeopleBucket, version: number | null | undefined): readonly HostAdmissionDecision[] {
  if (!version || version < 0) return [];
  if (status === "pending") return ["reject", "waitlist", "approve"];
  if (status === "waitlisted") return ["reject", "approve"];
  return [];
}

export function appendPeople<T extends { actorId: string }>(rows: readonly T[], next: readonly T[]): T[] {
  const seen = new Set(rows.map((row) => row.actorId));
  const merged = [...rows];
  for (const row of next) {
    if (seen.has(row.actorId)) continue;
    seen.add(row.actorId);
    merged.push(row);
  }
  return merged;
}

export function hostSeatGrid(total: number, occupied: number) {
  const per = Math.max(1, Math.ceil(total / 40));
  const cells = Math.ceil(total / per);
  return { cells, columns: Math.ceil(cells / 2), filled: Math.min(cells, Math.round(occupied / per)), per };
}

export type PersonDetail = {
  id: string;
  initial: string;
  name: string;
  subtitle: string;
  status: string;
  score: number | null;
  answers: readonly { label: string; value: string }[];
  profile: readonly { label: string; value: string; missing?: boolean }[];
  results: readonly { label: string; value?: string; reason?: string }[];
};

const profileKeys: Record<string, string> = {
  positioning: "pf_positioning", industry: "pf_industry", offers: "pdOffers", offer: "pdOffers", needs: "pdNeeds", topics: "pdTopics",
};

export function personDetail(data: HostPersonResponse, t: HostT): PersonDetail {
  const day = data.submittedAt ? hostDateShort(data.submittedAt, t) : null;
  return {
    id: data.actorId,
    initial: data.initial,
    name: data.name,
    subtitle: [data.org, data.role, day ? t("pdApplied", { date: day }) : null,
      data.attendCount ? t("pTimes", { n: data.attendCount }) : t("pFirstTime")].filter(Boolean).join(" · "),
    status: t(`pdStatus_${data.status}`),
    score: data.profileScore ?? null,
    answers: data.hostAnswers,
    profile: data.profile.map(({ label, value }) => ({ label: profileKeys[label] ? t(profileKeys[label]) : label, value })),
    results: data.matching?.published ? [
      ...data.matching.tables.map((table) => ({
        label: t("pdRoundTable", { n: table.round, t: table.table }),
        value: table.mates.map((mate) => mate.name).join(" · "),
        ...(table.why ? { reason: table.why } : {}),
      })),
      ...data.matching.recommendations.map((recommendation) => ({
        label: recommendation.name,
        ...(recommendation.reason ? { reason: recommendation.reason } : {}),
      })),
    ] : data.matching ? [{ label: t("pdNotPublished") }] : [],
  };
}

export function peopleAnswerBoundaries(answer: string): number[] {
  const characters = typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter().segment(answer), (part) => part.segment)
    : [...answer];
  const ends = [0];
  let end = 0;
  for (const character of characters) {
    end += character.length;
    if (character.trimEnd()) ends.push(end);
  }
  return ends;
}
