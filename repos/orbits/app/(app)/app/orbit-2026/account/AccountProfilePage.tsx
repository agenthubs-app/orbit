"use client";

import { useCallback, useContext, useEffect, useRef, useState, type CSSProperties } from "react";
import { SessionContext } from "next-auth/react";
import { NsAvatarEntry, NsSelfAvatarFace } from "../../orbit-ns/overlays/NsAvatarPicker";

import type { ManualProfileUpdateInput, ProfilePayload } from "../../../../../features/profile/contract";
import { profileBioWithinLimit } from "../../../../../shared/api-schema/profile-bio";
import type { ManualProfileContract, ProfilePublicFieldsContract } from "../../../../../shared/contract/profile";
import { FRESH, answerFresh, lastAnswer, rememberAnswer } from "../../orbit-last-answer";
import { useOrbitLanguage } from "../../orbit-language-context";
import { SEEK_OPTIONS } from "../../profile/profile-tag-options";
import { eventsApi } from "../events/events-api";
import { accountCopy } from "../copy/account";
import { pickCopy } from "../copy/types";
import { InviteCodeModal } from "../add/invite/InviteCodeModal";
import { Bone, Button, Chip, Icon, MacTile, Toggle, useStandardCopy, useToast } from "../ui";
import { AccountLayout, type AccountSection } from "./AccountLayout";
import { validSaveReceipt } from "./SuggestionsApi";
import { PROFILE_ANSWER_KEY, cardProgress, previewForProfile, profileSaveInput, type CardKey } from "./profile-model";
import { normalizeProfileTagValues } from "./profile-tag-normalization";
import { PROFILE_CONTACT_METHODS, type ProfileContactMethod } from "../../../../../shared/compute/profile-contact-methods";
import { ProfileEditPanel, type ProfileEditDraft } from "./ProfileEditPanel";
import { MatchFieldsCard } from "../profile-match/MatchFieldsCard";
import s from "./AccountProfilePage.module.css";

type Envelope = { success: boolean; data?: ProfilePayload };
type Draft = ProfileEditDraft;
type EventSummary = { hosted: number; active: number; attending: number };

// The browser read cache (orbit-last-answer.ts): the profile is a slow resource, the event counts a list.
const EVENTS_KEY = "profile:events";
const seekKey = (language: string, profileId: string) => `profile:seek:${language}:${profileId}`;

// The last grid row (招待コード · 主催 · 参加) as two half cards of bones: which cards there are, and how wide
// 招待コード is, depends on the event counts.
const rowBones = <>
  <section className={`${s.rowCard} ${s.half}`} aria-hidden><Bone width={48} height={48} /><span className={s.boneLines}><Bone width={90} height={16} /><Bone width={200} height={13} /></span></section>
  <section className={`${s.rowCard} ${s.half}`} aria-hidden><Bone width={48} height={48} /><span className={s.boneLines}><Bone width={90} height={16} /><Bone width={60} height={13} /></span></section>
</>;

/** The profile grid's cards as bones while the profile is on its way (the same grid). */
export function ProfileSkeleton() {
  const copy = useStandardCopy();
  return <div className={s.grid} role="progressbar" aria-busy="true" aria-label={copy.loading.loading} data-profile-skeleton="">
    <section className={`${s.businessCard} ${s.boneCard}`}><Bone width={96} height={22} /><span className={s.boneIdentity}><Bone width={72} height={72} round /><span className={s.boneLines}><Bone width={150} height={30} /><Bone width={190} height={14} /></span></span></section>
    <section className={s.progressCard}><div className={s.progressHead}><Bone width={84} height={84} round /><span className={s.boneLines}><Bone width={80} height={12} /><Bone width={190} height={20} /></span></div></section>
    <section className={`${s.detailsCard} ${s.boneLines}`}><Bone width={80} height={12} /><Bone width={230} height={24} /><Bone width={80} height={12} /><Bone width={230} height={24} /></section>
    {rowBones}
  </div>;
}

const defaultVisibility: ProfilePublicFieldsContract = { companyRole: true, offeringSeeking: true, intro: true };

