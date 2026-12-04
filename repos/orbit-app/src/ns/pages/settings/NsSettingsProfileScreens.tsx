// G2 · 設定一覧（43）/ プロフィール（44–45）/ プロフィールを編集（46–48）的真实接线。View 只画；读写沿用 src/screens/me 的现有 hook：
// 资料 = useAccountProfile（self-profile 副本）、编辑 = useAccountEditor（profile-edit-session 草稿 / 409 / 联系方式校验）、
// 活动件数 = useMyPageSummaries 的同一份副本、退出 = useAccountSignOut（原 AccountSettingsScreen 流程）。不调付费 AI。
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { AccountUsageContract } from '../../../api/contract/account-usage';
import type { HostCenterSummary } from '../../../api/contract/host-events';
import type { ProfileIdentityCode, ProfileInvestStageCode, ProfileMatchFieldCode, ProfileSellsToCode } from '../../../api/contract/profile';
import type { OrbitLanguage } from '../../../api/contract/language';
import { useOrbitAuthSession } from '../../../api/AuthSessionProvider';
import { useOrbitApiBaseUrl } from '../../../api/ApiBaseUrlProvider';
import { profileBioLimit, profileVisibleLength } from '../../../api/schema/profile-bio';
import { myEventsResponseSchema } from '../../../api/schema/events-mine';
import { hostCenterResponseSchema, hostCenterSummarySchema } from '../../../api/schema/host-events';
import { useToast } from '../../../components/ui';
import type { ProfileEditDraft } from '../../../data/profile-edit-session';
import { useApiResource } from '../../../hooks/useApiResource';
import { useOrbitApiClient } from '../../../hooks/useOrbitApiClient';
import { usePageCopyResource } from '../../../hooks/usePageCopyResource';
import type { MessageKey } from '../../../i18n/messages';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { EVENTS_COPY_FRESH_MS, EVENTS_MINE_UPCOMING_PATH } from '../../../screens/events/v2/events-copies';
import { appEventHref } from '../../../screens/host/organizer-view';
import { accountDestination } from '../../../screens/me/account-api';
import { accountCompletionDestination, type AccountProfileData } from '../../../screens/me/account-response';
import { createAccountSuggestionsApi } from '../../../screens/me/suggestions-api';
import { useAccountEditor } from '../../../screens/me/useAccountEditor';
import { useAccountProfile } from '../../../screens/me/useAccountProfile';
import { useAccountSignOut } from '../../../screens/me/useAccountSignOut';
import { MY_PAGE_HOST_FRESH_MS } from '../../../screens/me/useMyPageSummaries';
import { BusinessCategorySheet } from '../../../screens/profile/match/MatchFieldsGroup';
import { PersonalScheduleDateTimePicker } from '../../../screens/schedule/PersonalScheduleDateTimePicker';
import { useOrbitTimeZone } from '../../../time/OrbitTimeZoneProvider';
import { isValidProfileBirthDate } from '../../../view-models/profile-onboarding';
import { EMPTY_MATCH, INVEST_STAGE_CODES, MAX_BUSINESS, MAX_CUSTOMERS, setMatchField, type MatchDraft } from '../../../view-models/profile-match-fields';
import { nsSelfAvatarShown } from '../../avatar-model';
import { NsAvatarPickerSheet } from '../../avatar-picker';
import { MfChoices, MfEditor, MfPicked, MfResults, MfRow, MfSearch } from '../../match-fields-components';
import { ObText } from '../../onboarding-components';
import { useNsSaveSelfAvatar, useNsSelfAvatar } from '../../self-avatar';
import { SettingsBanner, SettingsButton, SettingsCard, SettingsFrame, SettingsNotice, SettingsText } from '../../settings-components';
import { mcVm, type McEditorVm } from '../match-confirm/match-confirm-model';
import { NsProfileEditView, SpField, SpInput, type NsProfileEditDraft, type NsProfileEditField } from './NsProfileEditView';
import { NsProfileView, type NsProfileEvent, type NsProfileVM, type ProfileSource } from './NsProfileView';
import { NsSettingsIndexView } from './NsSettingsIndexView';
import { spCopy, spText } from './ns-settings-profile-model';

