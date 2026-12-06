// 会場モード（新风格 · NSW4-D）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-eventLive，非生产）用。
// 设计稿：events-detail-new-style.html 画板 #12 受付前 / #13 現場 Round 1 / #14 Round 2 テーブル替え / #15 当日参加；
// events-detail-mobile.html 画板 15–20（受付前 / 現場 / おすすめ / 全員 / Round 2 / 当日参加）。`?nsfx=before|r1|recs|all|r2|late`。
// 「人脈に追加」按钮、話題按钮、受付済み人数、人脈に追加 计数只在这里画（真实数据没有，见 WEB-1TO1-PLAN §10 NSW4-D）。
import type { NsMsg } from "../../../app/(app)/app/orbit-ns/ns-text";
import { VX } from "../../../app/(app)/app/orbit-ns/events/venue/venue-copy";
import { PPX } from "../../../app/(app)/app/orbit-ns/events/people/people-copy";
import type { RecordVM } from "../../../app/(app)/app/orbit-ns/events/venue/record-vm";
import type { NsVenueAct, NsVenueAgendaRow, NsVenueFixtureVariant, NsVenueFlowItem, NsVenueMap, NsVenuePerson, NsVenuePersonDetail, NsVenueQr, NsVenueTable, NsVenueVM, NsVenueWantRow } from "../../../app/(app)/app/orbit-ns/events/venue/venue-vm";

import { nsVenueRecordFixture } from "./events-venue-record";

const PX = (id: number, w = 800) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

/** 设计稿 QR()：三个定位角 + 伪随机（同一串，与画板逐格一致）。 */
function designQr(): boolean[] {
  let s = 7;
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const cells: boolean[] = [];
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
    const f = (cx: number, cy: number) => { const dx = x - cx, dy = y - cy; if (dx < 0 || dy < 0 || dx > 6 || dy > 6) return null; return dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4); };
    const v = [f(0, 0), f(14, 0), f(0, 14)].find((q) => q !== null);
    cells.push(v !== undefined && v !== null ? v : (x === 7 || y === 7 || x === 13 || y === 13) && (x < 8 || y < 8) && !(x > 13 && y > 13) ? false : r() > 0.52);
  }
  return cells;
}
const qr = (number: string, name: string | null): NsVenueQr => ({ cells: designQr(), size: 21, number, name });

const FLOW: NsVenueFlowItem[] = [
  { at: "18:30", label: "受付", flex: 30, round: false },
  { at: "19:00", label: "開会", flex: 15, round: false },
  { at: "19:15", label: "登壇", flex: 30, round: false },
  { at: "19:45", label: "Round 1", flex: 40, round: true },
  { at: "20:25", label: "Round 2", flex: 35, round: true },
  { at: "21:00", label: "フリー交流", flex: 30, round: false },
];

const T = { goal: "goal", offer: "offer", plain: "plain" } as const;
const tag = (k: keyof typeof T, l: NsMsg) => ({ k: T[k], l });
const P = (a: string, name: string, sub: NsMsg, tg: NsVenuePerson["tag"], act: NsVenueAct, more: Partial<NsVenuePerson> = {}): NsVenuePerson => ({ id: name, a, name, sub, tag: tg, act, ...more });
const tableN = (n: number | string): NsMsg => ({ t: VX.tableN, p: { n } });
const where = (n: number, extra?: NsMsg): NsMsg => (extra ? { j: [tableN(n), extra] } : tableN(n));

const KNOWN = tag("offer", VX.known);
const KNOWN_P = tag("plain", VX.known);

