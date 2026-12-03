import { mobileLoginHref } from "../../../view-models/mobile-route-access";

export function organizerLoginHref(slug: string, follow: boolean) {
  return mobileLoginHref(`/o/${encodeURIComponent(slug)}`, follow ? { follow: "1" } : {});
}

export function shouldFollowOnReturn({ follow, signedIn, following, owner, handled }: {
  follow: string | undefined; signedIn: boolean; following: boolean; owner: boolean; handled: boolean;
}) {
  return follow === "1" && signedIn && !following && !owner && !handled;
}

export function adjustOrganizerFollowers(count: number, follows: boolean) {
  return Math.max(0, count + (follows ? 1 : -1));
}

export interface PublicEventCard {
  id: string;
  title: string;
  href: string;
  cover?: string;
  month: string | null;
  day: string | null;
  when: string | null;
  venue: string | null;
  fee: string;
  seats: string | null;
}

export interface PublicPastRow {
  id: string;
  title: string;
  line: string | null;
  cover?: string;
}

export interface PublicOrganizer {
  name: string;
  bio: string | null;
  seed?: string;
  held: number;
  attendees: number;
  followers: number;
  following: boolean;
  upcoming: readonly PublicEventCard[];
  past: readonly PublicPastRow[];
  pastTotal: number;
}
