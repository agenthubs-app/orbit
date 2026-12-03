import { useRouter, type Href } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { seniorityGroup } from "../../../api/compute/seniority-group";
import { meetingNoteValue } from "../../../api/compute/contact-source-chip";
import { userFacingContactTags } from "../../../api/compute/contact-tags";
import type { InviteConnectionView } from "../../../api/contract/invite-codes";
import type { IndustryIdCode } from "../../../api/contract/industries";
import { INDUSTRY_CATALOG, listSecondaryIndustries } from "../../../api/domain/industries";
import { RetryCard, Skeleton, useToast } from "../../../components/ui";
import { useApiResource } from "../../../hooks/useApiResource";
import { useLocalContacts } from "../../../hooks/useLocalContacts";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { localContactDetail } from "../../../view-models/contacts-local";
import { useInviteApi } from "../../../screens/add/invite/invite-api";
import { detailContactFrom, localizedMeetingValue, tokyoMonthDay } from "../../../screens/network/contact-detail-model";
import { GROUP_COPY, IndustryPickerSheet } from "../../../screens/network/IndustryPickerSheet";
import { useDeleteContact } from "../../../screens/network/useDeleteContact";
import { NsButton, NsChip, NsSheet } from "../../controls";
import { NsText } from "../../NsText";
import { NsDetailFrame, NsDetailInput, useDetailStyles } from "../../network-detail-components";
import { NsContactEditView } from "./NsContactEditView";
import { NsContactActionSheet } from "./NsContactActionSheet";
import { contactEditDraft, contactEditPatch, contactFieldSource, contactPeerValue, detailCopy, type EditField, type NsContactEditDraft } from "./ns-network-detail-model";