function draftOf(profile: ManualProfileContract): Draft {
  return {
    displayName: profile.displayName, organization: profile.organization, role: profile.role,
    offering: [...(profile.offering ?? [])], seeking: [...(profile.seeking ?? [])],
    bio: profile.bio ?? "", publicFields: { ...defaultVisibility, ...profile.publicFields },
    contacts: { lineId: profile.handles?.lineId ?? "", wechatId: profile.handles?.wechatId ?? "", email: profile.handles?.email ?? "", phone: profile.handles?.phone ?? "" },
  };
}

type ProfileSaveEdit = ManualProfileUpdateInput & { contactMethodsConfirmed?: true };

/**
 * 只有联系方式改过才提交 handles，并带 contactMethodsConfirmed：本人在写明「谁能看到」的面板里亲手保存 = 确认分享
 * （全部清空 = 撤销，服务端判断）。handles 整体替换，所以带上网站等其他项；值去空格、空的不写，与服务端存下的一致。
 */
function contactEdit(profile: ManualProfileContract, draft: Draft): Pick<ProfileSaveEdit, "handles" | "contactMethodsConfirmed"> {
  if (JSON.stringify(draftOf(profile).contacts) === JSON.stringify(draft.contacts)) return {};
  const others = Object.fromEntries(Object.entries(profile.handles ?? {}).filter(([key, value]) => !PROFILE_CONTACT_METHODS.includes(key as ProfileContactMethod) && typeof value === "string" && value.trim()));
  const mine = Object.fromEntries(PROFILE_CONTACT_METHODS.flatMap(key => draft.contacts[key].trim() ? [[key, draft.contacts[key].trim()]] : []));
  return { handles: { ...others, ...mine }, contactMethodsConfirmed: true };
}

function lines(values: readonly string[]): string[] {
  return normalizeProfileTagValues([...values]).slice(0, 5);
}

function editOf(draft: Draft): ManualProfileUpdateInput {
  return {
    displayName: draft.displayName.trim(), organization: draft.organization.trim(), role: draft.role.trim(),
    offering: lines(draft.offering), seeking: lines(draft.seeking), bio: draft.bio.trim(),
    publicFields: draft.publicFields,
  };
}

/** b12 W-R18a-01 rail: 公開プレビュー card, 提供 / 求め chips, 公開する項目 toggles (contacts stay exchange-only). */
function ProfilePreview({ profile, draft, t, onVisibility, busy }: { profile: ManualProfileContract; draft: Draft | null; t: (key: keyof typeof accountCopy) => string; onVisibility: (fields: ProfilePublicFieldsContract) => void; busy: boolean }) {
  const projected = previewForProfile(draft ? { ...profile, ...editOf(draft) } : profile);
  const visibility = { ...defaultVisibility, ...(draft?.publicFields ?? profile.publicFields) };
  const chips = (values: readonly string[] | undefined, tone: "lav" | "pink") => values?.length
    ? <div className={s.chips}>{values.map(value => <Chip key={value} label={value} tone={tone} />)}</div>
    : <span className={s.muted}>{t("previewHidden")}</span>;
  return <section className={s.preview} aria-label={t("preview")}>
    <h2 className={s.previewHeading}><Icon name="user" size={16} />{t("preview")}<span>{t("previewSub")}</span></h2>
    <div className={`${s.previewCard} ${s.previewIdentity}`}>
      <NsSelfAvatarFace className={s.avatar} initial={projected.displayName.slice(0, 1)} />
      <strong>{projected.displayName}</strong>
      {projected.organization || projected.role ? <span>{[projected.organization, projected.role].filter(Boolean).join(" · ")}</span> : null}
      {projected.bio ? <p>{projected.bio}</p> : null}
    </div>
    <div className={s.previewCard}>
      <small>{t("whatOffer")}</small>{chips(projected.offering, "lav")}
      <small className={s.seekLabel}>{t("whatSeek")}</small>{chips(projected.seeking, "pink")}
    </div>
    {!profile.offering?.length ? <div className={s.publicNotice}>{t("publicNotice")}</div> : null}
  </section>;
}

