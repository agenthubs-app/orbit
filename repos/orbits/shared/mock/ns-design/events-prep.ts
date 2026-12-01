// 会う準備（新风格 · events-detail 稿 #9 / 手机 10–11）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-eventPrep，非生产）用。
// 界面文字写成 { ja, zh, en }（ja = 设计稿原文）；人名、公司等数据是 string。`?nsfx=topic` = 手机画板 11（話題 底部面板）。
import type { NsPrepFixtureVariant, NsPrepPerson, NsPrepVM } from "../../../app/(app)/app/orbit-ns/events/prep/prep-vm";
import { PX } from "../../../app/(app)/app/orbit-ns/events/prep/prep-copy";

const goal = { k: "goal", l: { ja: "起業家", zh: "创业者", en: "Founder" } };
const inv = { k: "goal", l: { ja: "投資家", zh: "投资人", en: "Investors" } };
const known = { k: "offer", l: PX.known };
const p = (id: string, a: string, name: string, nameM: string, sub: string, tag: NsPrepPerson["tag"], why: string, hist: NsPrepPerson["hist"]): NsPrepPerson => ({
  id, a, seed: null, name, nameM, sub, tag, why, hist,
  whyLong: "プランの「起業家」· 日本の物流パートナーを探している", whyBasis: PX.fromSignup,
  opener: "「越境 EC で日本の倉庫を選ぶとき、何を一番見ていますか？」", openerBasis: PX.openerAi,
});

export function nsPrepDesignFixture(variant: NsPrepFixtureVariant = "default"): NsPrepVM {
  return {
    eventId: "fx-event",
    backLabel: "日中創業交流会 Vol.5",
    sub: { j: [{ t: PX.tomorrowAt, p: { time: "18:30" } }, "勝どきビュータワー 2F"] },
    mapUrl: "https://maps.example.com",
    until: { big: 1, unit: "dh", rest: 3 },
    cards: { left: 8, rec: 15 },
    people: [
      p("p1", "陳", "陳 思遠", "陳 ●●", "越境 EC · 創業者", goal, "日本の物流パートナーを探しています", null),
      p("p2", "林", "林 美和", "林 ●●", "不動産ファンド · VP", inv, "クロスボーダー案件に投資しています", null),
      p("p3", "王", "王 磊", "王 磊", "華信キャピタル · アソシエイト", known, "シード〜シリーズA の中日案件", { icon: "card", l: "名刺", d: "6/21 第4回" }),
      p("p4", "佐", "佐藤 健", "佐藤 健", "ブルーム証券 · 法人営業", known, "IPO 準備の相談に乗れます", { icon: "mail", l: "メール", d: "10/14" }),
      p("p5", "張", "張 雨涵", "張 ●●", "ハルモニア · CEO", goal, "シリーズA 調達済み。採用の話がしたい", null),
      p("p6", "伊", "伊藤 直子", "伊藤 ●●", "東都ベンチャーズ · パートナー", inv, "SaaS・製造業 DX に投資", { icon: "msg", l: "面談", d: "9/28" }),
    ],
    follow: { when: "12/7（日）10:00" },
    seat: { publish: "12/6 17:30", rounds: [{ l: "Round 1", v: "19:45–20:25" }, { l: "Round 2", v: "20:25–21:00" }], hint: null },
    checklist: [
      { key: "cards", label: { t: PX.clCards, p: { n: 15 } }, done: false },
      { key: "intro", label: { j: [PX.clIntro, PX.clIntroAi] }, done: true },
      { key: "materials", label: { j: [PX.clMaterials, "事業計画書 v3 のリンク"] }, done: true },
      { key: "qr", label: PX.clQr, done: true },
      { key: "return", label: { j: [PX.clReturn, { t: PX.ends, p: { time: "21:30" } }] }, done: false },
    ],
    sheetIndex: variant === "topic" ? 0 : null,
  };
}
