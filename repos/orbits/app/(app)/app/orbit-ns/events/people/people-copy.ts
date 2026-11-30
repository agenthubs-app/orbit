// 参加者一覧 / 人のページ（NSW4-D · events-detail 稿 #5，手机 6）的界面文字。ja = 设计稿原文；
// zh / en 取 kit/i18n/events-detail-new-style.json；词典没有的手机词按同页译法；旧页已有的句子取 orbit-2026/copy/eventsJourney.ts。
import { eventsJourneyCopy as J } from "../../../orbit-2026/copy/eventsJourney";
import type { NsText } from "../../ns-ui";

const pick = (v: { ja: string; zh: string; en: string }): NsText => ({ ja: v.ja, zh: v.zh, en: v.en });

export const PPX = {
  title: { ja: "参加者", zh: "参加者", en: "Attendees" },
  publicOnly: { ja: "プロフィールを公開している人のみ表示", zh: "只显示公开资料的人", en: "Only people with a public profile" },
  bulk: { ja: "参加者をまとめて人脈に追加", zh: "把参加者一次加入人脉", en: "Add attendees to network at once" },
  goal: { ja: "目標に合う", zh: "符合目标", en: "Fits your goal" },
  known: { ja: "知り合い", zh: "认识的人", en: "People you know" },
  all: { ja: "すべて", zh: "全部", en: "All" },
  other: { ja: "その他", zh: "其他", en: "Other" },
  search: { ja: "名前・会社・テーマで検索", zh: "按名字、公司、话题搜索", en: "Search name, company, topic" },
  mix: { ja: "参加者の構成", zh: "参加者构成", en: "Who's coming" },
  mixSay: { ja: "起業家と投資家で <b>{n}</b> 割です", zh: "创业者和投资人占 <b>{n}</b> 成", en: "Founders and investors make up <b>{n}</b>0%" },
  mixSrc: { ja: "申込時のプロフィールより", zh: "来自报名时的资料", en: "From sign-up profiles" },
  colPerson: { ja: "人", zh: "人", en: "Person" },
  colNote: { ja: "一言", zh: "一句话", en: "Note" },
  colTouch: { ja: "あなたとの接点", zh: "和你的交集", en: "In common" },
  add: { ja: "人脈に追加", zh: "加入人脉", en: "Add to network" },
  inNetwork: { ja: "人脈にいます", zh: "已在人脉中", en: "In your network" },
  pageOf: { ja: "/ {n} 名", zh: "/ {n} 人", en: "/ {n}" },
  detail: { ja: "参加者の詳細", zh: "参加者详情", en: "Attendee details" },
  fromSignup: { ja: "申込内容より", zh: "来自报名内容", en: "From their sign-up" },
  intro: { ja: "自己紹介", zh: "自我介绍", en: "Introduction" },
  purpose: { ja: "参加目的", zh: "参加目的", en: "Why you're going" },
  wants: { ja: "会いたい人", zh: "想见的人", en: "People to meet" },
  offer: { ja: "提供できること", zh: "我能提供", en: "I can offer" },
  topics: { ja: "話したいテーマ", zh: "想聊的话题", en: "Topics" },
  topicMake: { ja: "話題をつくる", zh: "生成话题", en: "Make a topic" },
  topicMakeSub: { ja: "押したときに申込内容から作ります", zh: "点击后根据报名内容生成", en: "Made from their sign-up when you tap" },
  topicBtn: { ja: "つくる", zh: "生成", en: "Make" },
  contact: { ja: "連絡先", zh: "联系方式", en: "Contact" },
  contactAfter: { ja: "会のあとに表示されます", zh: "活动结束后显示", en: "Shown after the event" },
  openContact: { ja: "人脈で開く", zh: "在人脉中打开", en: "Open in network" },
  noMatch: pick(J.peopleNoMatch),
  gate: pick(J.railGateBody),
  gatePending: pick(J.railGatePending),
  notFound: { ja: "このイベントは見つかりません", zh: "找不到这个活动", en: "Event not found" },
  failed: { ja: "読み込めませんでした", zh: "加载失败", en: "Couldn't load" },
  retry: { ja: "もう一度", zh: "重试", en: "Retry" },
  events: { ja: "イベント", zh: "活动", en: "Events" },
} satisfies Record<string, NsText>;
