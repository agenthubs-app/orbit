import * as Crypto from 'expo-crypto';
import { useEffect,useRef,useState } from 'react';
import { useOrbitAuthSession } from '../../../api/AuthSessionProvider';
import { useOrbitApiBaseUrl } from '../../../api/ApiBaseUrlProvider';
import { useOrbitApiClient } from '../../../hooks/useOrbitApiClient';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { useOrbitTimeZone } from '../../../time/OrbitTimeZoneProvider';
import { localParts,shiftCalendarDate } from '../../../time/date-time';
import { readTaskListItems } from '../../../view-models/task-list-scope';
import { taskDateReceiptMatches } from '../../../view-models/task-dates';
import { laterTaskDatePatch } from '../../../screens/todo/todo-actions';
import { NsTaskMoveSheet } from './NsTaskTodoView';
import { taskTodoCopy,todoText,type TodoPerson } from './ns-task-todo-model';
/** No mobile entry until shared approval; only the rows supplied by the currently loaded page are considered. */
type MoveProps={rows:readonly {id:string;title:string;kind:string;from:string;person:TodoPerson}[];onClose:()=>void;onRefresh:()=>void};
export function NsTaskMoveScreen(p:MoveProps){const auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl();return <MoveSession key={JSON.stringify([auth.actorId,auth.cookieHeader,server.baseUrl,p.rows.map(r=>r.id)])} {...p}/>;}
function MoveSession({rows,onClose,onRefresh}:MoveProps){
 const client=useOrbitApiClient(),auth=useOrbitAuthSession(),zone=useOrbitTimeZone(),{language}=useOrbitLocale(),cp=taskTodoCopy[language];const [remaining,setRemaining]=useState(rows),[busy,setBusy]=useState(false),[error,setError]=useState('');const lock=useRef(false),active=useRef(true),controller=useRef(new AbortController()),intent=useRef(new Map<string,string>());
 useEffect(()=>{active.current=true;if(controller.current.signal.aborted)controller.current=new AbortController();return()=>{active.current=false;controller.current.abort();};},[]);
 const today=localParts(Date.now(),zone.timeZone).date,tomorrow=shiftCalendarDate(today,1),first=remaining[0];if(!first)return null;
 async function confirm(){if(!active.current||lock.current||!auth.ready||!auth.signedIn||!auth.actorId||auth.offline||!zone.canSave)return;lock.current=true;setBusy(true);let saved=0;const failed:typeof rows[number][]=[];for(const row of remaining){if(!active.current)break;try{const path=`/api/tasks/${encodeURIComponent(row.id)}`;const read=await client.get<{task?:unknown}>(path,{signal:controller.current.signal});if(!active.current)break;const task=read.success?readTaskListItems({tasks:[read.data?.task]},auth.actorId)?.[0]:null;const day=task?.dueAt?localParts(task.dueAt,zone.timeZone).date:task?.plannedDate;const patch=task&&task.status==='open'&&day&&day<today?laterTaskDatePatch(task,tomorrow,zone.timeZone):null;if(!task||!patch){failed.push(row);continue;}const fingerprint=JSON.stringify([row.id,task.updatedAt,patch]);let key=intent.current.get(fingerprint);if(!key){key=`ios:task-tomorrow:${Crypto.randomUUID()}`;intent.current.set(fingerprint,key);}const result=await client.patch<unknown>(path,{body:{action:'update',patch,expectedUpdatedAt:task.updatedAt,idempotencyKey:key},signal:controller.current.signal});if(result.success&&result.status>=200&&result.status<300&&taskDateReceiptMatches(result.data,row.id,auth.actorId,patch))saved++;else failed.push(row);}catch{failed.push(row);}}
 lock.current=false;if(!active.current)return;setBusy(false);onRefresh();if(failed.length){setRemaining(failed);setError(todoText(cp.movePartial,{saved,failed:failed.length}));}else onClose();}
 return <NsTaskMoveSheet person={first.person} title={first.title} kind={first.kind} from={first.from} to={`${Number(tomorrow.slice(5,7))}/${Number(tomorrow.slice(8,10))}`} count={remaining.length} onClose={onClose} onConfirm={()=>void confirm()} busy={busy} error={error}/>;
}
