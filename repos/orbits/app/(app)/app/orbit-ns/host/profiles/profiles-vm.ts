import type { ProfileDraft } from "../../../orbit-2026/host/HostProfiles";
import type { NsMsg } from "../../ns-text";
export type ProfileRow = { id: string; name: string; slug: string; events: number; emoji: string | null };
export type ProfileUpcoming = { id: string; title: string; when: NsMsg; cover: string | null; coverM?: string | null; href: string };
export type ProfilesVM = { selectedId: string; draft: ProfileDraft; profiles: readonly ProfileRow[]; followers: number | null; events: number | null; upcomingCount: number | null; upcoming: readonly ProfileUpcoming[]; previewBio: string | null };