const LOCALE: Record<OrbitLanguage, string> = { ja: 'ja-JP', zh: 'zh-CN', en: 'en-US' };
const EDIT_FIELDS: readonly NsProfileEditField[] = ['displayName', 'organization', 'role', 'offering', 'seeking', 'bio', 'lineId', 'wechatId', 'email', 'phone'];

/** 「12月11日（木）19:00 · 渋谷」（同 Web eventSubLine）：日期 + 时间按语言，地点原样。 */
export function eventSubLine(startsAt: string | null | undefined, venue: string | null | undefined, language: OrbitLanguage): string {
  const parts: string[] = [];
  const d = startsAt ? new Date(startsAt) : null;
  if (d && !Number.isNaN(d.getTime())) {
    const locale = LOCALE[language];
    const day = new Intl.DateTimeFormat(locale, { month: language === 'en' ? 'short' : 'numeric', day: 'numeric' }).format(d);
    const wd = new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(d);
    const tm = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
    parts.push(language === 'en' ? `${wd}, ${day} ${tm}` : `${day}（${wd}）${tm}`);
  }
  if (venue) parts.push(venue);
  return parts.join(' · ');
}

const source = (value: string | undefined): ProfileSource => (value === 'self' || value === 'card' || value === 'ai' ? value : null);
const initialOf = (name: string) => [...name.trim()][0] ?? '·';
function leaveTo(router: ReturnType<typeof useRouter>, fallback: string) { if (router.canGoBack()) router.back(); else router.replace(fallback as Href); }

/** 读取中 / 读不到：页头照常，卡里一句 + 再試行。 */
function SpReadState({ language, title, backLabel, onBack, failed, offline = false, onRetry }: { language: OrbitLanguage; title: string; backLabel: string; onBack: () => void; failed: boolean; offline?: boolean; onRetry: () => void }) {
  const cp = spCopy(language);
  return <SettingsFrame title={title} backLabel={backLabel} onBack={onBack}>
    <SettingsCard>{failed ? <SettingsBanner text={offline ? cp.offline : cp.loadFail} action={<SettingsButton label={cp.retry} onPress={onRetry} testID="ns-profile-retry" />} />
      : <SettingsText small tone="ink2">{cp.loading}</SettingsText>}</SettingsCard>
  </SettingsFrame>;
}

/* ───────── 43 設定 · 一覧 ───────── */

export function NsSettingsIndexScreen() {
  const router = useRouter(), auth = useOrbitAuthSession(), server = useOrbitApiBaseUrl(), { language } = useOrbitLocale();
  const profile = useAccountProfile();
  const chosen = useNsSelfAvatar();
  const logout = useAccountSignOut();
  // プラン 右侧档位 = D3a NsPlanView 同一读取（/api/account/usage）。
  const usage = useApiResource<AccountUsageContract>('/api/account/usage', () => false, { scopeKey: JSON.stringify([auth.actorId, auth.cookieHeader, server.baseUrl]), cachePolicy: 'network-only' });
  const tierCode = (usage.kind === 'success' || usage.kind === 'empty') ? usage.data?.tier : undefined;
  const name = profile.data?.profile?.displayName || auth.user?.name || '';
  const email = auth.user?.email || profile.data?.profile?.handles?.email || '';
  const open = (href: string) => router.push(accountDestination(href, profile.path) as Href);
  return <NsSettingsIndexView language={language} tier={tierCode ? (tierCode === 'pro' ? 'Pro' : 'Free') : null}
    self={{ name, email, initial: initialOf(name), choice: nsSelfAvatarShown(chosen, auth.actorId, name) }}
    onBack={() => leaveTo(router, '/home')} onOpen={open} onSelf={() => open('/profile')} onLogout={() => void logout.signOut()} busy={logout.busy} notice={logout.error} />;
}

/* ───────── 44–45 プロフィール ───────── */

const GOING: Record<string, 'going' | 'pendingReview' | 'waitlisted' | 'planned'> = { pending_review: 'pendingReview', waitlisted: 'waitlisted', planned: 'planned' };
const HOSTED: Record<string, 'running' | 'draft' | 'upcoming' | 'ended'> = { live: 'running', draft: 'draft', upcoming: 'upcoming' };

