import type { PeopleGroup } from "../src/ns/pages/host-people/NsHostPeopleView";
import type { PersonDetail } from "../src/ns/pages/host-people/people-model";

export const hostPeopleFixtureTitle = "日中創業交流会 Vol.5";
export const hostPeopleFixtureWhen = "12/6（土）18:30 · 勝どきサンスクエア 3F";
export const hostPeopleFixtureLink = "orbit.app/e/nicchu-vol5";
export const hostPeopleFixtureCode = "NC5-8Q2";

const emptyRows = [
  {
    "id": "1",
    "initial": "佐",
    "name": "佐藤 健",
    "org": "ミナトリンク · CTO",
    "subtitle": "2回 · 中国の製造業と組める日本企業を探しています",
    "score": 86,
    "status": "テーマが未入力"
  },
  {
    "id": "2",
    "initial": "伊",
    "name": "伊藤 直子",
    "org": "ハルモニア · 事業開発",
    "subtitle": "初参加 · 研究成果の事業化を考えています。共同創業者を探したい",
    "score": 100,
    "status": "すべて入力済み"
  },
  {
    "id": "3",
    "initial": "李",
    "name": "李 明",
    "org": "杭州雲帆 · 代表",
    "subtitle": "4回 · 日本の飲食チェーンへの卸先を探しています",
    "score": 70,
    "status": "テーマが未入力"
  }
];
const fewRows = [
  {
    "id": "1",
    "initial": "王",
    "name": "王 浩然",
    "org": "星海資本 · 投資",
    "subtitle": "11/28 · 初参加 · 日本市場に進出したい中国のハードウェア企業です。販路の相談相手を探しています",
    "score": 92,
    "status": "テーマが未入力"
  },
  {
    "id": "2",
    "initial": "陳",
    "name": "陳 婷",
    "org": "Kitchen Lab · 創業者",
    "subtitle": "11/28 · 3回 · 日本で会社を設立したばかり。最初の顧客と、会計士・弁護士の紹介がほしい",
    "score": 100,
    "status": "すべて入力済み"
  },
  {
    "id": "3",
    "initial": "高",
    "name": "高橋 美咲",
    "org": "青葉ベンチャーズ · VC",
    "subtitle": "11/27 · 初参加 · 投資先候補（越境 EC・消費財）を探しています。シード〜シリーズA",
    "score": 45,
    "status": "未完了"
  },
  {
    "id": "4",
    "initial": "佐",
    "name": "佐藤 健",
    "org": "ミナトリンク · CTO",
    "subtitle": "11/26 · 2回 · 中国の製造業と組める日本企業を探しています",
    "score": 86,
    "status": "テーマが未入力"
  },
  {
    "id": "5",
    "initial": "伊",
    "name": "伊藤 直子",
    "org": "ハルモニア · 事業開発",
    "subtitle": "11/26 · 初参加 · 研究成果の事業化を考えています。共同創業者を探したい",
    "score": 100,
    "status": "すべて入力済み"
  }
];
const manyRows = [
  {
    "id": "1",
    "initial": "王",
    "name": "王 浩然",
    "org": "星海資本 · 投資",
    "subtitle": "初参加 · 日本市場に進出したい中国のハードウェア企業です。販路の相談相手を探しています",
    "score": 92,
    "status": "テーマが未入力"
  },
  {
    "id": "2",
    "initial": "陳",
    "name": "陳 婷",
    "org": "Kitchen Lab · 創業者",
    "subtitle": "3回 · 日本で会社を設立したばかり。最初の顧客と、会計士・弁護士の紹介がほしい",
    "score": 100,
    "status": "すべて入力済み"
  },
  {
    "id": "3",
    "initial": "松",
    "name": "松井 遥",
    "org": "ソラノテ · 代表",
    "subtitle": "3回 · 日本で会社を設立したばかり。最初の顧客と、会計士・弁護士の紹介がほしい",
    "score": 100,
    "status": "すべて入力済み"
  },
  {
    "id": "4",
    "initial": "山",
    "name": "山本 彩",
    "org": "東都キャピタル · アソシエイト",
    "subtitle": "初参加 · 投資先候補（越境 EC・消費財）を探しています。シード〜シリーズA",
    "score": 45,
    "status": "未完了"
  },
  {
    "id": "5",
    "initial": "鈴",
    "name": "鈴木 大輔",
    "org": "北辰製作所 · DX 推進",
    "subtitle": "2回 · 中国の製造業と組める日本企業を探しています",
    "score": 86,
    "status": "テーマが未入力"
  },
  {
    "id": "6",
    "initial": "高",
    "name": "高橋 美咲",
    "org": "青葉ベンチャーズ · VC",
    "subtitle": "初参加 · 投資先候補（越境 EC・消費財）を探しています。シード〜シリーズA",
    "score": 45,
    "status": "未完了"
  },
  {
    "id": "7",
    "initial": "田",
    "name": "田中 翔太",
    "org": "田中会計事務所 · 公認会計士",
    "subtitle": "4回 · 日本の飲食チェーンへの卸先を探しています",
    "score": 70,
    "status": "テーマが未入力"
  },
  {
    "id": "8",
    "initial": "劉",
    "name": "劉 洋",
    "org": "早稲田大学 · 研究員",
    "subtitle": "初参加 · 研究成果の事業化を考えています。共同創業者を探したい",
    "score": 100,
    "status": "すべて入力済み"
  },
  {
    "id": "9",
    "initial": "伊",
    "name": "伊藤 直子",
    "org": "ハルモニア · 事業開発",
    "subtitle": "初参加 · 研究成果の事業化を考えています。共同創業者を探したい",
    "score": 100,
    "status": "すべて入力済み"
  },
  {
    "id": "10",
    "initial": "佐",
    "name": "佐藤 健",
    "org": "ミナトリンク · CTO",
    "subtitle": "2回 · 中国の製造業と組める日本企業を探しています",
    "score": 86,
    "status": "テーマが未入力"
  },
  {
    "id": "11",
    "initial": "李",
    "name": "李 明",
    "org": "杭州雲帆 · 代表",
    "subtitle": "4回 · 日本の飲食チェーンへの卸先を探しています",
    "score": 70,
    "status": "テーマが未入力"
  },
  {
    "id": "12",
    "initial": "張",
    "name": "張 亮",
    "org": "深圳智造 · 海外事業",
    "subtitle": "初参加 · 日本市場に進出したい中国のハードウェア企業です。販路の相談相手を探しています",
    "score": 92,
    "status": "テーマが未入力"
  }
];

