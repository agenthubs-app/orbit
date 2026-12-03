import { MX } from "../../../app/(app)/app/orbit-ns/host/matching/matching-copy";
import type { PeopleVM,PersonVM } from "../../../app/(app)/app/orbit-ns/host/people/people-vm";

const W=(ja:string,zh:string,en:string)=>({ja,zh,en});
function head(day=false,count=48) { return {title:"日中創業交流会 Vol.5",when:day?W("本日 18:30 開場 · 勝どきサンスクエア 3F","今天18:30开场 · 胜哄 Sun Square 3F","Today doors 18:30 · Kachidoki Sun Square 3F"):W("12/6（土）18:30 · 勝どきサンスクエア 3F","12/6（周六）18:30 · 胜哄 Sun Square 3F","12/6 (Sat) 18:30 · Kachidoki Sun Square 3F"),cover:"https://images.pexels.com/photos/29241211/pexels-photo-29241211.jpeg?auto=compress&cs=tinysrgb&w=400",coverM:"https://images.pexels.com/photos/29241211/pexels-photo-29241211.jpeg?auto=compress&cs=tinysrgb&w=800",tone:day?"offer":"goal",status:day?W("開催中","进行中","Live"):W("公開中","已公开","Published"),numbers:[{label:MX.planned,value:String(count),unit:W("名","人","people"),},{label:W("受付","签到","Check-in"),value:day?"31":"—",unit:day?W("名","人","people"):W("12/6 開場","12/6开场","Doors 12/6"),mobileUnit:day?W("名","人","people"):"12/6"},{label:W("定員","限额","Capacity"),value:"60",unit:W("名","人","people")},{label:day?W("開場から","开场后","Since doors opened"):W("開催まで","距离开场","Until event"),value:day?"28":"7",unit:day?W("分","分钟","minutes"):W("日","天","days")}]}; }
// Row order, dates and profile values are copied from desktop boards 21–23.
const SAMPLE_ROWS = [
 {
  "initial": "佐",
  "name": "佐藤 健",
  "detail": "ミナトリンク · CTO",
  "answer": "中国の製造業と組める日本企業を探しています",
  "score": 86,
  "attendance": "2回",
  "date": "11/26"
 },
 {
  "initial": "伊",
  "name": "伊藤 直子",
  "detail": "ハルモニア · 事業開発",
  "answer": "研究成果の事業化を考えています。共同創業者を探したい",
  "score": 100,
  "attendance": "初参加",
  "date": "11/26"
 },
 {
  "initial": "李",
  "name": "李 明",
  "detail": "杭州雲帆 · 代表",
  "answer": "日本の飲食チェーンへの卸先を探しています",
  "score": 70,
  "attendance": "4回",
  "date": "11/25"
 }
];
const FEW_ROWS = [
 {
  "initial": "王",
  "name": "王 浩然",
  "detail": "星海資本 · 投資",
  "answer": "日本市場に進出したい中国のハードウェア企業です。販路の相談相手を探しています",
  "score": 92,
  "attendance": "初参加",
  "date": "11/28"
 },
 {
  "initial": "陳",
  "name": "陳 婷",
  "detail": "Kitchen Lab · 創業者",
  "answer": "日本で会社を設立したばかり。最初の顧客と、会計士・弁護士の紹介がほしい",
  "score": 100,
  "attendance": "3回",
  "date": "11/28"
 },
 {
  "initial": "高",
  "name": "高橋 美咲",
  "detail": "青葉ベンチャーズ · VC",
  "answer": "投資先候補（越境 EC・消費財）を探しています。シード〜シリーズA",
  "score": 45,
  "attendance": "初参加",
  "date": "11/27"
 },
 {
  "initial": "佐",
  "name": "佐藤 健",
  "detail": "ミナトリンク · CTO",
  "answer": "中国の製造業と組める日本企業を探しています",
  "score": 86,
  "attendance": "2回",
  "date": "11/26"
 },
 {
  "initial": "伊",
  "name": "伊藤 直子",
  "detail": "ハルモニア · 事業開発",
  "answer": "研究成果の事業化を考えています。共同創業者を探したい",
  "score": 100,
  "attendance": "初参加",
  "date": "11/26"
 }
];
const MANY_ROWS = [
 {
  "initial": "王",
  "name": "王 浩然",
  "detail": "星海資本 · 投資",
  "answer": "日本市場に進出したい中国のハードウェア企業です。販路の相談相手を探しています",
  "score": 92,
  "attendance": "初参加",
  "date": "11/28"
 },
 {
  "initial": "陳",
  "name": "陳 婷",
  "detail": "Kitchen Lab · 創業者",
  "answer": "日本で会社を設立したばかり。最初の顧客と、会計士・弁護士の紹介がほしい",
  "score": 100,
  "attendance": "3回",
  "date": "11/28"
 },
 {
  "initial": "松",
  "name": "松井 遥",
  "detail": "ソラノテ · 代表",
  "answer": "日本で会社を設立したばかり。最初の顧客と、会計士・弁護士の紹介がほしい",
  "score": 100,
  "attendance": "3回",
  "date": "11/28"
 },
 {
  "initial": "山",
  "name": "山本 彩",
  "detail": "東都キャピタル · アソシエイト",
  "answer": "投資先候補（越境 EC・消費財）を探しています。シード〜シリーズA",
  "score": 45,
  "attendance": "初参加",
  "date": "11/28"
 },
 {
  "initial": "鈴",
  "name": "鈴木 大輔",
  "detail": "北辰製作所 · DX 推進",
  "answer": "中国の製造業と組める日本企業を探しています",
  "score": 86,
  "attendance": "2回",
  "date": "11/27"
 },
 {
  "initial": "高",
  "name": "高橋 美咲",
  "detail": "青葉ベンチャーズ · VC",
  "answer": "投資先候補（越境 EC・消費財）を探しています。シード〜シリーズA",
  "score": 45,
  "attendance": "初参加",
  "date": "11/27"
 },
 {
  "initial": "田",
  "name": "田中 翔太",
  "detail": "田中会計事務所 · 公認会計士",
  "answer": "日本の飲食チェーンへの卸先を探しています",
  "score": 70,
  "attendance": "4回",
  "date": "11/26"
 },
 {
  "initial": "劉",
  "name": "劉 洋",
  "detail": "早稲田大学 · 研究員",
  "answer": "研究成果の事業化を考えています。共同創業者を探したい",
  "score": 100,
  "attendance": "初参加",
  "date": "11/26"
 },
 {
  "initial": "伊",
  "name": "伊藤 直子",
  "detail": "ハルモニア · 事業開発",
  "answer": "研究成果の事業化を考えています。共同創業者を探したい",
  "score": 100,
  "attendance": "初参加",
  "date": "11/26"
 },
 {
  "initial": "佐",
  "name": "佐藤 健",
  "detail": "ミナトリンク · CTO",
  "answer": "中国の製造業と組める日本企業を探しています",
  "score": 86,
  "attendance": "2回",
  "date": "11/26"
 },
 {
  "initial": "李",
  "name": "李 明",
  "detail": "杭州雲帆 · 代表",
  "answer": "日本の飲食チェーンへの卸先を探しています",
  "score": 70,
  "attendance": "4回",
  "date": "11/25"
 },
 {
  "initial": "張",
  "name": "張 亮",
  "detail": "深圳智造 · 海外事業",
  "answer": "日本市場に進出したい中国のハードウェア企業です。販路の相談相手を探しています",
  "score": 92,
  "attendance": "初参加",
  "date": "11/24"
 }
];