/** 参加予定 2 行（events-mine 副本，同 マイページ 件数那一份）+ 主催 摘要（host-summary 副本）；主催有活动才读 2 行列表。 */
function useNsProfileEvents(enabled: boolean, scopeKey: string, language: OrbitLanguage, open: (href: string) => void) {
  const auth = useOrbitAuthSession(), server = useOrbitApiBaseUrl();
  const cp = spCopy(language);
  const going = usePageCopyResource<unknown>(EVENTS_MINE_UPCOMING_PATH, () => false, { copy: { id: 'events-mine', variant: 'upcoming' }, enabled,
    freshForMs: EVENTS_COPY_FRESH_MS, accept: (value) => myEventsResponseSchema.safeParse(value).success });
  const summary = usePageCopyResource<unknown>('/api/events/center?summary=1', () => false, { copy: { id: 'host-summary' }, enabled,
    freshForMs: MY_PAGE_HOST_FRESH_MS, accept: (value) => hostCenterSummarySchema.safeParse(value).success });
  const sum = hostCenterSummarySchema.safeParse(summary.kind === 'success' || summary.kind === 'empty' ? summary.data : undefined);
  const hostCount = sum.success ? (sum.data as HostCenterSummary).eventCount : 0;
  const center = useApiResource<unknown>('/api/host/center?filter=all', () => false, { scopeKey: JSON.stringify([auth.actorId, auth.cookieHeader, server.baseUrl, scopeKey]), enabled: enabled && hostCount > 0 });
  return useMemo(() => {
    const mine = myEventsResponseSchema.safeParse(going.kind === 'success' || going.kind === 'empty' ? going.data : undefined);
    const attending: NsProfileEvent[] = mine.success ? mine.data.items.slice(0, 2).map((e) => ({ key: e.eventId, title: e.title, sub: eventSubLine(e.startsAt, e.venue, language), icon: 'ticket' as const,
      status: cp[GOING[e.status] ?? 'going'], onPress: () => open(appEventHref(e.href)) })) : [];
    const rows = hostCount > 0 ? hostCenterResponseSchema.safeParse(center.kind === 'success' || center.kind === 'empty' ? center.data : undefined) : null;
    const hosted: NsProfileEvent[] = rows?.success ? rows.data.events.slice(0, 2).map((e) => ({ key: e.eventId, title: e.title, sub: eventSubLine(e.startsAt, e.venue, language), icon: 'brief' as const,
      status: cp[HOSTED[e.status] ?? 'ended'], onPress: () => open(`/events/${encodeURIComponent(e.eventId)}/operations`) })) : [];
    const s = sum.success ? sum.data as HostCenterSummary : null;
    const hostedSummary = s && s.eventCount ? spText(s.activeCount ? cp.hostedSum : cp.hostedSumNone, { n: s.eventCount, a: s.activeCount }) : null;
    return { attending, hosted, hostedSummary };
  }, [going, center, sum.success, sum.data, hostCount, language, cp, open]);
}

/** 更新の提案 件数（规则生成的提案列表，不调 AI）；离线 / 读不到 = 0（不出横幅）。 */
function useSuggestionCount(enabled: boolean, scopeKey: string, profilePath: string, language: OrbitLanguage): number {
  const client = useOrbitApiClient({ scopeKey });
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) { setCount(0); return; }
    const abort = new AbortController();
    void createAccountSuggestionsApi(client, profilePath).list(language, abort.signal).then((items) => { if (!abort.signal.aborted) setCount(items?.length ?? 0); }).catch(() => {});
    return () => abort.abort();
  }, [client, enabled, profilePath, language]);
  return count;
}

