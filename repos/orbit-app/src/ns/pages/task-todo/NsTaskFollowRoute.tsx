import { useLocalSearchParams } from 'expo-router';
import { RelationshipLifecycleScreen } from '../../../screens/tasks/RelationshipLifecycleScreen';
import { NsTaskFollowScreen } from './NsTaskFollowScreen';

/** The board is task-addressed. Keep the existing multi-task picker for a connection-only link. */
export function NsTaskFollowRoute() {
  const params=useLocalSearchParams<{id?:string|string[];taskId?:string|string[];contactId?:string|string[]}>();
  const id=Array.isArray(params.id)?params.id[0]:params.id;
  // A repeated query must remain invalid, rather than silently selecting its first task/contact.
  const taskId=Array.isArray(params.taskId)?params.taskId.length===1?params.taskId[0]:'':params.taskId;
  const contactId=Array.isArray(params.contactId)?params.contactId.length===1?params.contactId[0]:'':params.contactId;
  if(!id||taskId===undefined)return <RelationshipLifecycleScreen/>;
  return <NsTaskFollowScreen connectionId={id} taskId={taskId} {...(contactId===undefined?{}:{contactId})}/>;
}
