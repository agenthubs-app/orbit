// Demo data only, transcribed from task-detail-mobile.html boards 1–8.
import { calendarVisibleDates, type CalendarData, type CalendarEntry, type CalendarKind } from '../src/ns/pages/task-calendar/ns-task-calendar-model';
type Row = [CalendarKind,string,string,string?];
const many:Record<string,Row[]>={
 '11-2':[['gg','10:00','定例 MTG']],'11-4':[['mt','13:00','高橋さんと面談']],'11-6':[['ev','19:00','SaaS 交流会 渋谷']],
 '11-9':[['gg','10:00','定例 MTG']],'11-10':[['pv','12:00','松井さんとランチ']],'11-12':[['mt','15:00','伊藤さんと面談']],
 '11-13':[['ev','終日','Japan SaaS Summit'],['mt','16:00','石川さんと立ち話']],'11-16':[['gg','10:00','定例 MTG'],['pv','18:00','経理の締め']],
 '11-18':[['mt','11:00','山本さんと面談'],['ev','19:00','CFO 勉強会']],'11-20':[['pv','10:00','資料の最終確認']],
 '11-24':[['gg','10:00','定例 MTG'],['mt','14:00','鈴木さんと面談']],'11-25':[['pv','09:00','歯医者']],
 '11-26':[['gg','10:00','定例 MTG','Google カレンダー'],['mt','13:00','高橋さんと面談','オンライン · 13:00–14:00'],['pv','15:00','経理の締め','個人'],['ev','19:00','投資家ミートアップ','参加予定 · 渋谷ストリーム']],
 '11-27':[['ev','18:30','製造業 DX ナイト']],'11-29':[['pv','14:00','ピッチ資料の見直し','個人']],
 '11-30':[['gg','10:00','定例 MTG'],['mt','13:00','王さんと面談'],['pv','13:30','銀行の手続き']],
 '12-2':[['mt','16:00','山本さんと面談']],'12-4':[['ev','19:00','VC ピッチナイト']],
};
const few:Record<string,Row[]>={'11-4':[['mt','13:00','高橋さんと面談']],'11-18':[['ev','19:00','SaaS 交流会']],'11-26':[['mt','13:00','高橋さんと面談']],'11-29':many['11-29']!,'12-4':[['ev','19:00','VC ピッチナイト']]};
const week:Row[][]=[
 [['gg','10:00','定例 MTG','10:00–10:30 · Google'],['mt','13:00','王 浩然さんと面談','13:00–14:00 · オンライン'],['pv','13:30','銀行の手続き','13:30–14:30 · 個人'],['pv','16:00','資料の最終確認','16:00–17:00 · 個人'],['ev','19:00','VC ピッチナイト','19:00–21:00 · 渋谷 · 参加予定']],
 [['mt','10:30','高橋 美咲さんと面談','10:30–11:30 · 青葉ベンチャーズ'],['cand','15:00','候補 · 王さん','15:00–15:30 · 日程の提案中']],
 [['ev','15:00','Japan SaaS 勉強会','15:00–17:00 · 品川'],['gg','18:00','会食','18:00–19:00 · Google']],
 [['cand','14:00','候補 · 王さん','14:00–14:30 · 日程の提案中'],['mt','16:00','森 恭平さんと面談','16:00–16:30 · オンライン']],
 [['cand','11:00','候補 · 王さん','11:00–11:30 · 日程の提案中'],['gg','12:00','ランチ','12:00–13:00 · Google']],
 [['ev','18:30','日中創業交流会 Vol.5','18:30–21:30 · 勝どき · 参加予定']],[],
];
function entry(date:string,r:Row,i:number):CalendarEntry {const [kind,time,title,sub]=r;const [h,m]=time.split(':').map(Number);const start=h!*60+m!;return {id:`${date}:${i}`,date,kind,title,start:time==='終日'?0:start,end:start+(kind==='gg'?30:kind==='ev'?120:60),allDay:time==='終日',location:kind==='mt'?'オンライン':kind==='ev'?'渋谷ストリーム':'',href:'/schedule/meetings/demo',...(sub?{sub}:{}),...(date==='2026-11-26'&&kind==='mt'?{agendaTitle:'高橋 美咲さんと面談'}:{})};}
export function taskCalendarFixture(board:number):CalendarData {
 const mode=board===5?'week':board===6?'day':'month';const date=board===2||board===3?'2026-11-29':board===5||board===6?'2026-11-30':'2026-11-26';const today=board===5||board===6?'2026-11-30':'2026-11-29';
 const days=calendarVisibleDates(date,mode).map((key,i)=>{const source=board===3?[]:board===2?few[`${Number(key.slice(5,7))}-${Number(key.slice(8))}`]??[]:mode==='month'?many[`${Number(key.slice(5,7))}-${Number(key.slice(8))}`]??[]:week[mode==='day'?0:i]??[];const entries=source.filter(r=>board!==4||r[0]!=='gg').map((r,j)=>entry(key,r,j));if((board===5||board===6)&&i===0)entries.unshift({id:'all-day',kind:'ev',title:'SaaS Summit 早割 締切',date:key,start:0,end:1440,allDay:true,location:'',href:null});return {date:key,out:mode==='month'&&key.slice(0,7)!==date.slice(0,7),entries};});
 return {date,today,mode,days,nowMinute:680,banner:board===2?'notConnected':board===3?'empty':board===4?'reconnect':null,canConnect:[2,3,4].includes(board),complete:board===1||board===7,loading:false,...(board===5?{fixtureWeekCount:12}:{})};
}
export const calendarDetailFixture={format:'オンライン · 会議リンクあり',person:'高橋 美咲 · Sora Ventures',initial:'高'};
export const calendarAddFixture={title:'銀行の手続き',startDate:'2026-11-30',startTime:'13:30',endDate:'2026-11-30',endTime:'14:30',location:'',notes:'',allDay:false,meetingMethod:'in_person' as const,meetingUrl:'',reminderMinutes:15 as const,recurrence:null};

export const calendarAddOverlapFixture={title:'王 浩然さんと面談',time:'13:00–14:00'};
