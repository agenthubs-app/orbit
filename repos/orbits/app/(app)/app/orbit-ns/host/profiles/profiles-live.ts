"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { profileDraftOf, profileInput, type ProfileDraft } from "../../../orbit-2026/host/HostProfiles";
import { failureCode, failureOf, hostEventApi } from "../../../orbit-2026/host/host-api";
import type { OrganizerProfile } from "../../../../../../shared/contract/organizer-profile";
import { nsWhen } from "../../events/events-live";
import type { NsMsg } from "../../ns-text";
import { PX } from "./profiles-copy";
import type { ProfilesVM } from "./profiles-vm";

export function profileVM(profiles: readonly OrganizerProfile[], selected: string): ProfilesVM {
  const p = profiles.find(p => p.profileId === selected) ?? null;
  return { selectedId: p?.profileId ?? "new", draft: profileDraftOf(p), profiles: profiles.map(p => ({ id: p.profileId, slug: p.slug, name: p.displayName, events: p.eventCount, emoji: p.emoji })), events: p?.eventCount ?? null, followers: null, upcomingCount: null, upcoming: [], previewBio: p?.bio ?? null };
}
export function useHostProfiles({ profileId, fixture }: { profileId?: string; fixture?: ProfilesVM }) {
 const { language } = useOrbitLanguage();
 const router = useRouter();
 const [vm, setVM] = useState<ProfilesVM | null>(fixture ?? null);
 const [failed, setFailed] = useState(false);
 const [busy, setBusy] = useState(false);
 const [picking, setPicking] = useState(false);
 const [toast, setToast] = useState<NsMsg | null>(null);
 const source = useRef<readonly OrganizerProfile[]>([]);
 const seq = useRef(0);
 const busyRef = useRef(false);
 const select = useCallback(async (selected: string, profiles = source.current) => {
   const token = ++seq.current;
   setPicking(false);
   const base = profileVM(profiles, selected);
   setVM(base);
   const p = profiles.find(p => p.profileId === selected);
   if (!p) return;
   const result = await hostEventApi.organizerPublic(p.slug);
   if (token !== seq.current || !result.ok) return;
   setVM(current => current?.selectedId === selected ? { ...current, followers: result.data.stats.followers, upcomingCount: result.data.upcoming.length, upcoming: result.data.upcoming.map(e => ({ id: e.eventId, title: e.title, when: [nsWhen(e.startsAt, null, language), e.venue].filter(Boolean).join(" · "), cover: null, href: e.href })) } : current);
 }, [language]);
 const load = useCallback(async () => {
   if (fixture) return;
   const token = ++seq.current;
   const result = await hostEventApi.profiles();
   if (token !== seq.current) return;
   if (!result.ok) { setFailed(true); return; }
   source.current = result.data.profiles; setFailed(false);
   await select(profileId === "new" ? "new" : result.data.profiles.some(p => p.profileId === profileId) ? profileId! : result.data.profiles[0]?.profileId ?? "new", result.data.profiles);
 }, [profileId, fixture, select]);
 useEffect(() => { void load(); return () => { seq.current++; }; }, [load]);
 const choose = (id: string) => { if (busyRef.current) return; if (fixture) { setVM(v => { if (!v) return v; const row = v.profiles.find(p => p.id === id); return { ...v, selectedId: id, draft: row ? { ...v.draft, displayName: row.name, slug: row.slug } : profileDraftOf(null), followers: null, events: row?.events ?? null, upcoming: [], upcomingCount: null }; }); return; } void select(id); router.replace(`/app/events/center/profiles/${encodeURIComponent(id)}`, { scroll: false }); };
 const save = async () => {
   if (!vm || busyRef.current) return;
   const input = profileInput(vm.draft, vm.selectedId === "new");
   if (!input) { setToast(PX.invalid); return; }
   if (fixture) { setToast(PX.sample); return; }
   busyRef.current = true; setBusy(true);
   try {
     const result = vm.selectedId === "new" ? await hostEventApi.createProfile(input) : await hostEventApi.updateProfile(vm.selectedId, input);
     if (!result.ok) { setToast(failureCode(result) === "SLUG_TAKEN" || failureOf(result) === "conflict" ? PX.slugTaken : failureOf(result) === "sample" ? PX.sample : PX.saveError); return; }
     const p = result.data;
     source.current = [...source.current.filter(v => v.profileId !== p.profileId), p];
     await select(p.profileId);
     router.replace(`/app/events/center/profiles/${encodeURIComponent(p.profileId)}`, { scroll: false }); setToast(PX.saved);
   } finally { busyRef.current = false; setBusy(false); }
 };
 return { vm, busy, failed, picking, toast, choose, save, retry: load, setPicking, closeToast: () => setToast(null), setDraft: (draft: ProfileDraft) => { if (!busyRef.current) setVM(v => v && ({ ...v, draft, previewBio: null })); } };
}