function ProfileContent({ initialPayload, design, active = "profile", edit, suggestions = [], eventSummary }: { initialPayload?: ProfilePayload; design?: "25" | "50" | "100"; active?: AccountSection; edit?: string; suggestions?: readonly string[]; eventSummary?: EventSummary }) {
  const { language } = useOrbitLanguage();
  const t = (key: keyof typeof accountCopy) => pickCopy(accountCopy[key], language);
  // Coming back to the profile: the last answer at once (a demo design never uses the cache).
  const [cached] = useState(() => initialPayload ?? (design ? undefined : lastAnswer<ProfilePayload>(PROFILE_ANSWER_KEY)));
  const [cachedEvents] = useState(() => eventSummary ? undefined : lastAnswer<{ attending: number | null; hosted: number | null; active: number }>(EVENTS_KEY));
  const [payload, setPayload] = useState<ProfilePayload | null>(cached ?? null);
  const [readError, setReadError] = useState<"unauthorized" | "failed" | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  // 改了名字就刷新会话里的资料姓名（头像菜单等读会话；与引导同一做法）。设计稿模式与无 Provider 时不刷新。
  const sessionContext = useContext(SessionContext);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  // 保存成功的次数：每次 +1，触发站内统一的提示条（UR-P14 / UR-P3：「保存しました」2 秒）。
  const [saved, setSaved] = useState(0);
  const [dismissed, setDismissed] = useState<readonly string[]>([]);
  const [liveSuggestions, setLiveSuggestions] = useState<string[]>([]);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [attendingCount, setAttendingCount] = useState<number | null | undefined>(eventSummary?.attending ?? cachedEvents?.attending);
  const [hostedCount, setHostedCount] = useState<number | null | undefined>(eventSummary?.hosted ?? cachedEvents?.hosted);
  const [activeCount, setActiveCount] = useState<number>(eventSummary?.active ?? cachedEvents?.active ?? 0);
  const openedFromRoute = useRef(false);
  const pendingSave = useRef<{ fingerprint: string; id: string } | null>(null);
  const readVersion = useRef(0);

  const profileUrl = design ? `/api/profile?design=${design}` : "/api/profile";
  // `background`: the last answer is on screen; read again behind it and keep it if the read fails.
  const load = useCallback(async (background = false) => {
    const version = ++readVersion.current;
    setReadError(null);
    if (!background) {
      setPayload(null);
      setDraft(null);
      pendingSave.current = null;
    }
    try {
      const response = await fetch(profileUrl, { cache: "no-store" });
      if (version !== readVersion.current) return;
      if (!response.ok) {
        if (!background) setReadError(response.status === 401 ? "unauthorized" : "failed");
        return;
      }
      const envelope = await response.json() as Envelope;
      if (version !== readVersion.current) return;
      if (!envelope.success || !envelope.data?.profile) { if (!background) setReadError("failed"); }
      else { setPayload(envelope.data); if (!design) rememberAnswer(PROFILE_ANSWER_KEY, envelope.data); }
    } catch { if (version === readVersion.current && !background) setReadError("failed"); }
  }, [profileUrl, design]);

  useEffect(() => {
    if (!initialPayload && !(cached && answerFresh(PROFILE_ANSWER_KEY, FRESH.slow))) void load(Boolean(cached));
    return () => { readVersion.current += 1; };
  }, [initialPayload, cached, load]);
  useEffect(() => {
    if (eventSummary || cachedEvents && answerFresh(EVENTS_KEY, FRESH.list)) return;
    let alive = true;
    const attending = eventsApi.mine("upcoming", 1).then(result => result.ok ? result.data.upcomingCount : null);
    const hosted = fetch("/api/events/center?summary=1").then(response => response.ok ? response.json() : null).then(body => {
      const value = body?.data?.eventCount;
      return { hosted: typeof value === "number" && Number.isFinite(value) ? value : null, active: typeof body?.data?.activeCount === "number" ? body.data.activeCount as number : 0 };
    }).catch(() => ({ hosted: null, active: 0 }));
    // Both counts together: the 招待コード card's width depends on the attending count.
    void Promise.all([attending, hosted]).then(([attendingValue, hostedValue]) => {
      if (!alive) return;
      setAttendingCount(attendingValue);
      setHostedCount(hostedValue.hosted);
      setActiveCount(hostedValue.active);
      if (attendingValue !== null && hostedValue.hosted !== null) rememberAnswer(EVENTS_KEY, { attending: attendingValue, ...hostedValue });
    });
    return () => { alive = false; };
  }, [eventSummary, cachedEvents]);

  const profile = payload?.profile;
  const profileId = profile?.id;
  const needsCandidates = Boolean(profile?.offering?.length && !profile.seeking?.length);
  useEffect(() => {
    if (!profileId || !needsCandidates || design || suggestions.length || language === "ja") {
      setLiveSuggestions([]);
      return;
    }
    const known = lastAnswer<string[]>(seekKey(language, profileId));
    if (known) { setLiveSuggestions(known); return; }
    const controller = new AbortController();
    setLiveSuggestions([]);
    void fetch("/api/profile/seek-suggestions", {
      method: "POST", headers: { "content-type": "application/json" }, signal: controller.signal,
      body: JSON.stringify({ language, candidates: SEEK_OPTIONS.map(option => option[language]) }),
    }).then(async response => {
      const envelope = await response.json() as { success?: boolean; data?: { suggestions?: unknown } };
      if (!controller.signal.aborted && response.ok && envelope.success && Array.isArray(envelope.data?.suggestions)) {
        const values = envelope.data.suggestions.filter((value): value is string => typeof value === "string" && Boolean(value.trim())).slice(0, 5);
        setLiveSuggestions(values);
        rememberAnswer(seekKey(language, profileId), values);
      }
    }).catch(() => { if (!controller.signal.aborted) setLiveSuggestions([]); });
    return () => controller.abort();
  }, [profileId, needsCandidates, design, suggestions.length, language]);
  useEffect(() => {
    if (profile && edit && !openedFromRoute.current) {
      openedFromRoute.current = true;
      setDraft(draftOf(profile));
    }
  }, [profile, edit]);
  const progress = payload ? cardProgress(payload.completeness) : null;
  const missingLabels: Record<CardKey, keyof typeof accountCopy> = { companyRole: "companyRole", offering: "canHelp", seeking: "whatSeek", intro: "intro" };
  const introValid = !draft || profileBioWithinLimit(draft.bio);

  async function persistEdit(edit: ProfileSaveEdit): Promise<boolean> {
    if (!profile || saving) return false;
    setSaving(true);
    setSaveError(false);
    try {
      const fingerprint = JSON.stringify({ updatedAt: profile.updatedAt, edit });
      if (pendingSave.current?.fingerprint !== fingerprint) pendingSave.current = { fingerprint, id: crypto.randomUUID() };
      const response = await fetch(profileUrl, {
        method: "PUT", headers: { "content-type": "application/json" },
        body: JSON.stringify(profileSaveInput(profile, edit, pendingSave.current.id)),
      });
      const envelope = await response.json() as Envelope;
      const { contactMethodsConfirmed: _confirmed, ...patch } = edit;
      if (!response.ok || !envelope.success || !validSaveReceipt(envelope.data, profile, patch, pendingSave.current.id)) throw new Error("save failed");
      setPayload(envelope.data);
      const savedName = envelope.data?.profile?.displayName?.trim();
      if (!design && savedName && "displayName" in edit && savedName !== profile.displayName.trim()) void sessionContext?.update?.({ profileName: savedName });
      if (!design) rememberAnswer(PROFILE_ANSWER_KEY, envelope.data);
      pendingSave.current = null;
      setSaved(count => count + 1);
      return true;
    } catch { setSaveError(true); return false; }
    finally { setSaving(false); }
  }

  async function save() {
    if (!draft || !introValid) return;
    if (await persistEdit({ ...editOf(draft), ...(profile ? contactEdit(profile, draft) : {}) })) setDraft(null);
  }

  async function acceptSuggestion(value: string) {
    if (!profile) return;
    await persistEdit({ seeking: [...(profile.seeking ?? []), value] });
  }

  const preview = profile ? <ProfilePreview profile={profile} draft={draft} t={t} busy={saving} onVisibility={fields => { if (draft) setDraft({ ...draft, publicFields: fields }); else void persistEdit({ publicFields: fields }); }} /> : null;
  const visibleSuggestions = suggestions.length ? suggestions : liveSuggestions;
  const pending = profile && !profile.seeking?.length ? visibleSuggestions.filter(value => !dismissed.includes(value)) : [];
  // Until the profile is in, the same grid as bones and the shell keeps its rail placeholder; until both event
  // counts are in, the last row stays bones (the counts decide which cards it has).
  const countsReady = attendingCount !== undefined && hostedCount !== undefined;
  return <AccountLayout active={active} title={t("profile")} subtitle={t("profileIntro")} rightRail={preview} railPending={!profile && !readError}>
    {!profile && !readError ? <ProfileSkeleton /> : null}
    {readError ? <div className={s.status} role="alert"><p>{readError === "unauthorized" ? t("profileLogin") : t("readError")}</p><Button label={t("retry")} size="sm" onClick={() => void load()} /></div> : null}
    {profile && progress ? <>
      {/* b12 W-R18a-01 / b5 #20: .wgrid — mycard 7 + ringcard 5, 提供/求め 12, 招待コード 12, 主催 / 参加 6 + 6. */}
      <div className={s.grid}>
        <section className={s.businessCard} aria-label={t("card")}>
          <div className={s.cardTop}><span className={s.orbitMark}>O</span><span>{t("card")}</span>
            <button type="button" className={`btn ${s.shareButton}`} aria-label={t("inviteCreate")} onClick={() => setInviteOpen(true)}><Icon name="share" size={16} /></button></div>
          <button type="button" className={`btn ${s.identity}`} aria-label={t("editProfile")} data-profile-edit onClick={() => setDraft(draftOf(profile))}>
            <NsSelfAvatarFace className={s.avatar} initial={profile.displayName.slice(0, 1)} />
            <span className={s.identityText}><strong>{profile.displayName}</strong><span>{profile.organization && profile.role ? `${profile.organization} · ${profile.role}` : t("missingCompany")}</span></span>
          </button>
          {design ? null : <NsAvatarEntry name={profile.displayName} className="ns-avp-entry-card" />}
          {profile.handles?.email || profile.industry ? <div className={s.cardFoot}>{profile.handles?.email ? <><Icon name="mail" size={16} /><span>{profile.handles.email}</span></> : null}{profile.industry ? <span className={s.industry}><Chip label={profile.industry} /></span> : null}</div> : null}
        </section>
        <section className={s.progressCard}>
          <div className={s.progressHead}><div className={s.ring} style={{ "--score": `${progress.score}%` } as CSSProperties}><strong>{progress.score}<small>%</small></strong></div><div><small>{t("completeness")}</small><strong>{progress.score === 100 ? t("complete") : t(pending.length && progress.missing.includes("seeking") ? "missingReviewSeek" : "missingMany").replace("{n}", String(progress.missing.length))}</strong></div></div>
          {progress.hasCard && progress.missing.length ? <div className={s.missingList}>{progress.missing.map(key => <button key={key} type="button" className="btn" onClick={() => setDraft(draftOf(profile))}><span>＋</span>{key === "seeking" && pending.length ? t("seekCandidates").replace("{n}", String(pending.length)) : t(missingLabels[key])}<em>+25%</em></button>)}</div> : null}
        </section>
        {/* 2026-11-28 匹配资料（match-fields-proposal C1–C3）：名片卡下面一张卡，原位编辑；只用于配对、不公开。 */}
        {design ? null : <MatchFieldsCard lang={language} profile={profile} t={copy => copy[language]} onSaved={next => { setPayload(next); rememberAnswer(PROFILE_ANSWER_KEY, next); setSaved(count => count + 1); }} />}
        {/* No edit button on the board: the card itself opens the editor (the name card does too, by keyboard). */}
        <section className={s.detailsCard} onClick={event => { if (!(event.target as HTMLElement).closest("button")) setDraft(draftOf(profile)); }}>
          <small>{t("whatOffer")}</small>
          <div className={s.chips}>{profile.offering?.length ? profile.offering.map(value => <Chip key={value} label={value} tone="lav" />) : (["offerExample1", "offerExample2"] as const).map(key => <button key={key} type="button" className={`btn ${s.ghostChip}`} onClick={() => setDraft(draftOf(profile))}>{t(key)}</button>)}</div>
          <div className={s.seekRow}><small>{t("whatSeek")}</small>{pending.length ? <Chip label={t("suggested")} tone="lav" /> : null}</div>
          <div className={s.chips}>{profile.seeking?.length ? profile.seeking.map(value => <Chip key={value} label={value} tone="pink" />)
            : pending.length ? pending.map(value => <span className={s.suggestion} key={value}>{value}
              <button type="button" aria-label={`${t("suggestDismiss")}: ${value}`} onClick={() => setDismissed([...dismissed, value])}>✕</button>
              <button type="button" className={s.accept} aria-label={`${t("suggestAccept")}: ${value}`} disabled={saving} onClick={() => void acceptSuggestion(value)}>✓</button></span>)
            : (["seekExample1", "seekExample2"] as const).map(key => <button key={key} type="button" className={`btn ${s.ghostChip}`} onClick={() => setDraft(draftOf(profile))}>{t(key)}</button>)}</div>
          {saveError && !draft && pending.length ? <p role="alert" className={s.fillHint}>{t("saveError")}</p> : null}
          {!profile.offering?.length && !profile.seeking?.length && !pending.length ? <p className={s.fillHint}>{t("fillHint")}</p> : null}
        </section>
        {!countsReady ? rowBones : <>
        <section className={`${s.rowCard} ${attendingCount ? s.inviteCard : s.half}`}><MacTile emoji="🔗" tone="teal" /><div><strong>{t("invite")}</strong><span>{t("inviteSub")}</span></div><Button label={t("inviteCreate")} size="sm" onClick={() => setInviteOpen(true)} /></section>
        {hostedCount !== null ? <a className={`${s.rowCard} ${s.half}`} href="/app/events/center"><MacTile emoji="🎤" tone="apricot" /><div><strong>{t("hosted")}</strong><span>{hostedCount === undefined || hostedCount === 0 ? t("hostedOpen") : `${t("eventCount").replace("{n}", String(hostedCount))}${activeCount ? ` · ${t("activeCount").replace("{n}", String(activeCount))}` : ""}`}</span></div><span className={s.go}><Icon name="right" size={16} /></span></a> : null}
        {attendingCount !== null && attendingCount !== 0 ? <a className={`${s.rowCard} ${s.half}`} href="/app/events?tab=going"><MacTile emoji="🎟️" tone="blue" /><div><strong>{t("attending")}</strong><span>{attendingCount === undefined ? t("attendingEmpty") : t("eventCount").replace("{n}", String(attendingCount))}</span></div><span className={s.go}><Icon name="right" size={16} /></span></a> : null}
        </>}
      </div>
      <div className={s.mobilePreview}>{preview}</div>
      <InviteCodeModal open={inviteOpen} onClose={() => setInviteOpen(false)} language={language} />
    </> : null}
    {draft && profile ? <ProfileEditPanel draft={draft} initial={draftOf(profile)} language={language} saving={saving} saveError={saveError} onChange={setDraft} onCancel={() => { setDraft(null); setSaveError(false); }} onSave={() => void save()} /> : null}
    <SavedToast count={saved} text={t("saved")} />
  </AccountLayout>;
}

export function AccountProfilePage(props: { initialPayload?: ProfilePayload; design?: "25" | "50" | "100"; active?: AccountSection; edit?: string; suggestions?: readonly string[]; eventSummary?: EventSummary }) {
  return <ProfileContent {...props} />;
}

/** 放在 AccountLayout（ToastProvider）里面：保存成功一次弹一次站内统一的提示条。 */
function SavedToast({ count, text }: { count: number; text: string }) {
  const toast = useToast();
  const shown = useRef(count);
  useEffect(() => {
    if (count === shown.current) return;
    shown.current = count;
    toast.success(text);
  }, [count, text, toast]);
  return null;
}