export function nsHostPeopleDesignFixture(name="many"):PeopleVM {
 const count=name==="empty"?0:name==="few"?5:48;
 const rows=(count===0?SAMPLE_ROWS:count===5?FEW_ROWS:MANY_ROWS).map(row=>({...row,id:row.name,incomplete:row.score<100,version:1,attendance:row.attendance==="初参加"?MX.first:{t:MX.times,p:{n:Number.parseInt(row.attendance,10)}}}));
 const person:PersonVM={id:"伊藤 直子",initial:"伊",name:"伊藤 直子",detail:"ハルモニア · 事業開発 · 申込 11/26 · 初参加",status:MX.planned,cancelDetail:"ハルモニア · 事業開発 · 11/26 申込",score:86,answers:[{label:W("Q1 あなたの立場に近いもの","Q1 你的身份","Q1 Your position"),value:"事業会社"},{label:W("Q2 いちばん話したいテーマ","Q2 最想聊的主题","Q2 Topics to discuss"),value:"日本の販路 · 中国からの調達"},{label:W("Q3 会いたい人の条件","Q3 想认识的人的条件","Q3 People you want to meet"),value:"中国の製造業で、日本向けに OEM ができる会社の方"},{label:W("Q4 提供できること","Q4 能提供的帮助","Q4 What you offer"),value:"販路"}],profile:[{label:MX.positioning,value:"事業会社 · 事業開発"},{label:MX.industry,value:"消費財 · 雑貨"},{label:MX.offers,value:"日本の小売 40社への販路"},{label:MX.needs,value:"中国の OEM 先"},{label:MX.topics,value:MX.missing,missing:true}],matching:{t:MX.matchingLater,p:{at:"12/6 17:30"}},tables:[],recommendations:[],canCancel:true};
 return {fixture:true,eventId:"fx-vol5",head:head(false,count),rows:count===0?[]:rows.slice(0,count===5?5:12),planned:count,checkedIn:0,cancelled:count===48?2:0,capacity:60,remaining:60-count,questionCount:4,link:"/e/nicchu-vol5",linkLabel:"orbit.app/e/nicchu-vol5",code:"NC5-8Q2",more:count===48?36:0,cursor:null,bucket:"approved",sampleRows:SAMPLE_ROWS.map(row=>({...row,id:row.name,incomplete:row.score<100,version:1,attendance:row.attendance==="初参加"?MX.first:{t:MX.times,p:{n:Number.parseInt(row.attendance,10)}}})),mode:count===0?"empty":count===5?"few":"many",dialog:name==="menu"?"menu":name==="detail"?"detail":name==="cancel"?"cancel":undefined,person,latestDate:"11/28"};
}
