// G2 · 画板 43 設定 · 一覧（手机新增）：顶部自己一行；4 组各一张卡（不加组名）；プラン 右侧档位；最下 ログアウト。
// 数值 = overlays-settings-mobile #43（.mw-row 34|·|14 gap 10 pad 9；.mw-li 32|·|·|14 gap 12 pad 4；.mw-ic.sq 32 r10 well）。
import { Pressable, View } from 'react-native';
import Svg, { Path } from '../../../components/ui/svg';
import { Icon, type IconName, type IconSize } from '../../../components/ui/Icon';
import type { OrbitLanguage } from '../../../api/contract/language';
import { NsCard } from '../../components';
import { NsHuman, nsAvatarPick, type NsAvatarChoice } from '../../human';
import { SettingsFrame, SettingsNotice, SettingsText, useSettingsStyles } from '../../settings-components';
import { SETTINGS_INDEX_GROUPS, spCopy, type SettingsIndexIcon } from './ns-settings-profile-model';

/** 外部 AI アシスタント 的 msg 图标（共享 icons 没有；同 task-plan-components 的 PlanIcon msg 路径）。 */
export function SpIcon({ name, size = 15, color }: { name: SettingsIndexIcon | IconName | 'msg'; size?: number; color: string }) {
  if (name === 'msg') return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><Path d="M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-4 3.5v-3.5h0a1.5 1.5 0 0 1-1.5-1.5Z" /></Svg>;
  return <Icon name={name as IconName} size={size as IconSize} color={color} />;
}

/** .mw-li：32 方图标 · 标题 · 右侧小字 · ›（nr = 没有 ›）。 */
export function SettingsListRow({ icon, title, value, chevron = true, onPress, testID }: { icon: SettingsIndexIcon | IconName | 'msg'; title: string; value?: string | undefined; chevron?: boolean; onPress: () => void; testID?: string }) {
  const { c } = useSettingsStyles();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={value ? `${title} ${value}` : title} onPress={onPress} style={{ height: 48, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
    <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: c.well, alignItems: 'center', justifyContent: 'center' }}><SpIcon name={icon} color={c.ink2} /></View>
    <SettingsText numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>{title}</SettingsText>
    {value ? <SettingsText small line={20} tone="ink2">{value}</SettingsText> : null}
    {chevron ? <Icon name="right" size={14 as IconSize} color={c.ink2} /> : null}
  </Pressable>;
}

export interface SettingsIndexSelf { name: string; email: string; initial: string; seed?: string | null | undefined; choice?: NsAvatarChoice | null | undefined }

export function NsSettingsIndexView({ language, self, tier, onBack, onOpen, onSelf, onLogout, busy = false, notice = null, y = 0 }: {
  language: OrbitLanguage; self: SettingsIndexSelf; tier: string | null; onBack: () => void; onOpen: (href: string) => void; onSelf: () => void; onLogout: () => void; busy?: boolean; /** ログアウト失败等一句（红色提示条）。 */ notice?: string | null; y?: number;
}) {
  const cp = spCopy(language), { c } = useSettingsStyles();
  const [i, b] = nsAvatarPick(self.initial, self.seed ?? undefined, true, self.choice);
  return <SettingsFrame title={cp.settings} backLabel={cp.home} onBack={onBack} y={y} testID="ns-settings-index">
    {notice ? <SettingsNotice text={notice} /> : null}
    <NsCard style={{ paddingVertical: 12, paddingHorizontal: 14 }}>
      <Pressable testID="ns-settings-index-self" accessibilityRole="button" accessibilityLabel={`${self.name} ${self.email}`} onPress={onSelf} style={{ height: 60, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 34, height: 34, borderRadius: 17, overflow: 'hidden' }}><NsHuman i={i} b={b} size={34} /></View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <SettingsText strong numberOfLines={1}>{self.name}</SettingsText>
          <SettingsText small line={20} tone="ink2" numberOfLines={1}>{self.email}</SettingsText>
        </View>
        <Icon name="right" size={14 as IconSize} color={c.ink2} />
      </Pressable>
    </NsCard>
    {SETTINGS_INDEX_GROUPS.map((group, gi) => <NsCard key={gi} style={{ paddingVertical: 12, paddingHorizontal: 14 }}>
      {group.map((item) => <SettingsListRow key={item.key} testID={`ns-settings-index-${item.key}`} icon={item.icon} title={cp[item.key]} value={item.key === 'plan' ? tier ?? undefined : undefined} onPress={() => onOpen(item.href)} />)}
    </NsCard>)}
    <NsCard style={{ paddingVertical: 12, paddingHorizontal: 14, opacity: busy ? 0.6 : 1 }}>
      <SettingsListRow testID="ns-settings-index-logout" icon="out" title={cp.logout} chevron={false} onPress={() => { if (!busy) onLogout(); }} />
    </NsCard>
  </SettingsFrame>;
}
