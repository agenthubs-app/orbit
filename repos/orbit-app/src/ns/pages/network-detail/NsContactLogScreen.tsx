import { useRouter, type Href } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useApiResource } from "../../../hooks/useApiResource";
import { useLocalContacts } from "../../../hooks/useLocalContacts";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { usePageCopyResource } from "../../../hooks/usePageCopyResource";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { localContactDetail } from "../../../view-models/contacts-local";
import { detailContactFrom } from "../../../screens/network/contact-detail-model";
import { accountProfilePath } from "../../../screens/me/account-api";
import { accountScreenResponseSchema } from "../../../screens/me/account-response";
import { PersonalScheduleDateTimePicker } from "../../../screens/schedule/PersonalScheduleDateTimePicker";
import { buildContactLogPatch, contactLogCanSave, contactLogEventsOn, contactLogGroups, tokyoToday, type ContactLogChannel, type ContactLogEventOption, type ContactLogGroupKey } from "../../../screens/network/contact-log-model";
import { RetryCard, Skeleton, useToast } from "../../../components/ui";
import { NsText } from "../../NsText";
import { NsButton } from "../../controls";
import { NsDetailFrame, NsDetailInput, NsDetailObject, NsDetailSection, useDetailStyles } from "../../network-detail-components";
import { detailCopy, nsContactLogScope, rememberNsContactLog } from "./ns-network-detail-model";
import { NsContactLogView } from "./NsContactLogView";