const MATES1 = [
  P("林", "林 美和", "不動産ファンド · VP", tag("goal", VX.investor), "add", { hook: "不動産テックへの投資を増やしたいと申込に記入" }),
  P("王", "王 磊", "華信キャピタル · アソシエイト", KNOWN_P, "in", { hook: "6/21 の第4回以来。シリーズA の進み具合" }),
  P("張", "張 雨涵", "ハルモニア · CEO", tag("goal", VX.founder), "add", { hook: "エンジニア採用の進め方を聞きたい" }),
];
const MATES2 = [
  P("陳", "陳 思遠", "越境 EC · 創業者", tag("goal", VX.founder), "newAdded", { hook: "日本の倉庫選び。Round 2 から同席" }),
  P("伊", "伊藤 直子", "東都ベンチャーズ · パートナー", tag("goal", VX.investor), "newAdded", { hook: "SaaS・製造業 DX への投資方針" }),
  P("林", "林 美和", { t: VX.sinceRound, p: { n: 1 } }, tag("goal", VX.investor), "add", { hook: "Round 1 の続き · 不動産テック" }),
];
const MATES_L = [
  P("高", "高橋 誠", "M&A アドバイザー", tag("plain", VX.other), "add", { hook: "事業承継・M&A の相談に乗っています" }),
  P("清", "清水 玲奈", "日新商事 · 新規事業", tag("goal", VX.corporate), "add", { hook: "中国市場との協業先を探していると申込に記入" }),
  P("山", "山本 彩", "グロース会計事務所 · 税理士", tag("plain", VX.other), "add", { hook: "外資の会社設立と税務" }),
];
const NEXTS = [
  P("張", "張 雨涵", "ハルモニア · CEO", tag("goal", VX.founder), "add", { why: "シリーズA 調達済み。採用の進め方を聞きたいと申込に書いています", where: where(5, { t: VX.nextTable, p: { n: 2 } }) }),
  P("伊", "伊藤 直子", "東都ベンチャーズ · パートナー", tag("goal", VX.investor), "add", { why: "SaaS・製造業 DX に投資。あなたのプラン「VC・投資家」に当てはまります", where: where(7, { t: VX.sameRound, p: { n: 2 } }) }),
  P("佐", "佐藤 健", "ブルーム証券 · 法人営業", KNOWN_P, "in", { why: "前回 10/14 にメール。そのあと返信が止まっています", where: where(2) }),
  P("劉", "劉 洋", "深圳ハードウェア · 日本代表", tag("goal", VX.founder), "add", { why: "日本法人を立ち上げたばかり。物流の相談先を探しています", where: where(6) }),
];
const RECS5 = [
  P("伊", "伊藤 直子", "東都ベンチャーズ · パートナー", tag("goal", VX.investor), "topic", { why: "SaaS・製造業 DX に投資。あなたのプラン「VC・投資家」に当てはまります" }),
  P("陳", "陳 思遠", "越境 EC · 創業者", tag("goal", VX.founder), "topic", { why: "日本の物流パートナーを探しています。あなたの「製造業の PoC 支援」と重なります" }),
  P("劉", "劉 洋", "深圳ハードウェア · 日本代表", tag("goal", VX.founder), "topic", { why: "日本法人を立ち上げたばかり。法人設立の経験が役に立ちます" }),
  P("佐", "佐藤 健", "ブルーム証券 · 法人営業", KNOWN, "topic", { why: "10/14 にメール。そのあと返信が止まっています" }),
];
const RECS_L = [
  P("伊", "伊藤 直子", "東都ベンチャーズ · パートナー", tag("goal", VX.investor), "add", { why: "「投資家と話したい」という申込内容に合います", hook: "SaaS・製造業 DX への投資方針", where: where(7) }),
  P("劉", "劉 洋", "深圳ハードウェア · 日本代表", tag("goal", VX.founder), "add", { why: "あなたと同じく、中国から日本に進出したばかりです", hook: "日本法人の立ち上げ", where: where(6) }),
];
const PEOPLE: [string, string, string, NsVenuePerson["tag"], number][] = [
  ["陳", "陳 思遠", "越境 EC · 創業者", tag("goal", VX.founder), 3],
  ["林", "林 美和", "不動産ファンド · VP", tag("goal", VX.investor), 7],
  ["王", "王 磊", "華信キャピタル · アソシエイト", KNOWN, 2],
  ["佐", "佐藤 健", "ブルーム証券 · 法人営業", KNOWN, 2],
  ["張", "張 雨涵", "ハルモニア · CEO", tag("goal", VX.founder), 5],
  ["高", "高橋 誠", "M&A アドバイザー", tag("plain", VX.other), 9],
  ["伊", "伊藤 直子", "東都ベンチャーズ · パートナー", tag("goal", VX.investor), 7],
  ["清", "清水 玲奈", "日新商事 · 新規事業", tag("plain", VX.other), 4],
  ["劉", "劉 洋", "深圳ハードウェア · 日本代表", tag("goal", VX.founder), 6],
  ["山", "山本 彩", "グロース会計事務所 · 税理士", tag("plain", VX.other), 4],
];
const ALL = PEOPLE.map(([a, n, c, tg, tb]) => P(a, n, c, tg, null, { table: tableN(tb) }));

