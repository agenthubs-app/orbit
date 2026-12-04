import * as Clipboard from 'expo-clipboard';
import {useIsFocused,useRouter,type Href} from 'expo-router';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Linking} from 'react-native';
import type {PlanAwardResult,PlanPersonTypeDetail,PlanV2Detail} from '../../../api/contract/plan-v2';
import {planTaskSegmentHref} from '../../../api/compute/plan-href';
import {useOrbitAuthSession} from '../../../api/AuthSessionProvider';
import {useOrbitApiBaseUrl} from '../../../api/ApiBaseUrlProvider';
import {useOrbitLocale} from '../../../i18n/OrbitLocaleContext';
import {useOrbitTimeZone} from '../../../time/OrbitTimeZoneProvider';
import {localParts,localDateTimeCandidates,shiftCalendarDate} from '../../../time/date-time';
import {usePlanApi,type PlanResult} from '../../../screens/plan/plan-api';
import {newIdempotencyKey} from '../../../screens/plan/plan-model';
import {defaultProposalSlots,mailtoHref} from '../../../screens/plan/plan-overview-model';
import {usePlanAwardToast} from '../../../screens/plan/usePlanAwardToast';
import {useFailureText} from '../../../screens/plan/plan-ui';
import {PersonalScheduleDateTimePicker} from '../../../screens/schedule/PersonalScheduleDateTimePicker';
import {useToast} from '../../../components/ui/Toast';
import {NsText} from '../../NsText';
import {NsStackScreen} from '../../NsStackScreen';
import {NsSheet} from '../../controls';
import {PlanBackIcon,PlanButton,PlanMenuRow,usePlanStyles} from '../../task-plan-components';
import {NsPlanTypeView,type TypeActions} from './NsPlanTypeView';
import {NsPlanRecordView,NsPlanProposalView,type PlanRecordForm,type PlanProposalForm} from './NsPlanTypeForms';
import {nsPlanTypeVM,TX,planText,type NsPlanTypeOverlay} from './ns-task-plan-model';
export function NsPlanTypeScreen(p:{planId:string;itemId:string;design?:string|null}){const auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl();return <TypeSession key={JSON.stringify([auth.actorId,auth.cookieHeader,server.baseUrl,p.planId,p.itemId])} {...p}/>;}
function TypeSession({planId,itemId,design}:{planId:string;itemId:string;design?:string|null}){const api=usePlanApi(),auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl(),focused=useIsFocused(),{language,t:oldT}=useOrbitLocale(),router=useRouter(),toast=useToast(),zone=useOrbitTimeZone(),failure=useFailureText(),{s}=usePlanStyles(),t=(m:Parameters<typeof planText>[0])=>planText(m,language);
 const [source,setSource]=useState<{detail:PlanPersonTypeDetail;plan:PlanV2Detail|null}|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[overlay,setOverlay]=useState<NsPlanTypeOverlay>(null),[selected,setSelected]=useState<string[]>([]),[menu,setMenu]=useState(false),[record,setRecord]=useState<PlanRecordForm>({mode:'network',query:'',name:'',selected:null,day:'today',date:'',results:[]}),[proposal,setProposal]=useState<PlanProposalForm>({slots:[],draft:null}),[picker,setPicker]=useState<{kind:'date'|'time';index:number}|null>(null),[recordDate,setRecordDate]=useState(false),[matches,setMatches]=useState<{contactId:string;name:string;company:string|null}[]|null>(null);
 const active=useRef(true),sequence=useRef(0),lock=useRef(false),request=useRef(0);const ready=focused&&auth.ready&&auth.signedIn&&server.ready&&Boolean(auth.actorId)&&!auth.offline;
 useEffect(()=>{active.current=true;return()=>{active.current=false;sequence.current++;};},[]);
 const load=useCallback(async()=>{const seq=++sequence.current,[d,p]=await Promise.all([api.typeDetail(planId,itemId),api.overviewRecent(planId)]);if(!active.current||seq!==sequence.current)return;if(!d.ok){setError(failure(d.failure));return;}setSource({detail:d.data,plan:p.ok?p.data:null});setError('');},[api,planId,itemId,language]);
 useEffect(()=>{if(ready)void load();else sequence.current++;},[ready,load]);
 const openProposal=()=>{
  const today=localParts(Date.now(),zone.timeZone).date;
  const slots=defaultProposalSlots(new Date(`${today}T12:00:00`)).map(date=>({
   date:`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`,
   time:`${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`,
  }));
  setProposal({slots,draft:null});
  setOverlay('propose');
 };
 useEffect(()=>{
  if(!source||!design)return;
  if(design==='skip'||design==='record')setOverlay(design);
  if(design==='propose'&&source.detail.candidates[0]){
   setSelected([source.detail.candidates[0].contactId]);
   openProposal();
  }
 },[design,source?.detail.itemId]);
 const data=useMemo(()=>source?nsPlanTypeVM(source.detail,source.plan):null,[source]),showAward=usePlanAwardToast(planId,()=>void load());
 const notify=(awards:PlanAwardResult[],who:string)=>{showAward(awards,data?.name??'',who);};
 async function write<T,>(fn:()=>Promise<PlanResult<T>>,done:(r:T)=>Promise<void>|void){if(lock.current||!ready)return;lock.current=true;setBusy(true);setError('');try{const r=await fn();if(!active.current)return;if(!r.ok){setError(failure(r.failure));return;}await done(r.data);}catch{if(active.current)setError(t(TX.failed));}finally{lock.current=false;if(active.current)setBusy(false);}}
 useEffect(()=>{if(overlay!=='record'||record.mode!=='network'||!ready)return;const query=record.query.trim();if(!query){setRecord(f=>({...f,results:[]}));return;}let live=true;const timer=setTimeout(()=>{void api.searchContacts(query).then(r=>{if(!live)return;if(!r.ok){setError(failure(r.failure));return;}setRecord(f=>({...f,results:r.data.map(c=>({contactId:c.id,name:c.name,company:[c.organization,c.role].filter(Boolean).join(' · ')}))}));});},250);return()=>{live=false;clearTimeout(timer);};},[api,overlay,record.mode,record.query,ready]);
 const person=data?.candidates.find(p=>p.contactId===selected[0])??null;
 useEffect(()=>{if(!ready||overlay!=='propose'||!person||proposal.slots.length!==3)return;const slots=proposal.slots.map(s=>localDateTimeCandidates(s.date,s.time,zone.timeZone)[0]);setProposal(f=>({...f,draft:null}));if(slots.some(s=>s===undefined||s<=Date.now()))return;const seq=++request.current;void api.proposal(planId,itemId,person.contactId,slots.map(s=>new Date(s!).toISOString()),newIdempotencyKey('proposal-draft')).then(r=>{if(!active.current||seq!==request.current)return;if(!r.ok){setError(failure(r.failure));return;}if(r.data.kind!=='draft'||!r.data.draft){setError(t(TX.failed));return;}setProposal(f=>({...f,draft:r.data.draft!}));});return()=>{request.current++;};},[api,overlay,person?.contactId,JSON.stringify(proposal.slots),zone.timeZone,ready]);
 const close=()=>{if(!busy){setOverlay(null);setError('');setMatches(null);}},back=()=>router.canGoBack()?router.back():router.replace(planTaskSegmentHref('app',planId) as Href),push=(h:string)=>router.push(h as Href);
 const awardSelected=async()=>{if(!data||!selected.length||data.skipped||lock.current||!ready)return;lock.current=true;setBusy(true);const awards:PlanAwardResult[]=[],completedIds:string[]=[];try{for(const id of selected){const r=await api.award(planId,itemId,id,newIdempotencyKey('award'));if(!active.current)return;if(!r.ok){setSelected(ids=>ids.filter(x=>!completedIds.includes(x)));setError(failure(r.failure));break;}awards.push(r.data);completedIds.push(id);}if(awards.length){notify(awards,'');await load();setSelected(ids=>ids.filter(x=>!completedIds.includes(x)));}}finally{lock.current=false;if(active.current)setBusy(false);}};
 const actions:TypeActions={back,record:()=>{setRecord({mode:'network',query:'',name:'',selected:null,day:'today',date:'',results:[]});setOverlay('record');},menu:()=>setMenu(true),pick:id=>setSelected(ids=>ids.includes(id)?ids.filter(x=>x!==id):[...ids,id]),award:()=>void awardSelected(),propose:()=>{if(person)openProposal();},event:id=>{const e=data?.events.find(x=>x.eventId===id);if(e?.href)push(e.href);},intro:id=>void write(()=>api.introDraft(planId,itemId,id,newIdempotencyKey('intro-draft')),async r=>{await Clipboard.setStringAsync(`${r.subject}\n\n${r.body}`);toast.success(t(TX.introCopied));}),skip:()=>void write(()=>api.skip(planId,itemId,newIdempotencyKey('skip')),async()=>{setOverlay(null);await load();toast.success(t(TX.skipped),{undo:()=>void write(()=>api.unskip(planId,itemId,newIdempotencyKey('unskip')),()=>load())});}),unskip:()=>void write(()=>api.unskip(planId,itemId,newIdempotencyKey('unskip')),async()=>{await load();toast.success(t(TX.unskipped));}),close};
 const submit=(contactId?:string)=>{if(!data)return;const now=new Date(),today=localParts(now,zone.timeZone).date,dayDate=record.day==='yesterday'?shiftCalendarDate(today,-1):record.date,at=record.day==='today'?now.getTime():localDateTimeCandidates(dayDate,'12:00',zone.timeZone)[0];if(at===undefined)return;const day=new Date(at);
 if(record.mode==='network'){const id=contactId??record.selected;if(!id)return;void write(()=>api.award(planId,itemId,id,newIdempotencyKey('award')),async r=>{notify([r],record.results.find(p=>p.contactId===id)?.name??'');setOverlay(null);await load();});}
 else void write(()=>api.talkedOffline(planId,itemId,{...(contactId?{contactId}:record.mode==='anonymous'?{anonymous:true}:{name:record.name.trim()}),at:day.toISOString(),idempotencyKey:newIdempotencyKey('talked-offline')}),async r=>{if(r.matches?.length){setMatches([...r.matches]);return;}if(r.award){notify([r.award],record.name);setOverlay(null);await load();}});};
 const copy=async()=>{if(!proposal.draft)return;await Clipboard.setStringAsync(`${proposal.draft.subject}\n\n${proposal.draft.body}`);toast.success(t(TX.copied));};
 const notice=error?<NsText accessibilityRole="alert" style={s.p14}>{error}</NsText>:null;
 if(!data)return <NsStackScreen nav={{backIcon:<PlanBackIcon/>,backLabel:t(TX.back),onBack:back}}>{notice}{error?<PlanButton label={t(TX.retry)} onPress={()=>void load()}/>:null}</NsStackScreen>;
 const modal=<>{picker?<PersonalScheduleDateTimePicker kind={picker.kind} value={proposal.slots[picker.index]?.[picker.kind]??''} zone={zone.timeZone} disabled={busy} onCancel={()=>setPicker(null)} onConfirm={value=>{setProposal(f=>({...f,slots:f.slots.map((s,i)=>i===picker.index?{...s,[picker.kind]:value}:s)}));setPicker(null);}}/>:null}{recordDate?<PersonalScheduleDateTimePicker kind="date" value={record.date} zone={zone.timeZone} disabled={busy} onCancel={()=>setRecordDate(false)} onConfirm={date=>{setRecord(f=>({...f,date}));setRecordDate(false);}}/>:null}{matches?<NsSheet visible title={t(TX.matches)} closeLabel={t(TX.cancel)} onClose={()=>setMatches(null)}>{matches.map(m=><PlanMenuRow key={m.contactId} icon="user" label={m.name} detail={m.company??''} onPress={()=>submit(m.contactId)}/>)}</NsSheet>:null}</>;
 if(overlay==='record')return <><NsPlanRecordView data={data} form={record} onChange={p=>setRecord(f=>({...f,...p}))} onBack={close} onSubmit={()=>submit()} onPickDate={()=>setRecordDate(true)} notice={notice} busy={busy||!ready}/>{modal}</>;
 if(overlay==='propose'&&person)return <><NsPlanProposalView data={data} person={person} form={proposal} onSlot={(index,kind)=>setPicker({index,kind})} onSubject={subject=>setProposal(f=>({...f,draft:f.draft?{...f.draft,subject}:null}))} onBack={close} onCopy={()=>void copy()} onMail={()=>{if(proposal.draft)void Linking.openURL(mailtoHref(proposal.draft.subject,proposal.draft.body)).catch(()=>setError(t(TX.failed)));}} busy={busy||!ready} notice={notice}/>{modal}</>;
 return <><NsPlanTypeView data={data} actions={actions} selected={selected} overlay={overlay} busy={busy||!ready} notice={notice} ownTabBar/>{menu?<NsSheet visible title={data.name} closeLabel={t(TX.cancel)} onClose={()=>setMenu(false)}><PlanMenuRow icon={data.skipped?'undo':'check'} label={t(data.skipped?TX.unskip:TX.knowWell)} onPress={()=>{setMenu(false);if(data.skipped)actions.unskip();else setOverlay('skip');}}/></NsSheet>:null}</>;
}
