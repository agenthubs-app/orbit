// D3a · design examples only; never used by live screens.
import type { AccountUsageContract } from '../src/api/contract/account-usage';
import type { AgentScheduledTaskFormContract } from '../src/api/contract/agent-v1';
import type { SettingsMemory,SettingsTaskRow,SettingsWeekDay } from '../src/ns/pages/settings/ns-settings-model';
export const SETTINGS_EMAIL='k.sato@minatolink.example';
export const SETTINGS_GOAL='シリーズA で 3 億円を調達';
export const SETTINGS_ASKS=['投資家','見込み顧客'];
export const SETTINGS_BIO="ミナトリンクで製造業向けの SaaS を作っています。シリーズA の資金調達中で、投資家と製造業の方に会いたいです。";
const MEMORY_SOURCE=[["製造業の販路を広げたい", "メモ · 11/20"], ["投資家は SaaS に詳しい人を優先", "iOrbit との会話 · 11/18"], ["平日の夜は 19 時以降が空いている", "iOrbit との会話 · 11/12"], ["上海の工場とつながりがある", "メモ · 11/02"], ["英語のピッチ資料を準備中", "メモ · 10/28"], ["CFO Night には毎月参加している", "iOrbit との会話 · 10/15"]] as const;
export const SETTINGS_MEMORIES:SettingsMemory[]=MEMORY_SOURCE.map(([text,source],i)=>({id:`memory-${i}`,text,source:source.startsWith('メモ')?'memo':'conversation',date:source.split(' · ')[1]!,revision:1}));
const TASK_SOURCE=[["週末のイベントを 3 つ選ぶ", "毎週金曜 9:00 · その週末の公開イベント · 開始が早い順", "12/5（金）9:00", "acc", "実行中", 1], ["しばらく連絡していない人を 5 人", "毎週月曜 8:30 · しばらく連絡していない連絡先", "12/1（月）8:30", "acc", "実行中", 1], ["期限を過ぎたタスクのまとめ", "毎日 18:00 · 予定日を過ぎた未完了のタスク", "今日 18:00", "acc", "実行中", 1], ["「写真、ZINE」に関連するメモ", "毎週日曜 20:00 · メモ · この言葉に関連", "11/30（日）20:00", "k", "対応が必要", 1], ["月末のイベントをチェック", "毎週月曜 9:00 · その月の残りの公開イベント", "実行しません", "no", "停止中", 0], ["年末の交流会を探す", "毎日 9:00 · その後7日間の公開イベント · 11/25 まで", "実行しません", "no", "終了", 0]] as const;
export const SETTINGS_TASKS:SettingsTaskRow[]=TASK_SOURCE.map(([title,summary,next,,status],i)=>({id:`task-${i}`,title,summary,next:next==='実行しません'?null:next,status:status==='終了'?'completed':status==='停止中'?'paused':'active',attention:status==='対応が必要'}));
const WEEK_SOURCE=[["今日", ["18:00"]], ["日", ["18:00", "20:00k"]], ["月", ["8:30", "18:00"]], ["火", ["18:00"]], ["水", ["18:00"]], ["木", ["18:00"]], ["金", ["9:00", "18:00"]]] as const;
export const SETTINGS_WEEK:SettingsWeekDay[]=WEEK_SOURCE.map(([label,times])=>({label,times:times.map(v=>({clock:v.replace('k',''),attention:v.endsWith('k')}))}));
export const SETTINGS_STATS='実行中 3件 · 対応が必要 1件（日曜 20:00 の回）';
export const SETTINGS_EMPTY_GOAL='資金調達 · 製造業の販路';
export const SETTINGS_FORM:AgentScheduledTaskFormContract={title:'',schedule:{kind:'weekly',daysOfWeek:[5],time:'09:00',timeZone:'Asia/Tokyo'},domain:'event',window:'weekend',basis:{kind:'field',field:'startsAt'},maxItems:3,validUntil:null,push:false};
const limits={agent_chat:{month:100,day:100},card_scan:{month:30},plan_new_goal:{month:1},plan_revise:{month:30},plan_review:{month:3},event_assessment:{day:5,month:10},manual_reanalysis:{day:3,month:10},instant_insight:{day:20,month:60},background_insight:{month:40},memo_extraction:{month:300},draft_assist:{month:60}};
export function settingsUsageFixture(out=false):AccountUsageContract{return {tier:'free',items:([{feature:'agent_chat',unit:'round',used:out?64:38,limit:100},{feature:'card_scan',unit:'image',used:out?30:12,limit:30},{feature:'plan_new_goal',unit:'plan',used:0,limit:1}] as const).map(v=>({...v,period:'month',upgradeLimit:v.limit*10,retryOn:'2026-11-30T15:00:00Z'})),tiers:{free:limits,pro:{...limits,agent_chat:{month:1000,day:100},card_scan:{month:300},plan_new_goal:{month:10}}}};}

