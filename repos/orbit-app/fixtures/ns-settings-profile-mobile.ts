// G2 · overlays-settings-mobile 43–48 的示例数据（只给 showcase / 门禁用）。
import type { SettingsIndexSelf } from '../src/ns/pages/settings/NsSettingsIndexView';
export const SP_SELF: SettingsIndexSelf = { name: '佐藤 健', email: 'k.sato@minatolink.example', initial: '佐', seed: null, choice: null };
import type { NsProfileVM } from '../src/ns/pages/settings/NsProfileView';
const noop = () => undefined;
const BIO = 'ミナトリンクで製造業向けの SaaS を作っています。シリーズA の資金調達中で、投資家と製造業の方に会いたいです。';
export const SP_PROFILE: NsProfileVM = {
  name: '佐藤 健', initial: '佐', seed: null, choice: null, organization: '株式会社ミナトリンク', role: '代表取締役', offering: ['製造業の知見', '工場への紹介'], seeking: [], bio: BIO,
  contacts: { lineId: 'ken_sato', wechatId: '', email: 'k.sato@minatolink.example', phone: '' },
  sources: { name: 'self', organization: 'card', role: 'card', offering: 'self', bio: 'self', lineId: 'self', email: 'card' },
  suggestions: ['見込み顧客', '販売代理店・チャネルパートナー', '投資家'], suggestionCount: 2, suggestionFrom: '新しい名刺 · iOrbit との会話',
  visibility: { companyRole: true, offeringSeeking: true, intro: false },
  attending: [
    { key: 'e1', title: 'CFO Night Tokyo vol.19', sub: '12月11日（木）19:00 · 渋谷', status: '参加予定', icon: 'ticket', onPress: noop },
    { key: 'e2', title: '第5回 中日创业交流会', sub: '12月20日（土）14:00 · 東京', status: '参加予定', icon: 'ticket', onPress: noop },
  ],
  hosted: [{ key: 'h1', title: 'ミナトリンク 製造業 DX 勉強会', sub: '12月18日（木）19:00 · 申込 24人', status: '運営中', icon: 'brief', onPress: noop }],
  hostedSummary: '3件 · 運営中 1件',
};
export const SP_PROFILE_EMPTY: NsProfileVM = {
  ...SP_PROFILE, organization: '', role: '', offering: [], seeking: [], bio: '', contacts: { lineId: '', wechatId: '', email: '', phone: '' },
  sources: { name: 'self' }, suggestions: [], suggestionCount: 0, suggestionFrom: undefined, attending: [], hosted: [], hostedSummary: null,
};
import type { NsProfileEditDraft } from '../src/ns/pages/settings/NsProfileEditView';
export const SP_EDIT_DRAFT: NsProfileEditDraft = {
  displayName: '佐藤 健', organization: '株式会社ミナトリンク', role: '代表取締役', offering: ['製造業の知見', '工場への紹介'], seeking: [], bio: BIO,
  handles: { lineId: 'ken_sato', wechatId: '', email: 'k.sato@minatolink.example', phone: '' }, publicFields: { companyRole: true, offeringSeeking: true, intro: false },
};
export const SP_EDIT_ERROR_DRAFT: NsProfileEditDraft = { ...SP_EDIT_DRAFT, displayName: '', bio: `${BIO}工場の見学も歓迎です。お気軽にどうぞ。` };
