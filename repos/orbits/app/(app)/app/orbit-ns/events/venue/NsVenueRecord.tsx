"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, cloneElement, isValidElement, type ReactElement, type HTMLAttributes, type ReactNode } from "react";
import { z } from "zod";
import type { EventVenueResponse } from "../../../../../../shared/contract/event-venue";
import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import { useSession } from "next-auth/react";
import { FRESH, markAllAnswersStale } from "../../../orbit-last-answer";
import type { VenueRecordResponse } from "../../../../../../features/events/journey/venue-record-live";
import { recordRosterSchema } from "./venue-live";
import type { RecordRosterResult } from "../../../../../../features/events/journey/venue-record-reader";
import { eventsCall } from "../../../orbit-2026/events/events-api";
import { journeyApi } from "../../../orbit-2026/events/journey-api";
import { useJourneyAnswer } from "../../../orbit-2026/events/use-journey-answer";
import { NsShell } from "../../NsShell";
import { Av } from "../../ns-avatar";
import { NsBone } from "../../ns-loading";
import { nsCoverImageProps, nsCoverStyle } from "../../ns-cover";
import { I, useNsText, type NsMsg } from "../../ns-ui";
import { go, NsDrawer, NsSheet, useMobile, nsCopy } from "../../overlays/ns-overlay";
import { NsNetworkActions, useNsNetworkActions } from "../../network/NsNetworkActions";
import { Back, Ch, EV_ROOT, NavM, Ph, Rel, Tag, rcol } from "../detail/ev-parts";

import { RX } from "./record-copy";
import { AX } from "../after/after-copy";
import { VX } from "./venue-copy";
import { VenueMemo } from "./venue-extras";
import { useNsAttendeeAnswer } from "../people/people-live";
import { recordPlace, recordShared, recordRosterPersonVM, venueRecordVM, type RecordDetail, type RecordPerson, type RecordRound, type RecordTab, type RecordVM } from "./record-vm";

const href = (id: string) => `/app/events/${encodeURIComponent(id)}`;
const networkKnown = (p: RecordPerson) => p.known || Boolean(p.contactId);
const addResult = z.object({contactId:z.string().min(1),attendeeId:z.string().min(1)});

