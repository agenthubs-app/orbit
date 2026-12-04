// G2b · ホーム編集（overlays-settings-mobile 41・42・86–90）的文案与纯逻辑：App 首页的布局 = layout.app 里的 NS 键。
// 规则（照 Web N3c / G2d，App 一端）：
// - App 首页的块 = today（今日やること）/ pastEvents（活动横滑）/ askOrbit（iOrbit 提醒卡）/ intro（紹介カード）/ growNetwork（人脈を増やす），
//   可追加 = pending / week / memo / nextAction；KPI 小数字固定不进布局。
// - 服务端的 app 数组还没有 NS 键（新用户、只用过旧版 App、Web 没给 App 迁移）= 没有已存布局 → 用默认布局（五块按设计稿顺序，四个可追加的隐藏），不编造。
// - × = hidden（不删数据）；保存时 app 数组写全部 9 个 NS 键（带 hidden），旧版 App 认识的旧键原样留在后面，web 数组不动。
import type { OrbitLanguage } from '../../../api/contract/language';
import type { HomeLayoutContract, HomeLayoutUpdateInput, HomeWidgetKey, HomeWidgetSlot } from '../../../api/contract/home-layout';
import { HOME_LAYOUT_SCHEMA_VERSION } from '../../../api/schema/home-layout';
import { homeEditNsCopy as ja } from '../../../i18n/ja/homeEditNs';
import { homeEditNsCopy as zh } from '../../../i18n/zh/homeEditNs';
import { homeEditNsCopy as en } from '../../../i18n/en/homeEditNs';

export const homeEditCopies = { ja, zh, en };
export type HomeEditCopy = { [K in keyof typeof ja]: string };
export const heCopy = (language: OrbitLanguage): HomeEditCopy => homeEditCopies[language];
export const heText = (text: string, params: Record<string, string | number>) => text.replace(/\{(\w+)\}/gu, (all, k: string) => params[k] === undefined ? all : String(params[k]));

export type NsHomeBaseKey = 'today' | 'pastEvents' | 'askOrbit' | 'intro' | 'growNetwork';
export type NsHomeOptionalKey = 'pending' | 'week' | 'memo' | 'nextAction';
export type NsHomeKey = NsHomeBaseKey | NsHomeOptionalKey;
export const NS_HOME_BASE_KEYS: readonly NsHomeBaseKey[] = ['today', 'pastEvents', 'askOrbit', 'intro', 'growNetwork'];
export const NS_HOME_OPTIONAL_KEYS: readonly NsHomeOptionalKey[] = ['pending', 'week', 'memo', 'nextAction'];
export const NS_HOME_KEYS: readonly NsHomeKey[] = [...NS_HOME_BASE_KEYS, ...NS_HOME_OPTIONAL_KEYS];
/** 只在 NS 首页出现的键：app 数组里有其中之一 = 存过 NS 布局。 */
const NS_ONLY: readonly HomeWidgetKey[] = ['pastEvents', 'askOrbit', 'intro', 'growNetwork', 'nextAction'];
export const isNsHomeKey = (key: string): key is NsHomeKey => (NS_HOME_KEYS as readonly string[]).includes(key);
export const isNsOptional = (key: string): key is NsHomeOptionalKey => (NS_HOME_OPTIONAL_KEYS as readonly string[]).includes(key);

export interface NsHomeSlot { key: NsHomeKey; hidden: boolean }
export const NS_HOME_DEFAULT: readonly NsHomeSlot[] = NS_HOME_KEYS.map((key) => ({ key, hidden: isNsOptional(key) }));

