import type { GlobalSearchResponse, GlobalSearchPersonHit } from "../../contract/global-search";
import type { NsGlobalSearchFixture, NsSearchScenario, NsSearchBackdropVM } from "../../../app/(app)/app/orbit-ns/global/search-vm";
const examples = ["投資家", "製造業の販路を探している人", "先月会った人", "勝どきのイベント"];
const recent = ["高橋", "製造業 販路", "CFO Night", "投資家", "伊藤 直子"];
const person = (initial: string, name: string, org: string, role: string, reason?: string): GlobalSearchPersonHit => ({contactId:name, initial,name,org,role,reason,href:"/app/contacts/ns-design",highlights:[]});
const investor = [person("高","高橋 美咲","青葉ベンチャーズ","パートナー","役職：パートナー（VC）"),person("王","王 浩然","北辰キャピタル","投資","会社：北辰キャピタル"),person("東","東 健","星海資本","アソシエイト","会社：星海資本"),person("林","林 美穂","ソラノテ","代表","メモ：エンジェル投資もしている"),person("中","中村 健","Kitchen Lab","創業者","紹介可能：VC 2 人")];
const ask = [person("伊","伊藤 直子","ハルモニア","事業開発","メモ：製造業の販路を探している"),person("鈴","鈴木 大輔","北辰製作所","購買","業界：製造業"),person("松","松井 遥","ソラノテ","代表","紹介可能：製造業 3 社")];
export function nsGlobalSearchFixture(scenario: NsSearchScenario): NsGlobalSearchFixture {
 const queries: Record<NsSearchScenario,string>={initial:"","no-history":"",name:"高橋",semantic:"投資家",empty:"半導体 商社",loading:"伊藤",failed:"伊藤",ask:examples[1],prefill:examples[1]};
 const query = queries[scenario];
 const capability: GlobalSearchResponse = {query:"",types:["people","events","conversations"],people:{total:0,items:[]},events:{total:0,items:[]},conversations:{total:0,items:[]},semantic:{available:true,enabled:false},searchedPeople:286,examples,suggestions:[],alternatives:[]};
 const result: GlobalSearchResponse = {...capability,query};
 if(scenario==="name") {
  result.people={total:2,items:[{...person("高","高橋 美咲","青葉ベンチャーズ","パートナー"),status:"in_progress",highlights:[{field:"title",start:0,end:2}]},{...person("高","高橋 翔太","北辰製作所","購買"),status:"acquaintance",highlights:[{field:"title",start:0,end:2}]}]};
  result.events={total:1,items:[{eventId:"ns-design",title:"第4回 中日创业交流会",emoji:"",startsAt:"2026-06-21T09:30:00Z",note:"6/21（土）18:30 · 勝どき",via:"attendees",highlights:[],href:"/app/events/ns-design"}]};
  result.conversations={total:1,items:[{id:"ns-design",kind:"iorbit",title:"高橋さんへの返信を考える",subtitle:"iOrbit · 水曜",highlights:[{field:"title",start:0,end:2}],href:"/app/agent"}]};
 }
 if(scenario==="semantic"||scenario==="ask"||scenario==="prefill") {
  const isAsk = scenario!=="semantic";
  result.people={total:isAsk?12:23,items:isAsk?ask:investor};result.semantic={available:true,enabled:true,matched:isAsk?4:9,related:isAsk?8:14};
  if(!isAsk)result.events={total:1,items:[{eventId:"ns-design",title:"CFO Night 2026 冬",emoji:"",startsAt:"2026-12-11T10:00:00Z",note:"12/11（木）19:00 · 渋谷",via:"attendees",highlights:[],href:"/app/events/ns-design"}]};
 }
 if(scenario==="empty") {
  result.suggestions=[{kind:"industry",emoji:"",label:"製造業",count:12,href:"/app/contacts?industry=manufacturing_supply_chain"}];
  result.alternatives=[{kind:"ask_iorbit",emoji:"",label:"紹介ルートを iOrbit に聞く",detail:"「半導体 商社」につながりそうな人をたどる",href:"/app/agent"},{kind:"events",emoji:"",label:"イベントで探す",detail:"半導体・商社の人が来るイベント",href:"/app/events?q=半導体%20商社"}];
 }
 return {query,backdrop,selected:scenario==="ask"?3:["loading","failed"].includes(scenario)?-1:0,state:{query,filter:"all",recent:scenario==="no-history"?[]:recent,capability,result:["initial","no-history","loading","failed"].includes(scenario)?null:result,status:scenario==="loading"?"searching":scenario==="failed"?"failed":["initial","no-history"].includes(scenario)?"idle":"ready",semanticOn:true}};
}

const FN=["佐藤","鈴木","高橋","田中","伊藤","渡辺","山本","中村"], GN=["美咲","健","直子","大輔","遥","彩","翔太","由美"];
const CO=[["青葉ベンチャーズ","パートナー"],["ハルモニア","事業開発"],["北辰製作所","購買"],["ソラノテ","代表"],["東都キャピタル","アソシエイト"],["Kitchen Lab","創業者"],["星海資本","投資"],["ミナトリンク","CTO"]];
const backdrop:NsSearchBackdropVM={total:286,added:24,goal:41,follow:12,contextInitials:["伊","松"],contextNames:["伊藤 直子","松井 遥"],contextMore:22,range:"1–20",pages:[1,2,3,15],analysis:["投資・金融 74 · 製造業 57 · SaaS・IT 49","イベント 142 · 紹介 61 · 訪問・商談 52","濃い 41 · ふつう 171 · 薄い 74"],people:Array.from({length:8},(_,k)=>({initial:FN[k*3%8][0],name:`${FN[k*3%8]} ${GN[k*5%8]}`,company:CO[k%8].join(" · "),density:[3,2,2,1,3,2][k%6],kind:(["goal","offer","todo","ask","plain"] as const)[k%5],point:["Step 3 の候補 · 投資 · シリーズA","販路を探していると話していた","面談後のお礼がまだ","共通の知人が 3 人","役職が未入力"][k%5],icon:["msg","mail","ticket","card","phone"][k%5],meta:k%5,when:["今日","昨日","3日前","1週間前","11/02","10/18","24日前","11/20"][k]}))};