export function nsProfileVM(data: AccountProfileData, extra: { choice: NsProfileVM['choice']; suggestionCount: number; attending: readonly NsProfileEvent[]; hosted: readonly NsProfileEvent[]; hostedSummary: string | null }): NsProfileVM | null {
  const p = data.profile;
  if (!p) return null;
  const fs = p.fieldSources ?? {};
  const pf = p.publicFields ?? { companyRole: true, offeringSeeking: true, intro: true };
  return {
    name: p.displayName, initial: initialOf(p.displayName), seed: null, choice: extra.choice,
    organization: p.organization, role: p.role, offering: p.offering ?? [], seeking: p.seeking ?? [], bio: p.bio ?? '',
    contacts: { lineId: p.handles?.lineId ?? '', wechatId: p.handles?.wechatId ?? '', email: p.handles?.email ?? '', phone: p.handles?.phone ?? '' },
    sources: { name: source(fs.displayName), organization: source(fs.organization), role: source(fs.role), bio: source(fs.bio),
      lineId: source(fs.lineId), wechatId: source(fs.wechatId), email: source(fs.email), phone: source(fs.phone) },
    suggestions: [], suggestionCount: extra.suggestionCount,
    visibility: { companyRole: pf.companyRole, offeringSeeking: pf.offeringSeeking, intro: pf.intro },
    attending: extra.attending, hosted: extra.hosted, hostedSummary: extra.hostedSummary,
  };
}

export function NsProfileScreen({ scopeKey, isScopeCurrent, completionNext }: { scopeKey: string; isScopeCurrent: () => boolean; completionNext?: string | null }) {
  const router = useRouter(), auth = useOrbitAuthSession(), toast = useToast();
  const { t, language } = useOrbitLocale();
  const cp = spCopy(language);
  const state = useAccountProfile(scopeKey);
  const designMode = state.path.includes('?design=');
  const data = state.data;
  const chosen = useNsSelfAvatar();
  const saveAvatar = useNsSaveSelfAvatar();
  const [picking, setPicking] = useState(false);
  const open = useMemo(() => (href: string) => router.push(accountDestination(href, state.path) as Href), [router, state.path]);
  const events = useNsProfileEvents(!designMode, state.scopeKey, language, open);
  const suggestionCount = useSuggestionCount(!designMode && !state.offline && Boolean(data?.profile), state.scopeKey, state.path, language);
  // 引导做完就回到 next（scope / isScopeCurrent / completionNext 逻辑照旧）。
  const [handled, setHandled] = useState(false);
  useEffect(() => {
    const destination = accountCompletionDestination(data, completionNext, state.offline);
    if (!handled && destination && isScopeCurrent()) { setHandled(true); router.replace(destination as Href); }
  }, [completionNext, data, state.offline, isScopeCurrent, router, handled]);
  const name = data?.profile?.displayName ?? '';
  const current = nsSelfAvatarShown(chosen, auth.actorId, name);
  const vm = data ? nsProfileVM(data, { choice: current, suggestionCount, ...events }) : null;
  const back = () => leaveTo(router, '/home');
  if (!vm) {
    const loading = state.resource.kind === 'loading';
    return <SpReadState language={language} title={cp.profile} backLabel={cp.settings} onBack={back} failed={!loading} offline={state.resource.kind === 'offline'} onRetry={state.resource.refresh} />;
  }
  const notices: ReactNode[] = [];
  if (state.offline) notices.push(<SettingsNotice key="offline" text={cp.offline} />);
  if (completionNext && data && !data.onboarding) notices.push(<SettingsNotice key="unconfirmed" text={t('profile.completionUnconfirmed')} />);
  if (completionNext && data?.onboarding?.status === 'incomplete') notices.push(<SettingsNotice key="onboarding" text={t('profile.completionUnconfirmed')}
    action={<SettingsButton label={t('profile.editPageTitle')} onPress={() => router.push(`/profile/onboarding?next=${encodeURIComponent(completionNext)}` as Href)} testID="ns-profile-onboarding" />} />);
  return <>
    <NsProfileView language={language} vm={vm} notice={notices.length ? <>{notices}</> : null} actions={{
      onBack: back,
      // 提供 / 求め 的「＋ 追加」照旧去标签页；其余栏进编辑页并聚焦该栏。
      onEdit: (focus) => open(focus === 'offering' || focus === 'seeking' ? `/profile/tags?kind=${focus}` : focus ? `/profile/edit?focus=${focus}` : '/profile/edit'),
      onAvatar: () => { if (!state.offline) setPicking(true); },
      onSuggestions: () => open('/profile/suggestions'),
      onAttendingAll: () => open('/events?tab=going'),
      onHostedAll: () => open('/events/center'),
      onInvite: () => open('/contacts/new/invite'),
    }} />
    <NsAvatarPickerSheet visible={picking} name={name} current={current} onClose={() => setPicking(false)}
      onSave={(choice) => { void saveAvatar(choice).then((ok) => { if (ok) toast.success(t('profile.avatar.saved')); else toast.error(t('profile.avatar.failed')); }); }} />
  </>;
}

