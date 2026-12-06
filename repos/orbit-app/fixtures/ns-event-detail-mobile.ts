// Design-only examples from events-detail-mobile.html. Never imported by the live screens.
import type { EventPersonDetail } from "../src/ns/pages/event-detail/ns-event-detail-model";
export const nsEventPersonFixture: EventPersonDetail = {
  name: "陳 ●●",
  sub: "越境 EC · 創業者",
  fit: { main: "あなたの会いたい「起業家」です", basis: "申込内容より" },
  rows: [
    { icon: "flag", label: "参加目的", value: "物流パートナー探し" },
    { icon: "users", label: "会いたい人", value: "物流・倉庫の事業会社" },
    { icon: "hand", label: "提供できること", value: "中国 EC の販路" },
    { icon: "msg", label: "話したいテーマ", value: "越境 EC · 日本進出" },
  ],
  contact: { text: "会のあとに表示されます" },
  fixtureTopic: true,
};

// B1 mobile design examples; live models never import this file.
import type {
  NsEvDetailVM,
  NsEvPerson,
} from "../src/ns/pages/event-detail/ns-event-detail-data";

const PX = (id: number) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800`;
const P = (
  a: string,
  name: string,
  sub: string,
  tag?: [string, string],
  note?: string,
): NsEvPerson => ({
  id: `${a}-${name}`,
  a,
  name,
  sub,
  tag: tag ? { k: tag[0], l: tag[1] } : null,
  note: note ?? null,
});

const HOST: NsEvDetailVM["host"] = {
  name: "日中创新创业协会",
  a: "日",
  seed: null,
  editions: 5,
  mine: 2,
  organizerId: "fx-org",
  page: "/app/events",
  following: true,
  next: null,
  past: [
    { date: "6/21", title: "第4回 中日创业交流会", n: 41 },
    { date: "5/24", title: "第3回 中日创业交流会", n: 36 },
  ],
};
const MD5 = [
  "## 【Vol.5｜60名限定】日中の起業家と投資家が、テーブルで話す夜",
  "中国と日本で事業をつくる起業家、投資家、大企業の新規事業担当が集まる月例の交流会です。今回は「日本でブランドを立ち上げる」をテーマに登壇 1 本と、テーブルトークを 2 ラウンド行います。",
  "## こんな方に",
  "- 日本での資金調達・法人設立を考えている起業家\n- クロスボーダー案件を探している投資家・CVC\n- 中国市場との協業を検討している事業会社の方",
  "席とテーマは主催者が決めます。開始 1 時間前に Orbit でお知らせします。",
].join("\n\n");
const AG5: NsEvDetailVM["agenda"] = [
  { at: "18:30", title: "受付・名刺交換", cls: "" },
  {
    at: "19:00",
    title: "開会あいさつ",
    detail: "日中创新创业协会 会長",
    cls: "",
  },
  {
    at: "19:15",
    title: "登壇：日本でブランドを立ち上げる",
    detail: "越境 EC 創業者 · 15分 + 質疑",
    cls: "",
  },
  {
    at: "19:45",
    title: "テーブルトーク Round 1",
    detail: "テーマは席ごとに主催者が設定",
    cls: "",
  },
  { at: "20:25", title: "テーブルトーク Round 2", cls: "" },
  { at: "21:00", title: "フリー交流", cls: "" },
  { at: "21:30", title: "終了", cls: "" },
];
const ROWS_M: NsEvPerson[] = [
  P(
    "陳",
    "陳 ●●",
    "越境 EC · 創業者",
    ["goal", "起業家"],
    "日本の物流パートナーを探しています",
  ),
  P(
    "林",
    "林 ●●",
    "不動産ファンド · VP",
    ["goal", "投資家"],
    "クロスボーダー案件に投資しています",
  ),
  P(
    "王",
    "王 磊",
    "華信キャピタル · アソシエイト",
    ["offer", "知り合い"],
    "シード〜シリーズA の中日案件",
  ),
  P(
    "佐",
    "佐藤 健",
    "ブルーム証券 · 法人営業",
    ["offer", "知り合い"],
    "IPO 準備の相談に乗れます",
  ),
  P(
    "張",
    "張 ●●",
    "ハルモニア · CEO",
    ["goal", "起業家"],
    "シリーズA 調達済み。採用の話がしたい",
  ),
  P(
    "高",
    "高橋 ●●",
    "M&A アドバイザー",
    ["plain", "その他"],
    "事業承継・M&A の相談",
  ),
  P(
    "伊",
    "伊藤 ●●",
    "東都ベンチャーズ · パートナー",
    ["goal", "投資家"],
    "SaaS・製造業 DX に投資",
  ),
  P(
    "清",
    "清水 ●●",
    "日新商事 · 新規事業",
    ["plain", "その他"],
    "中国市場との協業先を探す",
  ),
  P(
    "劉",
    "劉 ●●",
    "深圳ハードウェア · 日本代表",
    ["goal", "起業家"],
    "日本法人を立ち上げたばかり",
  ),
  P(
    "山",
    "山本 ●●",
    "グロース会計事務所 · 税理士",
    ["plain", "その他"],
    "外資の会社設立と税務",
  ),
];
const AV = (a: string): NsEvPerson => ({ id: a, a, name: a, sub: "" });

const OPEN: NsEvDetailVM = {
  eventId: "fx-event",
  state: "open",
  badge: "open",
  menu: false,
  cover: PX(29241211),
  month: 12,
  day: 6,
  title: "日中創業交流会 Vol.5 · 東京",
  host: HOST,
  when: "12/6（土）18:30–21:30",
  whenShort: "12/6（土）18:30",
  venue: "勝どきビュータワー 2F ラウンジ",
  fee: { yen: 3000 },
  capacity: { kind: "cap", n: 60 },
  kpis: [
    { k: "until", days: 7 },
    { k: "deadline", date: "12/4", tail: "（木）23:59" },
    { k: "groups", date: "12/6", hm: "17:30" },
    { k: "known", n: 2, avs: [AV("王"), AV("佐")] },
  ],
  kpisM: [
    { k: "until", days: 7 },
    { k: "deadline", date: "12/4", tail: "（木）23:59" },
  ],
  intro: MD5,
  agenda: AG5,
  agendaRange: "18:30–21:30",
  join: { seats: { n: 48, cap: 60 }, review: false, action: "register" },
  rel: [
    {
      icon: "users",
      main: "会いたい人 · 投資家 4名 · 起業家 6名",
      bold: "4",
      basis: "申込者のプロフィールより",
    },
    {
      icon: "target",
      main: "目標の「資金調達」に近いテーマ",
      basis: "イベント説明より",
    },
  ],
  people: { kind: "gate", total: 48 },
  peopleM: { kind: "list", total: 48, rows: ROWS_M },
  mine: null,
  ppl: null,
  known: [],
  ended: null,
  lockNote: true,
  cancel: {
    fee: 3000,
    wanted: 6,
    sub: "12/6（土）18:30 · 勝どきビュータワー 2F",
  },
};
const FEW: NsEvDetailVM = {
  ...OPEN,
  cover: PX(31558042),
  month: 1,
  day: 24,
  title: "日中創業交流会 Vol.6 · 新年会",
  when: "1/24（土）14:00–17:30",
  whenShort: "1/24（土）14:00",
  venue: "新橋（会場は申込者に連絡）",
  fee: { yen: null },
  kpis: [
    { k: "until", days: 56 },
    { k: "deadline", date: "1/22", tail: "（木）23:59" },
    { k: "applied", n: 0, cap: 60 },
  ],
  kpisM: [
    { k: "until", days: 56 },
    { k: "deadline", date: "1/22", tail: "（木）" },
    { k: "applied", n: 0, cap: 60 },
  ],
  intro: "新年最初の交流会です。詳細は決まり次第お知らせします。",
  agenda: [],
  agendaRange: null,
  join: { seats: null, review: false, action: "register" },
  rel: [
    {
      icon: "target",
      main: "目標の「資金調達」に近いテーマ",
      basis: "イベント説明より",
    },
  ],
  people: { kind: "sample" },
  peopleM: undefined,
  lockNote: false,
};
const FLOW: NonNullable<
  NonNullable<NsEvDetailVM["mine"]>["timeline"]
>["items"] = [
  { at: "18:30", label: "受付", flex: 30, em: "受付番号 23" },
  { at: "19:00", label: "開会", flex: 15 },
  { at: "19:15", label: "登壇", flex: 30 },
  { at: "19:45", label: "Round 1", flex: 40, round: true },
  { at: "20:25", label: "Round 2", flex: 35, round: true },
  { at: "21:00", label: "フリー交流", flex: 30 },
];
const GOING: NsEvDetailVM = {
  ...OPEN,
  state: "going",
  badge: "going",
  menu: true,
  kpis: [
    { k: "until", days: 7 },
    { k: "going", n: 48, cap: 60 },
    { k: "wanted", n: 10, avs: [AV("陳"), AV("林"), AV("張")] },
    { k: "known", n: 2, avs: [AV("王"), AV("佐")] },
  ],
  kpisM: [
    { k: "until", days: 7 },
    { k: "going", n: 48, cap: 60 },
  ],
  join: null,
  rel: [],
  people: null,
  peopleM: { kind: "list", total: 48, rows: ROWS_M },
  mine: {
    say: "prep",
    prepLeft: 2,
    timeline: { pub: { at: "17:30", done: false }, items: FLOW, end: "21:30" },
    note: "publish",
    publishAt: "12/6 17:30",
    prep: { done: 2, total: 4, next: "「求めていること」を書く" },
    venueMode: false,
    goPrep: true,
    report: false,
  },
  ppl: {
    total: 48,
    say: "起業家と投資家で 6 割 · 会いたい人はこの 2 つから",
    mix: [
      { label: "起業家", n: 18 },
      { label: "投資家", n: 11 },
      { label: "事業会社", n: 9 },
      { label: "その他", n: 10 },
    ],
    picks: [
      P(
        "陳",
        "陳 思遠",
        "越境 EC · 創業者",
        ["goal", "起業家"],
        "日本の物流パートナーを探しています",
      ),
      P(
        "林",
        "林 美和",
        "不動産ファンド · VP",
        ["goal", "投資家"],
        "クロスボーダー案件に投資しています",
      ),
      P(
        "張",
        "張 雨涵",
        "ハルモニア · CEO",
        ["goal", "起業家"],
        "シリーズA 調達済み。採用の話がしたい",
      ),
    ],
    picksM: [
      P(
        "陳",
        "陳 ●●",
        "越境 EC · 創業者",
        ["goal", "起業家"],
        "日本の物流パートナーを探しています",
      ),
      P(
        "林",
        "林 ●●",
        "不動産ファンド · VP",
        ["goal", "投資家"],
        "クロスボーダー案件に投資しています",
      ),
      P(
        "張",
        "張 ●●",
        "ハルモニア · CEO",
        ["goal", "起業家"],
        "シリーズA 調達済み。採用の話がしたい",
      ),
    ],
  },
  known: [
    P("王", "王 磊", "華信キャピタル · 6/21 第4回で名刺交換"),
    P("佐", "佐藤 健", "ブルーム証券 · 10/14 にメール"),
  ],
};
const TODAY: NsEvDetailVM = {
  ...GOING,
  state: "today",
  kpis: [{ k: "starts", hm: "18:30" }, ...GOING.kpis.slice(1)],
  kpisM: [{ k: "starts", hm: "18:30" }, GOING.kpisM[1]!],
  mine: {
    say: "published",
    prepLeft: 0,
    timeline: {
      pub: { at: "17:30", done: true },
      items: FLOW.map((x) =>
        x.label === "Round 1"
          ? { ...x, seat: "テーブル 3" }
          : x.label === "Round 2"
            ? { ...x, seat: "テーブル 7" }
            : x,
      ),
      end: "21:30",
    },
    note: {
      data: "席とテーマは主催者が決めました · Round 1 のテーマは「資金調達」",
    },
    publishAt: "12/6 17:30",
    prep: null,
    venueMode: true,
    goPrep: false,
    report: true,
  },
};
const ENDED: NsEvDetailVM = {
  ...OPEN,
  state: "ended",
  badge: "ended",
  cover: PX(19020778),
  month: 6,
  day: 21,
  title: "第4回 中日创业交流会",
  when: "6/21（土）18:30–21:30",
  whenShort: "6/21（土）18:30",
  capacity: { kind: "attended", n: 41 },
  host: {
    ...HOST,
    next: { date: "12/6（土）", title: "Vol.5", open: true },
    past: [
      { date: "5/24", title: "第3回 中日创业交流会", n: 36 },
      { date: "4/25", title: "第2回 中日创业交流会", n: 33 },
    ],
  },
  kpis: [
    { k: "met", n: 3, avs: [AV("王"), AV("高"), AV("清")] },
    { k: "meetings", n: 0 },
    { k: "next", done: 2, total: 3 },
  ],
  kpisM: [
    { k: "met", n: 3, avs: [AV("王"), AV("高"), AV("清")] },
    { k: "meetings", n: 0 },
    { k: "next", done: 2, total: 3 },
  ],
  intro: [
    "## 第4回｜中日の資金調達、何が違う？",
    "中国と日本で資金調達を経験した起業家・投資家が、テーブルごとに実例を持ち寄る回です。登壇 1 本とテーブルトーク 2 ラウンド。",
    "参加対象：起業家、投資家、事業会社の新規事業担当。",
  ].join("\n\n"),
  agenda: [
    { at: "18:30", title: "受付・名刺交換", cls: "done" },
    { at: "19:00", title: "登壇：中日の資金調達の違い", cls: "done" },
    { at: "19:40", title: "テーブルトーク Round 1", cls: "done" },
    { at: "20:20", title: "テーブルトーク Round 2", cls: "done" },
    { at: "21:30", title: "終了", cls: "done" },
  ],
  join: null,
  rel: [],
  people: null,
  peopleM: undefined,
  lockNote: false,
  ended: {
    attended: true,
    date: "6/21（土）",
    checkInNo: "17",
    record: true,
    recap: true,
    met: [
      P("王", "王 磊", "華信キャピタル · テーブル 2"),
      P("高", "高橋 誠", "M&A アドバイザー · テーブル 2"),
      P("清", "清水 玲奈", "日新商事 · 新規事業 · テーブル 5"),
    ],
  },
};

/** 12-06 主催者が開いた：#59 終了（本人も参加）/ #60 開催前（数字 = 運営 overview 的示例值）。 */
const HOST_ENDED: NsEvDetailVM = {
  ...ENDED,
  menu: false,
  kpis: [
    { k: "hostCount", l: "attend", n: 41 },
    { k: "hostCount", l: "checkin", n: 38 },
    { k: "hostCount", l: "exchanges", n: 52 },
  ],
  kpisM: [
    { k: "hostCount", l: "attend", n: 41 },
    { k: "hostCount", l: "checkin", n: 38 },
    { k: "hostCount", l: "exchanges", n: 52 },
  ],
  ended: null,
  known: [],
  hosting: {
    report: { rate: 93, exchanges: 52 },
    applied: 41,
    checkedIn: 38,
    cap: null,
    todo: null,
    mine: { recap: { k: "recs", n: 5 }, record: "Round 1 · 2 テーブル C" },
  },
};
const HOST_OPEN: NsEvDetailVM = {
  ...OPEN,
  badge: "host",
  kpis: [
    { k: "until", days: 7 },
    { k: "going", n: 48, cap: 60 },
  ],
  kpisM: [
    { k: "until", days: 7 },
    { k: "going", n: 48, cap: 60 },
  ],
  join: null,
  rel: [],
  hosting: {
    report: null,
    applied: 48,
    checkedIn: 0,
    cap: 60,
    todo: { kind: "profile_incomplete", n: 7 },
    mine: null,
  },
};

export function nsEventDetailFixture(board: number): NsEvDetailVM {
  if (board === 59) return HOST_ENDED;
  if (board === 60) return HOST_OPEN;
  return board === 2
    ? FEW
    : board === 3 || board === 4
      ? GOING
      : board === 12
        ? TODAY
        : board === 27
          ? ENDED
          : OPEN;
}

import type { NsEventPrepVM } from "../src/ns/pages/event-detail/ns-event-prep-model";
import type { NsEventRegisterVM } from "../src/ns/pages/event-detail/ns-event-register-model";
export const nsEventPrepFixture: NsEventPrepVM = {
  back: "日中創業交流会 Vol.5",
  sub: "明日 18:30 · 勝どきビュータワー 2F",
  map: "https://maps.example.com",
  until: {
    big: 1,
    unit: "dh",
    rest: 3,
  },
  cards: 8,
  recommended: 15,
  publish: "12/6 17:30",
  rounds: [
    {
      label: "Round 1",
      value: "19:45–20:25",
    },
    {
      label: "Round 2",
      value: "20:25–21:00",
    },
  ],
  hint: null,
  people: [
    {
      id: "p1",
      initial: "陳",
      name: "陳 ●●",
      fullName: "陳 思遠",
      sub: "越境 EC · 創業者",
      note: "日本の物流パートナーを探しています",
      why: "プランの「起業家」· 日本の物流パートナーを探している",
      opener: "「越境 EC で日本の倉庫を選ぶとき、何を一番見ていますか？」",
      known: false,
      goal: true,
      tag: "起業家",
    },
    {
      id: "p2",
      initial: "林",
      name: "林 ●●",
      fullName: "林 美和",
      sub: "不動産ファンド · VP",
      note: "クロスボーダー案件に投資しています",
      why: "プランの「起業家」· 日本の物流パートナーを探している",
      opener: "「越境 EC で日本の倉庫を選ぶとき、何を一番見ていますか？」",
      known: false,
      goal: true,
      tag: "投資家",
    },
    {
      id: "p3",
      initial: "王",
      name: "王 磊",
      fullName: "王 磊",
      sub: "華信キャピタル · アソシエイト",
      note: "シード〜シリーズA の中日案件",
      why: "プランの「起業家」· 日本の物流パートナーを探している",
      opener: "「越境 EC で日本の倉庫を選ぶとき、何を一番見ていますか？」",
      known: true,
      goal: false,
      tag: "知り合い",
    },
    {
      id: "p4",
      initial: "佐",
      name: "佐藤 健",
      fullName: "佐藤 健",
      sub: "ブルーム証券 · 法人営業",
      note: "IPO 準備の相談に乗れます",
      why: "プランの「起業家」· 日本の物流パートナーを探している",
      opener: "「越境 EC で日本の倉庫を選ぶとき、何を一番見ていますか？」",
      known: true,
      goal: false,
      tag: "知り合い",
    },
    {
      id: "p5",
      initial: "張",
      name: "張 ●●",
      fullName: "張 雨涵",
      sub: "ハルモニア · CEO",
      note: "シリーズA 調達済み。採用の話がしたい",
      why: "プランの「起業家」· 日本の物流パートナーを探している",
      opener: "「越境 EC で日本の倉庫を選ぶとき、何を一番見ていますか？」",
      known: false,
      goal: true,
      tag: "起業家",
    },
    {
      id: "p6",
      initial: "伊",
      name: "伊藤 ●●",
      fullName: "伊藤 直子",
      sub: "東都ベンチャーズ · パートナー",
      note: "SaaS・製造業 DX に投資",
      why: "プランの「起業家」· 日本の物流パートナーを探している",
      opener: "「越境 EC で日本の倉庫を選ぶとき、何を一番見ていますか？」",
      known: false,
      goal: true,
      tag: "投資家",
    },
  ],
  follow: "12/7（日）10:00",
  checklist: [
    {
      key: "cards",
      label: "名刺を 15枚 用意する",
      done: false,
    },
    {
      key: "intro",
      label: "30秒の自己紹介 · AI 下書きを確認済み",
      done: true,
    },
    {
      key: "materials",
      label: "共有資料 · 事業計画書 v3 のリンク",
      done: true,
    },
    {
      key: "qr",
      label: "受付 QR を確認",
      done: true,
    },
    {
      key: "return",
      label: "帰りの時間を決める · 21:30 終了",
      done: false,
    },
  ],
  fixture: true,
};
export function nsEventRegisterFixture(board: number): NsEventRegisterVM {
  return {
    wechat: undefined,
    ...{
      phase: "ask",
      back: "日中創業交流会 Vol.5",
      event: {
        cover:
          "https://images.pexels.com/photos/29241211/pexels-photo-29241211.jpeg?auto=compress&cs=tinysrgb&w=800",
        title: "日中創業交流会 Vol.5",
        when: "12/6（土）18:30 · 勝どき",
        publish: "12/6 17:30",
      },
      editing: false,
      step: {
        index: 3,
        total: 5,
        remaining: 2,
      },
      prefilled: "会社・役職・業界は入力済みです",
      history: [
        {
          prompt: "今回の参加目的は？",
          answer: "資金調達の相談相手を探す",
        },
        {
          prompt: "会いたいのはどんな人ですか？",
          answer: "投資家（VC・CVC） · 資金調達済みの起業家",
        },
      ],
      question: {
        field: "valueOffered",
        prompt: "あなたが提供できることは？",
        help: "「提供できること」を足すと、相手からも声をかけられやすくなります",
        options: [
          "製造業の PoC 支援",
          "SaaS の事業計画レビュー",
          "日本での法人設立の経験",
        ],
        multi: true,
        allowCustom: true,
        questionToken: "fx",
      },
      selected: ["製造業の PoC 支援"],
      free: "",
      items: [
        {
          key: "company",
          done: true,
        },
        {
          key: "purpose",
          done: true,
        },
        {
          key: "target",
          done: true,
        },
        {
          key: "offer",
          done: false,
        },
        {
          key: "topics",
          done: false,
        },
      ],
      rows: [
        {
          key: "company",
          label: "会社・役職",
          value: "Lineup 株式会社 · CEO",
          source: "プロフィールから",
        },
        {
          key: "purpose",
          label: "参加目的",
          value: "資金調達の相談相手を探す",
          source: "質問の回答",
        },
        {
          key: "target",
          label: "会いたい人",
          value: "投資家（VC・CVC）· 資金調達済みの起業家",
          source: "質問の回答",
        },
        {
          key: "topics",
          label: "話したいテーマ",
          value: "シリーズA · 製造業 DX",
          source: "質問の回答",
        },
        {
          key: "offer",
          label: "提供できること",
          value: "製造業の PoC 支援",
          source: "質問の回答",
        },
      ],
      intro: {
        value:
          "製造業向け SaaS「Lineup」を作っています。シリーズA の準備中で、中日の投資家の方と話したいです。",
        source: "回答から AI 下書き",
        editing: false,
        drafting: false,
        failed: false,
      },
      calendar: {
        state: "added",
        final: true,
        line: "12/6（土）18:30–21:30「日中創業交流会 Vol.5」",
      },
      pending: false,
      blocked: null,
      canBack: true,
      busy: false,
      fixture: true,
    },
    phase: board === 9 ? "review" : board === 10 ? "done" : "ask",
  };
}

export const nsEventPersonBack = "参加者";
