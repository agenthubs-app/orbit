import {useLocalSearchParams,useRouter,type Href} from 'expo-router';
import {useEffect,useRef,useState} from 'react';
import type {AgentScheduledTaskContract,AgentScheduledTaskFormContract,AgentReferenceCandidateContract} from '../../../api/contract/agent-v1';
import {searchAgentReferences} from '../../../api/agent-v1-client';
import {useOrbitAuthSession} from '../../../api/AuthSessionProvider';
import {useOrbitApiBaseUrl} from '../../../api/ApiBaseUrlProvider';
import {useOrbitApiClient} from '../../../hooks/useOrbitApiClient';
import {useOrbitLocale} from '../../../i18n/OrbitLocaleContext';
import {readScheduledTasks,readScheduledTask,setScheduledTaskRunning,saveScheduledTaskForm,deviceTimeZone} from '../../../screens/me/scheduled-tasks-api';
import {ScheduledTaskScreen} from '../../../screens/me/ScheduledTasksScreens';
import {SettingsBanner} from '../../settings-components';
import {NsScheduledTasksView} from './NsScheduledTasksView';
import {NsScheduledTaskFormView} from './NsScheduledTaskFormView';
import {SettingsReadState} from './NsSettingsScreens';
import {settingsCopies,settingsParam,taskRows,validTaskForm,type SettingsTaskRow} from './ns-settings-model';
export function NsScheduledTasksScreen(){const auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl();return <ListSession key={JSON.stringify([auth.actorId,auth.cookieHeader,server.baseUrl])}/>;}
function ListSession(){const client=useOrbitApiClient(),router=useRouter(),{language}=useOrbitLocale(),cp=settingsCopies[language];const [tasks,setTasks]=useState<AgentScheduledTaskContract[]|null>(null),[failed,setFailed]=useState(false),[version,setVersion]=useState(0),[busy,setBusy]=useState(false);const alive=useRef(true),lock=useRef(false);
 useEffect(()=>{let active=true;alive.current=true;void readScheduledTasks(client,language).then(read=>{if(!active)return;if(read.kind==='ok'){setTasks(read.value);setFailed(false);}else setFailed(true);}).catch(()=>{if(active)setFailed(true);});return()=>{active=false;alive.current=false;};},[client,language,version]);
 async function toggle(id:string,on:boolean){if(lock.current||!alive.current)return;lock.current=true;setBusy(true);try{const ok=await setScheduledTaskRunning(client,id,on);if(alive.current){if(ok)setVersion(v=>v+1);else setFailed(true);}}finally{lock.current=false;if(alive.current)setBusy(false);}}
 if(!tasks||failed)return <SettingsReadState title={cp.tasks} failed={failed} retry={()=>setVersion(v=>v+1)}/>;
 return <NsScheduledTasksView language={language} rows={taskRows(tasks,language)} onBack={()=>router.back()} onNew={()=>router.push('/settings/tasks/new')} onAi={()=>router.push('/ai')} onOpen={id=>router.push(`/settings/tasks/${encodeURIComponent(id)}` as Href)} onToggle={(id,on)=>void toggle(id,on)} busy={busy}/>;
}
export function NsNewScheduledTaskScreen(){const auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl();return <FormSession key={JSON.stringify([auth.actorId,auth.cookieHeader,server.baseUrl])}/>;}
/** Web keeps the existing per-task detail/history route; its existing edit and reminder behavior is preserved. */
export function NsScheduledTaskScreen(){const p=useLocalSearchParams<{id?:string|string[];edit?:string|string[]}>(),auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl();const id=settingsParam(p.id);return settingsParam(p.edit)==='1'&&id?<FormSession key={JSON.stringify([auth.actorId,auth.cookieHeader,server.baseUrl,id])} id={id}/>:<ScheduledTaskScreen/>;}
function FormSession({id}:{id?:string}){const client=useOrbitApiClient(),auth=useOrbitAuthSession(),router=useRouter(),{language,t}=useOrbitLocale(),cp=settingsCopies[language];const [form,setForm]=useState<AgentScheduledTaskFormContract>({title:'',schedule:{kind:'weekly',daysOfWeek:[5],time:'09:00',timeZone:deviceTimeZone()},domain:'event',window:'weekend',basis:{kind:'field',field:'startsAt'},maxItems:3,validUntil:null,push:false});const [ready,setReady]=useState(!id),[error,setError]=useState(''),[busy,setBusy]=useState(false),[query,setQuery]=useState(''),[notes,setNotes]=useState<AgentReferenceCandidateContract[]>([]),[preview,setPreview]=useState<SettingsTaskRow|null>(null),[version,setVersion]=useState(0);const alive=useRef(true),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{if(!id)return;let active=true;void readScheduledTask(client,id,language).then(read=>{if(!active)return;if(read.kind==='ok'&&read.value.task.form){setError('');setForm(read.value.task.form);setPreview(taskRows([read.value.task],language)[0]??null);setReady(true);}else setError(cp.loadError);});return()=>{active=false;};},[client,id,language,cp.loadError,version]);
 useEffect(()=>{if(form.basis.kind!=='note'||form.basis.noteId||!query.trim()){setNotes([]);return;}let active=true;const timer=setTimeout(()=>void searchAgentReferences(client,query,'memo').then(read=>{if(active&&read.kind==='ok')setNotes(read.value.groups.flatMap(g=>g.type==='memo'?[...g.items]:[]).slice(0,6));}),200);return()=>{active=false;clearTimeout(timer);};},[client,query,form.basis]);
 async function save(){if(lock.current||!alive.current||auth.offline)return;if(!validTaskForm(form)){setError(cp.d200);return;}lock.current=true;setBusy(true);setError('');try{const result=await saveScheduledTaskForm(client,form,language,id);if(!alive.current)return;if(result.ok)router.replace(`/settings/tasks/${encodeURIComponent(result.id)}` as Href);else setError(result.code==='NOTE_UNREADABLE'?t('scheduledTasks.noteUnreadable'):cp.d200);}finally{lock.current=false;if(alive.current)setBusy(false);}}
 if(!ready)return <SettingsReadState title={cp.tasks} failed={Boolean(error)} retry={()=>setVersion(v=>v+1)}/>;
 const scope=form.domain==='event'?t(form.window==='week'?'scheduledTasks.windowWeek':form.window==='month'?'scheduledTasks.windowMonth':form.window==='upcoming'?'scheduledTasks.windowUpcoming':'scheduledTasks.windowWeekend'):t(form.domain==='contact'?'scheduledTasks.contacts':'scheduledTasks.todos');
 const basis=form.basis.kind==='note'?form.basis.title:form.basis.kind==='topic'?form.basis.words:cp[form.domain==='contact'?'quietFirst':form.domain==='todo'?'plannedFirst':'earliestFirst'];
 // A new form has no server-computed next run yet. The preview never invents one.
 const pv:SettingsTaskRow={id:id??'',title:form.title||cp.taskNamePlaceholder,summary:[cp[form.schedule.kind],form.schedule.time,scope,basis].filter(Boolean).join(' · '),next:preview?.next??'—',status:preview?.status??'active',attention:preview?.attention??false};
 return <NsScheduledTaskFormView language={language} form={form} setForm={setForm} preview={pv} onCancel={()=>router.back()} onSave={()=>void save()} busy={busy||auth.offline} error={error?<SettingsBanner text={error}/>:null} query={query} onQuery={setQuery} notes={notes}/>;
}