// D3b · design values are fixture data only; live screens never import these.
export const SETTINGS_AGENT={connections:[{id:'claude',clientName:'Claude',clientHost:'claude.ai',scopes:['contacts:read','events:read','attendance:read','todos:propose','schedule:read'],createdAt:'2026-11-20T00:00:00Z',lastUsedAt:'2026-11-29T00:12:00Z'}],options:['contacts','events','attendance','todos','memos','schedule'].map(domain=>({domain:domain as 'contacts',read:`${domain}:read`,propose:`${domain}:propose`}))};
export const SETTINGS_AVAILABILITY={weekdays:['mon','tue','wed','thu','fri'] as ('mon'|'tue'|'wed'|'thu'|'fri')[],start:'10:00',end:'18:00',lunch:{start:'12:00',end:'13:00'},durationMinutes:30 as const,minimumNotice:'1d' as const,bufferMinutes:15 as const,timeZoneMode:'device' as const,timeZone:null};
export const SETTINGS_NOTIFICATION={timeZone:'Asia/Tokyo',actorId:'fixture',revision:1,messageEnabled:true,reminderEnabled:true,suggestionEnabled:true,updateEnabled:false,dailyCap:3 as const,quietHoursEnabled:true,quietStart:'22:00',quietEnd:'07:00',meetingException:true,lockScreenContent:'private' as const,mutedConversationIds:[]};
export const SETTINGS_EXPORT={descriptions:['286人 · 名刺画像は含みません','148件 · CSV','目標 2件 · 進捗ログ 64件 · CSV','参加・評価 24件 · CSV'],requested:'11月29日',ready:'11月29日 21:40',expires:'12月6日 21:40 まで',progress:'2 / 3 項目が完了',file:{name:'orbit-export-20261129.zip',description:'4.2MB · 人脈 · メモ · プラン・ログ'},history:[{date:'9月2日',scope:'すべて（JSON）',status:'期限切れ'},{date:'6月18日',scope:'人脈（vCard）',status:'期限切れ'}],scopeRows:[{label:'人脈 286人',status:'完了'},{label:'メモ 148件',status:'完了'},{label:'プラン・ログ',status:'準備中'}]};
export const SETTINGS_DELETION={rows:[{title:'人脈',sub:'286人 · 名刺画像 · やりとりの記録'},{title:'メモ',sub:'148件 · 音声メモを含む'},{title:'プラン',sub:'目標 2件 · 進捗ログ 64件 · タスク'},{title:'連携',sub:'Gmail・Google カレンダーの接続と取り込んだデータ'},{title:'イベント・主催',sub:'参加履歴 24件 · 主催イベントの公開ページ'}],name:'佐藤 健',organization:'株式会社ミナトリンク · 代表取締役',email:SETTINGS_EMAIL,requested:'11月29日',purge:'12月29日',purgeStatus:'12月29日に削除',days:30,percent:3,host:{title:'ミナトリンク 製造業 DX 勉強会',sub:'12月18日（木）19:00 · 申込 24人'}};

export const SETTINGS_AGENT_WHEN='11月20日 に接続 · 最終利用 今日 9:12';
export const SETTINGS_PENDING_DATES={requested:'11月29日 申請',purge:'12月29日 削除'};
export function settingsExportHistory(board:number){return board===67?SETTINGS_EXPORT.history:[{date:'11月29日',scope:'人脈 · メモ · プラン',status:board===68?'準備中':board===69?'準備ができました':'書き出しに失敗しました',tone:board===70?'dark' as const:'acc' as const},...SETTINGS_EXPORT.history];}
