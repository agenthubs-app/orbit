import type { OrganizerProfile, OrganizerProfileInput, OrganizerProfileVisibility } from "../../../api/contract/organizer-profile";
import { organizerProfileInputSchema } from "../../../api/schema/organizer-profile";
import { e4Copy } from "../host-setup/settings-copy";

export type ProfileVisibility = OrganizerProfileVisibility;

export type ProfileDraft = {
  displayName: string;
  slug: string;
  emoji: string;
  bio: string;
  visibility: ProfileVisibility;
};

export const NEW_PROFILE = "new";
export const BIO_MAX = 200;
const DEFAULT_EMOJI = "🥂";
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/u;

export function profileDraftOf(profile: OrganizerProfile | null): ProfileDraft {
  return {
    displayName: profile?.displayName ?? "",
    slug: profile?.slug ?? "",
    emoji: profile?.emoji ?? DEFAULT_EMOJI,
    bio: profile?.bio ?? "",
    visibility: profile?.visibility ?? "public",
  };
}

// Match the Web form's input rules before checking the shared write schema.
export function profileInput(draft: ProfileDraft, isNew: boolean): OrganizerProfileInput | null {
  const displayName = draft.displayName.trim();
  const slug = draft.slug.trim().toLowerCase();
  if (!displayName || [...displayName].length > 60 || [...draft.bio].length > BIO_MAX) return null;
  if (isNew && slug && (slug.length < 3 || slug.length > 48 || !SLUG_RE.test(slug))) return null;
  const input = organizerProfileInputSchema.safeParse({
    displayName, bio: draft.bio.trim() || null, emoji: draft.emoji || null, visibility: draft.visibility,
    ...(isNew && slug ? { slug } : {}),
  });
  return input.success ? input.data : null;
}

export type ProfileRow = { id?: string; name: string; slug: string; events: number };

export type ProfilePreview = {
  name: string;
  slug: string;
  bio: string;
  previewBio: string;
  visibility: ProfileVisibility;
  followers: number | null;
  events: number | null;
  otherPages: readonly ProfileRow[];
  upcoming: readonly { id?: string; title: string; when: string; cover: string | null; href?: string }[];
  upcomingCount?: number | null;
};

export function profileVisibilityLabel(visibility: ProfileVisibility, language: string) {
  return e4Copy(language)(visibility === "public" ? "hostNs.profiles.public" : "hostNs.profiles.linkOnly");
}
