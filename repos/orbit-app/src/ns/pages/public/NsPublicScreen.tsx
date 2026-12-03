import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Share } from "react-native";

import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type { OrbitLanguage } from "../../../api/contract/language";
import type { OrganizerPublicResponse } from "../../../api/contract/organizer-profile";
import { signupVisitorId } from "../../../api/signup-funnel";
import { resetStackTo } from "../../../components/shell-navigation";
import { useToast } from "../../../components/ui";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { useHostApi } from "../../../screens/host/host-api";
import { hostTime, tokyoParts } from "../../../screens/host/host-model";
import { appEventHref, feeText } from "../../../screens/host/organizer-view";
import { useHostT } from "../../../screens/host/useHostT";
import { signedInHref } from "../../../view-models/account-auth";
import { NsPublicView } from "./NsPublicView";
import { adjustOrganizerFollowers, organizerLoginHref, shouldFollowOnReturn, type PublicOrganizer } from "./ns-public-model";
import { publicCopy, PUBLIC_WEEKDAYS } from "./public-copy";

function dayLabel(iso: string, language: OrbitLanguage): string | null {
  const parts = tokyoParts(iso);
  if (!parts) return null;
  const weekday = publicCopy(language, PUBLIC_WEEKDAYS[parts.wd]!);
  return publicCopy(language, "day").replace("{m}", String(parts.month)).replace("{d}", String(parts.day)).replace("{wd}", weekday);
}

function buildOrganizer(data: OrganizerPublicResponse, language: OrbitLanguage, t: ReturnType<typeof useHostT>["t"], expanded: boolean): PublicOrganizer {
  const { profile, stats } = data;
  return {
    name: profile.displayName,
    bio: profile.bio?.trim() || null,
    seed: `user:${data.organizerKey}`,
    held: stats.eventsHeld,
    attendees: stats.attendeesTotal,
    followers: stats.followers,
    following: Boolean(data.following),
    upcoming: data.upcoming.map((event) => {
      const parts = tokyoParts(event.startsAt);
      const date = dayLabel(event.startsAt, language);
      return {
        id: event.eventId, title: event.title, href: event.href,
        month: parts ? language === "en" ? new Intl.DateTimeFormat("en", { month: "short", timeZone: "Asia/Tokyo" }).format(new Date(event.startsAt)) : publicCopy(language, "month").replace("{m}", String(parts.month)) : null,
        day: parts ? String(parts.day) : null,
        when: date ? `${date}${language === "en" ? " " : ""}${hostTime(event.startsAt)}` : null,
        venue: event.venue?.trim() || null,
        fee: feeText(event, t),
        seats: !event.registrationOpen ? publicCopy(language, "notOpen") : event.remainingSeats === null ? null : publicCopy(language, "seats").replace("{n}", String(event.remainingSeats)),
      };
    }),
    past: (expanded ? data.past : data.past.slice(0, 4)).map((event) => {
      const date = dayLabel(event.startsAt, language);
      return {
        id: event.eventId, title: event.title,
        line: date ? t("pubPastLine", { d: date, n: event.attended }) : null,
      };
    }),
    pastTotal: data.past.length,
  };
}

export function NsPublicScreen() {
  const { slug, follow } = useLocalSearchParams<{ slug?: string; follow?: string }>();
  const auth = useOrbitAuthSession();
  const client = useOrbitApiClient();
  return <OrganizerRoute key={JSON.stringify([client.baseUrl, auth.actorId, slug])} slug={slug ?? ""} followIntent={follow} />;
}

