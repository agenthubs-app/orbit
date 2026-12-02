import { useEffect,useRef,useState } from 'react';
import { useOrbitApiBaseUrl } from '../../../api/ApiBaseUrlProvider';
import { useOrbitAuthSession } from '../../../api/AuthSessionProvider';
import { useOrbitApiClient } from '../../../hooks/useOrbitApiClient';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { useToast } from '../../../components/ui/Toast';
import { buildContactLogPatch,tokyoToday } from '../../../screens/network/contact-log-model';
import { NsTaskNoteSheet } from './NsTaskTodoView';
import { taskTodoCopy,type TodoPerson } from './ns-task-todo-model';
/** Mount only after the owning task controller confirms complete. Undo stays with that controller. */
function NoteSession({person,onSkip,onRecorded}:{person:TodoPerson;onSkip:()=>void;onRecorded:()=>void}){const active=useRef(true);useEffect(()=>{active.current=true;return()=>{active.current=false};},[]);const [text,setText]=useState(''),[busy,setBusy]=useState(false),lock=useRef(false),client=useOrbitApiClient(),auth=useOrbitAuthSession(),{language}=useOrbitLocale(),toast=useToast(),cp=taskTodoCopy[language];async function record(){if(!text.trim()){onSkip();return;}if(!person.id||!auth.ready||!auth.signedIn||!auth.actorId||auth.offline||lock.current)return;lock.current=true;setBusy(true);try{const body=buildContactLogPatch({channel:'other',date:tokyoToday(),topics:[],extra:text,copy:{bodyPrefix:'',joiner:''}});const result=await client.patch(`/api/contacts/${encodeURIComponent(person.id)}`,{body});if(!active.current)return;if(result.success)onRecorded();else toast.error(cp.writeFailed);}catch{if(active.current)toast.error(cp.writeFailed);}finally{lock.current=false;if(active.current)setBusy(false);}}return <NsTaskNoteSheet person={person} text={text} onText={setText} onSkip={onSkip} onRecord={()=>void record()} busy={busy}/>;}

export function NsTaskNoteScreen(p:{person:TodoPerson;onSkip:()=>void;onRecorded:()=>void}){const auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl();return <NoteSession key={JSON.stringify([auth.actorId,auth.cookieHeader,server.baseUrl,p.person.id])} {...p}/>;}
