// G2 · 画板 46 プロフィールを編集 / 47 出错 / 48 変更を破棄しますか？。数值 = overlays-settings-mobile #46–48（.mw-pvc 预览 / .mw-form .fld /
// .inp(.focus/.err/.ph/.tg) / .tarea / .mw-sw / .mw-actbar / SHEET）。读写与校验沿用 useAccountEditor（View 只画）。
import { useState, type ReactNode } from 'react';
import { Pressable, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { Icon, type IconSize } from '../../../components/ui/Icon';
import type { OrbitLanguage } from '../../../api/contract/language';
import { NsButton, NsButtonRow } from '../../controls';
import { NsHuman, nsAvatarPick } from '../../human';
import { useNsFontsReady } from '../../NsText';
import { SettingsButton, SettingsCard, SettingsFrame, SettingsNotice, SettingsSheet, SettingsSwitch, SettingsText, useSettingsStyles } from '../../settings-components';
import { nsFont } from '../../tokens';
import { SpPreview, profileCompletion, type NsProfileVM } from './NsProfileView';
import { spCopy, spText, type SettingsProfileCopy } from './ns-settings-profile-model';

const RED = { light: '#D1303B', dark: '#FF7A80' } as const;

export interface NsProfileEditDraft {
  displayName: string; organization: string; role: string; offering: readonly string[]; seeking: readonly string[]; bio: string;
  handles: { lineId: string; wechatId: string; email: string; phone: string };
  publicFields: { companyRole: boolean; offeringSeeking: boolean; intro: boolean };
}
export type NsProfileEditField = 'displayName' | 'organization' | 'role' | 'offering' | 'seeking' | 'bio' | 'lineId' | 'wechatId' | 'email' | 'phone';

/** .fld：12/20 灰标签（必填 * / 右侧计数）+ 6 + 控件 + 错误一句。 */
export function SpField({ label, required = false, count, countBad = false, error, children }: { label: string; required?: boolean; count?: string; countBad?: boolean; error?: string | undefined; children: ReactNode }) {
  const { dark } = useSettingsStyles();
  const red = dark ? RED.dark : RED.light;
  return <View style={{ gap: 6 }}>
    <View style={{ height: 20, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <SettingsText small line={20} tone="ink2">{label}</SettingsText>
      {required ? <SettingsText small line={20} style={{ color: red }}>*</SettingsText> : null}
      <View style={{ flex: 1 }} />
      {count ? <SettingsText small line={20} strong={countBad} tone="ink2" style={countBad ? { color: red } : undefined}>{count}</SettingsText> : null}
    </View>
    {children}
    {error ? <SettingsText small line={20} style={{ color: red }}>{error}</SettingsText> : null}
  </View>;
}

/** .inp：44 高 井色（focus = 卡面色 + 主色 1.5 内圈；err = 红 1.5 内圈）；空时用 NsText 叠占位（原生占位只能一种字体）。 */
export function SpInput({ label, value, onChange, placeholder = '', error = false, forceFocus = false, keyboardType, maxLength, multiline = false, testID, autoFocus = false }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; error?: boolean; forceFocus?: boolean; keyboardType?: KeyboardTypeOptions; maxLength?: number; multiline?: boolean; testID?: string; autoFocus?: boolean;
}) {
  const { c, dark } = useSettingsStyles();
  const [focused, setFocused] = useState(false);
  const on = forceFocus || focused;
  // 未聚焦时用 NsText 画值（逐字回退 Inter / Noto，与设计稿同字面）；TextInput 只剩光标与输入，聚焦后再显示自身文字。
  const mirror = !focused && Boolean(value);
  const ring = error ? `inset 0 0 0 1.5px ${dark ? RED.dark : RED.light}` : on ? `inset 0 0 0 1.5px ${c.acc}` : undefined;
  const box = { borderRadius: 12, backgroundColor: on && !error ? c.card : c.well, ...(ring ? { boxShadow: ring } : {}) };
  if (multiline) return <View style={[box, { minHeight: 96, paddingVertical: 12, paddingHorizontal: 14 }]}>
    {!value || mirror ? <View pointerEvents="none" style={{ position: 'absolute', left: 14, right: 14, top: 12 }}><SettingsText line={22} tone={mirror ? 'ink' : 'ink2'}>{mirror ? value : placeholder}</SettingsText></View> : null}
    <TextInput testID={testID} accessibilityLabel={label} value={value} onChangeText={onChange} multiline autoFocus={autoFocus} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={{ color: mirror ? 'transparent' : c.ink, fontFamily: nsFont.regular, fontSize: 14, lineHeight: 22, padding: 0, minHeight: 66, textAlignVertical: 'top' }} />
  </View>;
  return <View style={[box, { height: 44, justifyContent: 'center' }]}>
    {!value || mirror ? <View pointerEvents="none" style={{ position: 'absolute', left: 14, right: 14 }}><SettingsText tone={mirror ? 'ink' : 'ink2'} numberOfLines={1}>{mirror ? value : placeholder}</SettingsText></View> : null}
    <TextInput testID={testID} accessibilityLabel={label} value={value} onChangeText={onChange} autoFocus={autoFocus} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      autoCapitalize="none" autoCorrect={false} {...(keyboardType ? { keyboardType } : {})} {...(maxLength ? { maxLength } : {})}
      style={{ height: 44, paddingHorizontal: 14, paddingVertical: 0, color: mirror ? 'transparent' : c.ink, fontFamily: nsFont.regular, fontSize: 14, transform: [{ translateY: -4 / 3 }] }} />
  </View>;
}

/** .inp.tg：已选小签（带 ×）+ 浅灰「追加」入口（点开现有标签编辑页）。 */
function SpTagInput({ values, placeholder, onRemove, onAdd, testID }: { values: readonly string[]; placeholder: string; onRemove: (v: string) => void; onAdd: () => void; testID?: string }) {
  const { c } = useSettingsStyles();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={placeholder} onPress={onAdd} style={{ minHeight: 40, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 12, backgroundColor: c.well, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
    {values.map((v) => <Pressable key={v} accessibilityRole="button" accessibilityLabel={`${v} ×`} onPress={() => onRemove(v)} style={{ height: 24, paddingHorizontal: 10, borderRadius: 6, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.chipBg, boxShadow: `inset 0 0 0 1px ${c.chipRing}` }}>
      <SettingsText small numberOfLines={1}>{v}</SettingsText><Icon name="x" size={12 as IconSize} color={c.ink2} />
    </Pressable>)}
    <SettingsText small line={20} style={{ color: c.ink3, paddingVertical: 2 }}>{placeholder}</SettingsText>
  </Pressable>;
}

export interface NsProfileEditErrors { name?: boolean; bioOver?: number; saveFailed?: string | null; contact?: Partial<Record<'email' | 'phone', string>>; /** 409：别处先改了 → 横幅上「再試行」= 重读。 */ onReload?: () => void }

export function NsProfileEditView({ language, draft, vm, patch, onTags, onCancel, onSave, canSave, busy = false, errors = {}, discarding = false, onKeepEditing, onDiscard, bioCount, focus, designFocus, y = 0, extra }: {
  language: OrbitLanguage; draft: NsProfileEditDraft; vm: Pick<NsProfileVM, 'initial' | 'seed' | 'choice'>;
  patch: (fields: Partial<NsProfileEditDraft>) => void; onTags: (field: 'offering' | 'seeking') => void;
  onCancel: () => void; onSave: () => void; canSave: boolean; busy?: boolean; errors?: NsProfileEditErrors;
  discarding?: boolean; onKeepEditing: () => void; onDiscard: () => void;
  /** 自己紹介 计数「56 / 80」（可见字数 / 上限，同 profile-bio）。 */
  bioCount: { used: number; limit: number };
  /** 从完成度 / 資料行「＋ 追加」进来 = 聚焦该栏。 */
  focus?: NsProfileEditField | null;
  /** showcase：画板 46 的名前栏画成聚焦态。 */
  designFocus?: boolean;
  y?: number; extra?: ReactNode;
}) {
  const cp = spCopy(language), { c, dark } = useSettingsStyles();
  const fontsReady = useNsFontsReady();
  const pvm: NsProfileVM = { ...vm, name: draft.displayName.trim(), organization: draft.organization.trim(), role: draft.role.trim(), offering: draft.offering, seeking: draft.seeking, bio: draft.bio,
    contacts: draft.handles, sources: {}, suggestions: [], suggestionCount: 0, visibility: draft.publicFields, attending: [], hosted: [], hostedSummary: null };
  const { left } = profileCompletion(pvm);
  const over = bioCount.used > bioCount.limit;
  const unnamed = !draft.displayName.trim();
  const sw = (key: keyof NsProfileEditDraft['publicFields'], label: string) => <View key={key} style={{ height: 52, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
    <SettingsText style={{ flex: 1 }}>{label}</SettingsText>
    <SettingsSwitch large label={label} on={draft.publicFields[key]} onChange={(on) => patch({ publicFields: { ...draft.publicFields, [key]: on } })} />
  </View>;
  const contact = (key: keyof NsProfileEditDraft['handles'], label: string, placeholder: string, keyboardType?: KeyboardTypeOptions) => <SpField key={key} label={label} error={key === 'email' || key === 'phone' ? errors.contact?.[key] : undefined}>
    <SpInput testID={`ns-profile-edit-${key}`} label={label} value={draft.handles[key]} placeholder={placeholder} error={Boolean(key === 'email' || key === 'phone' ? errors.contact?.[key] : false)} autoFocus={focus === key}
      onChange={(v) => patch({ handles: { ...draft.handles, [key]: v } })} {...(keyboardType ? { keyboardType } : {})} />
  </SpField>;
  return <>
    <SettingsFrame title={cp.editTitle} backLabel={cp.profile} onBack={onCancel} y={y} testID="ns-profile-edit">
      <SettingsCard style={{ gap: 10 }}>
        <View style={{ height: 28, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <SettingsText small line={20} tone="ink2" style={{ flex: 1 }}>{cp.preview}</SettingsText>
          <SettingsText small line={20} tone="ink2">{cp.liveHint}</SettingsText>
        </View>
        <SpPreview vm={pvm} cp={cp} unnamed={unnamed} />
      </SettingsCard>
      {errors.saveFailed ? <SettingsNotice text={errors.saveFailed} {...(errors.onReload ? { action: <SettingsButton label={cp.retry} onPress={errors.onReload} testID="ns-profile-edit-reload" /> } : {})} /> : null}
      <SettingsCard title={cp.name}>
        <SpField label={cp.name} required error={errors.name ? cp.nameRequired : undefined}>
          <SpInput testID="ns-profile-edit-displayName" label={cp.name} value={draft.displayName} onChange={(v) => patch({ displayName: v })} error={Boolean(errors.name)} forceFocus={Boolean(designFocus)} autoFocus={focus === 'displayName'} maxLength={80} />
        </SpField>
      </SettingsCard>
      <SettingsCard title={cp.companyRole} right={<SettingsText small line={20} style={{ transform: [{ translateY: 2 / 3 }] }}>{cp.willBePublic}</SettingsText>}>
        <View style={{ gap: 14 }}>
          <SpField label={cp.company}><SpInput testID="ns-profile-edit-organization" label={cp.company} value={draft.organization} onChange={(v) => patch({ organization: v })} autoFocus={focus === 'organization'} /></SpField>
          <SpField label={cp.role}><SpInput testID="ns-profile-edit-role" label={cp.role} value={draft.role} onChange={(v) => patch({ role: v })} autoFocus={focus === 'role'} /></SpField>
        </View>
      </SettingsCard>
      <SettingsCard title={cp.offerSeek} right={<SettingsText small line={20} style={{ transform: [{ translateY: 2 / 3 }] }}>{cp.upTo5}</SettingsText>}>
        <View style={{ gap: 14 }}>
          <SpField label={cp.offerShort} count={`${draft.offering.length} / 5`}><SpTagInput testID="ns-profile-edit-offering" values={draft.offering} placeholder={cp.add} onRemove={(v) => patch({ offering: draft.offering.filter((x) => x !== v) })} onAdd={() => onTags('offering')} /></SpField>
          <SpField label={cp.seek} count={`${draft.seeking.length} / 5`}><SpTagInput testID="ns-profile-edit-seeking" values={draft.seeking} placeholder={draft.seeking.length ? cp.add : `＋ ${cp.seekExample}`} onRemove={(v) => patch({ seeking: draft.seeking.filter((x) => x !== v) })} onAdd={() => onTags('seeking')} /></SpField>
        </View>
      </SettingsCard>
      <SettingsCard title={cp.bio} right={<SettingsText small line={20} style={{ transform: [{ translateY: 2 / 3 }] }}>{spText(cp.charsLimit, { n: bioCount.limit })}</SettingsText>}>
        <SpField label={cp.body} count={`${bioCount.used} / ${bioCount.limit}`} countBad={over} error={over ? spText(cp.bioOverBy, { n: bioCount.used - bioCount.limit }) : undefined}>
          <SpInput testID="ns-profile-edit-bio" label={cp.bio} value={draft.bio} onChange={(v) => patch({ bio: v })} multiline error={over} autoFocus={focus === 'bio'} />
        </SpField>
      </SettingsCard>
      <SettingsCard title={cp.contacts}>
        <View style={{ gap: 14 }}>
          {contact('lineId', 'LINE', cp.linePh)}{contact('wechatId', 'WeChat', cp.wechatPh)}{contact('email', cp.email, cp.emailPh, 'email-address')}{contact('phone', cp.phone, cp.phonePh, 'phone-pad')}
        </View>
      </SettingsCard>
      {extra}
      <SettingsCard title={cp.visibleFields}>
        {sw('companyRole', cp.companyRole)}{sw('offeringSeeking', cp.offerSeek)}{sw('intro', cp.bio)}
      </SettingsCard>
      <View style={{ height: 92 }} />
    </SettingsFrame>
    {fontsReady ? <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 10, paddingHorizontal: 14, paddingBottom: 26, gap: 8, backgroundColor: c.card, boxShadow: `0 -1px 0 0 ${dark ? 'rgba(255, 255, 255, 0.08)' : c.line}` }}>
      <View style={{ height: 18, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="flag" size={13 as IconSize} color={c.ink2} />
        <SettingsText small line={18} tone="ink2">{left === 0 ? cp.allDone : left === 1 ? cp.oneLeft : spText(cp.nLeftShort, { n: left })}</SettingsText>
      </View>
      {/* NsButtonRow 自带面板脚的 marginTop 16；操作栏里是 gap 8。 */}
      <View style={{ marginTop: -16 }}><NsButtonRow>
        <NsButton testID="ns-profile-edit-cancel" label={cp.cancel} onPress={onCancel} disabled={busy} />
        <NsButton testID="ns-profile-edit-save" label={cp.save} primary onPress={onSave} disabled={!canSave || busy} />
      </NsButtonRow></View>
    </View> : null}
    <SettingsSheet visible={discarding} title={cp.discardTitle} onClose={onKeepEditing} closeLabel={cp.keepEditing}
      footer={<><NsButton testID="ns-profile-edit-keep" label={cp.keepEditing} onPress={onKeepEditing} /><NsButton testID="ns-profile-edit-discard" label={cp.discard} primary onPress={onDiscard} /></>}>
      <DiscardObject vm={vm} name={draft.displayName.trim() || cp.unset} cp={cp} />
      <SettingsText>{cp.discardBody}</SettingsText>
    </SettingsSheet>
  </>;
}

function DiscardObject({ vm, name, cp }: { vm: Pick<NsProfileVM, 'initial' | 'seed' | 'choice'>; name: string; cp: SettingsProfileCopy }) {
  const { c } = useSettingsStyles();
  const [i, b] = nsAvatarPick(vm.initial, vm.seed ?? undefined, true, vm.choice);
  return <View style={{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: c.well, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
    <View style={{ width: 36, height: 36, borderRadius: 18, overflow: 'hidden' }}><NsHuman i={i} b={b} size={36} /></View>
    <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
      <SettingsText strong numberOfLines={1}>{name}</SettingsText>
      <SettingsText small line={16} tone="ink2" numberOfLines={1}>{cp.edit}</SettingsText>
    </View>
  </View>;
}