export function NsContactLogScreen({ contactId }: { contactId?: string | undefined }) {
  const { t, language } = useOrbitLocale(); const router = useRouter(); const local = useLocalContacts(); const { s } = useDetailStyles();
  const [selected, setSelected] = useState(contactId ?? ""); const [query, setQuery] = useState(""); const [choosing, setChoosing] = useState(!contactId);
  const back = () => router.canGoBack() ? router.back() : router.replace("/contacts" as Href);
  // Selection uses the existing local actor-scoped mirror. No request for a whole remote address book.
  if (choosing || !selected) {
    const contacts = local.rows.flatMap(row => { const value = detailContactFrom(localContactDetail([row], row.card?.id ?? row.id)); return value ? [value] : []; }).filter(person => `${person.displayName} ${person.organization}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())).slice(0, 40);
    return <NsDetailFrame title={detailCopy(language, "choosePerson")} onBack={back} testID="ns-contact-log-select"><NsDetailSection><NsDetailInput label={t("network.ns.search")} value={query} onChangeText={setQuery} /></NsDetailSection>{contacts.map(person => <View key={person.id}><NsDetailObject person={{ id: person.id, name: person.displayName, initial: Array.from(person.displayName)[0] ?? "", sub: [person.organization, person.role].filter(Boolean).join(" · "), seed: person.id }} right={<NsButton label={detailCopy(language, "choosePerson")} onPress={() => { setSelected(person.id); setChoosing(false); }} />} /></View>)}{!contacts.length ? <NsText style={s.small}>{t("network.noMatchTitle")}</NsText> : null}</NsDetailFrame>;
  }
  return <NsContactLogSession key={selected} contactId={selected} onChangePerson={contactId ? undefined : () => setChoosing(true)} onBack={back} />;
}
function NsContactLogSession({ contactId, onChangePerson, onBack }: { contactId: string; onChangePerson?: (() => void) | undefined; onBack: () => void }) {
  const { t, language } = useOrbitLocale(); const client = useOrbitApiClient(); const local = useLocalContacts(); const router = useRouter(); const auth = useOrbitAuthSession(); const { baseUrl, ready } = useOrbitApiBaseUrl(); const toast = useToast(); const { s } = useDetailStyles();
  const remote = useApiResource<Record<string, unknown>>(`/api/contacts/${encodeURIComponent(contactId)}`, () => false, { scopeKey: contactId, cachePolicy: "network-only", enabled: !local.available });
  const contact = useMemo(() => detailContactFrom(local.available ? localContactDetail(local.rows, contactId) : remote.kind === "success" ? remote.data : null), [local.available, local.rows, contactId, remote]);
  const copy = usePageCopyResource<unknown>(accountProfilePath(undefined, false), () => false, { copy: { id: "self-profile" }, scopeKey: JSON.stringify([auth.actorId, auth.cookieHeader, baseUrl]), enabled: auth.ready && auth.signedIn && ready, freshForMs: 5 * 60_000, accept: value => accountScreenResponseSchema.safeParse(value).success });
  const parsed = copy.kind === "success" || copy.kind === "empty" ? accountScreenResponseSchema.safeParse(copy.data) : null; const me = parsed?.success ? parsed.data.profile : null;
  const [channel, setChannel] = useState<ContactLogChannel>("meeting"); const [today] = useState(() => tokyoToday()); const [date, setDate] = useState(today); const [picking, setPicking] = useState(false);
  const [events, setEvents] = useState<ContactLogEventOption[] | null>(null); const [eventId, setEventId] = useState<string | null>(null); const [picked, setPicked] = useState<string[]>([]); const [expanded, setExpanded] = useState<ReadonlySet<ContactLogGroupKey>>(new Set());
  const [extra, setExtra] = useState(""); const [busy, setBusy] = useState(false); const [failed, setFailed] = useState(false); const inFlight = useRef(false);
  useEffect(() => { if (channel !== "event" || events !== null) return; let live = true; void client.get<{ options?: unknown }>("/api/contacts/memo-event-options").then(result => {
    if (live) setEvents((result.success && Array.isArray(result.data?.options) ? result.data.options as ContactLogEventOption[] : []).filter(item => item && typeof item.eventId === "string" && typeof item.title === "string" && typeof item.startsAt === "string"));
  }).catch(() => { if (live) setEvents([]); }); return () => { live = false; }; }, [channel, client, events]);
  const groups = contactLogGroups({ theirIndustry: [contact?.primaryIndustryLabel, contact?.secondaryIndustryLabel, contact?.profileIndustry], theirOffering: contact?.offering ?? [], theirSeeking: contact?.seeking ?? [], myOffering: me?.offering ?? [], mySeeking: me?.seeking ?? [], myTopics: me?.topics ?? [] });
  const offline = auth.offline || local.freshness.offline;
  const canSave = !busy && !offline && date <= today && contactLogCanSave({ topics: picked, extra, date });
  const patch = buildContactLogPatch({ channel, date, topics: picked, extra, eventId, copy: { bodyPrefix: t("network.log.bodyPrefix"), joiner: t("network.log.bodyJoiner") } });
  const save = async () => { if (!canSave || inFlight.current) return; inFlight.current = true; setBusy(true); setFailed(false); try { const result = await client.patch(`/api/contacts/${encodeURIComponent(contactId)}`, { body: patch }); if (!result.success) { setFailed(true); return; } rememberNsContactLog(nsContactLogScope(auth.actorId, auth.cookieHeader, baseUrl, contactId), patch); local.refresh(); toast.success(t("network.log.saved")); onBack(); } catch { setFailed(true); } finally { inFlight.current = false; setBusy(false); } };
  if (!contact) return <NsDetailFrame title={detailCopy(language, "logTitle")} onBack={onBack}>
    {(local.available ? local.freshness.loading : remote.kind === "loading") ? <Skeleton lines={6} /> : <RetryCard title={t("network.detail.notFound")} onRetry={() => local.available ? local.refresh() : remote.refresh()} />}
  </NsDetailFrame>;
  return <NsContactLogView person={{ id: contact.id, seed: contact.id, name: contact.displayName, initial: Array.from(contact.displayName)[0] ?? "", sub: [contact.organization, contact.role].filter(Boolean).join(" · ") }} changePerson={onChangePerson}
    channel={channel} date={date} today={date === today} groups={groups} picked={picked} expanded={expanded} extra={extra} preview={patch.note.body} events={channel === "event" ? contactLogEventsOn(events ?? [], date) : []} eventId={eventId}
    profileLoading={copy.kind === "loading"} onChannel={setChannel} onDate={() => setPicking(true)} onEvent={id => setEventId(current => current === id ? null : id)} onToggle={chip => setPicked(current => current.includes(chip) ? current.filter(x => x !== chip) : [...current, chip])}
    onExpand={key => setExpanded(current => new Set([...current, key]))} onExtra={value => { setExtra(value); setFailed(false); }} onProfile={() => router.push("/profile/edit" as Href)} onBack={onBack} onSave={() => void save()} disabled={!canSave}
    notice={failed || offline ? <NsText accessibilityRole="alert" style={s.error}>{t(failed ? "network.log.saveFailed" : "network.log.needsNetwork")}</NsText> : undefined}
    picker={picking ? <PersonalScheduleDateTimePicker kind="date" value={date} zone="Asia/Tokyo" max={today} disabled={false} title={t("network.log.date")} onCancel={() => setPicking(false)} onConfirm={value => { setDate(value); setEventId(null); setPicking(false); }} /> : undefined} />;
}