function OrganizerRoute({ slug, followIntent }: { slug: string; followIntent: string | undefined }) {
  const router = useRouter();
  const api = useHostApi();
  const client = useOrbitApiClient();
  const auth = useOrbitAuthSession();
  const { language } = useOrbitLocale();
  const { t } = useHostT();
  const toast = useToast();
  const [data, setData] = useState<OrganizerPublicResponse | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [owner, setOwner] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [panel, setPanel] = useState<"follow" | "report" | null>(null);
  const pending = useRef(false);
  const autoFollowed = useRef(false);

  useEffect(() => {
    let live = true;
    if (!auth.ready) return;
    void api.organizer(slug).then(async (result) => {
      if (!live) return;
      setData(result.ok ? result.data : null);
      setLoaded(true);
      if (!result.ok || !auth.signedIn) { setOwner(false); return; }
      const own = await api.myProfiles();
      if (live) setOwner(own.ok && own.data.profiles.some((profile) => profile.profileId === result.data.profile.profileId));
    });
    return () => { live = false; };
  }, [api, slug, auth.ready, auth.signedIn]);

  const updateFollow = useCallback(async (next: boolean) => {
    if (!data || pending.current || owner !== false) return;
    const previous = data;
    pending.current = true;
    setBusy(true);
    setData({ ...data, following: next, stats: { ...data.stats, followers: adjustOrganizerFollowers(data.stats.followers, next) } });
    try {
      const result = await api.follow(data.organizerKey, next);
      if (!result.ok) throw new Error(result.reason);
      toast.success(publicCopy(language, next ? "followed" : "unfollowed"));
    } catch {
      setData(previous);
      toast.error(publicCopy(language, "followError"));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }, [api, data, owner, toast, language]);

  useEffect(() => {
    if (owner === null || !data || !auth.ready || !auth.signedIn || followIntent !== "1" || autoFollowed.current) return;
    const shouldFollow = shouldFollowOnReturn({
      follow: followIntent, signedIn: true, following: Boolean(data.following), owner, handled: false,
    });
    autoFollowed.current = true;
    router.setParams({ follow: undefined });
    if (shouldFollow) void updateFollow(true);
  }, [auth.ready, auth.signedIn, data, followIntent, owner, router, updateFollow]);

  const publicPath = `/o/${encodeURIComponent(slug)}`;
  const base = client.baseUrl.replace(/\/+$/, "");
  const url = base + publicPath;

  async function copy(target: string, success: string) {
    try {
      if (!await Clipboard.setStringAsync(target)) throw new Error();
      toast.success(success);
      setPanel(null);
    } catch { toast.error(publicCopy(language, "copyFailed")); }
  }

  async function share(href: string, title: string) {
    const target = base + href;
    try { await Share.share({ message: `${title}\n${target}`, url: target, title }); }
    catch { await copy(target, publicCopy(language, "shared")); }
  }

  async function google() {
    if (pending.current) return;
    pending.current = true;
    try {
      const next = `${publicPath}?follow=1`;
      const result = await auth.startGoogleSignIn({ redirectTo: next, signup: { source: "direct", visitorId: await signupVisitorId() } });
      if (result.success) resetStackTo(router, signedInHref({ next, pendingDeletion: result.pendingDeletion }));
      else toast.error(result.message ?? publicCopy(language, "followError"));
    } finally { pending.current = false; }
  }

  return <NsPublicView language={language} data={data ? buildOrganizer(data, language, t, expanded) : null}
    signedIn={auth.signedIn} loading={!loaded} busy={busy || owner === null} panel={panel} urlLabel={url.replace(/^https?:\/\//u, "")}
    ownerLabel={t("appEditPage")} actions={{
      home: () => router.replace(auth.signedIn ? "/home" : "/"),
      login: () => router.push(organizerLoginHref(slug, false) as Href),
      signup: () => router.push(organizerLoginHref(slug, false).replace("/login?", "/signup?") as Href),
      followLogin: () => router.push(organizerLoginHref(slug, true) as Href),
      ...(auth.googleEnabled ? { google: () => void google() } : {}),
      follow: () => {
        if (!auth.ready || owner === null) return;
        if (!auth.signedIn) setPanel("follow");
        else if (data) void updateFollow(!data.following);
      },
      report: () => setPanel("report"),
      close: () => setPanel(null),
      copy: () => void copy(url, publicCopy(language, "copied")),
      terms: () => router.push("/legal/terms"),
      privacy: () => router.push("/legal/privacy"),
      event: (event) => router.push((owner ? `/events/${encodeURIComponent(event.id)}/operations` : appEventHref(event.href)) as Href),
      share: (event) => void share(event.href, event.title),
      past: (event) => router.push(`/events/${encodeURIComponent(event.id)}` as Href),
      more: () => setExpanded(true),
      ...(owner && data ? { edit: () => router.push(`/events/center/profiles/${encodeURIComponent(data.profile.profileId)}` as Href) } : {}),
    }} />;
}