// The completed record and event header share the detail page's account-scoped memory cache.
export function NsVenueRecordLive({ data, language }: { data: EventVenueResponse & Partial<Pick<VenueRecordResponse,"recordRoster"|"recordHeader">>; language: OrbitLanguage }) {
 if(data.recordRoster&&data.recordHeader)return <NsVenueRecord vm={venueRecordVM(data,data.recordHeader,language)} />;
 return <LegacyRecordLive data={data} language={language}/>;
}
function LegacyRecordLive({ data, language }: { data: EventVenueResponse; language: OrbitLanguage }) {
 const overview = useJourneyAnswer(`events:detail:${data.eventId}`,()=>journeyApi.overview(data.eventId),FRESH.focus);
 const vm=useMemo(()=>venueRecordVM(data,overview.data,language),[data,overview.data,language]);
 if(!overview.data&&!overview.failure)return <RecordSkeleton eventId={data.eventId} title={data.title}/>;
 return <NsVenueRecord vm={vm} />;
}
function RecordSkeleton({eventId,title}:{eventId:string;title:string}) {
 const t=useNsText();const bones=<div className="card"><div className="ev2-bones"><span className="bone t"/><span className="bone w80"/><span className="bone w60"/><span className="bone w80"/></div></div>;
 return <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={rcol(360)} mobileBare main={<><Back href={href(eventId)} label={title}/><Ph title={t(VX.venueRecord)}/>{bones}<div className="grid"><div className="col">{bones}{bones}</div><div className="col">{bones}</div></div></>} mobile={<><NavM href={href(eventId)} label={title}/><div className="mw-top"><h2>{t(VX.venueRecord)}</h2></div>{bones}{bones}{bones}</>}/>;
}
export function NsVenueRecord({vm}:{vm:RecordVM}) { const session=useSession();const actor=session.data?.user?.id??"";return <NsNetworkActions><RecordScreen key={`${vm.eventId}:${actor}`} vm={vm} accountReady={session.status!=="loading"} /></NsNetworkActions>; }
function RecordScreen({vm:base,accountReady}:{vm:RecordVM;accountReady:boolean}) {
 const t=useNsText(), mobile=useMobile(), actions=useNsNetworkActions();
 const [tab,setTab]=useState<RecordTab>("groups"),[query,setQuery]=useState(""),[filters,setFilters]=useState<string[]>([]),[showFilters,setShowFilters]=useState(false),[page,setPage]=useState(1),[mobileLimit,setMobileLimit]=useState(10),[otherRound,setOtherRound]=useState(1),[selected,setSelected]=useState<string|null>(null),[added,setAdded]=useState<Record<string,string>>({}),[busy,setBusy]=useState<string|null>(null),[error,setError]=useState<NsMsg|null>(null);
 const inFlight=useRef(false),active=useRef(true),router=useRouter();
 // 12-06 #50：参加者 页签多选（跨页/搜索/筛选保留，离开页签清空）；手机端另有「選択」模式。
 const [picked,setPicked]=useState<Map<string,RecordPerson>>(()=>new Map((base.fixture?.select??[]).flatMap(id=>{const p=base.people.find(v=>v.id===id);return p?[[id,p] as const]:[];})));
 const [selecting,setSelecting]=useState(Boolean(base.fixture?.select?.length));
 const addedForRoster=useRef(base.roster);
 const localAdded=addedForRoster.current===base.roster?added:{};
 useEffect(()=>{addedForRoster.current=base.roster;setAdded({});},[base.roster]);
 const [hydrated,setHydrated]=useState(false);
 useEffect(()=>setHydrated(true),[]);
 const ready=hydrated&&accountReady;
 const params=new URLSearchParams({cursor:String((page-1)*10),limit:"10",q:query,shared:filters.includes("shared")?"1":"0",wanted:filters.includes("wanted")?"1":"0",outside:filters.includes("outside")?"1":"0"});
 const listKey=`events:record-page:${base.eventId}:${params}:${tab==="people"?"active":"idle"}`;
 const list=useJourneyAnswer<{roster:RecordRosterResult;queryKey:string} | null>(listKey,async()=>{
  if(!base.roster||tab!=="people")return {ok:true as const,data:null};
  const result=await eventsCall(`/api/events/${encodeURIComponent(base.eventId)}/attendees/record?${params}`,undefined,recordRosterSchema);
  return result.ok===true?{ok:true as const,data:{roster:result.data,queryKey:listKey}}:result;
 },FRESH.list);
 const initialPage=page===1&&!query&&!filters.length&&base.roster?.people.length?base.roster:null;
 const remote=list.data?.queryKey===listKey&&list.data.roster.offset===(page-1)*10?list.data.roster:initialPage;
 const remoteRows=remote?.people.map(recordRosterPersonVM)??[];
 const filterKey=`${base.eventId}:${query}:${filters.join(",")}`;
 const [loaded,setLoaded]=useState<{key:string;people:RecordPerson[]}>({key:"",people:[]});
 useEffect(()=>{if(!mobile||!remote)return;setLoaded(previous=>({key:filterKey,people:page===1||previous.key!==filterKey?remote.people.map(recordRosterPersonVM):[...new Map([...previous.people,...remote.people.map(recordRosterPersonVM)].map(p=>[p.id,p])).values()]}));},[mobile,remote,filterKey,page]);
 const mobileRows=base.roster?(page===1?remoteRows:loaded.key===filterKey?[...new Map([...loaded.people,...remoteRows].map(p=>[p.id,p])).values()]:remoteRows):null;
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const patch=(p:RecordPerson)=>localAdded[p.id]?{...p,known:true,addedHere:true,contactId:localAdded[p.id]!}:p;
 const combined=base.roster?[...new Map([...base.people,...(mobileRows??remoteRows).map(p=>({...p,why:base.people.find(existing=>existing.id===p.id)?.why??p.why}))].map(p=>[p.id,p])).values()]:base.people;
 const vm:RecordVM={...base,people:combined.map(patch),recs:base.recs.map(patch),rounds:base.rounds.map(r=>({...r,people:r.people.map(patch)})),wanted:base.wanted.map(patch),acquaintances:base.acquaintances.map(patch),counts:{...base.counts,known:base.counts.known+Object.keys(localAdded).length,wanted:base.counts.wanted+base.wanted.filter(p=>!p.known&&localAdded[p.id]).length}};
 const person=vm.people.find(p=>p.id===selected)??null;
 const sharedIds=new Set(vm.rounds.flatMap(r=>r.people.map(p=>p.id)));
 const chooseTab=(v:RecordTab)=>{setTab(v);setPage(1);setMobileLimit(10);if(v!=="people"){setPicked(new Map());setSelecting(false);}};
 const filter=(key:string)=>{setFilters(v=>v.includes(key)?v.filter(k=>k!==key):[...v,key]);setPage(1);setMobileLimit(10);};
 const shared=(p:RecordPerson)=>recordShared(vm,p.id);
 const filtered=base.roster?[]:vm.people.filter(p=>(!filters.includes("shared")||sharedIds.has(p.id))&&(!filters.includes("wanted")||p.wanted)&&(!filters.includes("outside")||!networkKnown(p))&&(!query.trim()||`${p.name} ${p.sub} ${p.tables.map(tb=>`${t(VX.tableN,{n:tb.table})} ${tb.table}`).join(" ")}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))).sort((a,b)=>vm.fixture?0:Number(b.wanted)-Number(a.wanted)||Number(sharedIds.has(b.id))-Number(sharedIds.has(a.id))||a.name.localeCompare(b.name,"ja"));
 const pageCount=Math.max(1,Math.ceil(filtered.length/10));
 const total=base.roster?remote?.total??(!query&&!filters.length?vm.total:0):vm.fixture&&!query&&!filters.length?vm.total:filtered.length;
 const pages=base.roster?Math.max(1,Math.ceil(total/10)):vm.fixture&&!query&&!filters.length?vm.fixture.totalPages??pageCount:pageCount;
 const visible=base.roster?remoteRows.map(patch):filtered.slice((page-1)*10,page*10);
 const loadingCount=Math.max(1,Math.min(10,total-(page-1)*10||10));
 const loadingD=Array.from({length:loadingCount},(_,i)=><div className="crow" role="status" key={`pending-${i}`}><div className="nm"><NsBone w={36} h={36}/><div><NsBone w={120} h={14}/><NsBone w={90} h={11}/></div></div><NsBone w={160} h={12}/><NsBone w={80} h={12}/><NsBone w={72} h={26}/></div>);
 const loadingM=Array.from({length:loadingCount},(_,i)=><div className="mw-sk" role="status" key={`pending-${i}`}><span className="bone c"/><div><span className="bone"/><span className="bone"/></div><span className="bone"/></div>);
 const sentinel=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(vm.fixture||!mobile||tab!=="people"||!sentinel.current||(base.roster?!remote?.nextCursor:mobileLimit>=filtered.length))return;const o=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){if(base.roster)setPage(v=>v+1);else setMobileLimit(v=>v+10);}});o.observe(sentinel.current);return()=>o.disconnect();},[mobile,tab,mobileLimit,filtered.length,base.roster,remote?.nextCursor]);
 const add=async(p:RecordPerson)=>{
  if(inFlight.current||networkKnown(p))return;
  inFlight.current=true;setBusy(p.id);setError(null);
  try {
   if(vm.fixture){setAdded(a=>({...a,[p.id]:`fx-${p.id}`}));actions.say({t:VX.addedToast,p:{name:p.name}});return;}
   const result=await eventsCall("/api/contact-drafts/event-attendees/import",{method:"POST",body:JSON.stringify({eventId:vm.eventId,attendeeId:p.id})},addResult);
   if(!active.current)return;
   if(!result.ok||result.data.attendeeId!==p.id) {setError(RX.failed);return;}
   setAdded(a=>({...a,[p.id]:result.data.contactId}));markAllAnswersStale();actions.say({t:VX.addedToast,p:{name:p.name}});
  } catch {setError(RX.failed);}finally{inFlight.current=false;setBusy(null);}
 };
 const togglePick=(p:RecordPerson)=>{if(networkKnown(patch(p)))return;setPicked(m=>{const n=new Map(m);if(n.has(p.id))n.delete(p.id);else n.set(p.id,p);return n;});};
 const pickedOpen=[...picked.values()].filter(p=>!networkKnown(patch(p)));
 // Batch add = the single-add import call in a loop; partial failures keep those rows selected for another try.
 const addPicked=async()=>{
  const list=pickedOpen;
  if(inFlight.current||!list.length)return;
  inFlight.current=true;setBusy("batch");setError(null);
  const done:Record<string,string>={};let failed=0;
  try {
   for(const p of list){
    if(vm.fixture){done[p.id]=`fx-${p.id}`;continue;}
    try {const result=await eventsCall("/api/contact-drafts/event-attendees/import",{method:"POST",body:JSON.stringify({eventId:vm.eventId,attendeeId:p.id})},addResult);if(result.ok&&result.data.attendeeId===p.id)done[p.id]=result.data.contactId;else failed++;} catch {failed++;}
   }
  } finally {inFlight.current=false;if(active.current)setBusy(null);}
  if(!active.current)return;
  const n=Object.keys(done).length;
  if(n){setAdded(a=>({...a,...done}));if(!vm.fixture)markAllAnswersStale();}
  setPicked(m=>{const k=new Map(m);for(const id of Object.keys(done))k.delete(id);return k;});
  if(failed)actions.say({t:AX.partial,p:{n:failed}},{label:t(RX.retry),run:()=>void retryRef.current()});
  else {setSelecting(false);actions.say({t:AX.doneN,p:{n}},{label:t(AX.seeNetwork),run:()=>router.push("/app/contacts")});}
 };
 const retryRef=useRef(addPicked);retryRef.current=addPicked;
 const cb=(state:""|"on"|"mix"|"dis",onToggle?:()=>void)=><span className={`opt cb${state==="on"||state==="mix"?" on":""}${state==="mix"?" mix":""}${state==="dis"?" dis":""}`} {...(onToggle&&state!=="dis"?go(onToggle,busy!==null):{})} role="checkbox" aria-checked={state==="mix"?"mixed":state==="on"} aria-disabled={state==="dis"||undefined}><i>{state==="on"&&<I n="check"/>}</i></span>;
 const contact=(p:RecordPerson)=>{if(p.contactId)actions.reach(p.contactId,p.name);};
 const addButton=(p:RecordPerson,cls="btn3 xs")=><span className={cls} data-record-add={p.id} {...go(()=>void add(p),busy!==null)}>{t(VX.add)}</span>;
 const status=(p:RecordPerson,m=false)=><span className={m?"mw-st acc":"ev2v-ok"}>{!m&&<I n="check" />}{t(!m&&p.addedHere?VX.added:VX.inNetwork)}</span>;
 const act=(p:RecordPerson,m=false,reach=false)=>networkKnown(p)?reach&&!m?<span className="ev5-acts">{status(p)}<span className="btn3 xs" {...go(()=>contact(p),!p.contactId)}>{t(RX.reach)}</span></span>:status(p,m):addButton(p);
 // Person activation and row actions have separate event boundaries, including keyboard events.
 const rowProps=(p:RecordPerson)=>({tabIndex:0,role:"button",'data-record-person':ready?p.id:undefined,onClick:(e:React.MouseEvent)=>{if(!(e.target as HTMLElement).closest('[data-record-action]'))setSelected(p.id);},onKeyDown:(e:React.KeyboardEvent)=>{if(e.target===e.currentTarget&&(e.key==="Enter"||e.key===" ")){e.preventDefault();setSelected(p.id);}}});
 const action=(children:ReactNode)=>{
  if(!isValidElement(children))return children;
  const element=children as ReactElement<HTMLAttributes<HTMLElement> & {"data-record-action"?:boolean}>;
  return cloneElement(element,{"data-record-action":true,onClick:e=>{e.stopPropagation();element.props.onClick?.(e);},onKeyDown:e=>{e.stopPropagation();element.props.onKeyDown?.(e);}});
 };
 const tags=(p:RecordPerson,recommend=true)=><>{p.wanted&&<Tag k="goal" l={t(RX.wanted)} />}{recommend&&p.recommended&&<Tag k="plain" l={t(VX.tabRecs)} />}</>;
 const place=(p:RecordPerson,m=false)=>{const v=recordPlace(vm,p,m);return v?t(v):t(RX.noSeat);};
 const allTables=(p:RecordPerson)=>p.tables.length?t(VX.tableN,{n:[...new Set(p.tables.map(tb=>tb.table))].join(" · ")}):t(RX.noSeat);
 const roundSub=(r:RecordRound)=>[r.range,r.seat?t(RX.seat,{n:r.seat}):"",r.theme?t(VX.theme,{v:r.theme}):""].filter(Boolean).join(" · ");
 const roundTitle=(r:RecordRound)=>t(RX.roundTable,{r:r.round,t:r.table});
 const roundD=(r:RecordRound)=><div className="card ev6-rd" key={r.round}><div className="ev5-rh"><span className="ev5-tno">{r.table}</span><div><b>{roundTitle(r)}</b><span>{roundSub(r)}</span></div><em>{t(RX.metN,{n:r.people.length})}</em></div>{r.why&&<p className="ev6-why">{r.why}</p>}<div className="ev2v-ml">{r.people.map(p=><div className="ev2v-mr" key={p.id} {...rowProps(p)}><Av cls="avM m" t={p.a} seed={p.seed} /><div className="m"><div className="r1"><b>{p.name}</b>{tags(p)}</div><span>{p.sub}</span>{p.quote&&<p><I n="note" />{p.quote}</p>}</div>{action(act(p,false,true))}</div>)}</div></div>;
 const rowM=(p:RecordPerson,body:ReactNode,tail:ReactNode,sub=p.org)=><div className="mw-row" key={p.id} {...rowProps(p)}><Av cls="avM m" t={p.a} seed={p.seed}/><div className="m"><b>{p.name}{sub?<> <span>{sub}</span></>:null}</b><div className="s">{body}</div></div><span className="r" data-record-action onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>{tail}</span></div>;
 const roundM=(r:RecordRound)=><div className="card mw-list" key={r.round}><div className="mw-li nr"><span className="mw-ic sq acc">{r.table}</span><div className="m"><b>{roundTitle(r)}</b><span>{roundSub(r)}</span></div><span/></div>{r.why&&<div className="mw-note"><span>{r.why}</span></div>}{r.people.map((p,i)=>rowM(p,<>{tags(p,!vm.fixture||r.round===1)}<span>{p.mobileQuote??p.quote}</span></>,act(p,true)))}</div>;
 const other=vm.others.find(r=>r.round===otherRound)??vm.others[0];
 const otherSwitch=<span className="seg3 xs">{vm.others.map(r=><span key={r.round} className={r.round===other?.round?"on":""} {...go(()=>setOtherRound(r.round))}>{t(RX.round,{r:r.round})}</span>)}</span>;
 const tableSelect=(table:string)=>{chooseTab("people");setQuery(t(VX.tableN,{n:table}));};
 // The design emphasizes the first wanted/known person in the preview.
 const preview=(raw:string,first:RecordPerson|undefined)=>!first||(!first.wanted&&!first.known)||!raw.startsWith(first.name)?raw:<><b>{first.name}</b>{raw.slice(first.name.length)}</>;
 const others=(m:boolean)=>vm.others.length?<div className={m?"card mw-list":"card"}><Ch title={t(RX.otherTables)} right={otherSwitch}/>{m?other?.tables.map(tb=><div className="mw-li nr" key={tb.table} {...go(()=>tableSelect(tb.table))}><span className="mw-ic sq">{tb.table}</span><div className="m"><b>{[t(VX.tableN,{n:tb.table}),tb.theme].filter(Boolean).join(" · ")}</b><span>{tb.mobilePreview??`${tb.members.slice(0,2).map(p=>p.name).join("・")} ${t(RX.more)}`}</span></div><em>{t(RX.people,{n:tb.count})}</em><span/></div>):<div className="ev6-tbs">{other?.tables.map(tb=><div className="ev6-t" key={tb.table} {...go(()=>tableSelect(tb.table))}><div className="h"><span className="ev5-tno s">{tb.table}</span><div><b>{t(VX.tableN,{n:tb.table})}</b><span>{tb.theme?t(VX.theme,{v:tb.theme}):""}</span></div><em>{t(RX.people,{n:tb.count})}</em></div><div className="f"><span className="avs2">{tb.members.slice(0,3).map(p=><Av key={p.id} cls="avM" t={p.a} seed={p.seed}/>)}</span><span>{preview(tb.preview??`${tb.members.slice(0,3).map(p=>p.name).join("・")} ${t(RX.more)}`,tb.members[0])}</span></div></div>)}</div>}</div>:null;
 const wantedStatus=(p:RecordPerson,m=false)=>networkKnown(p)&&!m?t(VX.inNetwork):shared(p).length?t({t:shared(p).length>1?RX.sharedRounds:RX.sharedShort,p:{r:{ja:shared(p).map(r=>r.round).join("・"),zh:shared(p).map(r=>r.round).join("・"),en:shared(p).map(r=>r.round).join("–")}}}):p.tables[0]?t(VX.tableN,{n:p.tables[0].table}):t(RX.noSeat);
 const wanted=(m:boolean)=>vm.wanted.length?<div className={m?"card mw-list":"card"}><Ch title={t(RX.wanted)} right={<span className="num">{vm.counts.wanted} / {vm.counts.wantedTotal}</span>}/>{m?<div className="mw-stack s"><span className="mw-pb w" style={{["--p" as string]:`${vm.counts.wantedTotal?vm.counts.wanted/vm.counts.wantedTotal*100:0}%`}}><i/></span><div>{vm.wanted.map(p=>rowM(p,<span>{wantedStatus(p,true)}</span>,act(p,true),""))}</div><div className="mw-note"><span>{t(RX.wantedNote)}</span></div></div>:<><div className="ev2v-st2"><i style={{width:`${vm.counts.wantedTotal?vm.counts.wanted/vm.counts.wantedTotal*100:0}%`}}/></div>{vm.wanted.map(p=><div className={`ev2v-wr ${networkKnown(p)?"ok":""}`} key={p.id} {...rowProps(p)}><Av cls="avM xs" t={p.a} seed={p.seed}/><b>{p.name}</b><span className="sp"/><span className="s">{networkKnown(p)&&<I n="check"/>}{wantedStatus(p)}</span>{!networkKnown(p)&&action(addButton(p))}</div>)}<p className="ev2-note">{t(RX.wantedNote)}</p></>}</div>:null;
 const acquaintances=(m:boolean)=>vm.acquaintances.length?<div className={m?"card mw-list":"card"}><Ch title={t(RX.acquaintances)} right={<span>{vm.rounds.length?t(RX.notShared):t(RX.people,{n:vm.acquaintances.length})}</span>}/>{vm.acquaintances.map(p=>m?rowM(p,<span>{[p.org,allTables(p)].filter(Boolean).join(" · ")}</span>,<span className="btn3 xs" {...go(()=>contact(p),!p.contactId)}>{t(RX.reach)}</span>,""):<div className="ev2-pr" key={p.id} {...rowProps(p)}><Av cls="avM" t={p.a} seed={p.seed}/><div className="m"><b>{p.name}</b><span>{[p.org,p.tables[0]?t(VX.tableN,{n:p.tables[0].table}):""].filter(Boolean).join(" · ")}</span></div>{action(<span className="btn3 xs" {...go(()=>contact(p),!p.contactId)}>{t(RX.reach)}</span>)}</div>)}</div>:null;
 const stats=[{label:RX.met,n:vm.counts.met},{label:RX.known,n:vm.counts.known},{label:RX.wanted,n:vm.counts.wanted}];
 const pendingRecs=vm.recs.filter(p=>!networkKnown(p));
 // 12-06 #48：推荐的人还有不在人脈的 = 横幅；去 ふりかえり 的「会った人を人脈に追加」卡。
 const bannerData=vm.fixture?vm.fixture.banner??null:pendingRecs.length?{n:pendingRecs.length,people:pendingRecs.slice(0,3)}:null;
 const bannerNames=bannerData?bannerData.people.map(p=>p.name).join(t(AX.nameSep)):"";
 const afterHref=`${href(vm.eventId)}/after`;
 const bannerD=bannerData?<div className="ev7-bn" data-record-banner><span className="ic"><I n="users"/></span><p>{t(RX.bannerN,{n:bannerData.n})}<span>{bannerData.n>bannerData.people.length?t(RX.namesEtc,{names:bannerNames}):bannerNames}</span></p><span className="avs2">{bannerData.people.map(p=><Av key={p.id} cls="avM" t={p.a} seed={p.seed}/>)}</span><Link className="btn3 xs" href={afterHref}>{t(AX.choose)}</Link></div>:null;
 const bannerM=bannerData?<div className="card mwe7-bn" data-record-banner><span className="mw-ic acc"><I n="users"/></span><p>{t(RX.bannerN,{n:bannerData.n})}</p><Link className="btn3 xs" href={afterHref}>{t(AX.choose)}</Link></div>:null;
 const selBar=<div className="tb ev5-sb"><span className="n">{t(AX.fSel)} <b className="num">{pickedOpen.length}</b>{t(AX.selUnit)}</span><span className="btn3" {...go(()=>setPicked(new Map()),busy!==null)}>{t(RX.clearSel)}</span><span className="btn3 p" data-record-add-picked {...go(()=>void addPicked(),busy!==null)}>{t(AX.addN,{n:pickedOpen.length})}</span></div>;
 const headD=<div className="card ev2v-live" data-record-ready={ready}><div className="ev2v-top"><img {...nsCoverImageProps(vm.cover,vm.eventId)} alt=""/><div className="m"><b>{vm.title}</b><span>{[`${vm.date}${vm.range}`,vm.venue,t(RX.attendance,{n:vm.total})].filter(Boolean).join(" · ")}</span></div><span className="sp"/><div className="ev2v-st">{stats.map((s,i)=><div key={i}><span>{t(s.label)}</span><b className="num">{s.n}<small>{i===2?`/ ${vm.counts.wantedTotal}`:t(RX.unit)}</small></b></div>)}</div></div><div className="ev2v-tl ev6-tl">{vm.flow.map((f,i)=><div key={i} style={{flex:f.flex}} className={f.round?"r":""}><i/><time>{f.at}</time><span>{f.round&&f.table?t(RX.roundTable,{r:f.round,t:f.table}):f.label}</span></div>)}</div></div>;
 const headM=<><div className="card mw-list" data-record-ready={ready}><div className="mw-row"><span className="mw-th" style={nsCoverStyle(vm.cover?.replace("w=800","w=200"),vm.eventId)}/><div className="m"><b>{vm.title}</b><div className="s"><span>{vm.date}{vm.range} · {t(RX.attendance,{n:vm.total})}</span></div></div></div></div><div className="mw-mini">{stats.map((s,i)=><div key={i}><span className="l">{t(s.label)}</span><b>{s.n}<small>{i===2?`/ ${vm.counts.wantedTotal}`:t(RX.unitMobile)}</small></b><div className="mw-line">{i===0?<span className="mw-avs">{(vm.fixture&&vm.rounds.length?["張 雨涵","林 美和","王 磊","陳 思遠"].flatMap(id=>vm.people.find(p=>p.id===id)?[vm.people.find(p=>p.id===id)!]:[]):vm.rounds.flatMap(r=>r.people).filter((p,i,a)=>a.findIndex(v=>v.id===p.id)===i).slice(0,4)).map(p=><Av cls="avM" key={p.id} t={p.a} seed={p.seed}/>)}</span>:i===1?<span>{t(RX.among)}</span>:<span className="mw-pips">{Array.from({length:vm.counts.wantedTotal},(_,i)=><i key={i} className={i<vm.counts.wanted?"on":""}/>)}</span>}</div></div>)}</div></>;
 const tabs=(m:boolean)=><div className={m?"mw-tabs":"ptabs"}><span className="seg3">{(["groups","recs","people"] as const).map((key,i)=><span key={key} className={tab===key?"on":""} data-record-tab={key} {...go(()=>chooseTab(key))}>{t([RX.groups,VX.tabRecs,VX.tabPeople][i]!)}{i>0&&(i===1?vm.recs.length:vm.total)>0?<> <i>{i===1?vm.recs.length:vm.total}</i></>:null}</span>)}</span>{!m&&<><span className="sp"/>{tab==="people"&&(pickedOpen.length?selBar:tools(false))}</>}</div>;
 const search=(m:boolean)=><span className="lsrch ns-srch"><I n="search"/><span>{query||t(RX.search)}</span>{!m&&<kbd>/</kbd>}<input className="ns-srch-in" aria-label={t(RX.search)} value={query} onChange={e=>{setQuery(e.target.value);setPage(1);setMobileLimit(10);}}/></span>;
 const filterItems=<span className="srcs">{[["shared",RX.met],["wanted",RX.wanted],["outside",RX.outside]].map(([key,label])=><span key={key as string} className={filters.includes(key as string)?"on":""} {...go(()=>filter(key as string))}>{t(label as NsMsg)}</span>)}</span>;
 function tools(m:boolean){return m?<><div className="mw-tool">{search(true)}<span className="ib3" aria-label={t(RX.filters)} {...go(()=>setShowFilters(v=>!v))}><I n="sliders"/></span><span className="btn3" data-record-select {...go(()=>{if(selecting){setSelecting(false);setPicked(new Map());}else setSelecting(true);},busy!==null)}>{t(selecting?AX.cancel:RX.selectMode)}</span></div>{showFilters&&filterItems}</>:<div className="tb">{search(false)}{filterItems}</div>;}
 const empty=(m:boolean)=><div className={m?"card mw-list":"card ev2-empty s"}><div className={m?"mw-empty":"none2"}>{m?<span className="mw-ic"><I n="users"/></span>:<I n="users"/>}<b>{t(RX.emptyTitle)}</b><span>{t(RX.emptySub)}</span><span className={m?"btnP":"btn3 p"} {...go(()=>chooseTab("people"))}>{t(RX.seePeople)}</span></div></div>;
 const recs=(m:boolean)=><div className={m?"card mw-list":"card"}><div className="ch"><b>{t(VX.recs)}</b>{m&&<span className="sp"/>}<span>{t(RX.recCaption,{n:vm.recs.length})}</span>{!m&&<span className="sp"/>}</div>{vm.recs.length?(m?vm.recs.map(p=>rowM(p,<>{tags(p,false)}<span>{p.mobileWhy??p.why}</span></>,<><span>{place(p,true)}</span>{act(p,true)}</>)):<div className="ev2v-nx">{vm.recs.map(p=><div className="ev2v-nt" key={p.id} {...rowProps(p)}><div className="h"><Av cls="avM m" t={p.a} seed={p.seed}/><div className="m"><b>{p.name}</b><span>{p.sub}</span></div>{tags(p,false)}</div>{p.why&&<p>{p.why}</p>}<div className="f">{recordPlace(vm,p)&&<><I n="pin"/><span>{place(p)}</span></>}<span className="sp"/>{action(act(p))}</div></div>)}</div>):<p className="ev2-note">{t(RX.noRecs)}</p>}</div>;
 const addable=visible.filter(p=>!networkKnown(p)),pickedOnPage=addable.filter(p=>picked.has(p.id)).length;
 const headState=!addable.length?"dis" as const:pickedOnPage===0?"" as const:pickedOnPage===addable.length?"on" as const:"mix" as const;
 const togglePage=()=>setPicked(m=>{const n=new Map(m);if(pickedOnPage===addable.length)addable.forEach(p=>n.delete(p.id));else addable.forEach(p=>n.set(p.id,p));return n;});
 const peopleD=<div className="card listcard ev2-l vis"><div className="thead"><span className="ev5-th">{cb(headState,togglePage)}{t(RX.person)}</span><span>{t(RX.quote)}</span><span>{t(RX.seats)}</span><span/></div><div className="lbody scroll">{base.roster&&!remote?loadingD:null}{list.failure&&base.roster?<span className="btn3" {...go(()=>void list.reload())}>{t(RX.retry)}</span>:null}{visible.map(p=><div className="crow" key={p.id} {...rowProps(p)}><div className="nm">{action(cb(networkKnown(p)?"dis":picked.has(p.id)?"on":"",()=>togglePick(p)))}<Av cls="avM" t={p.a} seed={p.seed}/><div style={{minWidth:0}}><b>{p.name}</b><span>{p.sub}</span></div></div><div className="pt">{tags(p,false)}<span className="mm">{p.quote}</span></div><div className="tc mcell"><span className="ld"><span className="lic"><I n="pin"/></span></span><span className="tx"><span className="l1">{allTables(p)}</span><em>{p.tables.length>1?(new Set(p.tables.map(tb=>tb.table)).size===1?t({t:RX.sameRounds,p:{r:{ja:p.tables.map(tb=>tb.round).join("・"),zh:p.tables.map(tb=>tb.round).join("・"),en:p.tables.map(tb=>tb.round).join("–")}}}):t(RX.round,{r:p.tables.map(tb=>tb.round).join(" · ")})):p.tables.length===1?t(RX.round,{r:p.tables[0]!.round}):""}</em></span></div><span className="act">{action(act(p))}</span></div>)}</div><div className="pager"><span className="pcnt">{base.roster&&!remote?<NsBone w={100} h={14}/>:<><b className="num">{total?(page-1)*10+1:0}–{Math.min(page*10,total)}</b> / {t(RX.count,{n:total})}</>}</span><span className="sp"/><span className="pg"><span className="nav" {...go(()=>setPage(v=>v-1),page<=1)}><I n="left"/></span>{Array.from({length:pages},(_,i)=><span key={i} className={page===i+1?"on":""} {...go(()=>setPage(i+1))}>{i+1}</span>)}<span className="nav" {...go(()=>setPage(v=>v+1),page>=pages)}><I n="right"/></span></span></div></div>;
 const rowPick=(p:RecordPerson)=>{const known=networkKnown(p),on=picked.has(p.id);return <div className={`mw-row pk${known?" off":""}`} key={p.id} role="checkbox" aria-checked={on} aria-disabled={known||undefined} tabIndex={known?-1:0} data-record-pick={p.id} onClick={()=>togglePick(p)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();togglePick(p);}}}><span className={`ck${on?" on":""}`}>{on&&<I n="check"/>}</span><Av cls="avM m" t={p.a} seed={p.seed}/><div className="m"><b>{p.name}{p.org?<> <span>{p.org}</span></>:null}</b><div className="s">{tags(p,false)}<span>{allTables(p)}</span></div></div><span className="r">{known?status(p,true):null}</span></div>;};
 const peopleM=<>{tools(true)}<div className="card mw-list">{(mobileRows?.map(patch)??filtered.slice(0,mobileLimit-(vm.fixture?1:0))).map(p=>selecting?rowPick(p):rowM(p,<>{tags(p,false)}<span>{allTables(p)}</span></>,act(p,true)))}{vm.fixture?Array.from({length:selecting&&vm.fixture.select?1:vm.fixture.mobileSkeletons??0},(_,i)=><div className="mw-sk" key={i}><span className="bone c"/><div><span className="bone"/><span className="bone"/></div><span className="bone"/></div>):null}{base.roster&&!remote?loadingM:null}{list.failure&&base.roster?<span className="btn3" {...go(()=>void list.reload())}>{t(RX.retry)}</span>:null}<div ref={sentinel}/></div></>;
 const mainBody=tab==="groups"?vm.rounds.length||vm.recs.length?<>{vm.rounds.map(roundD)}{others(false)}</>:empty(false):tab==="recs"?recs(false):peopleD;
 const mobileBody=tab==="groups"?vm.rounds.length||vm.recs.length?<>{vm.rounds.map(roundM)}{others(true)}{wanted(true)}{acquaintances(true)}</>:<>{empty(true)}{wanted(true)}{acquaintances(true)}</>:tab==="recs"?recs(true):peopleM;
 const close=()=>setSelected(null);
 const detail=person?<RecordPersonPanel key={person.id} vm={vm} p={person} mobile={mobile} onClose={close} add={()=>void add(person)} busy={busy!==null} status={status(person,mobile)} reach={()=>contact(person)}/>:null;
 return <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={rcol(360)} mobileBare layers={mobile?{mobileOverlay:detail}:{desktop:detail}}
 main={<><Back href={href(vm.eventId)} label={vm.short}/><Ph title={t(VX.venueRecord)} sub={t(RX.ended,{date:vm.date})} acts={vm.checkedIn?<Link className="btnS" href={`${href(vm.eventId)}/after`}>{t(RX.recap)}</Link>:undefined}/>{headD}{bannerD}{tabs(false)}{error&&<p role="alert">{t(error)}</p>}<div className="grid"><div className="col">{mainBody}</div><div className="col">{wanted(false)}{acquaintances(false)}</div></div></>}
 mobile={<><NavM href={href(vm.eventId)} label={vm.short}/><div className="mw-top"><h2>{t(VX.venueRecord)}</h2><span className="sp"/></div><div className="mw-sub">{t(RX.ended,{date:vm.date})}</div>{headM}{bannerM}{tabs(true)}{error&&<p role="alert">{t(error)}</p>}{mobileBody}</>}
 mobileOverlay={selecting&&tab==="people"?<div className="mw-actbar"><div className="nt">{t(AX.fSel)} <b>{pickedOpen.length}</b> {t(AX.selUnit)}</div><div className="bts"><span className="btnP" data-record-add-picked {...go(()=>void addPicked(),!pickedOpen.length||busy!==null)}>{t(AX.addN,{n:pickedOpen.length})}</span></div></div>:vm.checkedIn?<div className="mw-actbar"><div className="bts"><Link className="btnP" href={`${href(vm.eventId)}/after`}>{t(RX.recap)}</Link></div></div>:undefined}/>;
}

function RecordPersonPanel({vm,p,mobile,onClose,add,busy,status,reach}:{vm:RecordVM;p:RecordPerson;mobile:boolean;onClose:()=>void;add:()=>void;busy:boolean;status:ReactNode;reach:()=>void}) {
 return vm.fixture?<PersonPanel vm={vm} p={p} mobile={mobile} onClose={onClose} add={add} busy={busy} status={status} reach={reach} detail={vm.fixture.details[p.id]??{answers:[],contacts:[]}}/>:<LivePersonPanel vm={vm} p={p} mobile={mobile} onClose={onClose} add={add} busy={busy} status={status} reach={reach}/>;
}
type PanelProps={vm:RecordVM;p:RecordPerson;mobile:boolean;onClose:()=>void;add:()=>void;busy:boolean;status:ReactNode;reach:()=>void};
const recordProfileSchema = z.object({attendeeId:z.string(),contactId:z.string().nullable(),answers:z.array(z.object({q:z.string(),a:z.string()})),contactDetails:z.array(z.object({kind:z.enum(["email","phone","wechat"]),value:z.string()})),addedAtEventId:z.string().nullable()});
function LivePersonPanel(props:PanelProps){const actions=useNsNetworkActions();const profile=useNsAttendeeAnswer(props.vm.eventId,props.p.id);const answer=useJourneyAnswer(`events:record-attendee:${props.vm.eventId}:${props.p.id}`,()=>eventsCall(`/api/events/${encodeURIComponent(props.vm.eventId)}/attendees/record?attendeeId=${encodeURIComponent(props.p.id)}`,undefined,recordProfileSchema),FRESH.list);return <PersonPanel {...props} p={answer.data?.contactId?{...props.p,known:true,contactId:answer.data.contactId}:props.p} reach={answer.data?.contactId?()=>actions.reach(answer.data!.contactId!,props.p.name):props.reach} failed={Boolean(answer.failure)} retry={()=>void answer.reload()} memo={profile.data||profile.failure?{value:profile.data?.memo??null}:null} detail={answer.data?{answers:answer.data.answers.map((a,i)=>({label:a.q,value:a.a,icon:["flag","users","hand","msg"][i%4]!})),contacts:answer.data.contactDetails.map(c=>({label:c.kind==="email"?RX.email:c.kind==="phone"?RX.phone:RX.wechat,value:c.value,icon:c.kind==="email"?"mail":c.kind==="phone"?"phone":"wechat"}))}:null}/>;}
function PersonPanel({vm,p,mobile,onClose,add,busy,status,reach,detail,failed,retry,memo}:PanelProps&{detail:RecordDetail|null;failed?:boolean;retry?:()=>void;memo?:{value:string|null}|null}){
 const t=useNsText(),actions=useNsNetworkActions();
 const known=networkKnown(p), rounds=recordShared(vm,p.id);
 const tags=<>{p.wanted&&<Tag k="goal" l={t(RX.wanted)}/>} {p.recommended&&<Tag k="plain" l={t(VX.tabRecs)}/>}</>;
 const btns=known?<><Link className={mobile?"btnS":"btn3"} href={`/app/contacts/${encodeURIComponent(p.contactId??"")}`}>{t(mobile?RX.personPage:RX.openPerson)}</Link><span className={mobile?"btnP":"btn3 p"} {...go(()=>{onClose();reach();},!p.contactId)}>{!mobile&&<I n="send"/>}{t(RX.reach)}</span></>:<span className={mobile?"btnP":"btn3 p"} data-record-add={p.id} {...go(add,busy)}>{t(VX.add)}</span>;
 const touchpoints=rounds.map(r=>({icon:mobile?"pin":"users",label:RX.sharedLabel,main:mobile?t(RX.roundTable,{r:r.round,t:r.table}):t(RX.sharedTable,{r:r.round,t:r.table}),sub:[r.range,r.theme?t(VX.theme,{v:r.theme}):""].filter(Boolean).join(" · ")}));
 if(!rounds.length&&p.tables[0])touchpoints.push({icon:"pin",label:RX.seats,main:t(RX.wasAt,{t:p.tables[0].table}),sub:""});
 if(p.recommended&&p.why)touchpoints.push({icon:"target",label:RX.recommendation,main:mobile?(vm.recs.find(r=>r.id===p.id)?.mobileWhy??p.mobileWhy??p.why):p.why,sub:mobile?"":t(RX.recommendation)});
 const contactRows=detail?.contacts??[];
 // Non-network attendees have no public contact fields until the shared contract defines them (A8).
 const showContacts=known||contactRows.length>0;
 // 12-04 #48 自分だけのメモ：会場で書いた同じ一条（示例数据 = 稿里的一句；真实 = 人物资料接口读到后才画输入框）。
 const memoV=vm.fixture?(detail&&detail.memo!==undefined?{value:detail.memo}:null):memo??null;
 const memoBox=(layout:"group"|"drawer")=>memoV?<VenueMemo key={p.id} eventId={vm.eventId} attendeeId={p.id} initial={memoV.value} layout={layout} fixture={Boolean(vm.fixture)}/>:null;
 const copy=(value:string)=>void nsCopy(value).then(ok=>{if(ok)actions.say(RX.copied);});
 const rowsM=(rows:RecordDetail["answers"],copies=false)=>rows.map((r,i)=><div className="mw-kv st i" key={i}><span className="ic"><I n={r.icon}/></span><span className="l">{t(r.label)}</span>{copies?<span className="btn3 xs" {...go(()=>copy(r.value))}>{t(RX.copy)}</span>:<span/>}<div className="v">{r.value}</div></div>);
 const pending=!detail?<div role="status">{failed?<span className="btn3" {...go(retry??(()=>undefined))}>{t(RX.profileFailed)} · {t(RX.retry)}</span>:<NsBone w={180} h={16}/>}</div>:null;
 const rowsD=(rows:RecordDetail["answers"],copies=false)=>rows.map((r,i)=><div className="ev2-kv" key={i}><span>{t(r.label)}</span><span className="v">{r.value}</span>{copies&&<span className="btn3 xs" {...go(()=>copy(r.value))}>{t(RX.copy)}</span>}</div>);
 if(mobile)return <NsSheet title={p.name} sub={p.sub} scope="ns-x-mwe2" onClose={onClose} busy={busy} manageFocus><div className="mw-line">{tags}{known&&<><span className="sp"/>{status}</>}</div><div className="mw-stack s"><div>{touchpoints.map((r,i)=><div className="mw-kv st i" key={i}><span className="ic"><I n={r.icon}/></span><span className="l">{t(r.label)}</span><span/><div className="v">{r.main}{r.sub&&<small>{r.sub}</small>}</div></div>)}</div>{pending}{detail?.answers.length?<div>{rowsM(detail.answers)}</div>:null}{showContacts&&<div>{contactRows.length?rowsM(contactRows,true):detail?<p className="mw-p s">{t(RX.noContacts)}</p>:null}</div>}</div>{memoBox("group")}<div className="mw-btns w">{btns}</div></NsSheet>;
 return <div className="ev6-dr"><NsDrawer scope={`${EV_ROOT} ns-x-host`} wide title={p.name} sub={p.sub} headerStart={<Av cls="avM m" t={p.a} seed={p.seed}/>} headerEnd={tags} onClose={onClose} busy={busy} foot={<>{known&&status}<span className="sp"/>{btns}</>}><div className="sect">{t(RX.touchpoints)}</div><div>{touchpoints.map((r,i)=><Rel key={i} icon={r.icon} main={r.main} basis={r.sub}/>)}</div>{pending}{detail?.answers.length?<><div className="sect">{t(RX.signup)}</div><div>{rowsD(detail.answers)}</div></>:null}{showContacts&&<><div className="sect">{t(RX.contacts)}</div><div>{contactRows.length?rowsD(contactRows,true):detail?<p className="ev2-note">{t(RX.noContacts)}</p>:null}</div></>}{memoBox("drawer")}</NsDrawer></div>;
}
