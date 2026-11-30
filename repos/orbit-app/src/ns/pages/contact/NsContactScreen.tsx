// 人物ページ（NS · 二级整页）的数据接入：接原来联系人详情（NetworkContactScreen，已删）的同一组读法与写法，不改接口——
//   读：本机镜像优先（useLocalContacts：详情 + 名单卡；离线照常显示），没有镜像时 GET /api/contacts/:id；
//       GET /api/contacts/value-lines（なぜ 一句，本次会话内存缓存）· GET /api/agent/plans/v2/contacts/:id/fit（プランの確認待ち）·
//       GET /api/invite-codes/connections/:id（招待連携：共有 / 解除 / 本人来源标）· GET /api/contacts/:id/shared-contact-methods（只交换来的人）·
//       useNetworkMerge（计划关联标签）· contact-reach eligibility（連絡する 走站内信还是邮件草稿；会面通知 ?appointmentId= 有会话时转到会话）。
//   写：記録 = ContactLogSheet（旧底部弹层，network-detail 新稿未做）· 連絡する / 下書きを作成 = /contacts/reach/:id · 予定を追加 = /schedule/personal/new?contactId= ·
//       編集 = /contacts/edit/:id · 共有 / 解除 = 旧 InviteShareSheet / InviteUnlinkSheet · 削除 = 旧确认框 + useDeleteContact（回人脈后「元に戻す」）·
//       プラン确认 = POST …/candidates/:id/decision · メール / 電話 = mailto / tel · LINE / WeChat = 复制。
// 口径与 Web NS 同页一致（ns-contact-model.ts 顶部）；画板有而数据给不了的（共通の知人、日期块、约束期限一句）不画。
import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Linking, View } from "react-native";

import { whenNotImplemented } from "../../../api/compute/not-implemented";
import { profileContactMethods, type ProfileContactMethods } from "../../../api/compute/profile-contact-methods";
import type { InviteConnectionView } from "../../../api/contract/invite-codes";
import type { PlanContactFit } from "../../../api/contract/plan-v2";
import type { ContactCardDTO } from "../../../api/contract/contact-card-page";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { ConfirmDialog } from "../../../components/ui";
import { useApiResource } from "../../../hooks/useApiResource";
import { useLocalContacts } from "../../../hooks/useLocalContacts";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { InviteShareSheet, InviteUnlinkSheet } from "../../../screens/add/invite/InviteConnectionSheets";
import { useInviteApi } from "../../../screens/add/invite/invite-api";
import { ContactRelationshipInitializer, useContactInitialization } from "../../../screens/contacts/ContactRelationshipInitializer";
import { AppointmentProposalCard } from "../../../screens/inbox/AppointmentProposalCard";
import { detailContactFrom, fitCandidate, localizedCardNotes, type DetailContact } from "../../../screens/network/contact-detail-model";
import type { ContactLogPatch } from "../../../screens/network/contact-log-model";
import { loadReachEligibility, rememberReachEligibility, type ReachEligibility } from "../../../screens/network/contact-reach-model";
import { ContactLogSheet } from "../../../screens/network/ContactLogSheet";
import { useDeleteContact } from "../../../screens/network/useDeleteContact";
import { useNetworkMerge } from "../../../screens/network/useNetworkMerge";
import { localContactDetail, withLegacyNetworkFields } from "../../../view-models/contacts-local";
import { NsContactMenuSheet, type NsContactMenuKey } from "./NsContactMenuSheet";
import { NsContactView } from "./NsContactView";
import { NS_METHOD_NAME_KEY, nsContactData, nsTimelineNotes, type ContactT, type NsMethodKind, type TimelineEntryNote } from "./ns-contact-model";

interface ValueLine { relation?: string | null; evidence?: string[] }
// 服务端 lang 取 zh / en / ja（Web 898eb1d4d；ja 旧行没有日文时服务端回落 en）。
const valueLineLang = (language: string) => (language === "zh" || language === "ja" ? language : "en");
// 本次 App 会话里每个人最后一次的回答（只在内存）：再打开同一人时立刻画出，不闪（同旧页）。
const valueLineCache = new Map<string, ValueLine | null>();
const TOAST_MS = 2_000;

