// 参加登録（新风格 · NSW4-D）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-eventRegister，非生产）用。
// 设计稿：events-detail-new-style.html #6 質問に答える / #7 プロフィールを確認 / #8 参加確定；手机 events-detail-mobile.html 8–10。
// `?nsfx=confirm` = 确认页，`?nsfx=done` = 参加確定；默认 = 问题页。界面文字写成 { ja, zh, en }；数据（活动名、回答）是 string。
import { RG } from "../../../app/(app)/app/orbit-ns/events/register/register-copy";
import type { NsRegFixture, NsRegFixtureVariant } from "../../../app/(app)/app/orbit-ns/events/register/register-vm";

const PX = (id: number, w = 800) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

export function nsRegisterDesignFixture(variant: NsRegFixtureVariant = "ask"): NsRegFixture {
  return {
    variant,
    event: { cover: PX(29241211), title: "日中創業交流会 Vol.5", when: "12/6（土）18:30 · 勝どき", publish: "12/6 17:30", detailHref: "/app/events" },
    step: { index: 3, total: 5, remaining: 2 },
    prefilled: [RG.pfCompany, RG.pfTitle, RG.pfIndustry],
    history: [
      { prompt: "今回の参加目的は？", answer: "資金調達の相談相手を探す" },
      { prompt: "会いたいのはどんな人ですか？", answer: "投資家（VC・CVC） · 資金調達済みの起業家" },
    ],
    question: { field: "valueOffered", prompt: "あなたが提供できることは？", help: "「提供できること」を足すと、相手からも声をかけられやすくなります", options: ["製造業の PoC 支援", "SaaS の事業計画レビュー", "日本での法人設立の経験"], multi: true, allowCustom: true, questionToken: "fx" },
    selected: ["製造業の PoC 支援"],
    items: [
      { key: "company", done: true, fromProfile: true },
      { key: "purpose", done: true, fromProfile: false },
      { key: "target", done: true, fromProfile: false },
      { key: "offer", done: false, fromProfile: false },
      { key: "topics", done: false, fromProfile: false },
    ],
    rows: [
      { key: "company", label: RG.iCompany, value: "Lineup 株式会社 · CEO", source: RG.fromProfile, action: "edit" },
      { key: "purpose", label: RG.iPurpose, value: "資金調達の相談相手を探す", source: RG.fromAnswer, action: "edit" },
      { key: "target", label: RG.iTarget, value: "投資家（VC・CVC）· 資金調達済みの起業家", source: RG.fromAnswer, action: "edit" },
      { key: "topics", label: RG.iTopics, value: "シリーズA · 製造業 DX", source: RG.fromAnswer, action: "edit" },
      { key: "offer", label: RG.iOffer, value: "製造業の PoC 支援", source: RG.fromAnswer, action: "edit" },
    ],
    intro: "製造業向け SaaS「Lineup」を作っています。シリーズA の準備中で、中日の投資家の方と話したいです。",
    calendarLine: "12/6（土）18:30–21:30「日中創業交流会 Vol.5」",
  };
}
