import type { EventVenueResponse } from "../../../../../../shared/contract/event-venue";
import type { EventOverviewResponse } from "../../../../../../shared/contract/event-overview";
import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import type { NsMsg } from "../../ns-text";
import { RX } from "./record-copy";
import type { VenueRecordResponse } from "../../../../../../features/events/journey/venue-record-live";
import type { RecordRosterPerson, RecordRosterResult } from "../../../../../../features/events/journey/venue-record-reader";
// Tokyo is the event timestamp convention used by the journey API.
function parts(iso: string | null | undefined) {
 const time=iso?Date.parse(iso):NaN;
 if(!Number.isFinite(time))return null;
 const d=new Date(time+9*3_600_000);
 return {month:d.getUTCMonth()+1,day:d.getUTCDate(),wd:d.getUTCDay(),hm:`${String(d.getUTCHours()).padStart(2,"0")}:${String(d.getUTCMinutes()).padStart(2,"0")}`};
}
const WEEK:Record<OrbitLanguage,readonly string[]>={ja:["日","月","火","水","木","金","土"],zh:["日","一","二","三","四","五","六"],en:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]};

export type RecordTab = "groups" | "recs" | "people";
export interface RecordPerson {
 id: string; a: string; seed?: string; name: string; org: string; sub: string; wanted: boolean; recommended: boolean;
 known: boolean; addedHere: boolean; contactId: string | null; quote: string; why: string;
 checkedIn?: boolean; tables: { round: number; table: string }[];
 // Design fixtures may carry the mobile draft's shorter sample wording; live data always keeps its original text.
 mobileQuote?: string; mobileWhy?: string;
}
export interface RecordRound { round: number; table: string; seat: string; range: string; theme: string; why: string; people: RecordPerson[]; mobilePeople?: RecordPerson[] }
export interface RecordOther { round: number; tables: { table: string; theme: string; count: number; members: RecordPerson[]; preview?: string; mobilePreview?: string }[] }
export interface RecordDetail { answers: { label: NsMsg; value: string; icon: string }[]; contacts: { label: NsMsg; value: string; icon: string }[]; /** 自分だけのメモ（示例数据；真实数据另读人物资料接口）。 */ memo?: string | null }
export interface RecordVM {
 eventId: string; title: string; short: string; date: string; range: string; venue: string; cover: string | null; total: number; checkedIn: boolean;
 people: RecordPerson[]; recs: RecordPerson[]; rounds: RecordRound[]; others: RecordOther[]; wanted: RecordPerson[]; acquaintances: RecordPerson[];
 flow: { at: string; label: string; flex: number; round: number | null; table: string | null }[];
 counts: { met: number; known: number; wanted: number; wantedTotal: number };
 roster?: RecordRosterResult;
 fixture?: { details: Record<string, RecordDetail>; mobileSkeletons?: number; totalPages?: number;
  // 12-06 会后加人脉 boards: ?banner=1 draws the after-event banner with the design's sample; ?select=1 preselects rows.
  banner?: { n: number; people: RecordPerson[] } | null; select?: string[] };
}
const tableOnly = (v: string) => v.split("-")[0]!;
const minutes = (v: string) => { const [h, m] = v.split(":").map(Number); return (h ?? 0) * 60 + (m ?? 0); };
export function venueRecordVM(data: EventVenueResponse & Partial<Pick<VenueRecordResponse,"recordRoster"|"recordHeader">>, overview: Pick<EventOverviewResponse,"venue"|"coverUrl"> | null, language: OrbitLanguage): RecordVM {
 const p = parts(data.startsAt), end = parts(data.endsAt);
 const date = p ? `${p.month}/${p.day}${language === "en" ? ` (${WEEK[language][p.wd]})` : `（${WEEK[language][p.wd]}）`}` : "";
 const rounds = data.rounds ?? [];
 const recIds = new Set(data.recommendations.map(p => p.attendeeId));
 const recById = new Map(data.recommendations.map(p => [p.attendeeId, p]));
 const tables = new Map<string, Map<number, string>>();
 const addTable = (id: string, round: number, table: string) => { const map = tables.get(id) ?? new Map(); map.set(round, tableOnly(table)); tables.set(id, map); };
 for (const r of data.roundTables ?? []) for (const tb of r.tables) for (const m of tb.members) addTable(m.attendeeId, r.round, tb.table);
 for (const r of rounds) for (const m of r.tablemates) addTable(m.attendeeId, r.round, r.table);
 const people: RecordPerson[] = data.attendees.map(p => ({ id: p.attendeeId, a: p.initial, seed: `attendee:${p.attendeeId}`, name: p.name, org: p.org ?? "", sub: [p.org,p.role].filter(Boolean).join(" · "), wanted: p.wanted, recommended: recIds.has(p.attendeeId), known: Boolean(p.contactId) || p.relation === "known" || p.relation === "exchanged", addedHere: false, contactId: p.contactId ?? null, checkedIn: (p as typeof p & { checkedIn?:boolean }).checkedIn, quote: p.why ?? "", why: recById.get(p.attendeeId)?.why ?? "", tables: [...(tables.get(p.attendeeId) ?? new Map())].sort(([a],[b]) => a-b).map(([round, table])=>({round,table})) }));
 const roster=data.recordRoster;
 if(roster)for(let i=0;i<people.length;i++){const stored=roster.context.find(p=>p.attendeeId===people[i]!.id);if(stored)people[i]={...people[i]!,tables:stored.tables,checkedIn:stored.checkedIn,addedHere:false};}
 const byId = new Map(people.map(p=>[p.id,p]));
 const allRounds = rounds.map(r => { const ix = data.agenda.findIndex(a => a.title === r.title); const at = ix >= 0 ? data.agenda[ix]?.at ?? "" : ""; const until = ix >= 0 ? data.agenda[ix+1]?.at ?? end?.hm ?? "" : ""; return { round:r.round, table:tableOnly(r.table), seat:r.table.split("-")[1] ?? "", range:[at,until].filter(Boolean).join("–"), theme:r.theme ?? "", why:r.why ?? "", people:r.tablemates.flatMap(m=>byId.get(m.attendeeId) ? [byId.get(m.attendeeId)!] : []) }; });
 const sharedIds = new Set(allRounds.flatMap(r=>r.people.map(p=>p.id)));
 const wanted = people.filter(p=>p.wanted);
 const others = (data.roundTables ?? []).map(r=>({round:r.round,tables:r.tables.map(tb=>({table:tb.table,theme:tb.theme ?? "",count:roster?.tableCounts.find(c=>c.round===r.round&&c.table===tb.table)?.count??tb.members.length,members:tb.members.flatMap(m=>byId.get(m.attendeeId) ? [byId.get(m.attendeeId)!] : []).sort((a,b)=>Number(b.wanted)-Number(a.wanted)||Number(b.known)-Number(a.known))}))}));
 return { eventId:data.eventId,title:data.title,short:data.title,date,range:[p?.hm,end?.hm].filter(Boolean).join("–"),venue:overview?.venue ?? "",cover:overview?.coverUrl ?? null,total:data.attendeeTotal,checkedIn:Boolean(data.checkedIn),people,recs:data.recommendations.flatMap(p=>byId.get(p.attendeeId)?[byId.get(p.attendeeId)!]:[]),rounds:allRounds,others,wanted,acquaintances:people.filter(p=>p.known&&!sharedIds.has(p.id)&&p.checkedIn === true),
 flow:data.agenda.map((a,i)=>{const r=rounds.find(r=>r.title===a.title);return {at:a.at,label:a.title,flex:Math.max(1,minutes(data.agenda[i+1]?.at ?? end?.hm ?? a.at)-minutes(a.at)),round:r?.round ?? (/Round\s*(\d+)/i.exec(a.title)?.[1] ? Number(/Round\s*(\d+)/i.exec(a.title)![1]) : null),table:r?tableOnly(r.table):null};}),
 counts:roster?.counts??{met:sharedIds.size,known:people.filter(p=>p.known).length,wanted:wanted.filter(p=>p.known).length,wantedTotal:wanted.length},...(roster?{roster}:{}) };
}
export function recordRosterPersonVM(p:RecordRosterPerson):RecordPerson{return {id:p.attendeeId,a:p.initial,seed:`attendee:${p.attendeeId}`,name:p.name,org:p.org??"",sub:[p.org,p.role].filter(Boolean).join(" · "),wanted:p.wanted,recommended:p.recommended,known:Boolean(p.contactId),addedHere:false,contactId:p.contactId??null,quote:p.why??"",why:"",checkedIn:p.checkedIn,tables:p.tables};}
export function recordShared(vm: RecordVM, id: string) { return vm.rounds.filter(r=>r.people.some(p=>p.id===id)); }
export function recordPlace(vm: RecordVM, p: RecordPerson, mobile = false): NsMsg | null {
 const shared=recordShared(vm,p.id);
 if(shared.length) { const r={ja:shared.map(r=>r.round).join("・"),zh:shared.map(r=>r.round).join("・"),en:shared.map(r=>r.round).join("–")}; return mobile||shared.length>1 ? {t:shared.length>1?RX.sharedRounds:RX.shared,p:{r}} : {t:RX.sharedTable,p:{r,t:shared[0]!.table}}; }
 const table=p.tables[0]?.table; return table ? {t:{ja:"テーブル {t}",zh:"{t} 号桌",en:"Table {t}"},p:{t:table}} : null;
}
