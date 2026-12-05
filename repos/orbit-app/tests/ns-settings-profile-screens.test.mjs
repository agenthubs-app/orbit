// G2 · 設定一覧 / プロフィール / プロフィールを編集 的真实接线（NsSettingsProfileScreens）：View 换成记录 props 的桩，
// 读写 hook（useAccountEditor / useAccountProfile / useAccountSignOut / 读取）是受控边界。
// 覆盖：破棄确认只在有改动时出、保存失败横幅、名字空不可保存、409 重读、退出走现有流程、プラン 档位、提供/求め 去标签页。
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), { test, before, after } = require('node:test'), assert = require('node:assert/strict'), { build } = require('esbuild'), { chromium } = require('playwright');
const root = fileURLToPath(new URL('..', import.meta.url)); let browser, script;
const fixture = `import React, { useSyncExternalStore } from 'react'; let rev = 0; const listeners = new Set();
const s = window.fixture = { kind: 'edit', calls: [], nav: [], ...window.initial, update(p) { Object.assign(s, p); rev++; listeners.forEach((f) => f()); } };
export const useFixture = () => { useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => rev); return s; };
export const useRouter = () => ({ canGoBack: () => true, back: () => s.nav.push('back'), push: (p) => s.nav.push('push:' + p), replace: (p) => s.nav.push('replace:' + p) });
export const useLocalSearchParams = () => s.params ?? {};
export const useOrbitAuthSession = () => ({ actorId: 'a', cookieHeader: 'c', ready: true, signedIn: true, user: { name: '佐藤 健', email: 'kensato@example.test' } });
export const useOrbitApiBaseUrl = () => ({ baseUrl: 'https://orbit.test', ready: true });
export const useOrbitLocale = () => ({ language: 'ja', t: (k) => k });
export const useToast = () => ({ success: (m) => s.calls.push(['toast', m]), error: (m) => s.calls.push(['toast-error', m]) });
export const useApiResource = (path, _e, o = {}) => (o.enabled === false ? { kind: 'loading' } : path === '/api/account/usage' ? { kind: 'success', data: { tier: s.tier ?? 'free' } } : { kind: 'loading' });
export const usePageCopyResource = () => ({ kind: 'loading' });
export const useOrbitApiClient = () => ({});
export const createAccountSuggestionsApi = () => ({ list: async () => s.suggestions ?? [] });
export const accountDestination = (p) => p;
export const accountCompletionDestination = () => null;
export const appEventHref = (h) => h;
export const EVENTS_COPY_FRESH_MS = 1, EVENTS_MINE_UPCOMING_PATH = '/api/events/mine', MY_PAGE_HOST_FRESH_MS = 1;
export const useAccountSignOut = () => ({ signOut: async () => s.calls.push(['signOut']), busy: false, error: s.logoutError ?? null });
export const useAccountProfile = () => ({ data: s.profile === undefined ? { profile: { displayName: '佐藤 健', organization: 'ミナトリンク', role: '代表', offering: [], seeking: [], bio: '', handles: { email: 'p@example.test' }, updatedAt: '2026-12-01T00:00:00Z' } } : s.profile, path: '/api/profile', scopeKey: 'k', offline: Boolean(s.offline), copy: null, resource: { kind: 'success', refresh: () => s.calls.push(['refresh']) } });
const base = { displayName: '佐藤 健', organization: 'ミナトリンク', role: '代表', offering: ['製造業の知見'], seeking: [], bio: '', handles: { email: 'p@example.test', website: 'https://x.test' }, homeMarket: '', publicFields: { companyRole: true, offeringSeeking: true, intro: true } };
export const useAccountEditor = () => { useFixture(); const draft = { ...base, ...s.draft }; return {
  path: '/api/profile', session: { draft, dirtyFields: s.dirty ? ['displayName'] : [], status: s.status ?? 'editing' }, baseProfile: { displayName: '佐藤 健' }, resource: { kind: 'success' },
  patch: (f) => { s.calls.push(['patch', f]); s.update({ draft: { ...s.draft, ...f }, dirty: true }); }, save: async () => { s.calls.push(['save']); if (s.saveFail) { s.update({ feedback: 'me.saveError' }); return false; } return true; },
  reload: () => s.calls.push(['reload']), refresh: () => {}, saving: false, feedback: s.feedback ?? null, offline: false, contactErrors: s.contactErrors ?? [], canSave: Boolean(s.dirty && draft.displayName.trim()) }; };
export const useNsSelfAvatar = () => null, useNsSaveSelfAvatar = () => async () => true;
export const nsSelfAvatarShown = () => ({ style: 'm1', bg: 0 });
const view = (name) => (p) => { window.views = { ...window.views, [name]: p }; window.view = p; return React.createElement('div', null, name); };
export const NsProfileEditView = view('edit'), NsProfileView = view('profile'), NsSettingsIndexView = view('index');
export const SpField = () => null, SpInput = () => null, NsAvatarPickerSheet = () => null, BusinessCategorySheet = () => null, PersonalScheduleDateTimePicker = () => null;
export const useOrbitTimeZone = () => ({ timeZone: 'Asia/Tokyo' });
export const SettingsBanner = ({ text }) => React.createElement('div', null, text), SettingsButton = (p) => React.createElement('button', { onClick: p.onPress }, p.label), SettingsCard = ({ children }) => React.createElement('div', null, children), SettingsFrame = ({ children }) => React.createElement('div', null, children), SettingsNotice = ({ text }) => React.createElement('div', null, text), SettingsText = ({ children }) => React.createElement('span', null, children);
export const MfChoices = () => null, MfEditor = () => null, MfPicked = () => null, MfResults = () => null, MfRow = () => null, MfSearch = () => null, ObText = () => null;
export const mcVm = () => ({ rows: [], editor: null });
export const View = ({ children }) => React.createElement('div', null, children);
export default {};`;