const W = (a: string, name: string, status: NsMsg, ok = false, off = false): NsVenueWantRow => ({ id: name, a, name, status, ok, off });
const same = (m: NsMsg): NsMsg => ({ j: [m, VX.sameTable] });
const WANT1 = [W("陳", "陳 思遠", VX.added, true), W("王", "王 磊", same(VX.inNetwork), true), W("伊", "伊藤 直子", { t: VX.sameRound, p: { n: 2 } }), W("張", "張 雨涵", tableN(5)), W("小", "小林 誠", tableN(9)), W("周", "周 婷", VX.notChecked, false, true)];
const WANT2 = [W("陳", "陳 思遠", same(VX.added), true), W("王", "王 磊", VX.inNetwork, true), W("伊", "伊藤 直子", same(VX.added), true), W("張", "張 雨涵", tableN(5)), W("小", "小林 誠", tableN(9)), W("周", "周 婷", VX.notChecked, false, true)];

const table = (round: number, range: string, no: string, theme: string, mates: NsVenuePerson[], self: string, banner: NsVenueTable["banner"] = null): NsVenueTable =>
  ({ round, roundLabel: `Round ${round}`, range, table: no, theme: { t: VX.theme, p: { v: theme } }, mates, self: { a: self }, banner });
const T1 = table(1, "19:45–20:25", "3", "資金調達", MATES1, "中");
const T2 = table(2, "20:25–21:00", "7", "日本進出", MATES2, "中", { icon: "refresh", title: { t: VX.changed, p: { a: "3", b: "7" } }, sub: { t: VX.newMates, p: { names: "陳 思遠、伊藤 直子" } } });
const TL = table(1, "19:45–20:25", "4", "協業・提携", MATES_L, "岡", { icon: "check", title: { t: VX.joined, p: { n: "4" } }, sub: VX.hostPlaced, subDesktopOnly: true });