export function peopleFixture(board: number): { groups: PeopleGroup[]; filled: number; title: string; detail: string } {
  if (board === 60) return { groups: [{ rows: emptyRows }], filled: 0, title: "まだ申込はありません", detail: "申込と同時に参加が確定し、ここに並びます" };
  if (board === 61) return { groups: [{ rows: fewRows }], filled: 5, title: "いちばん新しい申込は 昨日（11/28）です", detail: "申込と同時に参加が確定し、マッチングの対象になります" };
  return { groups: [{ label: "昨日 · 11/28", count: "4名", rows: manyRows.slice(0, 4) }, { label: "11/27 以前", count: "8名", rows: manyRows.slice(4) }],
    filled: 48, title: "定員まで あと 12 席です", detail: "いちばん新しい申込は昨日（11/28）· 申込は開催終了まで受け付けます" };
}

export const personFixture: PersonDetail = {
  "id": "ito",
  "initial": "伊",
  "name": "伊藤 直子",
  "subtitle": "ハルモニア · 事業開発 · 申込 11/26 · 初参加",
  "status": "参加予定",
  "score": 86,
  "answers": [
    {
      "label": "Q1 あなたの立場に近いもの",
      "value": "事業会社"
    },
    {
      "label": "Q2 いちばん話したいテーマ",
      "value": "日本の販路 · 中国からの調達"
    },
    {
      "label": "Q3 会いたい人の条件",
      "value": "中国の製造業で、日本向けに OEM ができる会社の方"
    },
    {
      "label": "Q4 提供できること",
      "value": "販路"
    }
  ],
  "profile": [
    {
      "label": "立場",
      "value": "事業会社 · 事業開発"
    },
    {
      "label": "業界",
      "value": "消費財 · 雑貨"
    },
    {
      "label": "提供できること",
      "value": "日本の小売 40社への販路"
    },
    {
      "label": "探していること",
      "value": "中国の OEM 先"
    },
    {
      "label": "話したいテーマ",
      "value": "未入力",
      "missing": true
    }
  ],
  "results": []
};
export const personFixtureNote = "開始 1時間前（12/6 17:30）に公開されると、テーブルとおすすめの相手がここに出ます";
export const peopleMenuFixture = { title: "陳 婷", subtitle: "Kitchen Lab · 創業者 · 11/28 申込 · 3回" };
export const peopleCancelFixture = { title: "伊藤 直子", subtitle: "ハルモニア · 事業開発 · 11/26 申込" };
export const peopleSettingsFixture = [
  { label: "質問", value: "4問" },
  { label: "参加の確定", value: "申込 = 参加確定" },
  { label: "申込締切", value: "開催終了まで（締切なし）" },
];

export const peopleFewLegend = ["残り ", 55, " 席 ·"] as const;
export const peopleShareExample = "申込ページを共有すると、申し込んだ人がここに並びます。";

export const peopleFewHeadline = ["いちばん新しい申込は", "昨日", "（11/28）です"] as const;

export const peopleManyHeadline = ["定員まで あと ", 12, " 席です"] as const;
