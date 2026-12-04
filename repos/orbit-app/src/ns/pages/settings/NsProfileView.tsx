// G2 · 画板 44 プロフィール · 使用中 / 45 新用户（空）。数值 = overlays-settings-mobile #44/#45（.bnr / .mw-sec / .mw-paper / .mw-band.sp2 /
// .mw-kv.st / .mw-pvc / .mw-sw / .mw-row）。数据口径同 Web NsProfileScreen（来源只用 fieldSources，没有就不画；候补不调付费 AI）。
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from '../../../components/ui/svg';
import { Icon, type IconName, type IconSize } from '../../../components/ui/Icon';
import type { OrbitLanguage } from '../../../api/contract/language';
import { NsCard } from '../../components';
import { NsHuman, nsAvatarPick, type NsAvatarChoice } from '../../human';
import { SettingsButton, SettingsCard, SettingsFrame, SettingsNotice, SettingsStatus, SettingsText, useSettingsStyles } from '../../settings-components';
import { spCopy, spText, type SettingsProfileCopy } from './ns-settings-profile-model';

export type ProfileSource = 'self' | 'card' | 'ai' | null;
export interface NsProfileEvent { key: string; title: string; sub: string; status: string; icon: 'ticket' | 'brief'; onPress: () => void }
export interface NsProfileVM {
  name: string; initial: string; seed?: string | null | undefined; choice?: NsAvatarChoice | null | undefined;
  organization: string; role: string; offering: readonly string[]; seeking: readonly string[]; bio: string;
  contacts: { lineId: string; wechatId: string; email: string; phone: string };
  sources: Partial<Record<'name' | 'organization' | 'role' | 'offering' | 'seeking' | 'bio' | 'lineId' | 'wechatId' | 'email' | 'phone', ProfileSource>>;
  /** 「求めていること」候补（AI 候補，+ 前缀小签）；真实页不调付费 AI → 空。 */
  suggestions: readonly string[];
  /** 更新の提案 件数（0 = 不出横幅）+ 提案来源一句。 */
  suggestionCount: number; suggestionFrom?: string | undefined;
  visibility: { companyRole: boolean; offeringSeeking: boolean; intro: boolean };
  attending: readonly NsProfileEvent[]; hosted: readonly NsProfileEvent[]; hostedSummary: string | null;
}

/** 完成度：会社・役職 / 力になれること / 求めていること / 自己紹介，每项 20%，名字算 20%（同 Web nsProfileLiveVM）。 */
export function profileCompletion(vm: Pick<NsProfileVM, 'organization' | 'role' | 'offering' | 'seeking' | 'bio'>) {
  const complete = [Boolean(vm.organization && vm.role), vm.offering.length > 0, vm.seeking.length > 0, Boolean(vm.bio.trim())];
  const left = complete.filter((d) => !d).length;
  return { complete, left, score: 20 + 20 * (4 - left) };
}

const SRC_ICON: Record<'self' | 'card' | 'ai', IconName | 'card'> = { self: 'user', card: 'card', ai: 'sparkle' };