/* ───────── 46–48 プロフィールを編集 ───────── */

function editDraft(d: ProfileEditDraft): NsProfileEditDraft {
  const h = d.handles ?? {};
  return {
    displayName: d.displayName, organization: d.organization, role: d.role, offering: d.offering, seeking: d.seeking, bio: d.bio,
    handles: { lineId: h.lineId ?? '', wechatId: h.wechatId ?? '', email: h.email ?? '', phone: h.phone ?? '' },
    publicFields: d.publicFields ?? { companyRole: true, offeringSeeking: true, intro: true },
  };
}

/** マッチング情報（不公开）：行 + 行内编辑，同 G1 确认面板的件；值写进编辑草稿（保存时随资料一起保存，逻辑不变）。 */
function SpMatchCard({ draft, onChange, sourceText, disabled }: { draft: MatchDraft; onChange: (draft: MatchDraft) => void; sourceText: string; disabled: boolean }) {
  const { t, language } = useOrbitLocale();
  const [open, setOpen] = useState<ProfileMatchFieldCode | null>(null);
  const [query, setQuery] = useState('');
  const [focus, setFocus] = useState(false);
  const [browsing, setBrowsing] = useState(false);
  const tr = (key: string) => t(key as MessageKey);
  const vm = mcVm(draft, { language, t: tr, open, query, attempted: false, failed: false });
  const set = <K extends Exclude<keyof MatchDraft, 'inferred'>>(field: K, value: MatchDraft[K]) => onChange(setMatchField(draft, field, value));
  const pick = (field: ProfileMatchFieldCode, id: string) => {
    if (field === 'businessCategoryIds') { if (draft.businessCategoryIds.length < MAX_BUSINESS && !draft.businessCategoryIds.includes(id)) set('businessCategoryIds', [...draft.businessCategoryIds, id]); }
    else if (draft.customerIndustryIds.includes(id)) set('customerIndustryIds', draft.customerIndustryIds.filter((v) => v !== id));
    else if (draft.customerIndustryIds.length < MAX_CUSTOMERS) set('customerIndustryIds', [...draft.customerIndustryIds, id]);
    setQuery('');
  };
  const choice = (field: ProfileMatchFieldCode, id: string) => {
    if (field === 'identity') { set('identity', id as ProfileIdentityCode); setOpen(null); }
    else if (field === 'sellsTo') { set('sellsTo', id as ProfileSellsToCode); setOpen(null); }
    else set('investStages', INVEST_STAGE_CODES.filter((code) => (code === id ? !draft.investStages.includes(code) : draft.investStages.includes(code))) as ProfileInvestStageCode[]);
  };
  const remove = (field: ProfileMatchFieldCode, id: string) => (field === 'businessCategoryIds' ? set('businessCategoryIds', draft.businessCategoryIds.filter((v) => v !== id)) : set('customerIndustryIds', draft.customerIndustryIds.filter((v) => v !== id)));
  return <SettingsCard title={t('matchFields.title')}>
    <View testID="ns-profile-edit-match">
      {vm.rows.map((row) => <View key={row.field}>
        <MfRow label={row.label} tag={row.tag} value={row.value} placeholder={row.placeholder} basis={row.basis} error={row.error} err={row.err} open={row.open} disabled={disabled}
          onPress={() => { setOpen((current) => (current === row.field ? null : row.field)); setQuery(''); setFocus(false); }} testID={`ns-profile-edit-match-${row.field}`} />
        {row.open && vm.editor ? <SpMatchEditor field={row.field} ed={vm.editor} focus={focus} disabled={disabled} removeLabel={(label) => `${t('common.cancel')}: ${label}`}
          onChoice={choice} onRemove={remove} onPick={pick} onQuery={setQuery} onFocus={setFocus} onBrowse={() => setBrowsing(true)} /> : null}
      </View>)}
    </View>
    <BusinessCategorySheet onChange={(ids) => set('businessCategoryIds', ids)} onClose={() => setBrowsing(false)} selected={draft.businessCategoryIds} sourceText={sourceText} visible={browsing} />
  </SettingsCard>;
}

