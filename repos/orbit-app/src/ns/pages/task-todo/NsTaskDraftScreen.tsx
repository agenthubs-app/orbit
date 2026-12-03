import * as Crypto from 'expo-crypto';
import * as Clipboard from 'expo-clipboard';
import { useEffect,useRef,useState } from 'react';
import { Linking } from 'react-native';
import { useRouter,type Href } from 'expo-router';
import { useOrbitAuthSession } from '../../../api/AuthSessionProvider';
import { useOrbitApiBaseUrl } from '../../../api/ApiBaseUrlProvider';
import type { TodoNextMoveItem } from '../../../api/contract/todo-page';
import { useToast } from '../../../components/ui/Toast';
import { useOrbitApiClient } from '../../../hooks/useOrbitApiClient';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { todoHandoffStorage } from '../../../screens/todo/todo-handoff-storage';
import { clearTodoHandoff,markTodoHandoff,pendingTodoHandoff,retryTodoHandoffItem,type TodoHandoffRecord } from '../../../screens/todo/todo-handoff-state';
import { NsMoveCard } from '../../task-components';
import { useTodoPage } from '../../../screens/todo/useTodoPage';
import { localParts } from '../../../time/date-time';
import { useOrbitTimeZone } from '../../../time/OrbitTimeZoneProvider';
import { TodoBanner,TodoButton,TodoFrame } from '../../task-todo-components';
import { NsTaskDraftView,NsTaskSentCard } from './NsTaskTodoView';
import { taskTodoCopy,todoDraftForMove,todoDraftMailto,type TodoDraft } from './ns-task-todo-model';
import { confirmNsTodoHandoff } from './ns-task-todo-handoff';
/** Owned by the Task page, never persisted; a mismatched identity cannot reuse its drafts. */
export type TodoDraftSession={scopeKey:string;drafts:Map<string,TodoDraft>};
type DraftProps={entry:string;session?:TodoDraftSession;onClose?:()=>void;onHandedOff?:()=>void;cardOnly?:boolean;onResolved?:(completed:boolean)=>void};
export function NsTaskDraftScreen({entry,session,...callbacks}:DraftProps){
 const auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl(),identity=JSON.stringify([auth.actorId,auth.cookieHeader,server.baseUrl]);
 const local=useRef<TodoDraftSession|null>(null);if(local.current?.scopeKey!==identity)local.current={scopeKey:identity,drafts:new Map()};
 const drafts=session?.scopeKey===identity?session.drafts:local.current.drafts;
 const scopeKey=JSON.stringify([identity,entry]);return <DraftSession key={scopeKey} entry={entry} scopeKey={scopeKey} drafts={drafts} {...callbacks}/>;
}
function DraftSession({entry,scopeKey,drafts,onClose,onHandedOff,cardOnly=false,onResolved}:{entry:string;scopeKey:string;drafts:Map<string,TodoDraft>}&Omit<DraftProps,"entry"|"session">){
 const {language,t}=useOrbitLocale(),cp=taskTodoCopy[language],auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl(),client=useOrbitApiClient({scopeKey}),zone=useOrbitTimeZone(),router=useRouter(),toast=useToast();const todo=useTodoPage(zone.timeZone,localParts(Date.now(),zone.timeZone).date);
 const sourceItem=todo.page?.nextMoves.items.find(x=>x.key===entry&&!x.sample)??null;
 const [draft,setDraft]=useState<TodoDraft|null>(null),[sent,setSent]=useState(false),[records,setRecords]=useState<TodoHandoffRecord[]|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const checkpoint=records?.find(record=>`agent_signal:${record.sourceId}`===entry&&record.confirmation);
 const item=sourceItem??(checkpoint?retryTodoHandoffItem(checkpoint):null);
 const itemRef=useRef(item);itemRef.current=item;
 const live=useRef(true),lock=useRef(false),state=useRef<TodoHandoffRecord[]|null>(null),controller=useRef(new AbortController()),chain=useRef<Promise<unknown>>(Promise.resolve());state.current=records;
 useEffect(()=>{live.current=true;if(controller.current.signal.aborted)controller.current=new AbortController();if(auth.actorId&&server.ready)void todoHandoffStorage.load({actorId:auth.actorId,serverUrl:server.baseUrl}).then(r=>{if(live.current){state.current=r;setRecords(r);}}).catch(()=>{if(live.current)setError(cp.writeFailed);});return()=>{live.current=false;controller.current.abort();};},[]);
 useEffect(()=>{if(item&&!draft)setDraft(drafts.get(item.key)??todoDraftForMove(item));},[item,draft,drafts]);
 useEffect(()=>{if(item&&records)setSent(Boolean(pendingTodoHandoff(records,item,new Date().toISOString())));},[item?.key,records]);
 async function update(f:(rows:readonly TodoHandoffRecord[])=>TodoHandoffRecord[]|null):Promise<boolean>{const operation=chain.current.catch(()=>undefined).then(async()=>{if(!live.current||!auth.actorId||!state.current)return false;const next=f(state.current);if(!next)return false;await todoHandoffStorage.save({actorId:auth.actorId,serverUrl:server.baseUrl},next);if(!live.current)return false;state.current=next;setRecords(next);return true;});chain.current=operation;return operation;}
 const back=()=>{if(lock.current)return;if(onClose)onClose();else router.canGoBack()?router.back():router.replace('/task' as Href);};
 async function mail(){if(!draft||!item||lock.current)return;const href=todoDraftMailto(draft);if(!href)return;lock.current=true;try{await Linking.openURL(href);if(!live.current)return;drafts.set(draft.moveKey,draft);await update(r=>markTodoHandoff(r,item,new Date().toISOString()));if(live.current){const pending=pendingTodoHandoff(state.current??[],item,new Date().toISOString());if(pending){if(onHandedOff)onHandedOff();else setSent(true);}else {lock.current=false;back();}}}catch{if(live.current)setError(cp.writeFailed);}finally{lock.current=false;}}
 async function confirm(){if(!item||!auth.actorId||!auth.ready||!auth.signedIn||!server.ready||auth.offline||todo.copy?.offline||todo.staleDay||Boolean(todo.copy&&!todo.copy.offline&&!todo.copy.fresh)||lock.current||!pendingTodoHandoff(state.current??[],item,new Date().toISOString()))return;lock.current=true;setBusy(true);try{const ok=await confirmNsTodoHandoff({client,item,actorId:auth.actorId,now:new Date().toISOString(),key:`ios:todo-sent:${Crypto.randomUUID()}`,signal:controller.current.signal,records:()=>state.current??[],currentItem:()=>itemRef.current,update});if(!live.current)return;if(!ok){setError(cp.writeFailed);return;}drafts.delete(item.key);setSent(false);if(onResolved)onResolved(true);else toast.success(cp.doneIt);todo.refresh();void todo.mirror.refresh();}catch{if(live.current)setError(cp.writeFailed);}finally{lock.current=false;if(live.current)setBusy(false);}}
 if(cardOnly&&!sent)return null;
 if(!draft)return <TodoFrame title={cp.draftTitle} backLabel={cp.task} onBack={back} rows={[]}><TodoBanner title={todo.state.kind==='loading'?cp.loading:cp.unavailable}/><TodoButton label={cp.reload} onPress={()=>todo.refresh()}/></TodoFrame>;
 if(sent&&item){const moves=todo.page?.nextMoves.items.filter(move=>!move.sample)??[];const dots=moves.length>1?{count:moves.length,index:Math.max(0,moves.findIndex(move=>move.key===entry))}:null;const record=pendingTodoHandoff(records??[],item,new Date().toISOString());const card=<>{error?<TodoBanner warn title={error}/>:null}{record?.confirmation?<NsMoveCard title={cp.nextMove} headline={t("todo.sentPending")} buttons={[{key:"retry",label:t("todo.sentRetry"),primary:true,onPress:()=>!busy&&void confirm()}]}/>:<NsTaskSentCard dots={dots} name={item.contactNamePreview??(draft.to||draft.subject)} subject={draft.subject} at={record?new Intl.DateTimeFormat(language,{timeZone:zone.timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(record.handedOffAt)):''} onYes={()=>!busy&&void confirm()} onNo={()=>{if(lock.current||record?.confirmation)return;void update(r=>clearTodoHandoff(r,item.sourceId)).then(()=>{if(live.current){setSent(false);onResolved?.(false);}}).catch(()=>{if(live.current)setError(cp.writeFailed);});}}/>}</>;return cardOnly?card:<TodoFrame title={cp.draftTitle} backLabel={cp.task} onBack={back} rows={[]}>{card}</TodoFrame>;}
 return <NsTaskDraftView data={draft} onChange={setDraft} onBack={back} onSave={()=>{drafts.set(draft.moveKey,draft);toast.success(cp.savedDraft);}} onCopy={()=>{void Clipboard.setStringAsync(draft.body).then(()=>live.current&&toast.success(cp.copied),()=>live.current&&toast.error(cp.writeFailed));}} onMail={()=>void mail()} notice={error?<TodoBanner warn title={error}/>:undefined}/>;
}