function CardIcon({ size, color }: { size: number; color: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><Rect x={3} y={5.5} width={18} height={13} rx={2.5} /><Circle cx={8.5} cy={11} r={2} /><Path d="M5.8 15.5c.5-1.4 1.5-2 2.7-2s2.2.6 2.7 2M14 10h4.5M14 13.5h3" /></Svg>;
}
function MsgIcon({ size, color }: { size: number; color: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><Path d="M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-4 3.5v-3.5h0a1.5 1.5 0 0 1-1.5-1.5Z" /></Svg>;
}

/** .btn3.xs 里的「＋ 追加」：14 灰图标 + 12/600（值格里的小按钮）。 */
export function SpAdd({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const { s, c } = useSettingsStyles();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={[s.button, { alignSelf: 'flex-start' }]}>
    <View style={{ marginRight: 4 }}><Icon name="plus" size={14 as IconSize} color={c.ink2} /></View><SettingsText small strong>{label}</SettingsText>
  </Pressable>;
}
/** .mw-chip.s：24 高白底细边小签（可带 ＋ 图标）。 */
export function SpChip({ label, plus = false, onPress }: { label: string; plus?: boolean; onPress?: () => void }) {
  const { c } = useSettingsStyles();
  return <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} style={{ height: 24, paddingHorizontal: 10, borderRadius: 6, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.chipBg, boxShadow: `inset 0 0 0 1px ${c.chipRing}` }}>
    {plus ? <View style={{ marginRight: 4 }}><Icon name="plus" size={12 as IconSize} color={c.ink2} /></View> : null}<SettingsText small numberOfLines={1}>{label}</SettingsText>
  </Pressable>;
}
const Wrap = ({ children, gap = 6 }: { children: ReactNode; gap?: number }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap }}>{children}</View>;

/** .mw-kv.st：标签 14/600 + 右（来源 / 按钮 / 空）同一基线行；下一行值。 */
export function SpField({ label, right, source, cp, children }: { label: string; right?: ReactNode; source?: ProfileSource | undefined; cp: SettingsProfileCopy; children: ReactNode }) {
  const { c } = useSettingsStyles();
  const src = source ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 20 }}>
    {source === 'card' ? <CardIcon size={12} color={c.ink2} /> : <Icon name={SRC_ICON[source] as IconName} size={12 as IconSize} color={c.ink2} />}
    <SettingsText small line={20} tone="ink2">{source === 'self' ? cp.srcSelf : source === 'card' ? cp.srcCard : cp.srcAi}</SettingsText></View> : null;
  const head = right ?? src;
  const track = right ? 24 : src ? 21 : 20;
  return <View style={{ paddingVertical: 7, gap: 2 }}>
    <View style={{ height: track, flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
      <SettingsText strong numberOfLines={1} style={{ flex: 1, minWidth: 0, marginTop: right ? 3 : src ? 1 : 0 }}>{label}</SettingsText>
      {head}
    </View>
    {children}
  </View>;
}
const Val = ({ text }: { text: string }) => <SettingsText small line={18}>{text}</SettingsText>;

/** .mw-paper > .pc：名刺（实物色，深色也不变）；空的写浅灰「未入力」。 */
function SpMeishi({ vm, cp }: { vm: NsProfileVM; cp: SettingsProfileCopy }) {
  const { c } = useSettingsStyles();
  const line = vm.offering.slice(0, 2).join(' · ');
  const none = (t: string) => <SettingsText small line={20} style={{ color: '#636677', paddingVertical: 2 }}>{t}</SettingsText>;
  const contacts = [vm.contacts.email ? { icon: 'mail' as const, text: vm.contacts.email } : null, vm.contacts.lineId ? { icon: 'msg' as const, text: `LINE ${vm.contacts.lineId}` } : null].filter(Boolean) as { icon: 'mail' | 'msg'; text: string }[];
  return <View style={{ paddingRight: 6, paddingBottom: 10 }}>
    <View style={{ position: 'absolute', left: 10, top: 8, right: 0, bottom: 0, borderRadius: 6, backgroundColor: '#F1EFF3', boxShadow: '0 1px 2px 0 rgba(30, 20, 50, 0.12)', transform: [{ rotate: '1.6deg' }] }} />
    <View style={{ height: 215, borderRadius: 6, backgroundColor: '#FDFDFC', paddingTop: 14, paddingHorizontal: 16, paddingBottom: 12, boxShadow: '0 1px 2px 0 rgba(30, 20, 50, 0.10), 0 10px 22px -12px rgba(30, 20, 50, 0.38)' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 20 }}>
        <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: c.acc }} />
        {vm.organization ? <SettingsText small strong numberOfLines={1} style={{ color: '#1E1A24', flexShrink: 1 }}>{vm.organization}</SettingsText> : none(cp.companyMissing)}
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', top: 2 / 3 }}>
        {vm.role ? <SettingsText small line={20} numberOfLines={1} style={{ color: '#67616F', alignSelf: 'stretch', textAlign: 'center' }}>{vm.role}</SettingsText> : null}
        <SettingsText strong numberOfLines={1} style={{ alignSelf: 'stretch', textAlign: 'center', color: '#1E1A24', fontSize: 26, lineHeight: 32, letterSpacing: 3.64, paddingLeft: 3.64 }}>{vm.name}</SettingsText>
        {line ? <SettingsText small line={20} numberOfLines={1} style={{ color: '#67616F', letterSpacing: 0.48, alignSelf: 'stretch', textAlign: 'center' }}>{line}</SettingsText> : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2 }}>
        {contacts.length ? contacts.map((ct) => <View key={ct.text} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 20 }}>
          {ct.icon === 'msg' ? <MsgIcon size={11} color="#9C95A4" /> : <Icon name="mail" size={11 as IconSize} color="#9C95A4" />}
          <SettingsText small line={20} numberOfLines={1} style={{ color: '#3A3640' }}>{ct.text}</SettingsText></View>) : none(cp.contactsMissing)}
      </View>
    </View>
  </View>;
}

