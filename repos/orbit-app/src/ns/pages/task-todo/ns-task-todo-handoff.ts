import type { OrbitApiClient } from '../../../api/client';
import type { TodoNextMoveItem } from '../../../api/contract/todo-page';
import { taskPath } from '../../../api/endpoints';
import { TODO_SENT_ENCOUNTER_NOTE,todoEncounterReceipt,todoHandoffRetryTarget,todoHandoffTarget,todoHandoffTaskReceipt } from '../../../screens/todo/todo-handoff-request';
import { beginTodoHandoffConfirmation,clearTodoHandoff,markTodoHandoffTaskCompleted,pendingTodoHandoff,type TodoHandoffRecord } from '../../../screens/todo/todo-handoff-state';
/** Same durable checkpoints as TodoScreen: never repeat the completed task after an encounter retry. */
export async function confirmNsTodoHandoff(p:{client:Pick<OrbitApiClient,'get'|'patch'|'post'>;item:TodoNextMoveItem;actorId:string;now:string;key:string;signal:AbortSignal;records:()=>readonly TodoHandoffRecord[];currentItem:()=>TodoNextMoveItem|null;update:(f:(records:readonly TodoHandoffRecord[])=>TodoHandoffRecord[]|null)=>Promise<boolean>}):Promise<boolean>{
 const current=()=>!p.signal.aborted;const before=pendingTodoHandoff(p.records(),p.item,p.now);if(!before||!current())return false;
 let payload:unknown=null;
 if(p.item.taskId&&!before.confirmation){const result=await p.client.get<unknown>(taskPath(p.item.taskId),{signal:p.signal});if(!current()||!result.success||result.status<200||result.status>=300)return false;payload=result.data;}
 const item=p.currentItem();
 if(!current()||(!before.confirmation&&(!item||item.sourceId!==p.item.sourceId||item.contactId!==p.item.contactId||item.taskId!==p.item.taskId)))return false;
 const target=before.confirmation?todoHandoffRetryTarget(before,p.item):todoHandoffTarget(p.item,payload,p.actorId);if(!target)return false;
 if(!await p.update(records=>beginTodoHandoffConfirmation(records,p.item,{...target,idempotencyKey:p.key,observedAt:p.now},p.now))||!current())return false;
 let confirmation=pendingTodoHandoff(p.records(),p.item,p.now)?.confirmation;if(!confirmation)return false;
 if(confirmation.taskId&&!confirmation.taskCompleted){const idempotencyKey=`${confirmation.idempotencyKey}:task`;const result=await p.client.patch<unknown>(taskPath(confirmation.taskId),{body:{action:'complete',idempotencyKey},signal:p.signal});if(!current()||!result.success||result.status<200||result.status>=300||!todoHandoffTaskReceipt(result.data,p.actorId,confirmation.taskId,confirmation.contactId))return false;
 if(!await p.update(records=>markTodoHandoffTaskCompleted(records,p.item.sourceId))||!current())return false;confirmation=pendingTodoHandoff(p.records(),p.item,p.now)?.confirmation;if(!confirmation?.taskCompleted)return false;}
 const result=await p.client.post<unknown>('/api/encounters',{headers:{'Idempotency-Key':confirmation.idempotencyKey},body:{contactId:confirmation.contactId,observedAt:confirmation.observedAt,privacy:'private',talked:'uncertain',noteText:TODO_SENT_ENCOUNTER_NOTE},signal:p.signal});
 return current()&&result.success&&result.status>=200&&result.status<300&&todoEncounterReceipt(result.data,confirmation.contactId,confirmation.observedAt)&&await p.update(records=>clearTodoHandoff(records,p.item.sourceId));
}
