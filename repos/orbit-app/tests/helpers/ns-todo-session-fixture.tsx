import { useLocalSearchParams } from 'expo-router';
import { useRef,useState } from 'react';
import { useNsTaskFollowups } from '../../src/ns/pages/task-todo/useNsTaskFollowups';
import { NsTaskFollowScreen } from '../../src/ns/pages/task-todo/NsTaskFollowScreen';
import { NsTaskProposalScreen } from '../../src/ns/pages/task-todo/NsTaskProposalScreen';
import { NsTaskDraftScreen,type TodoDraftSession } from '../../src/ns/pages/task-todo/NsTaskDraftScreen';
import { NsTaskNoteScreen } from '../../src/ns/pages/task-todo/NsTaskNoteScreen';
import { NsTaskMoveScreen } from '../../src/ns/pages/task-todo/NsTaskMoveScreen';
export function NsTodoFollowFixture(){const p=useLocalSearchParams<{connectionId?:string;taskId?:string;contactId?:string}>();return <NsTaskFollowScreen connectionId={p.connectionId??'connection:1'} {...(p.taskId?{taskId:p.taskId}:{})} {...(p.contactId?{contactId:p.contactId}:{})}/>;}
export function NsTodoProposalFixture(){return <NsTaskProposalScreen person={{id:'c1',name:'Maya',initial:'M',sub:'Sora'}}/>;}
export function NsTodoDraftFixture(){const [open,setOpen]=useState(true),session=useRef<TodoDraftSession>({scopeKey:JSON.stringify(['account:one','','http://fixture']),drafts:new Map()});(window as any).fixture.openDraft=setOpen;return open?<NsTaskDraftScreen entry="agent_signal:signal-1" session={session.current}/>:null;}
export function NsTodoNoteFixture(){return <NsTaskNoteScreen person={{id:'c1',name:'Maya',initial:'M',sub:'Sora'}} onSkip={()=>{(window as any).fixture.skipped=true;}} onRecorded={()=>{(window as any).fixture.recorded=true;}}/>;}
export function NsTodoMoveFixture(){return <NsTaskMoveScreen rows={['task:1','task:2'].map(id=>({id,title:id,kind:'Task',from:'11/20',person:{id:'c1',name:'Maya',initial:'M',sub:'Sora'}}))} onClose={()=>{(window as any).fixture.closed=true;}} onRefresh={()=>{(window as any).fixture.refreshed=true;}}/>;}

// Paging harness: exercise the real C3 follow-up reader against transport fixtures.
export function NsTodoFollowupsFixture(){const f=useNsTaskFollowups('fixture',true);return <><div data-testid="followup-count">{f.items?.map(x=>x.titlePreview).join('|')??'loading'}</div><button onClick={()=>void f.loadMore()}>More</button><button onClick={f.refresh}>Refresh</button></>;}