/** .mw-ring（56，环宽 5.5 = mask 22.5→28）+ 中间 12/600 数字。 */
function SpRing({ percent }: { percent: number }) {
  const { c } = useSettingsStyles();
  const r = 25.25, len = 2 * Math.PI * r;
  return <View style={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' }}>
    <Svg width={56} height={56} style={StyleSheet.absoluteFill}>
      <Circle cx={28} cy={28} r={r} stroke={c.well} strokeWidth={5.5} fill="none" />
      {percent > 0 ? <Circle cx={28} cy={28} r={r} stroke={c.acc} strokeWidth={5.5} fill="none" strokeDasharray={`${(len * percent) / 100} ${len}`} transform="rotate(-90 28 28)" /> : null}
    </Svg>
    <SettingsText small strong line={15}>{`${percent}%`}</SettingsText>
  </View>;
}

/** .mw-chk.i：14 圆勾 + 12/18。 */
function SpChecks({ items }: { items: readonly { label: string; ok: boolean }[] }) {
  const { c, dark } = useSettingsStyles();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 }}>
    {items.map((it) => <View key={it.label} accessibilityState={{ checked: it.ok }} style={{ height: 20, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View style={{ width: 14, height: 14, borderRadius: 7, alignItems: 'center', justifyContent: 'center', ...(it.ok ? { backgroundColor: c.acc } : { boxShadow: `inset 0 0 0 1.5px ${c.ink4}` }) }}>
        {it.ok ? <Icon name="check" size={9 as IconSize} strokeWidth={3} color={dark ? '#000000' : '#FFFFFF'} /> : null}
      </View>
      <SettingsText small line={18} tone={it.ok ? 'ink' : 'ink2'}>{it.label}</SettingsText>
    </View>)}
  </View>;
}

/** .mw-pvc：别人看到的参加者卡（36 人像 + 名字 + 公司 · 职位 · 力になれること · 自己紹介锁行）。 */
export function SpPreview({ vm, cp, unnamed = false }: { vm: NsProfileVM; cp: SettingsProfileCopy; unnamed?: boolean }) {
  const { c, dark } = useSettingsStyles();
  const [i, b] = nsAvatarPick(unnamed ? '·' : vm.initial, vm.seed ?? undefined, false, vm.choice);
  const companyRole = [vm.organization, vm.role].filter(Boolean).join(' · ');
  return <View style={{ padding: 12, gap: 8, borderRadius: 12, backgroundColor: dark ? '#2A2A2F' : c.card, boxShadow: dark ? undefined : `inset 0 0 0 1px ${c.line2}` }}>
    <View style={{ height: 36, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ width: 36, height: 36, borderRadius: 18 }}>
        <View style={[StyleSheet.absoluteFill, { borderRadius: 18, boxShadow: `inset 0 0 0 1px ${c.chipRing}` }]} />
        {unnamed ? null : <NsHuman i={i} b={b} size={36} />}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        {/* 名前が空 = 空の円 + 12/16 灰色「未設定」（.none：上下 2 内边距，占 20 高）。 */}
        {unnamed ? <SettingsText strong small line={16} tone="ink2" numberOfLines={1} style={{ paddingVertical: 2 }}>{cp.unset}</SettingsText>
          : <SettingsText strong numberOfLines={1}>{vm.name}</SettingsText>}
        <SettingsText small line={16} tone="ink2" numberOfLines={1}>{companyRole || cp.hiddenParen}</SettingsText>
      </View>
    </View>
    {vm.offering.length ? <Wrap gap={4}>{vm.offering.map((v) => <SpChip key={v} label={v} />)}</Wrap> : null}
    <View style={{ height: 28, paddingHorizontal: 10, borderRadius: 8, backgroundColor: c.well, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Icon name="lock" size={12 as IconSize} color={c.ink3} /><SettingsText small line={20} style={{ color: c.ink3 }} numberOfLines={1}>{cp.bioHidden}</SettingsText>
    </View>
  </View>;
}

function SpEventRow({ ev }: { ev: NsProfileEvent }) {
  const { c } = useSettingsStyles();
  return <Pressable accessibilityRole="button" accessibilityLabel={`${ev.title} ${ev.status}`} onPress={ev.onPress} style={{ height: 60, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
    <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: c.well, alignItems: 'center', justifyContent: 'center' }}><Icon name={ev.icon} size={15 as IconSize} color={c.ink2} /></View>
    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
      <SettingsText strong numberOfLines={1}>{ev.title}</SettingsText>
      <SettingsText small line={20} tone="ink2" numberOfLines={1}>{ev.sub}</SettingsText>
    </View>
    <SettingsStatus label={ev.status} tone="acc" />
  </Pressable>;
}
function SeeAll({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useSettingsStyles();
  return <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} hitSlop={6} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
    <SettingsText small line={20} tone="ink2">{label}</SettingsText><Icon name="right" size={12 as IconSize} color={c.ink2} />
  </Pressable>;
}

export interface NsProfileActions {
  onBack: () => void; onEdit: (focus?: string) => void; onAvatar: () => void; onSuggestions: () => void;
  onAttendingAll: () => void; onHostedAll: () => void; onInvite: () => void; onSuggestion?: (value: string) => void;
}

export function NsProfileView({ language, vm, actions, y = 0, extra, notice }: { language: OrbitLanguage; vm: NsProfileVM; actions: NsProfileActions; y?: number; extra?: ReactNode; /** 真实页：离线 / 引导未完成 等提示，放在最上面。 */ notice?: ReactNode }) {
  const cp = spCopy(language), { c } = useSettingsStyles();
  const { complete, left, score } = profileCompletion(vm);
  const [ai, ab] = nsAvatarPick(vm.initial, vm.seed ?? undefined, true, vm.choice);
  const add = (focus: string, label = cp.add) => <SpAdd label={label} onPress={() => actions.onEdit(focus)} testID={`ns-profile-add-${focus}`} />;
  const companyRole = Boolean(vm.organization || vm.role);
  const vis: [string, boolean, string][] = [
    [cp.name, true, cp.public],
    [cp.companyRole, companyRole && vm.visibility.companyRole, !companyRole ? cp.unsetShort : vm.visibility.companyRole ? cp.public : cp.hidden],
    [cp.offerSeek, vm.offering.length > 0 && vm.visibility.offeringSeeking, !vm.offering.length ? cp.unsetShort : vm.visibility.offeringSeeking ? cp.public : cp.hidden],
    [cp.bio, Boolean(vm.bio) && vm.visibility.intro, !vm.bio ? cp.unsetShort : vm.visibility.intro ? cp.public : cp.hidden],
    [cp.contacts, false, vm.contacts.email || vm.contacts.lineId || vm.contacts.wechatId || vm.contacts.phone ? cp.exchangeOnly : cp.unsetShort],
  ];
  return <SettingsFrame title={cp.profile} backLabel={cp.settings} onBack={actions.onBack} y={y} testID="ns-profile">
    {notice}
    {vm.suggestionCount > 0 ? <SettingsNotice icon="refresh" text={spText(vm.suggestionFrom ? cp.suggestionsFrom : cp.suggestions, { n: vm.suggestionCount, from: vm.suggestionFrom ?? '' })} action={<SettingsButton label={cp.review} onPress={actions.onSuggestions} testID="ns-profile-suggestions" />} /> : null}
    <View style={{ marginTop: 4, marginBottom: -4, marginHorizontal: 2, paddingHorizontal: 12, height: 24, flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
      <SettingsText strong style={{ marginTop: 3, flex: 1 }}>{cp.meishi}</SettingsText>
      <SettingsButton label={cp.edit} icon="pen" onPress={() => actions.onEdit()} testID="ns-profile-edit" />
    </View>
    <SpMeishi vm={vm} cp={cp} />
    <SettingsCard title={cp.completeness}>
      <View style={{ height: 70, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <SettingsText line={22}>{left === 0 ? cp.allDone : left === 1 ? cp.oneLeft : spText(cp.nLeft, { n: left })}</SettingsText>
          <SpChecks items={[cp.companyRole, cp.offer, cp.seek, cp.bio].map((label, i) => ({ label, ok: complete[i] ?? false }))} />
        </View>
        <SpRing percent={score} />
      </View>
      {left > 0 ? <View style={{ marginTop: 12, flexDirection: 'row', justifyContent: 'flex-end' }}>
        <SettingsButton label={complete[0] ? (complete[1] ? (complete[2] ? cp.addBio : cp.addSeek) : cp.addOffer) : cp.addCompany} icon="plus" onPress={() => actions.onEdit(complete[0] ? (complete[1] ? (complete[2] ? 'bio' : 'seeking') : 'offering') : 'organization')} testID="ns-profile-complete-add" />
      </View> : null}
    </SettingsCard>
    <SettingsCard title={cp.names}>
      <SpField cp={cp} label={cp.name} source={vm.sources.name}><Val text={vm.name} /></SpField>
      <SpField cp={cp} label={cp.avatar} right={<SettingsButton label={cp.change} icon="pen" onPress={actions.onAvatar} testID="ns-profile-avatar" />}>
        <View style={{ width: 24, height: 24, borderRadius: 12, overflow: 'hidden' }}><NsHuman i={ai} b={ab} size={24} /></View>
      </SpField>
      <SpField cp={cp} label={cp.company} source={vm.organization ? vm.sources.organization : null}>{vm.organization ? <Val text={vm.organization} /> : add('organization')}</SpField>
      <SpField cp={cp} label={cp.role} source={vm.role ? vm.sources.role : null}>{vm.role ? <Val text={vm.role} /> : add('role')}</SpField>
    </SettingsCard>
    <SettingsCard title={cp.offerSeek}>
      <SpField cp={cp} label={cp.offer} source={vm.offering.length ? vm.sources.offering : null}>
        {vm.offering.length ? <Wrap>{vm.offering.map((v) => <SpChip key={v} label={v} />)}</Wrap> : <Wrap>{add('offering', cp.offerExample)}{add('offering', cp.industryOffer)}</Wrap>}
      </SpField>
      <SpField cp={cp} label={cp.seek} source={vm.seeking.length ? vm.sources.seeking : vm.suggestions.length ? 'ai' : null}>
        {vm.seeking.length ? <Wrap>{vm.seeking.map((v) => <SpChip key={v} label={v} />)}</Wrap>
          : vm.suggestions.length ? <Wrap>{vm.suggestions.map((v) => <SpChip key={v} label={v} plus onPress={() => (actions.onSuggestion ?? (() => actions.onEdit('seeking')))(v)} />)}{add('seeking')}</Wrap>
          : <Wrap>{add('seeking', cp.seekExample)}{add('seeking', cp.industrySeek)}</Wrap>}
      </SpField>
    </SettingsCard>
    <SettingsCard title={cp.bio}>
      {vm.bio && !vm.visibility.intro ? <SettingsText small line={18} tone="ink2">{cp.bioOff}</SettingsText> : null}
      <SpField cp={cp} label={cp.body} source={vm.bio ? vm.sources.bio : null}>{vm.bio ? <Val text={vm.bio} /> : add('bio')}</SpField>
    </SettingsCard>
    <SettingsCard title={cp.contacts}>
      {([['LINE', 'lineId'], ['WeChat', 'wechatId'], [cp.email, 'email'], [cp.phone, 'phone']] as const).map(([label, key]) =>
        <SpField key={key} cp={cp} label={label} source={vm.contacts[key] ? vm.sources[key] : null}>{vm.contacts[key] ? <Val text={vm.contacts[key]} /> : add(key)}</SpField>)}
    </SettingsCard>
    <SettingsCard title={cp.preview} right={<SettingsText small line={20} style={{ transform: [{ translateY: 2 / 3 }] }}>{cp.othersSee}</SettingsText>}>
      <View style={{ height: 28, justifyContent: 'center' }}><SettingsText small line={20} tone="ink2">{cp.previewWhere}</SettingsText></View>
      <SpPreview vm={vm} cp={cp} />
      <SettingsText small strong line={18} tone="ink2" style={{ paddingTop: 10, paddingBottom: 2 }}>{cp.visibleFields}</SettingsText>
      {vis.map(([label, on, status]) => <View key={label} style={{ height: 52, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <SettingsText style={{ flex: 1 }}>{label}</SettingsText><SettingsStatus label={status} tone={on ? 'acc' : 'plain'} />
      </View>)}
    </SettingsCard>
    <ListCard title={cp.attending} right={vm.attending.length ? <SeeAll label={cp.all} onPress={actions.onAttendingAll} /> : null} list={vm.attending.length > 0}>
      {vm.attending.length ? vm.attending.map((ev) => <SpEventRow key={ev.key} ev={ev} />)
        : <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}><View style={{ marginTop: 2 }}><Icon name="calendar" size={13 as IconSize} color={c.ink2} /></View><SettingsText small line={18} tone="ink2">{cp.noEvents}</SettingsText></View>}
    </ListCard>
    {vm.hosted.length ? <ListCard title={cp.hosted} list right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{vm.hostedSummary ? <SettingsText small line={20}>{vm.hostedSummary}</SettingsText> : null}<SeeAll label={cp.all} onPress={actions.onHostedAll} /></View>}>
      {vm.hosted.map((ev) => <SpEventRow key={ev.key} ev={ev} />)}
    </ListCard> : null}
    <SettingsCard title={cp.invite} right={<SettingsButton label={cp.createCode} icon="plus" onPress={actions.onInvite} testID="ns-profile-invite" />}>
      <SettingsText small line={18} tone="ink2">{cp.inviteHint}</SettingsText>
    </SettingsCard>
    {extra}
  </SettingsFrame>;
}

/** .card.mw-list：卡头下 2（列表卡）/ 10（普通）。 */
function ListCard({ title, right, list, children }: { title: string; right: ReactNode; list: boolean; children: ReactNode }) {
  return <NsCard style={{ paddingVertical: 12, paddingHorizontal: 14 }}>
    <View style={{ height: 31, flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: list ? 2 : 10 }}>
      <SettingsText strong style={{ flex: 1, transform: [{ translateY: 2 / 3 }] }}>{title}</SettingsText><View style={{ transform: [{ translateX: -2 / 3 }, { translateY: 1 / 3 }] }}>{right}</View>
    </View>
    {children}
  </NsCard>;
}
