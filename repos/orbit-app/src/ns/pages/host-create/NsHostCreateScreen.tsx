import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, StyleSheet } from "react-native";

import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type { HostEventFeeKind } from "../../../api/contract/host-events";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsSheet } from "../../controls";
import { HostBone, HostButton, HostCard, HostPage, HostText, HostTitle } from "../../host-components";
import { createCopy as F, hostMessage, type HostLanguage, type HostMessage } from "../host-center/host-copy";
import { NsHostCreateView } from "./NsHostCreateView";
import type { EventDraft } from "./host-create-draft";
import type { HostCreateData } from "./ns-host-create-model";
import { useHostCreate, type CreateParams } from "./use-host-create";

const FEE_CHOICES: readonly [HostEventFeeKind, HostMessage][] = [
  ["free", F.feeFree], ["amount", F.feeAmountKind], ["pay_at_door", F.feeDoorKind], ["external_link", F.feeLink],
];

function feeLabel(draft: EventDraft, language: HostLanguage): HostMessage {
  if (draft.feeKind === "external_link") return F.feeLink;
  if (draft.feeKind === "free") return F.feeFree;
  const amount = draft.feeAmount.replace(/[,，¥￥\s]/gu, "");
  const yen = /^\d+$/u.test(amount) ? `¥${Number(amount).toLocaleString(language)}` : "";
  return draft.feeKind === "amount" ? yen || F.feeAmountKind : yen ? { t: F.feeDoor, p: { a: yen } } : F.feeDoorKind;
}

export function NsHostCreateScreen() {
  const params = useLocalSearchParams() as CreateParams;
  const auth = useOrbitAuthSession();
  const { baseUrl } = useOrbitApiBaseUrl();
  const eventId = typeof params.eventId === "string" ? params.eventId : params.eventId?.[0];
  const scope = [baseUrl, auth.actorId ?? ""] as const;
  return <HostCreateSession key={JSON.stringify([...scope, auth.cookieHeader, eventId])}
    eventId={eventId} params={params} scope={scope} />;
}