before(async () => {
  const result = await build({ stdin: { contents: `import React from 'react'; import { createRoot } from 'react-dom/client'; import { useFixture } from 'fixture';
import { NsProfileEditScreen, NsSettingsIndexScreen, NsProfileScreen } from './src/ns/pages/settings/NsSettingsProfileScreens';
function App() { const s = useFixture(); return s.kind === 'edit' ? <NsProfileEditScreen /> : s.kind === 'index' ? <NsSettingsIndexScreen /> : <NsProfileScreen scopeKey="1" isScopeCurrent={() => true} completionNext={null} />; }
createRoot(document.getElementById('root')).render(<App />);`, loader: 'tsx', resolveDir: root }, bundle: true, write: false, format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"test"' },
    plugins: [{ name: 'boundaries', setup(p) {
      p.onResolve({ filter: /^fixture$|^react-native$|^expo-router$|\/(AuthSessionProvider|ApiBaseUrlProvider|components\/ui|useApiResource|useOrbitApiClient|usePageCopyResource|OrbitLocaleContext|events-copies|organizer-view|account-api|account-response|suggestions-api|useAccountEditor|useAccountProfile|useAccountSignOut|useMyPageSummaries|MatchFieldsGroup|PersonalScheduleDateTimePicker|OrbitTimeZoneProvider|avatar-model|avatar-picker|match-fields-components|onboarding-components|self-avatar|settings-components|match-confirm-model|NsProfileEditView|NsProfileView|NsSettingsIndexView)$/ }, () => ({ path: 'fixture', namespace: 'boundary' }));
      p.onLoad({ filter: /.*/, namespace: 'boundary' }, () => ({ contents: fixture, loader: 'jsx', resolveDir: root }));
    } }] });
  script = result.outputFiles[0].text; browser = await chromium.launch();
});
after(async () => browser?.close());
async function open(t, initial = {}) { const p = await browser.newPage(); p.setDefaultTimeout(3000); t.after(() => p.close()); await p.setContent('<div id="root"></div>'); await p.evaluate((v) => { window.initial = v; }, initial); await p.addScriptTag({ content: script }); await p.waitForFunction(() => window.view); return p; }
const call = (p, name, ...args) => p.evaluate(({ name, args }) => window.view[name](...args), { name, args });
const fx = (p) => p.evaluate(() => ({ calls: window.fixture.calls, nav: window.fixture.nav }));

test('cancel without changes leaves directly; with changes it asks first and discarding resets the draft', async (t) => {
  const clean = await open(t);
  await call(clean, 'onCancel');
  assert.equal(await clean.evaluate(() => window.view.discarding), false);
  assert.deepEqual((await fx(clean)).nav, ['back']);
  const dirty = await open(t, { dirty: true });
  await call(dirty, 'onCancel');
  await dirty.waitForFunction(() => window.view.discarding === true);
  assert.deepEqual((await fx(dirty)).nav, []);
  await call(dirty, 'onKeepEditing');
  await dirty.waitForFunction(() => window.view.discarding === false);
  await call(dirty, 'onCancel'); await dirty.waitForFunction(() => window.view.discarding === true);
  await call(dirty, 'onDiscard');
  const after = await fx(dirty);
  assert.ok(after.calls.some((c) => c[0] === 'reload'));
  assert.deepEqual(after.nav, ['back']);
});