function SpMatchEditor({ field, ed, focus, disabled, removeLabel, onChoice, onRemove, onPick, onQuery, onFocus, onBrowse }: {
  field: ProfileMatchFieldCode; ed: McEditorVm; focus: boolean; disabled: boolean; removeLabel: (label: string) => string;
  onChoice: (field: ProfileMatchFieldCode, id: string) => void; onRemove: (field: ProfileMatchFieldCode, id: string) => void; onPick: (field: ProfileMatchFieldCode, id: string) => void;
  onQuery: (value: string) => void; onFocus: (on: boolean) => void; onBrowse: () => void;
}) {
  if (ed.kind === 'choices') return <MfEditor><MfChoices label={ed.label} radio={ed.radio} disabled={disabled} items={ed.items.map((x) => ({ ...x, onPress: () => onChoice(field, x.id) }))} /></MfEditor>;
  const rows = [...ed.rows.map((r) => ({ id: r.id, label: r.label, hit: r.hit ?? undefined, sub: r.sub ?? undefined, icon: r.icon, disabled: r.disabled || disabled })),
    ...ed.cands.map((x) => ({ id: x.id, label: x.label, icon: 'plus' as const, disabled }))];
  return <MfEditor>
    <MfPicked items={ed.picked} removeLabel={removeLabel} disabled={disabled} onRemove={(id) => onRemove(field, id)} />
    {ed.full ? null : <>
      <MfSearch value={ed.query} placeholder={ed.placeholder} label={ed.label} focus={focus} disabled={disabled} onChangeText={onQuery} onFocus={() => onFocus(true)} onBlur={() => onFocus(false)} testID={`ns-profile-edit-match-search-${field}`} />
      <MfResults label={ed.label} cap={ed.cap} rows={rows} onPick={(id) => onPick(field, id)} {...(ed.browse ? { browse: [{ icon: 'grid' as const, label: ed.browse.label, n: ed.browse.n, onPress: onBrowse }] } : {})} />
    </>}
    {ed.derived ? <ObText size={12} line={18} tone="ink2">{ed.derived}</ObText> : null}
  </MfEditor>;
}