/* ===== 12-04 補画 #46–#49（events-detail-mobile.html 末尾）===== */
/** #46 MAPN / MAPL / MAPLEG 原样。 */
const MAP: NsVenueMap = {
  total: 48,
  nodes: ([[179, 150, "中", "me", "中村 拓也"], [92, 70, "王", "in", "王 磊"], [270, 62, "佐", "in", "佐藤 健"], [300, 168, "陳", "mate", "陳 思遠"], [250, 250, "林", "mate", "林 美和"],
    [100, 244, "張", "want", "張 雨涵"], [52, 152, "伊", "want", "伊藤 直子"], [186, 40, "劉", "other", "劉 洋"], [326, 262, "高", "other", "高橋 誠"], [36, 268, "山", "other", "山本 彩"]] as const)
    .map(([x, y, a, k, name]) => ({ id: k === "me" ? "me" : name, x, y, a, k, name })),
  links: [{ a: 0, b: 1, k: "in" }, { a: 0, b: 2, k: "in" }, { a: 0, b: 3, k: "mate" }, { a: 0, b: 4, k: "mate" }, { a: 0, b: 5, k: "want" }, { a: 0, b: 6, k: "want" }, { a: 1, b: 6, k: "mutual" }],
  legend: { in: 2, mate: 2, want: 2, other: 42 },
  mutual: { a: "伊藤 直子", b: "王 磊" },
};
/** #49 AGT。 */
const AGENDA: NsVenueVM["agenda"] = {
  sub: "18:30–21:30 · 勝どきビュータワー 2F",
  rows: ([["18:30", "受付・名刺交換", "", "", "done"], ["19:00", "開会あいさつ", "日中创新创业协会 会長", "", "done"], ["19:15", "登壇：日本でブランドを立ち上げる", "越境 EC 創業者 · 15分 + 質疑", "", "done"],
    ["19:45", "テーブルトーク Round 1", "テーマ「資金調達」", "3", "now"], ["20:25", "テーブルトーク Round 2", "テーマ「日本進出」", "7", "round"], ["21:00", "フリー交流", "", "", ""], ["21:30", "終了", "", "", ""]] as const)
    .map(([at, title, detail, tb, state]): NsVenueAgendaRow => ({ at, title, detail: detail || null, state, myTable: tb ? tableN(tb) : null })),
};
/** #47 PERSON_M（陳 思遠 · 話題あり · メモあり · 底部「人脈に追加」）。 */
const PERSON47: NsVenuePersonDetail = {
  id: "陳 思遠", name: "陳 思遠", sub: "越境 EC · 創業者",
  fit: { main: "あなたの会いたい「起業家」です", basis: { t: VX.sharedAt, p: { round: "Round 2", n: "7" } } },
  rows: [{ icon: "flag", l: PPX.purpose, v: "物流パートナー探し" }, { icon: "users", l: PPX.wants, v: "物流・倉庫の事業会社" }, { icon: "hand", l: PPX.offer, v: "中国 EC の販路" }, { icon: "msg", l: PPX.topics, v: "越境 EC · 日本進出" }],
  topic: ["「越境 EC で日本の倉庫を選ぶとき、何を一番見ていますか？」", "「物流パートナーは、もう候補がありますか？」"],
  memo: "倉庫選びのチェックリストを送る · 来週 30 分話す", memoAt: "20:41",
  contact: { text: VX.contactAfterAdd }, addBar: true,
};
/** #48 RMPS_M：#44 的 陳 思遠 面板去掉「おすすめの理由」、申込内容 2 行、連絡先 1 行，加メモ。 */
function recordMemo(): RecordVM {
  const vm = nsVenueRecordFixture();
  const people = vm.people.map((p) => (p.id === "陳 思遠" ? { ...p, why: "" } : p));
  const d = vm.fixture!.details["陳 思遠"]!;
  return { ...vm, people, recs: vm.recs.map((p) => (p.id === "陳 思遠" ? { ...p, why: "", mobileWhy: "" } : p)),
    fixture: { ...vm.fixture!, details: { ...vm.fixture!.details, "陳 思遠": { answers: d.answers.slice(0, 2), contacts: d.contacts.slice(0, 1), memo: "倉庫選びのチェックリストを送る · 来週 30 分話す" } } } };
}