/** 服务端布局 → App 首页的 9 个槽（顺序 + 是否隐藏）。没有 NS 键 = 默认布局。 */
export function nsHomeSlots(layout: HomeLayoutContract | null | undefined): NsHomeSlot[] {
  const app = layout?.app ?? [];
  if (!app.some((slot) => NS_ONLY.includes(slot.key))) return NS_HOME_DEFAULT.map((slot) => ({ ...slot }));
  const out: NsHomeSlot[] = [];
  for (const slot of app) if (isNsHomeKey(slot.key) && !out.some((s) => s.key === slot.key)) out.push({ key: slot.key, hidden: slot.hidden === true });
  // 存的时候没有的键（更早的 NS 布局）：基本块按默认显示，可追加的隐藏，排在后面。
  for (const key of NS_HOME_KEYS) if (!out.some((s) => s.key === key)) out.push({ key, hidden: isNsOptional(key) });
  return out;
}
export const nsVisibleKeys = (slots: readonly NsHomeSlot[]): NsHomeKey[] => slots.filter((s) => !s.hidden).map((s) => s.key);
export const sameSlots = (a: readonly NsHomeSlot[], b: readonly NsHomeSlot[]) => a.length === b.length && a.every((s, i) => s.key === b[i]!.key && s.hidden === b[i]!.hidden);

/** × 外す：隐藏（位置留着，撤销时回到原处）。 */
export const nsHide = (slots: readonly NsHomeSlot[], key: NsHomeKey): NsHomeSlot[] => slots.map((s) => (s.key === key ? { ...s, hidden: true } : s));
/** 追加：显示并排到可见块的最后（人脈を増やす 之后）。 */
export function nsAdd(slots: readonly NsHomeSlot[], key: NsHomeKey): NsHomeSlot[] {
  const rest = slots.filter((s) => s.key !== key);
  const lastVisible = rest.reduce((at, s, i) => (s.hidden ? at : i), -1);
  const out = [...rest]; out.splice(lastVisible + 1, 0, { key, hidden: false });
  return out;
}
/** 拖动：把可见块 key 放到可见顺序的第 to 位（隐藏的槽相对位置不动）。 */
export function nsMoveVisible(slots: readonly NsHomeSlot[], key: NsHomeKey, to: number): NsHomeSlot[] {
  const visible = slots.filter((s) => !s.hidden);
  const from = visible.findIndex((s) => s.key === key);
  if (from < 0) return [...slots];
  const target = Math.max(0, Math.min(to, visible.length - 1));
  if (target === from) return [...slots];
  const moved = [...visible]; moved.splice(target, 0, moved.splice(from, 1)[0]!);
  let v = 0;
  return slots.map((s) => (s.hidden ? s : moved[v++]!));
}

/** PUT /api/home/layout 的请求体：app = 9 个 NS 槽 + 旧版 App 认识的其余旧键（原样）；web 不动。 */
export function nsHomeSaveInput(layout: HomeLayoutContract, slots: readonly NsHomeSlot[], mutationId: string): HomeLayoutUpdateInput {
  const ns: HomeWidgetSlot[] = slots.map((s) => ({ key: s.key, size: 'm', hidden: s.hidden }));
  const legacy = layout.app.filter((slot) => !isNsHomeKey(slot.key)).map((slot) => ({ key: slot.key, size: slot.size, ...(slot.hidden !== undefined ? { hidden: slot.hidden } : {}) }));
  return {
    expectedRevision: layout.revision, schemaVersion: HOME_LAYOUT_SCHEMA_VERSION, mutationId,
    app: [...ns, ...legacy],
    web: layout.web.map((slot) => ({ key: slot.key, size: slot.size, ...(slot.hidden !== undefined ? { hidden: slot.hidden } : {}) })),
    ...(layout.hintDismissedAt ? { hintDismissedAt: layout.hintDismissedAt } : {}),
  };
}

/** 409 的 context.currentLayout（JSON 字符串）→ 布局；读不了 = null（调用方重读）。 */
export function conflictLayout(context: Readonly<Record<string, string>> | undefined, parse: (value: unknown) => HomeLayoutContract | null): HomeLayoutContract | null {
  const raw = context?.currentLayout;
  if (!raw) return null;
  try { return parse(JSON.parse(raw)); } catch { return null; }
}