function localToday(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** 資料編集独有、设计稿未画的两项（拠点 / 生年月日），照旧保留：各一张卡，控件用本页同款输入框。 */
function SpMoreCards({ draft, patch, disabled }: { draft: ProfileEditDraft; patch: (fields: Partial<ProfileEditDraft>) => void; disabled: boolean }) {
  const { t, language } = useOrbitLocale();
  const { timeZone } = useOrbitTimeZone();
  const [birthOpen, setBirthOpen] = useState(false);
  const today = localToday();
  const birthDate = isValidProfileBirthDate(draft.birthDate, today) ? draft.birthDate : null;
  const birthLabel = birthDate ? new Intl.DateTimeFormat(language, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${birthDate}T12:00:00Z`)) : t('onboarding.birthDatePlaceholder');
  return <>
    <SettingsCard title={t('me.location')}>
      <SpInput testID="ns-profile-edit-homeMarket" label={t('me.location')} value={draft.homeMarket} onChange={(v) => patch({ homeMarket: v })} />
    </SettingsCard>
    <SettingsCard title={t('onboarding.birthDate')} right={birthDate ? <SettingsButton label={t('onboarding.birthDateClear')} onPress={() => patch({ birthDate: null })} disabled={disabled} testID="ns-profile-edit-birth-clear" /> : undefined}>
      <SpField label={t('onboarding.birthDateHelp')}>
        <SettingsButton label={birthLabel} icon="calendar" small={false} onPress={() => setBirthOpen(true)} disabled={disabled} testID="ns-profile-edit-birth" />
      </SpField>
    </SettingsCard>
    {birthOpen ? <PersonalScheduleDateTimePicker kind="date" value={birthDate ?? ''} zone={timeZone} disabled={false} yearJump max={today} title={t('onboarding.birthDate')}
      initialMonth={`${Number(today.slice(0, 4)) - 30}-01`} onCancel={() => setBirthOpen(false)} onConfirm={(value) => { setBirthOpen(false); patch({ birthDate: value }); }} /> : null}
  </>;
}

export function NsProfileEditScreen() {
  const state = useAccountEditor();
  const router = useRouter(), toast = useToast(), auth = useOrbitAuthSession();
  const { t, language } = useOrbitLocale();
  const cp = spCopy(language);
  const chosen = useNsSelfAvatar();
  const params = useLocalSearchParams<{ focus?: string | string[] }>();
  const rawFocus = Array.isArray(params.focus) ? params.focus[0] : params.focus;
  const focus = EDIT_FIELDS.includes(rawFocus as NsProfileEditField) ? rawFocus as NsProfileEditField : null;
  const [discarding, setDiscarding] = useState(false);
  const toProfile = accountDestination('/profile', state.path);
  const leave = () => leaveTo(router, toProfile);
  const session = state.session;
  if (!session) {
    const loading = state.resource.kind === 'loading';
    return <SpReadState language={language} title={cp.editTitle} backLabel={cp.profile} onBack={leave} failed={!loading} offline={state.offline} onRetry={state.refresh} />;
  }
  const d = session.draft;
  const draft = editDraft(d);
  const dirty = session.dirtyFields.length > 0;
  const patch = (fields: Partial<NsProfileEditDraft>) => {
    const { handles, ...rest } = fields;
    state.patch({ ...rest, offering: rest.offering ? [...rest.offering] : d.offering, seeking: rest.seeking ? [...rest.seeking] : d.seeking,
      ...(handles ? { handles: { ...d.handles, ...handles } } : {}) } as Partial<ProfileEditDraft>);
  };
  const used = profileVisibleLength(d.bio), limit = profileBioLimit(d.bio);
  const contact = Object.fromEntries(state.contactErrors.map((key) => [key, t(key === 'email' ? 'onboarding.v3.badEmail' : 'onboarding.v3.badPhone')]));
  const name = d.displayName.trim() || state.baseProfile?.displayName || '';
  return <NsProfileEditView language={language} draft={draft} vm={{ initial: initialOf(name), seed: null, choice: nsSelfAvatarShown(chosen, auth.actorId, name) }}
    patch={patch} onTags={(field) => router.push(accountDestination(`/profile/tags?kind=${field}`, state.path) as Href)}
    // 有改动时 ‹ / キャンセル 才问「変更を破棄しますか？」；没改动直接回去。
    onCancel={() => { if (dirty) setDiscarding(true); else leave(); }}
    onSave={() => void state.save().then((saved) => { if (saved) { toast.success(t('me.saved')); router.replace(toProfile as Href); } })}
    canSave={state.canSave} busy={state.saving}
    errors={{ name: !d.displayName.trim(), saveFailed: state.feedback ?? (state.offline ? cp.offline : null), contact,
      ...(used > limit ? { bioOver: used - limit } : {}), ...(session.status === 'conflict' ? { onReload: state.reload } : {}) }}
    discarding={discarding} onKeepEditing={() => setDiscarding(false)} onDiscard={() => { setDiscarding(false); state.reload(); leave(); }}
    bioCount={{ used, limit }} focus={focus}
    extra={<>
      <SpMatchCard draft={d.match ?? EMPTY_MATCH} onChange={(match) => state.patch({ match })} sourceText={[d.organization, d.role].filter(Boolean).join(' ')} disabled={state.saving} />
      <SpMoreCards draft={d} patch={state.patch} disabled={state.saving} />
    </>} />;
}
