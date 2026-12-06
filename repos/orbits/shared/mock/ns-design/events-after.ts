// 会後 · ふりかえり（新风格 · events-detail 稿 #18 / #19 / #21 / #22，手机 23 / 24 / 26 / 27）的设计稿示例数据。
// 12-06 会った人を人脈に追加：电脑 #43–#47 / 手机 #51–#55（`?nsfx=add|pick|industry|norec|done`）。
// 只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-eventAfter，非生产）用。`?nsfx=empty|many|draft`（默认 = 少量）。
import { AX } from "../../../app/(app)/app/orbit-ns/events/after/after-copy";
import type { NsAddPerson, NsAddTag, NsAfterAdd, NsAfterDraft, NsAfterFixtureVariant, NsAfterStep, NsAfterVM } from "../../../app/(app)/app/orbit-ns/events/after/after-vm";

const PX = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800`;
const step = (id: string, a: string, name: string, sub: string, subM: string, draft: string | null, date: string, plan: string | null): NsAfterStep =>
  ({ id, a, seed: null, name, sub, subM, checked: draft !== null, draft: draft === null ? null : draft === "お礼" ? AX.thanks : draft, date, followupDate: "2026-12-09", plan, planKey: plan });

const DRAFT: NsAfterDraft = {
  stepId: "s1", a: "陳", seed: null, name: "陳 思遠", sub: "越境 EC · 創業者 · 12/6 に人脈に追加", to: "chen.siyuan@example.com",
  subject: "昨日はありがとうございました（日中創業交流会 Vol.5）",
  body: "陳さん\n\n昨日はテーブル 7 でご一緒できてうれしかったです。Lineup の中村です。\nお話しした、日本の倉庫選びのチェックリストをお送りします。\n\n物流パートナーの件、もしよければ来週 30分ほどお話しできませんか。\n候補：12/9（火）10:00 / 12/10（水）14:00\n\n中村 拓也",
  basis: "根拠：会場のメモ「倉庫選び · 資料を送る」· Round 2 テーブル 7",
};

// 12-06 · 设计稿 RECS7 / ALL7 / NOREC7（电脑）与手机同名数组（手机：会社只写会社、理由是短句）。
const W = (r: number, tb: string | null) => (tb ? { t: { ja: "テーブル {n}", zh: "{n} 号桌", en: "Table {n}" }, p: { n: tb } } : { t: { ja: "Round {r} で同席", zh: "Round {r} 同桌", en: "Same table in Round {r}" }, p: { r } });
const P = (id: string, a: string, name: string, sub: string, subM: string, why: string, whyM: string, where: NsAddPerson["where"], tags: NsAddTag[], industry: string, known = false): NsAddPerson =>
  ({ id, a, seed: null, name, sub, subM, why, whyM, where, tags, industry, known, contactId: null });
const CHEN = P("p-chen", "陳", "陳 思遠", "越境 EC · 創業者", "越境 EC", "日本の物流パートナーを探しています。あなたの「製造業の PoC 支援」と重なります", "日本の物流パートナーを探しています", W(2, null), ["rec", "wanted", "same"], "EC・物流");
const ZHANG = P("p-zhang", "張", "張 雨涵", "ハルモニア · CEO", "ハルモニア", "シリーズA 調達済み。エンジニア採用の相談先を探しています", "エンジニア採用の相談先を探しています", W(1, null), ["rec", "wanted", "same"], "SaaS");
const LIU = P("p-liu", "劉", "劉 洋", "深圳ハードウェア · 日本代表", "深圳ハードウェア", "日本法人を立ち上げたばかり。法人設立の経験が役に立ちます", "日本法人を立ち上げたばかり", W(0, "E"), ["rec", "wanted"], "ハードウェア");
const LIN = P("p-lin", "林", "林 美和", "不動産ファンド · VP", "不動産ファンド", "クロスボーダー案件に投資。シード〜シリーズA を見ています", "シード〜シリーズA を見ています", W(1, null), ["rec", "same"], "不動産・金融");
const SHIMIZU = P("p-shimizu", "清", "清水 玲奈", "日新商事 · 新規事業", "日新商事", "中国市場との協業先を探しています", "中国市場との協業先を探しています", W(0, "D"), ["rec"], "商社");
const ITO = P("p-ito", "伊", "伊藤 直子", "東都ベンチャーズ · パートナー", "東都ベンチャーズ", "SaaS・製造業 DX に投資。あなたの目標「VC・投資家」に当てはまります", "SaaS・製造業 DX に投資", null, ["rec", "wanted", "same"], "VC", true);
const TAKA = P("p-taka", "高", "高橋 誠", "M&A アドバイザー", "M&A アドバイザー", "", "", null, ["same"], "M&A・コンサル");
const WANG = P("p-wang", "王", "王 磊", "華信キャピタル · アソシエイト", "華信キャピタル", "", "", null, ["same"], "VC", true);
const KOBA = P("p-koba", "小", "小林 誠", "クロスリンク · COO", "クロスリンク", "", "", null, ["wanted"], "SaaS");
const ZHOU = P("p-zhou", "周", "周 婷", "杭州デザイン · 代表", "杭州デザイン", "", "", null, ["wanted"], "デザイン");
const RECS = [CHEN, ZHANG, LIU, LIN, SHIMIZU, ITO];
const ALL = [CHEN, ZHANG, LIU, LIN, SHIMIZU, ITO, TAKA, WANG, KOBA, ZHOU];
const noRec = (p: NsAddPerson): NsAddPerson => ({ ...p, tags: p.tags.filter((k) => k !== "rec") });
const INDUSTRIES = [["SaaS", 9], ["EC・物流", 6], ["VC", 7], ["不動産・金融", 5], ["製造業", 5], ["ハードウェア", 4], ["未設定", 12]].map(([label, n]) => ({ label: String(label), n: Number(n) }));
function addFixture(variant: NsAfterFixtureVariant): NsAfterAdd | null {
  const counts = { rec: 6, same: 6, wanted: 6 };
  const base = { total: 48, counts, industries: INDUSTRIES, pending: [ZHANG, LIU, SHIMIZU] };
  if (variant === "few") return { source: "recs", list: RECS, ...base };
  if (variant === "add") return { source: "recs", list: RECS, ...base, fixture: { pool: ALL } };
  if (variant === "pick") return { source: "recs", list: RECS, ...base, fixture: { pool: ALL, open: "pick", selected: 7, pages: 5 } };
  if (variant === "industry") return { source: "recs", list: RECS, ...base, fixture: { pool: ALL, open: "industry", selected: 7, filter: "same" } };
  if (variant === "norec") return { source: "same", list: [CHEN, ZHANG, LIN, ITO, TAKA, WANG].map(noRec), ...base, counts: { rec: 0, same: 6, wanted: 6 }, pending: [], fixture: { pool: ALL.map(noRec) } };
  if (variant === "done") return { source: "recs", list: RECS, ...base, fixture: { pool: ALL, done: { n: 7, people: [CHEN, ZHANG, LIU, LIN, SHIMIZU, TAKA, KOBA] } } };
  return null;
}

export function nsAfterDesignFixture(variant: NsAfterFixtureVariant = "few"): NsAfterVM {
  const many = variant === "many";
  const fresh = ["add", "pick", "industry", "norec", "done"].includes(variant);
  const empty = variant === "empty" || fresh;
  const few = [
    step("s1", "陳", "陳 思遠", "越境 EC · 創業者", "越境 EC", "資料の送付", "12/9（火）", "Step 2 · 協業先"),
    step("s2", "伊", "伊藤 直子", "東都ベンチャーズ", "東都ベンチャーズ", "面談の候補", "12/10（水）", "Step 3 · 投資家リスト"),
  ];
  const steps: NsAfterStep[] = many ? [
    ...few,
    step("s3", "林", "林 美和", "不動産ファンド · VP", "不動産ファンド", "お礼", "12/10（水）", "Step 3 · 投資家リスト"),
    step("s4", "張", "張 雨涵", "ハルモニア · CEO", "ハルモニア", "採用の相談", "12/11（木）", null),
    step("s5", "王", "王 磊", "華信キャピタル", "華信キャピタル", "お礼", "12/11（木）", "Step 3 · 投資家リスト"),
    step("s6", "劉", "劉 洋", "深圳ハードウェア", "深圳ハードウェア", null, "12/12（金）", null),
    step("s7", "清", "清水 玲奈", "日新商事 · 新規事業", "日新商事", null, "12/12（金）", null),
    step("s8", "山", "山本 彩", "グロース会計事務所", "グロース会計事務所", null, "12/15（月）", null),
  ] : empty ? [
    step("x1", "清", "清水 玲奈", "日新商事 · 新規事業", "日新商事", "お礼", "12/9（火）", "Step 2 · 協業先"),
    step("x2", "王", "王 磊", "華信キャピタル", "華信キャピタル", "お礼", "12/10（水）", null),
  ] : [...few, step("s3", "林", "林 美和", "不動産ファンド · VP", "不動産ファンド", null, "12/12（金）", null)];
  return {
    eventId: "fx-event",
    backLabel: "日中創業交流会 Vol.5",
    sub: { t: AX.ended, p: { when: "12/6（土）21:30" } },
    layout: many ? "many" : empty ? "empty" : "few",
    kpis: empty ? [] : [
      { l: AX.tablemates, n: many ? 7 : 5, u: AX.people, avs: (many ? ["陳", "伊", "林"] : ["林", "陳", "伊"]).map((a) => ({ a, seed: null })) },
      { l: AX.added, n: many ? 24 : 3, u: AX.people, pb: many ? 100 : 60 },
      { l: AX.colThanks, n: many ? 5 : 2, u: AX.items, pips: many ? { n: 5, on: 5 } : { n: 3, on: 2 } },
    ],
    met: many || empty ? [] : [
      { no: "3", title: "Round 1 · テーブル 3", sub: "テーマ「資金調達」", people: [
        { a: "林", seed: null, name: "林 美和", sub: "不動産ファンド · VP", st: "added" },
        { a: "王", seed: null, name: "王 磊", sub: "華信キャピタル", st: "in" },
        { a: "張", seed: null, name: "張 雨涵", sub: "ハルモニア · CEO", st: "add" },
      ] },
      { no: "7", title: "Round 2 · テーブル 7", sub: "テーマ「日本進出」· 林 美和 も同席", people: [
        { a: "陳", seed: null, name: "陳 思遠", sub: "越境 EC · 創業者", st: "added" },
        { a: "伊", seed: null, name: "伊藤 直子", sub: "東都ベンチャーズ", st: "added" },
      ] },
    ],
    summary: empty ? null : many
      ? { text: "陳さんとは物流、伊藤さんとはシリーズA の話が中心でした。", label: AX.ai, basis: "根拠：席の記録 · 会場のメモ", editable: true }
      : { text: "同じテーブルの投資家 2名（林さん・伊藤さん）と話せました。伊藤さんとは 12/10 の面談候補を出しています。陳さんとは物流の話で意気投合、資料を送る約束をしました。", label: AX.aiEdit, basis: "根拠：席の記録 · 会場のメモ 2件", editable: true },
    steps,
    tabs: many ? { all: 24, checked: 5, notDrafted: 19 } : null,
    add: addFixture(variant),
    voice: true,
    makeDraft: true,
    event: { cover: PX(29241211), title: "日中創業交流会 Vol.5", sub: "12/6（土）· 参加者 48名" },
    confirmed: false,
    draftOpen: variant === "draft" ? DRAFT : null,
    drafts: [DRAFT],
  };
}