/** 12-06 #48：横幅示例（おすすめの 5人 · 陳 思遠・張 雨涵・劉 洋 ほか）；#50：预选 張 雨涵・劉 洋・小林 誠。 */
function recordBanner() { const vm = nsVenueRecordFixture(); return { n: 5, people: ["陳 思遠", "張 雨涵", "劉 洋"].flatMap((n) => vm.people.filter((p) => p.name === n)) }; }
const BASE = { record: { full: nsVenueRecordFixture(), empty: nsVenueRecordFixture(true), memo: recordMemo(), banner: recordBanner(), select: ["張 雨涵", "劉 洋", "小林 誠"] }, eventId: "e5", title: "日中創業交流会 Vol.5 · 東京", short: "日中創業交流会 Vol.5" };
const live = (added: number, now: number, pct: number, remain: number) => ({ cover: PX(31558042), coverM: PX(31558042, 200), place: { t: VX.placeChecked, p: { place: "勝どきビュータワー 2F ラウンジ", n: 23 } }, added, now, pct, remain });
const liveSub = (time: string, i: number): NsMsg => ({ j: [time, { t: VX.roundOf, p: { i, n: 2 } }] });
const EMPTY = { qr: null, flow: { range: "18:30–21:30", start: "18:30", end: "21:30", items: FLOW }, seats: [], recBrief: null, live: null, counts: { recs: 8, all: 48 }, table: null, rounds: [T1, T2], next: null, wanted: null, later: null, recs: RECS5, all: ALL, allSkeleton: 2, mobileCards: [], mobileTab: 0, toast: null, msg: null, map: null, agenda: AGENDA, facts: {} } satisfies Partial<NsVenueVM>;

export function nsVenueDesignFixture(variant: NsVenueFixtureVariant = "before"): NsVenueVM {
  if (variant === "before") {
    return {
      ...BASE, ...EMPTY, mode: "before",
      sub: { j: [{ t: VX.startsToday, p: { time: "18:30" } }, "勝どきビュータワー 2F"] },
      qr: qr("23", "中村 拓也"),
      seats: [
        { round: "Round 1", table: tableN(3), small: { t: VX.seatSmall, p: { time: "19:45", v: "資金調達" } } },
        { round: "Round 2", table: tableN(7), small: "20:25" },
      ],
      recBrief: { count: { t: VX.nFromSignups, p: { n: 6 } }, people: [P("張", "張 雨涵", "ハルモニア · CEO", tag("goal", VX.founder), null), P("伊", "伊藤 直子", "東都ベンチャーズ · パートナー", tag("goal", VX.investor), null), P("佐", "佐藤 健", "ブルーム証券 · 法人営業", KNOWN, null)] },
    };
  }
  const nextR = { title: VX.next, sub: { t: VX.fromSignupsN, p: { n: 8 } }, see: VX.seeAllRecs, people: NEXTS, rich: false };
  if (variant === "late") {
    return {
      ...BASE, ...EMPTY, mode: "late", sub: liveSub("20:05", 1), live: live(0, 3, 50, 20), table: TL, rounds: [TL, T2],
      next: { title: VX.recs, sub: VX.fromSignups, see: VX.seeAll, people: RECS_L, rich: true },
      qr: qr("49", null),
      later: { at: "20:25", label: "Round 2", small: VX.hostSets, note: VX.seatShowsHere },
      mobileCards: ["table", "qr", "later"],
    };
  }
  if (variant === "r2") {
    return {
      ...BASE, ...EMPTY, mode: "live", sub: liveSub("20:31", 2), live: live(2, 4, 18, 29), table: T2, next: nextR,
      wanted: { met: 3, total: 6, rows: WANT2 }, mobileCards: ["table", "next"], mobileTab: 1,
      toast: { t: VX.addedToast, p: { name: "伊藤 直子" } },
    };
  }
  return {
    ...BASE, ...EMPTY, mode: "live", sub: liveSub("19:53", 1), live: live(1, 3, 20, 32), table: T1, next: nextR,
    wanted: { met: 2, total: 6, rows: WANT1 }, mobileCards: ["table", "want"], mobileTab: variant === "recs" ? 2 : variant === "all" || variant === "map" ? 3 : 0,
    ...(variant === "map" ? { map: MAP, open: { view: "map" as const } } : variant === "person" ? { open: { view: "person" as const, id: PERSON47.id, detail: PERSON47 } } : variant === "agenda" ? { open: { view: "agenda" as const } } : {}),
  };
}