export function NsContactScreen({ contactId, now = () => Date.now() }: { contactId: string; now?: () => number }) {
  const { t, language } = useOrbitLocale();
  const tt = t as unknown as ContactT;
  const router = useRouter();
  const params = useLocalSearchParams<{ appointmentId?: string | string[] }>();
  // 会面通知打开 /contacts/{id}?appointmentId=…（服务端给的 href）：有会话就去会话里看，没有就在本页显示提议卡（同旧页）。
  const appointmentId = (Array.isArray(params.appointmentId) ? params.appointmentId[0] : params.appointmentId) ?? "";
  const auth = useOrbitAuthSession();
  const client = useOrbitApiClient();
  const inviteApi = useInviteApi();
  const local = useLocalContacts();
  const merge = useNetworkMerge();
  const remote = useApiResource<Record<string, unknown>>(`/api/contacts/${encodeURIComponent(contactId)}`, () => false, { scopeKey: contactId, cachePolicy: "network-only", enabled: !local.available });
  const sharedRead = useApiResource<ProfileContactMethods>(`/api/contacts/${encodeURIComponent(contactId)}/shared-contact-methods`, () => false,
    { scopeKey: `${auth.actorId ?? ""}:${contactId}`, cachePolicy: "network-only", enabled: Boolean(auth.actorId) && contactId.startsWith("contact:event-consent:") });

  const row = useMemo(() => local.rows.find((candidate) => candidate.card?.id === contactId || candidate.id === contactId) ?? null, [local.rows, contactId]);
  const card = (row ? withLegacyNetworkFields(row).card : null) as ContactCardDTO | null;
  const payload = useMemo<Record<string, unknown> | null>(() => (local.available ? localContactDetail(local.rows, contactId) : remote.kind === "success" ? remote.data : null),
    [local.available, local.rows, contactId, remote]);
  const contact: DetailContact | null = useMemo(() => detailContactFrom(payload), [payload]);

  const [valueLine, setValueLine] = useState<ValueLine | null | undefined>(() => valueLineCache.get(`${contactId}:${valueLineLang(language)}`));
  const [fit, setFit] = useState<PlanContactFit | null>(null);
  const [connection, setConnection] = useState<InviteConnectionView | null>(null);
  const [reach, setReach] = useState<{ contactId: string; value: ReachEligibility | null } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [unlinkOpen, setUnlinkOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [deciding, setDeciding] = useState(false);
  // 刚保存、同步镜像还没带回来的交流（同步回来后按正文去重，不会显示两次）。
  const [justLogged, setJustLogged] = useState<TimelineEntryNote[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  const say = useCallback((text: string) => {
    clearTimeout(toastTimer.current);
    setToast(text);
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  useEffect(() => {
    let live = true;
    const lang = valueLineLang(language);
    setValueLine(valueLineCache.get(`${contactId}:${lang}`));
    void client.get<{ lines: (ValueLine & { contactId: string })[] }>(`/api/contacts/value-lines?ids=${encodeURIComponent(contactId)}&lang=${lang}`).then((result) => {
      if (!live) return;
      // 离线 / 失败 / 未实现：保留上次的回答，没有就不画（G18）。
      if (whenNotImplemented(result, { use: "hide" }) || !result.success) { setValueLine((current) => current ?? null); return; }
      const line = result.data.lines.find((item) => item.contactId === contactId) ?? null;
      valueLineCache.set(`${contactId}:${lang}`, line);
      setValueLine(line);
    });
    void client.get<PlanContactFit>(`/api/agent/plans/v2/contacts/${encodeURIComponent(contactId)}/fit`).then((result) => {
      if (live && result.success && Array.isArray(result.data?.fits)) setFit(result.data);
    });
    void inviteApi.connection(contactId).then((result) => {
      if (live && result.ok) setConnection(result.data);
    });
    return () => { live = false; };
  }, [client, inviteApi, contactId, language]);

  useEffect(() => {
    const controller = new AbortController();
    void loadReachEligibility(client, contactId, controller.signal).then((value) => {
      if (controller.signal.aborted) return;
      if (auth.actorId) rememberReachEligibility(auth.accountId ?? auth.actorId, contactId, value);
      setReach({ contactId, value });
    });
    return () => controller.abort();
  }, [auth.accountId, auth.actorId, client, contactId]);
  const eligibility = reach?.contactId === contactId ? reach.value : undefined;
  const appointmentConversation = appointmentId && eligibility?.conversationId ? eligibility.conversationId : null;
  useEffect(() => {
    if (appointmentConversation) router.replace(`/inbox/${encodeURIComponent(appointmentConversation)}?appointmentId=${encodeURIComponent(appointmentId)}` as Href);
  }, [appointmentConversation, appointmentId, router]);

  const candidate = fitCandidate(fit);
  const decide = useCallback(async (decision: "accept" | "dismiss") => {
    if (!candidate || deciding) return;
    setDeciding(true);
    const result = await client.post(`/api/agent/plans/v2/${encodeURIComponent(candidate.planId)}/types/${encodeURIComponent(candidate.itemId)}/candidates/${encodeURIComponent(contactId)}/decision`,
      { body: { decision, idempotencyKey: `r11a-fit:${contactId}:${candidate.itemId}:${decision}` } });
    setDeciding(false);
    if (result.success) {
      setFit((current) => current ? { ...current, fits: current.fits.filter((item) => item.itemId !== candidate.itemId) } : current);
      say(t("network.detail.fitDone"));
    } else say(t("network.detail.fitFailed"));
  }, [candidate, client, contactId, deciding, say, t]);

  const deletion = useDeleteContact(() => local.refresh());
  // 关系初期化（活动名单带来的待初期化联系人，旧组件原样挂上；人物页画板没有这一块）。
  const initialization = useContactInitialization(contactId, card?.pendingInitialization ? contact?.connectionId ?? null : undefined, `network:${contactId}`, () => true, () => local.refresh());

  const shared = sharedRead.kind === "success" ? profileContactMethods(sharedRead.data) : null;
  const goalLabel = merge.links.get(contactId)?.label ?? null;
  const meetingLabels = { intro: t("network.metReferral"), formerColleague: t("add.completion.optionFormerColleague"), forgot: t("add.completion.optionUnknown") };
  const data = useMemo(() => {
    if (!contact) return null;
    const timeline = nsTimelineNotes(contact, justLogged, (body) => localizedCardNotes(body, t("network.edit.met"), meetingLabels));
    return nsContactData({ contact, payload, card, timeline, connection, shared, goalLabel, relation: valueLine?.relation ?? null, fit: candidate }, tt);
  }, [contact, justLogged, payload, card, connection, shared, goalLabel, valueLine, candidate, t]); // eslint-disable-line react-hooks/exhaustive-deps -- meetingLabels / tt follow t

  const back = () => (router.canGoBack() ? router.back() : router.replace("/contacts" as Href));
  const offline = local.available ? local.freshness.offline : false;

  if (!contact) {
    const loading = local.available ? local.freshness.loading : remote.kind === "loading";
    const message = loading ? null : t(local.available ? "network.detail.notFound" : "network.detail.loadFailed");
    return <NsContactView data={null} message={message} onBack={back} menuOpen={false} onMore={noop} onReach={noop} onMail={noop} onCall={noop} onLog={noop}
      onSchedule={noop} onDraft={noop} onFit={noop} onMethod={noop} onCopy={noop} />;
  }

  const reachPage = () => router.push(`/contacts/reach/${encodeURIComponent(contactId)}` as Href);
  const open = (url: string, value: string) => { Linking.openURL(url).catch(() => say(t("network.detail.openFailed", { value }))); };
  const copy = async (kind: NsMethodKind, value: string) => {
    try { await Clipboard.setStringAsync(value); say(t("network.person.copied", { name: t(NS_METHOD_NAME_KEY[kind] as "network.person.emailName") })); }
    catch { say(t("network.person.copyFailed")); }
  };
  const onMethod = (kind: NsMethodKind, value: string) => {
    if (kind === "email") open(`mailto:${value}`, value);
    else if (kind === "phone") open(`tel:${value.replace(/[^\d+]/gu, "")}`, value);
    else void copy(kind, value);
  };
  const logTarget = { id: contactId, displayName: contact.displayName, offering: contact.offering, seeking: contact.seeking,
    industry: [contact.primaryIndustryLabel, contact.secondaryIndustryLabel].filter(Boolean).join(" · ") || contact.profileIndustry || "" };
  const logged = (patch: ContactLogPatch) => {
    setLogOpen(false);
    const at = new Date(now()).toISOString();
    setJustLogged((current) => [{ id: `pending-log:${at}`, body: patch.note.body, kind: "memo", createdAt: at, title: "", origin: "user", occurredAt: patch.note.occurredAt, channel: patch.note.channel, ...(patch.note.topics ? { topics: patch.note.topics } : {}) }, ...current]);
    say(t("network.log.saved"));
    if (local.available) local.refresh(); else remote.refresh();
  };
  const pick = (key: NsContactMenuKey) => {
    setMenuOpen(false);
    if (key === "edit") router.push(`/contacts/edit/${encodeURIComponent(contactId)}` as Href);
    else if (key === "share") setShareOpen(true);
    else if (key === "unlink") setUnlinkOpen(true);
    else setDeleteOpen(true);
  };
  const extra = (
    <>
      {appointmentId && !appointmentConversation && eligibility !== undefined ? (
        <View testID="ns-contact-appointment"><AppointmentProposalCard appointmentId={appointmentId} peerName={contact.displayName} highlighted offline={offline} /></View>
      ) : null}
      {card?.pendingInitialization && !offline ? <ContactRelationshipInitializer binding={initialization} /> : null}
    </>
  );

  return (
    <NsContactView
      data={data} onBack={back} menuOpen={menuOpen} onMore={() => setMenuOpen(true)}
      onReach={reachPage} onDraft={reachPage}
      onMail={() => data?.email && open(`mailto:${data.email}`, data.email)}
      onCall={() => data?.phone && open(`tel:${data.phone.replace(/[^\d+]/gu, "")}`, data.phone)}
      onLog={() => setLogOpen(true)}
      onSchedule={() => router.push(`/schedule/personal/new?contactId=${encodeURIComponent(contactId)}` as Href)}
      onFit={(decision) => void decide(decision)} fitBusy={deciding}
      onMethod={onMethod} onCopy={(kind, value) => void copy(kind, value)}
      extra={extra} toast={toast}
      sheet={<>
        {data ? <NsContactMenuSheet visible={menuOpen} onClose={() => setMenuOpen(false)} linked={data.linked} onPick={pick}
          person={{ initial: data.initial, seed: data.seed, avatar: data.avatar, name: data.name, orgShort: data.orgShort }} /> : null}
        <ContactLogSheet visible={logOpen} contact={logTarget} offline={offline} onClose={() => setLogOpen(false)} onSaved={logged} />
        <ConfirmDialog visible={deleteOpen} destructive title={t("network.delete.title", { name: contact.displayName })}
          message={t("network.delete.body", { interactions: contact.lastInteraction ? 1 : 0, memos: contact.notes.length })}
          confirmLabel={t("network.delete.confirm")} cancelLabel={t("network.delete.cancel")}
          onConfirm={() => { setDeleteOpen(false); void deletion.remove(contactId, contact.displayName, now); }} onCancel={() => setDeleteOpen(false)} />
        {connection && shareOpen ? <InviteShareSheet visible={shareOpen} contactId={contactId} name={contact.displayName} onClose={() => setShareOpen(false)} onSaved={setConnection}
          onMerged={(merged) => { setShareOpen(false); router.replace(`/contacts/${encodeURIComponent(merged.contactId)}` as Href); }} /> : null}
        {connection && unlinkOpen ? <InviteUnlinkSheet visible={unlinkOpen} contactId={contactId} name={contact.displayName} onClose={() => setUnlinkOpen(false)}
          onUnlinked={() => { setUnlinkOpen(false); setConnection(null); local.refresh(); }} /> : null}
      </>}
    />
  );
}

const noop = () => undefined;
