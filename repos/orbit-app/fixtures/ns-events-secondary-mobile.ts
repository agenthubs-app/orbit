// D4 native visual fixtures: exact examples from events-detail-mobile 30–39. No API calls.
import type { NsEventsViewProps } from '../src/ns/pages/events/NsEventsView';
import type { GoingRow } from '../src/ns/pages/events-going/ns-events-going-model';
import type { AssessBand, AssessFill, AssessPanel, AssessRow } from '../src/ns/pages/events-assess/ns-events-assess-model';
export const goingFixture: GoingRow[] = [
    { id: 'vol5', href: '/events/vol5', month: '12月', day: '6', title: '日中創業交流会 Vol.5', tag: '参加確定', line: '知り合い 2', action: { label: '会う準備', href: '/events/vol5/prep' } },
    { id: 'vol4', past: true, href: '/events/vol4', month: '6月', day: '21', title: '第4回 中日创业交流会', tag: '参加した', line: '会った人 3', action: { label: 'ふりかえり', href: '/events/vol4/after' } },
    { id: 'vol3', past: true, href: '/events/vol3', month: '5月', day: '24', title: '第3回 中日创业交流会', tag: '参加した', line: '会った人 2', action: { label: 'ふりかえり', href: '/events/vol3/after' } },
];
export const assessRowsFixture: AssessRow[] = [
    { id: 'series-a', month: '12月', day: '12', title: 'シリーズA 実務勉強会 #12', tag: '投資家', accent: true, sub: '12/12（金）· オンライン · テーマが近い', source: 'peatix.com · 11/27 に調べた' },
    { id: 'dx', month: '12月', day: '18', title: '製造業 DX カンファレンス 大阪', tag: 'テーマ', accent: true, sub: '12/18（木）· 大阪 · 移動が長い', source: 'connpass.com · 11/24 に調べた' },
    { id: 'morning', month: '12月', day: '3', title: '丸の内スタートアップ朝会 #42', tag: '予定', sub: '同じ時間に予定があります', source: 'ポスターから · 11/20 に調べた' },
];
export const assessBandFixture: AssessBand = { total: 3, clash: 1, groups: [{ label: 'URL', n: 2 }, { label: 'ポスター', n: 1 }] };
export function assessPanelFixture(board: number): AssessPanel {
    if (board === 34)
        return { kind: 'reading', host: 'connpass.com', step: 1, seconds: '2秒' };
    if (board === 35)
        return { kind: 'failed', host: 'members.example-club.jp', reason: 'login_required', candidates: [] };
    return { kind: 'result', id: 'series-a', month: '12月', day: '12', title: 'シリーズA 実務勉強会 #12', organizer: 'スタートアップ CFO 会', url: 'https://peatix.com', source: 'peatix.com から読み取りました · 11/27', kv: [{ label: '日時', value: '12/12（金）19:00–21:00', note: '予定は空いています' }, { label: '場所', value: 'オンライン' }, { label: '参加費', value: '¥3,000' }], relations: [{ icon: 'target', main: '目標の「資金調達」に近いテーマ', basis: 'イベント説明より' }], decision: null };
}
export const assessFillFixture: AssessFill = { id: 'founders', poster: 'https://images.pexels.com/photos/31409472/pexels-photo-31409472.jpeg?auto=compress&cs=tinysrgb&w=800', blurry: true, title: '東京 Founders Night 2026 冬', organizer: 'Founders Tokyo', when: '2026-12-13T19:00', whenText: '12/13（土）19:00', venue: '', fee: 'unknown', amount: '', basis: { organizer: 'guessed', startsAt: 'guessed', venue: 'missing' }, whenHint: 'ポスターの「12.13 SAT」から', focusVenue: true };
const noop = () => undefined;
export const discoverEmptyFixture: NonNullable<NsEventsViewProps['empty']> = { title: '該当するイベントはありません', hint: '条件を広げると、もっと見つかります', widen: [{ key: 'period', icon: 'calendar', label: '期間を「来月まで」に', extra: '+9件', action: '変更', onPress: noop }, { key: 'area', icon: 'pin', label: '場所に「東京」を追加', extra: '+2件', action: '追加', onPress: noop }, { key: 'theme', icon: 'sliders', label: 'テーマ「IPO 準備」を外す', extra: '+6件', action: '外す', onPress: noop }] };
export const discoverPreparationFixture = { title: '日中創業交流会 Vol.5', month: '12月', day: '6', when: '12/6（土）18:30 · 勝どき · あと 7 日', checks: [{ label: '申し込み', done: true }, { label: '自己紹介', done: true }, { label: '「求めていること」を書く', done: false, edit: { label: '編集', onPress: noop } }, { label: '席とおすすめ（開始 1 時間前に公開）', done: false, waiting: true }] };
export const eventsSecondaryMeInitial = '中';