export function NsContactEditScreen({ contactId, now = () => Date.now() }: { contactId: string; now?: () => number }) {
  const { t, language } = useOrbitLocale(); const auth = useOrbitAuthSession(); const { s } = useDetailStyles(); const router = useRouter(); const client = useOrbitApiClient(); const local = useLocalContacts(); const api = useInviteApi(); const toast = useToast();
  const remote = useApiResource<Record<string, unknown>>(`/api/contacts/${encodeURIComponent(contactId)}`, () => false, { scopeKey: `edit:${contactId}`, cachePolicy: "network-only", enabled: !local.available });
  const contact = useMemo(() => detailContactFrom(local.available ? localContactDetail(local.rows, contactId) : remote.kind === "success" ? remote.data : null), [local.available, local.rows, contactId, remote]);
  const initial = useMemo(() => contact ? contactEditDraft(contact) : null, [contact]); const [draft, setDraft] = useState<NsContactEditDraft | null>(null); const value = draft ?? initial;
  const [connection, setConnection] = useState<InviteConnectionView | null>(null); const [picker, setPicker] = useState<"industry" | "stage" | "tag" | "delete" | null>(null); const [tag, setTag] = useState(""); const [saving, setSaving] = useState(false); const inFlight = useRef(false); const deletion = useDeleteContact();
  useEffect(() => { let live = true; void api.connection(contactId).then(result => { if (live && result.ok) setConnection(result.data); }); return () => { live = false; }; }, [api, contactId]);
  const offline = auth.offline || local.freshness.offline;
  const back = () => { if (!inFlight.current) { if (router.canGoBack()) router.back(); else router.replace(`/contacts/${encodeURIComponent(contactId)}` as Href); } };
  const cp = (key: Parameters<typeof detailCopy>[1]) => detailCopy(language, key);
  if (!contact || !value || !initial) return <NsDetailFrame title={cp("editTitle")} onBack={back}
    bar={<><NsButton label={cp("cancel")} onPress={back} /><NsButton primary label={cp("save")} onPress={() => undefined} disabled /></>}>
    {(local.available ? local.freshness.loading : remote.kind === "loading") ? <Skeleton lines={6} /> : <RetryCard title={t("network.detail.notFound")} onRetry={() => local.available ? local.refresh() : remote.refresh()} />}
  </NsDetailFrame>;
  const person = { id: contactId, name: value.displayName || contact.displayName, initial: Array.from(contact.displayName)[0] ?? "", seed: contactId, sub: [[contact.organization, contact.role].filter(Boolean).join(" · "), connection ? cp("linkedPeer") : ""].filter(Boolean).join(" · ") };
  const set = (patch: Partial<NsContactEditDraft>) => setDraft({ ...value, ...patch });
  const industry = [value.primaryIndustryId ? INDUSTRY_CATALOG.find(item => item.id === value.primaryIndustryId)?.labels[language] : null, value.secondaryIndustryId ? listSecondaryIndustries(value.primaryIndustryId as IndustryIdCode).find(item => item.id === value.secondaryIndustryId)?.labels[language] : null, value.seniorityLevel ? t(GROUP_COPY[seniorityGroup(value.seniorityLevel)]) : null].filter(Boolean).join(" · ") || t("network.edit.industryUnset");
  const met = meetingNoteValue(contact.cardNotes ?? null);
  const save = async () => {
    if (inFlight.current || offline) return; inFlight.current = true; setSaving(true);
    const { fields, detail } = contactEditPatch(initial, value, contact.tags);
    try {
      const results = await Promise.all([Object.keys(fields).length ? client.patch(`/api/contacts/${encodeURIComponent(contactId)}/fields`, { body: { values: fields } }) : Promise.resolve({ success: true }), Object.keys(detail).length ? client.patch(`/api/contacts/${encodeURIComponent(contactId)}`, { body: detail }) : Promise.resolve({ success: true })]);
      if (results.every(result => result.success)) { toast.success(t("network.edit.saved")); local.refresh(); inFlight.current = false; back(); } else toast.error(t("network.edit.saveFailed"));
    } catch { toast.error(t("network.edit.saveFailed")); } finally { inFlight.current = false; setSaving(false); }
  };
  const fields = ["displayName", "organization", "role", "email", "phone"] as const satisfies readonly EditField[];
  return <NsContactEditView person={person} draft={value} updated={contact.updatedAt ? tokyoMonthDay(contact.updatedAt) : ""} linked={Boolean(connection)} paused={Boolean(connection?.pausedFields.length)} industry={industry}
    met={met ? localizedMeetingValue(met, { intro: t("network.metReferral"), formerColleague: t("add.completion.optionFormerColleague"), forgot: t("add.completion.optionUnknown") }) : null}
    sources={Object.fromEntries(fields.map(key => [key, contactFieldSource(contact, connection, key)]))} peerValues={Object.fromEntries(fields.map(key => [key, contactPeerValue(contact, connection, key)]))}
    onChange={set} onBack={back} onSave={() => void save()} onDelete={() => setPicker("delete")} onIndustry={() => setPicker("industry")} onStage={() => setPicker("stage")} onAddTag={() => setPicker("tag")} busy={saving} disabled={saving || offline}
    notice={offline ? <NsText style={s.small}>{t("network.edit.needsNetwork")}</NsText> : undefined}
    sheet={<>
      <IndustryPickerSheet visible={picker === "industry"} onClose={() => setPicker(null)} role={value.role} primary={value.primaryIndustryId} secondary={value.secondaryIndustryId} seniority={value.seniorityLevel} onDone={next => { set(next); setPicker(null); }} />
      <NsSheet visible={picker === "stage"} title={t("network.edit.stage")} closeLabel={cp("close")} onClose={() => setPicker(null)}><View style={s.chips}>{["active", "nurture"].map(status => <NsChip key={status} label={t(status === "nurture" ? "network.stageNurture" : "network.stageActive")} selected={value.status === status} onPress={() => { set({ status }); setPicker(null); }} />)}</View></NsSheet>
      <NsSheet visible={picker === "tag"} title={t("network.edit.tagPlaceholder")} closeLabel={cp("close")} onClose={() => setPicker(null)} footer={<NsButton label={cp("save")} primary onPress={() => { const next = tag.trim(); if (next && !value.tags.includes(next) && userFacingContactTags([next]).length) set({ tags: [...value.tags, next] }); setTag(""); setPicker(null); }} />}><NsDetailInput label={t("network.edit.tagPlaceholder")} value={tag} onChangeText={setTag} /></NsSheet>
      <NsContactActionSheet action="delete" visible={picker === "delete"} person={person} interactions={contact.lastInteraction ? 1 : 0} memos={contact.notes.length} keys={[]} keep onToggle={() => undefined} onKeep={() => undefined} onClose={() => setPicker(null)} onConfirm={() => { setPicker(null); void deletion.remove(contactId, contact.displayName, now); }} />
    </>} />;
}