test('an empty name is marked and cannot be saved; a failed save shows the banner and stays', async (t) => {
  const p = await open(t, { dirty: true, draft: { displayName: '  ' } });
  assert.equal(await p.evaluate(() => window.view.errors.name), true);
  assert.equal(await p.evaluate(() => window.view.canSave), false);
  const f = await open(t, { dirty: true, saveFail: true });
  assert.equal(await f.evaluate(() => window.view.canSave), true);
  await call(f, 'onSave');
  await f.waitForFunction(() => window.view.errors.saveFailed === 'me.saveError');
  assert.deepEqual((await fx(f)).nav, []);
  const ok = await open(t, { dirty: true });
  await call(ok, 'onSave');
  await ok.waitForFunction(() => window.fixture.nav.length === 1);
  assert.deepEqual((await fx(ok)).nav, ['replace:/profile']);
});

test('a 409 conflict offers a reread; contact edits keep the other handles; focus param is validated', async (t) => {
  const p = await open(t, { dirty: true, status: 'conflict', feedback: 'profile.saveConflict', params: { focus: 'bio' } });
  assert.equal(await p.evaluate(() => typeof window.view.errors.onReload), 'function');
  assert.equal(await p.evaluate(() => window.view.focus), 'bio');
  await p.evaluate(() => window.view.errors.onReload());
  assert.ok((await fx(p)).calls.some((c) => c[0] === 'reload'));
  await call(p, 'patch', { handles: { lineId: 'line', wechatId: '', email: 'p@example.test', phone: '' } });
  const patched = (await fx(p)).calls.find((c) => c[0] === 'patch')[1];
  assert.equal(patched.handles.website, 'https://x.test');
  assert.equal(patched.handles.lineId, 'line');
  const bad = await open(t, { params: { focus: 'website' } });
  assert.equal(await bad.evaluate(() => window.view.focus), null);
});

test('settings index: plan tier, rows open their existing routes, logout uses the existing flow', async (t) => {
  const p = await open(t, { kind: 'index', tier: 'pro' });
  assert.equal(await p.evaluate(() => window.view.tier), 'Pro');
  assert.equal(await p.evaluate(() => window.view.self.email), 'kensato@example.test');
  await call(p, 'onOpen', '/settings/plan'); await call(p, 'onSelf'); await call(p, 'onLogout');
  const r = await fx(p);
  assert.deepEqual(r.nav, ['push:/settings/plan', 'push:/profile']);
  assert.ok(r.calls.some((c) => c[0] === 'signOut'));
});

test('settings uses the signed-in identity if the profile name is unconfirmed', async (t) => {
  const p = await open(t, { kind: 'index', profile: { profile: { displayName: '' } } });
  assert.deepEqual(await p.evaluate(() => ({ name: window.view.self.name, email: window.view.self.email })),
    { name: '佐藤 健', email: 'kensato@example.test' });
});

test('offline profile reads the cached identity and the invite action keeps its destination', async (t) => {
  const p = await open(t, { kind: 'profile', offline: true });
  await p.waitForFunction(() => window.view.vm?.name === '佐藤 健' && window.view.notice);
  assert.equal(await p.evaluate(() => window.view.vm.suggestionCount), 0);
  await p.evaluate(() => window.view.actions.onInvite());
  assert.deepEqual((await fx(p)).nav, ['push:/contacts/new/invite']);
});

test('profile: offering / seeking additions open the tag pages, other fields open the editor focused', async (t) => {
  const p = await open(t, { kind: 'profile' });
  await p.waitForFunction(() => window.view.vm);
  assert.equal(await p.evaluate(() => window.view.vm.suggestionCount), 0);
  await p.evaluate(() => { window.view.actions.onEdit('seeking'); window.view.actions.onEdit('bio'); window.view.actions.onEdit(); });
  assert.deepEqual((await fx(p)).nav, ['push:/profile/tags?kind=seeking', 'push:/profile/edit?focus=bio', 'push:/profile/edit']);
});
