// 参加者一覧 / 人のページ（新风格 · events-detail 稿 #5，手机 6）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-eventPeople，非生产）用。
// `?nsfx=person` = 手机画板 6（人のページ · 開催前，名前は姓だけ）。
import { PPX } from "../../../app/(app)/app/orbit-ns/events/people/people-copy";
import type { NsPeopleFixtureVariant, NsPeoplePerson, NsPeopleVM } from "../../../app/(app)/app/orbit-ns/events/people/people-vm";

const FOUNDER = { ja: "起業家", zh: "创业者", en: "Founder" };
const INVESTOR = { ja: "投資家", zh: "投资人", en: "Investors" };
const p = (id: string, a: string, name: string, sub: string, group: NsPeoplePerson["group"], tag: NsPeoplePerson["tag"]["l"], note: string, hist: NsPeoplePerson["hist"] = null): NsPeoplePerson =>
  ({ id, a, seed: null, name, nameM: name, sub, group, tag: { k: group === "goal" ? "goal" : group === "known" ? "offer" : "plain", l: tag }, note, hist, act: group === "known" ? "in" : "add" });

export function nsPeopleDesignFixture(variant: NsPeopleFixtureVariant = "default"): NsPeopleVM {
  return {
    eventId: "fx-event",
    backLabel: "日中創業交流会 Vol.5",
    counts: { planFit: 10, known: 2, all: 48 },
    mix: { say: { n: 6 }, parts: [{ l: FOUNDER, n: 18, c: "a1" }, { l: INVESTOR, n: 11, c: "a2" }, { l: { ja: "事業会社", zh: "企业", en: "Corporate" }, n: 9, c: "a3" }, { l: PPX.other, n: 10, c: "a4" }] },
    bulk: true,
    people: [
      p("p1", "陳", "陳 思遠", "越境 EC · 創業者", "goal", FOUNDER, "日本の物流パートナーを探しています"),
      p("p2", "林", "林 美和", "不動産ファンド · VP", "goal", INVESTOR, "クロスボーダー案件に投資しています"),
      p("p5", "張", "張 雨涵", "ハルモニア · CEO", "goal", FOUNDER, "シリーズA 調達済み。採用の話がしたい"),
      p("p7", "伊", "伊藤 直子", "東都ベンチャーズ · パートナー", "goal", INVESTOR, "SaaS・製造業 DX に投資", { icon: "msg", l: "面談", d: "9/28" }),
      p("p9", "劉", "劉 洋", "深圳ハードウェア · 日本代表", "goal", FOUNDER, "日本法人を立ち上げたばかり"),
      p("p3", "王", "王 磊", "華信キャピタル · アソシエイト", "known", PPX.known, "シード〜シリーズA の中日案件", { icon: "card", l: "名刺", d: "6/21 第4回" }),
      p("p4", "佐", "佐藤 健", "ブルーム証券 · 法人営業", "known", PPX.known, "IPO 準備の相談に乗れます", { icon: "mail", l: "メール", d: "10/14" }),
      p("p6", "高", "高橋 誠", "M&A アドバイザー", "other", PPX.other, "事業承継・M&A の相談"),
      p("p8", "清", "清水 玲奈", "日新商事 · 新規事業", "other", PPX.other, "中国市場との協業先を探す"),
      p("p10", "山", "山本 彩", "グロース会計事務所 · 税理士", "other", PPX.other, "外資の会社設立と税務"),
    ],
    totalForPager: 48,
    detail: {
      id: "p1", a: "陳", seed: null, name: "陳 思遠", nameM: "陳 ●●", sub: "越境 EC · 創業者",
      fit: { main: "プランの「起業家」に合います", mainM: "あなたの会いたい「起業家」です", basis: PPX.fromSignup, basisM: PPX.fromSignup },
      rows: [{ icon: "flag", l: PPX.purpose, v: "物流パートナー探し" }, { icon: "users", l: PPX.wants, v: "物流・倉庫の事業会社" }, { icon: "msg", l: { ja: "話題", zh: "话题", en: "Topic" }, v: "越境 EC · 日本進出" }, { icon: "hand", l: PPX.offer, v: "中国 EC の販路" }],
      rowsM: [{ icon: "flag", l: PPX.purpose, v: "物流パートナー探し" }, { icon: "users", l: PPX.wants, v: "物流・倉庫の事業会社" }, { icon: "hand", l: PPX.offer, v: "中国 EC の販路" }, { icon: "msg", l: PPX.topics, v: "越境 EC · 日本進出" }],
      topic: true,
      contact: { text: PPX.contactAfter },
    },
    personOpen: variant === "person",
    locked: null,
  };
}