// ——— 追加ウィジェット 4 种的展示数据 ———
export type HeIcon = 'sparkle' | 'target' | 'users' | 'user' | 'card' | 'msg' | 'calendar' | 'ticket' | 'note' | 'flag';
export interface HeWeekRow { key: string; icon: 'users' | 'calendar' | 'ticket'; title: string; sub: string; day: string; time: string; href: string | null }
export interface HeMemoRow { key: string; icon: 'users' | 'note'; title: string; plan: boolean; excerpt: string; date: string; href: string }

const pad = (n: number) => String(n).padStart(2, '0');
const WD: Record<OrbitLanguage, readonly string[]> = { ja: ['日', '月', '火', '水', '木', '金', '土'], zh: ['日', '一', '二', '三', '四', '五', '六'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
/** 今週の予定 右列的日：今日 / 明日 / 11/30（日）。dateKey = YYYY-MM-DD（本地日）。 */
export function heDayLabel(dateKey: string, todayKey: string, language: OrbitLanguage, cp: HomeEditCopy): string {
  if (dateKey === todayKey) return cp.todayLabel;
  const [y, m, d] = dateKey.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = todayKey.split('-').map(Number) as [number, number, number];
  if (Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td) === 86_400_000) return cp.tomorrow;
  const wd = WD[language][new Date(Date.UTC(y, m - 1, d)).getUTCDay()]!;
  return language === 'en' ? `${m}/${d} (${wd})` : language === 'zh' ? `${m}/${d}（周${wd}）` : `${m}/${d}（${wd}）`;
}
export const heTime = (minute: number) => `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;

/** 今週の予定：日历周视图里还没结束的面談 / 個人 / イベント（不含 Google 与候选），按开始排，最多 4 条。 */
export function heWeekRows(days: readonly { date: string; entries: readonly { id: string; kind: string; title: string; date: string; start: number; end: number; allDay: boolean; location: string; href: string | null }[] }[],
  todayKey: string, nowMinute: number, language: OrbitLanguage, cp: HomeEditCopy): { total: number; rows: HeWeekRow[] } {
  const all = days.flatMap((day) => day.entries.filter((e) => (e.kind === 'mt' || e.kind === 'ev' || e.kind === 'pv') && !e.id.startsWith('sample')
    && (e.date > todayKey || (e.date === todayKey && (e.allDay || e.end > nowMinute)))))
    .sort((a, b) => (a.date === b.date ? (a.allDay ? -1 : b.allDay ? 1 : a.start - b.start) : a.date < b.date ? -1 : 1));
  const seen = new Set<string>();
  const unique = all.filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)));
  return { total: unique.length, rows: unique.slice(0, 4).map((e) => ({
    key: e.id, icon: e.kind === 'mt' ? 'users' : e.kind === 'ev' ? 'ticket' : 'calendar', title: e.title,
    sub: e.location.trim() || (e.kind === 'mt' ? cp.meeting : e.kind === 'ev' ? cp.event : cp.personal),
    day: heDayLabel(e.date, todayKey, language, cp), time: e.allDay ? cp.allDay : heTime(e.start), href: e.href,
  })) };
}

/** 最近のメモ：按更新时间 3 条（面談 = users 图标，其余 = note）；摘录 = 正文压成一行。 */
export function heMemoRows(notes: readonly { id: string; title: string; body: string; noteKind?: string | undefined; usedForPlan?: boolean | undefined; updatedAt: string; sample?: true | undefined }[],
  timeZone: string): HeMemoRow[] {
  const md = new Intl.DateTimeFormat('en-US', { timeZone, month: 'numeric', day: 'numeric' });
  return [...notes].filter((n) => !n.sample).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)).slice(0, 3).map((n) => {
    const body = n.body.replace(/\s+/gu, ' ').trim();
    const title = n.title.trim() || n.body.split(/\r?\n/u).find((line) => line.trim())?.trim() || '';
    return { key: n.id, icon: n.noteKind === 'meeting' ? 'users' : 'note', title, plan: Boolean(n.usedForPlan), excerpt: body, date: md.format(new Date(n.updatedAt)), href: `/notes/${encodeURIComponent(n.id)}` };
  });
}