function HostCreateSession({ eventId, params, scope }: {
  eventId: string | undefined; params: CreateParams; scope: readonly [string, string];
}) {
  const router = useRouter();
  const { language } = useOrbitLocale();
  const t = (value: HostMessage) => hostMessage(value, language);
  const form = useHostCreate(eventId, params, scope, language);
  const [sheet, setSheet] = useState<"profile" | "fee" | null>(null);
  const [agendaOpen, setAgendaOpen] = useState(false);
  const nav = { backLabel: t(F.back), onBack: form.back };

  if (!form.form || form.eventView?.lifecycle === "published") return <HostPage nav={nav}>
    <HostTitle title={t(F.createTitle)} />
    <HostCard style={styles.card}>
      {form.eventView?.lifecycle === "published" ? <HostText>{t(F.published)}</HostText> : form.loadError ? <>
        <HostText>{t(form.loadError)}</HostText>
        <HostButton label={t(F.reload)} onPress={form.retry} />
      </> : <><HostText kind="sub">{t(F.loadingForm)}</HostText><HostBone height={32} width="100%" /></>}
    </HostCard>
  </HostPage>;

  const { draft, profiles } = form.form;
  const oldProfile = form.eventView?.organizerProfileId === draft.organizerProfileId ? form.eventView : null;
  const profile = profiles.find(item => item.profileId === draft.organizerProfileId);
  const slug = profile?.slug ?? oldProfile?.organizerSlug;
  const venue = draft.online ? t(F.online) : draft.venueName;
  const date = new Date(`${draft.date}T12:00:00+09:00`);
  const dateLabel = Number.isFinite(date.getTime())
    ? date.toLocaleDateString(language, { year: "numeric", month: "short", day: "numeric", timeZone: "Asia/Tokyo" }) : "";
  const when = [dateLabel, draft.start, venue].filter(Boolean).join(" · ");
  const fee = feeLabel(draft, language);
  const savedAt = form.savedAt ? new Date(form.savedAt).toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" }) : null;
  const deadline = form.eventView?.registrationClosesAt;
  const newCover = form.cover?.kind === "new" ? form.cover : null;
  const data: HostCreateData = {
    title: draft.title, date: dateLabel, start: draft.start, end: draft.end, venue,
    capacity: draft.capacity.trim() && Number.isInteger(Number(draft.capacity)) ? Number(draft.capacity) : null,
    fee, organizer: { name: profile?.displayName ?? oldProfile?.organizerName ?? t(F.orgNone),
      url: slug ? `orbit.app/o/${slug}` : "", followers: oldProfile?.followerCount ?? 0 },
    cover: newCover?.image.uri ?? (form.cover?.kind === "remove" ? null : form.eventView?.coverUrl ?? null),
    description: draft.description, descriptionCount: [...draft.description].length,
    agenda: draft.agenda.map(row => ({ time: row.at, label: row.title })), wechat: draft.wechatId,
    import: form.read && { source: form.read.source, seconds: form.read.seconds, savedAt: savedAt ?? "", missingEnd: form.read.missing.includes("end") },
    previewWhen: when, previewMonth: dateLabel ? date.toLocaleDateString(language, { month: "short", timeZone: "Asia/Tokyo" }) : "",
    previewDay: dateLabel ? draft.date.slice(-2) : "",
    publishWhen: [dateLabel, [draft.start, draft.end].filter(Boolean).join("–")].filter(Boolean).join(" · "),
    confirmation: form.confirmation,
  };

  return <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <NsHostCreateView data={data} confirmation={form.confirmation} onBack={form.back} onClose={form.closeConfirmation}
      onConfirm={() => { Keyboard.dismiss(); setAgendaOpen(true); form.save(true); }}
      edit={{
        draft, fee, organizerPage: Boolean(slug), noticeUrl: form.noticeUrl,
        busy: form.busy, conflict: form.conflict, problem: form.problem, read: form.read, reading: form.reading, savedAt,
        templatesEnabled: !form.eventView, coverFromPoster: Boolean(newCover?.fromPoster),
        coverAdjustment: newCover && !newCover.fromPoster ? {
          focusY: newCover.focusY, natural: newCover.image,
          onCrop: form.canCropCover ? (focus, dy, box) => form.cropCover(newCover.image, focus, dy, box) : undefined,
        } : undefined,
        deadline: deadline ? new Date(deadline).toLocaleString(language, { timeZone: "Asia/Tokyo" }) : F.pubDeadlineEnd,
        showAgenda: agendaOpen || Boolean(form.eventView || form.read || draft.agenda.some(row => row.at || row.title)),
        change: form.changeDraft, setNoticeUrl: form.setNoticeUrl, readNotice: form.readNotice, applyTemplate: form.template,
        pickCover: form.pickCover, removeCover: form.removeCover,
        pickProfile: () => {
          if (profiles.length) setSheet("profile");
          else router.push("/events/center/profiles");
        },
        pickFee: () => setSheet("fee"), retry: form.retry,
        save: () => { Keyboard.dismiss(); form.save(false); }, publish: form.publish,
      }} />
    <NsSheet visible={sheet !== null} onClose={() => setSheet(null)} closeLabel={t(F.close)} title={t(sheet === "profile" ? F.orgLabel : F.fee)}>
      {sheet === "profile" ? profiles.map(item => <UiPressable style={styles.option} key={item.profileId}
        accessibilityRole="button" accessibilityState={{ selected: item.profileId === draft.organizerProfileId }}
        onPress={() => { form.changeDraft({ organizerProfileId: item.profileId }); setSheet(null); }}>
        <HostText>{item.displayName}</HostText>
      </UiPressable>) : FEE_CHOICES.map(([feeKind, label]) => <UiPressable style={styles.option} key={feeKind}
        accessibilityRole="button" accessibilityState={{ selected: feeKind === draft.feeKind }}
        onPress={() => { form.changeDraft({ feeKind }); setSheet(null); }}>
        <HostText>{t(label)}</HostText>
      </UiPressable>)}
    </NsSheet>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  card: { gap: 12 },
  option: { paddingVertical: 10 },
});
