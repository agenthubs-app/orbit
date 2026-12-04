import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, StyleSheet } from "react-native";

import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type { OrganizerProfile, OrganizerPublicResponse } from "../../../api/contract/organizer-profile";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { failureCode, useHostApi } from "../../../screens/host/host-api";
import { hostDateShort, hostTime } from "../../../screens/host/host-model";
import { appEventHref } from "../../../screens/host/organizer-view";
import { useHostT } from "../../../screens/host/useHostT";
import { e4Copy } from "../host-setup/settings-copy";
import { NsHostProfilesList, NsHostProfilesView, type ProfileNotice } from "./NsHostProfilesView";
import { NEW_PROFILE, profileDraftOf, profileInput, type ProfileDraft, type ProfileRow } from "./profile-model";
import { createProfilesApi } from "./profiles-api";
import { profileWriteFetch } from "./profiles-transport";

const profileHref = (id: string) => `/events/center/profiles/${encodeURIComponent(id)}` as Href;
const profileRow = (profile: OrganizerProfile): ProfileRow => ({
  id: profile.profileId, name: profile.displayName, slug: profile.slug, events: profile.eventCount,
});
type Form = { current: OrganizerProfile | null; draft: ProfileDraft };

export function NsHostProfilesScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const profileId = Array.isArray(id) ? id[0] : id;
  const { baseUrl } = useOrbitApiBaseUrl();
  const { actorId, cookieHeader } = useOrbitAuthSession();
  const scope = JSON.stringify([baseUrl, actorId, cookieHeader, profileId]);
  return <HostProfilesSession key={scope} profileId={profileId} scope={scope} />;
}

function HostProfilesSession({ profileId, scope }: { profileId: string | undefined; scope: string }) {
  const router = useRouter();
  const { language } = useOrbitLocale();
  const copy = e4Copy(language);
  const { t } = useHostT();
  const api = useHostApi();
  const client = useOrbitApiClient({ scopeKey: scope, fetchAdapter: profileWriteFetch });
  const [profiles, setProfiles] = useState<readonly OrganizerProfile[] | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [publicPage, setPublicPage] = useState<OrganizerPublicResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<ProfileNotice | null>(null);
  const write = useRef<AbortController | null>(null);
  useEffect(() => () => write.current?.abort(), []);

  useFocusEffect(useCallback(() => {
    let active = true;
    void api.myProfiles().then((result) => {
      if (!active) return;
      setFailed(!result.ok);
      if (!result.ok) return;
      const rows = result.data.profiles;
      setProfiles(rows);
      setForm((existing) => {
        if (existing) return existing;
        if (profileId === NEW_PROFILE) return { current: null, draft: profileDraftOf(null) };
        // A deep link keeps the Web fallback to the first profile. The list only opens a single profile automatically.
        const selected = profileId ? rows.find((row) => row.profileId === profileId) ?? rows[0]
          : rows.length === 1 ? rows[0] : undefined;
        return selected ? { current: selected, draft: profileDraftOf(selected) } : null;
      });
    });
    return () => { active = false; };
  }, [api, profileId, attempt]));

  const current = form?.current;
  useEffect(() => {
    if (!current) return;
    let active = true;
    void api.organizer(current.slug).then((result) => {
      if (active) setPublicPage(result.ok ? result.data : null);
    });
    return () => { active = false; };
  }, [api, current]);

  function choose(id: string) {
    if (write.current) return;
    if (profileId) router.replace(profileHref(id));
    else router.push(profileHref(id));
  }

  async function save() {
    if (!form || write.current) return;
    const input = profileInput(form.draft, !current);
    if (!input) { setNotice("invalid"); return; }
    const controller = new AbortController();
    write.current = controller;
    setBusy(true);
    setNotice(null);
    Keyboard.dismiss();
    const writes = createProfilesApi(client);
    try {
      const result = current ? await writes.update(current.profileId, input, controller.signal)
        : await writes.create(input, controller.signal);
      if (controller.signal.aborted) return;
      if (!result.ok) {
        setNotice(result.reason === "conflict" || failureCode(result) === "SLUG_TAKEN" ? "slugTaken"
          : result.reason === "sample" ? "sample" : "saveError");
        return;
      }
      const saved = result.data;
      setProfiles((rows) => current ? (rows ?? []).map((row) => row.profileId === saved.profileId ? saved : row) : [...(rows ?? []), saved]);
      setForm({ current: saved, draft: profileDraftOf(saved) });
      setNotice("saved");
      if (!current) router.replace(profileHref(saved.profileId));
    } finally {
      write.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/events/center");
  };
  if (!form) return <NsHostProfilesList language={language} rows={profiles?.map(profileRow) ?? null}
    failed={failed} onRetry={() => { setFailed(false); setAttempt((value) => value + 1); }} onBack={back} onChoose={choose} />;

  const draft = form.draft;
  const openPublic = current ? () => router.push(`/o/${encodeURIComponent(current.slug)}` as Href) : undefined;
  return <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <NsHostProfilesView language={language} profile={{
      name: draft.displayName || (current ? "" : copy("hostNs.profiles.newTitle")),
      slug: draft.slug, bio: draft.bio, previewBio: draft.bio, visibility: draft.visibility,
      followers: publicPage?.stats.followers ?? null,
      events: current?.eventCount ?? null,
      upcomingCount: publicPage?.upcoming.length ?? null,
      upcoming: publicPage?.upcoming.map((event) => ({
        id: event.eventId, title: event.title, cover: null, href: event.href,
        when: [[hostDateShort(event.startsAt, t), hostTime(event.startsAt)].filter(Boolean).join(" "), event.venue].filter(Boolean).join(" · "),
      })) ?? [],
      otherPages: (profiles ?? []).filter((row) => row.profileId !== current?.profileId).map(profileRow),
    }} edit={{
      draft, isNew: !current, busy, notice, onBack: back, onChoose: choose, onOpen: openPublic,
      onEvent: (href) => router.push(appEventHref(href) as Href),
      onChange: (patch) => {
        if (write.current) return;
        setForm((value) => value && { ...value, draft: { ...value.draft, ...patch } });
        setNotice(null);
      },
      onSave: () => { void save(); },
    }} />
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({ page: { flex: 1 } });
