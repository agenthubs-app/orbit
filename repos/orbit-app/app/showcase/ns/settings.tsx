import {useState} from 'react';
import {Redirect,useLocalSearchParams} from 'expo-router';
import {showcaseEnabled} from '../../../src/components/ui/showcase';
import {useOrbitLocale} from '../../../src/i18n/OrbitLocaleContext';
import {NsAccountView} from '../../../src/ns/pages/settings/NsAccountView';
import {NsPlanView} from '../../../src/ns/pages/settings/NsPlanView';
import {NsIorbitSettingsView} from '../../../src/ns/pages/settings/NsIorbitSettingsView';
import {NsIntegrationsView,type SettingsService} from '../../../src/ns/pages/settings/NsIntegrationsView';
import {NsScheduledTasksView} from '../../../src/ns/pages/settings/NsScheduledTasksView';
import {NsScheduledTaskFormView} from '../../../src/ns/pages/settings/NsScheduledTaskFormView';
import {settingsCopies,type SettingsMemory} from '../../../src/ns/pages/settings/ns-settings-model';
import {SETTINGS_ASKS,SETTINGS_BIO,SETTINGS_EMAIL,SETTINGS_GOAL,SETTINGS_MEMORIES,SETTINGS_TASKS,SETTINGS_WEEK,SETTINGS_STATS,SETTINGS_EMPTY_GOAL,SETTINGS_FORM,settingsUsageFixture} from '../../../fixtures/ns-settings-mobile';
import {NsAgentSettingsView} from '../../../src/ns/pages/settings/NsAgentSettingsView';
import {NsScheduleView,NsNotificationsView} from '../../../src/ns/pages/settings/NsPreferencesView';
import {NsAppearanceView} from '../../../src/ns/pages/settings/NsAppearanceView';
import {NsExportsView} from '../../../src/ns/pages/settings/NsExportsView';
import {NsDeletionView,NsDeletedView,NsSettingsPermissionsView} from '../../../src/ns/pages/settings/NsDeletionView';
import {exportToggle} from '../../../src/ns/pages/settings/ns-settings-rights-model';
import {SETTINGS_AGENT_WHEN,SETTINGS_PENDING_DATES,settingsExportHistory,SETTINGS_AGENT,SETTINGS_AVAILABILITY,SETTINGS_NOTIFICATION,SETTINGS_EXPORT,SETTINGS_DELETION} from '../../../fixtures/ns-settings-mobile';
const noop=()=>{};
export default function NsSettingsShowcase(){const params=useLocalSearchParams<{board?:string;y?:string}>();if(!showcaseEnabled())return <Redirect href="/"/>;return <Fixture key={params.board??'49'} board={Number(params.board??49)} y={Number(params.y??0)}/>;}
function Fixture({board,y}:{board:number;y:number}){const {language}=useOrbitLocale(),cp=settingsCopies[language];const [removed,setRemoved]=useState<string[]>([]),[selected,setSelected]=useState<SettingsMemory|null>(null),[closed,setClosed]=useState(false),[service,setService]=useState<SettingsService|null>(null),[switches,setSwitches]=useState([true,true,false]),[basis,setBasis]=useState<'plan'|'supply_demand'|null>(null),[form,setForm]=useState(SETTINGS_FORM),[rows,setRows]=useState(SETTINGS_TASKS);
 if(board>=62)return <D3bFixture board={board} y={y}/>;
 if(board===49)return <NsAccountView language={language} email={SETTINGS_EMAIL} method={cp.passwordLogin} onBack={noop} onExport={noop} onDelete={noop} y={y}/>;
 if(board<=52)return <NsPlanView language={language} usage={board===52?null:settingsUsageFixture(board===51)} failed={board===52} onBack={noop} onRetry={noop} onContact={noop} y={y} resetOn="2026-11-30T15:00:00Z" {...(board===52?{fixtureLimits:[100,30,1]}:{})}/>;
 if(board<=55){const memories=(board===54?SETTINGS_MEMORIES.slice(0,3):SETTINGS_MEMORIES).filter(v=>!removed.includes(v.id));return <NsIorbitSettingsView language={language} goal={board===54?SETTINGS_EMPTY_GOAL:SETTINGS_GOAL} bio={board===54?'':SETTINGS_BIO} asks={SETTINGS_ASKS} memories={memories} emptySample={board===54} canPlan={board!==54} canSemantic switches={switches} basis={basis??(board===54?'supply_demand':'plan')} removing={selected??(board===55?memories[0]??null:null)} onRemove={m=>{setSelected(m);setClosed(false);}} onClose={()=>{setSelected(null);setClosed(true);}} onConfirm={()=>{const m=selected??memories[0];if(m)setRemoved(v=>[...v,m.id]);setSelected(null);setClosed(true);}} onSwitch={(i,on)=>setSwitches(v=>v.map((x,j)=>j===i?on:x))} onBasis={setBasis} onBack={noop} onGoal={noop} onEdit={noop} y={y}/>;}
 if(board===56||board===57)return <NsScheduledTasksView language={language} rows={board===57?[]:rows} samples={SETTINGS_TASKS.slice(0,3)} week={SETTINGS_WEEK} stats={SETTINGS_STATS} onBack={noop} onNew={noop} onAi={noop} onOpen={noop} onToggle={(id,on)=>setRows(v=>v.map(r=>r.id===id?{...r,status:on?'active':'paused'}:r))} y={y}/>;
 if(board===58)return <NsScheduledTaskFormView language={language} form={form} setForm={setForm} preview={{...SETTINGS_TASKS[0]!,title:form.title||SETTINGS_TASKS[0]!.title}} onSave={noop} onCancel={noop} y={y}/>;
 const services:SettingsService[]=[{provider:'gmail',name:'Gmail',status:board===60?'disconnected':'connected',email:SETTINGS_EMAIL},{provider:'google_calendar',name:cp.d145,status:board===60?'action_required':'connected',email:SETTINGS_EMAIL},{provider:null,name:cp.d147,status:'preparing'}];
 return <NsIntegrationsView language={language} services={services} removing={service??(board===61?services[0]!:null)} onRemove={v=>{setService(v);setClosed(false);}} onConnect={noop} onClose={()=>{setService(null);setClosed(true);}} onConfirm={()=>{setService(null);setClosed(true);}} onBack={noop} y={y}/>;
}

function D3bFixture({board,y}:{board:number;y:number}){const {language}=useOrbitLocale();const [selected,setSelected]=useState([true,true,true,false,false]),[format,setFormat]=useState<'csv'|'vcard'>('csv'),[password,setPassword]=useState('password'),[confirmed,setConfirmed]=useState(true),[choice,setChoice]=useState<'light'|'dark'|'system'>('system');
 if(board===62)return <NsAgentSettingsView language={language} list={SETTINGS_AGENT} onBack={noop} onDisconnect={noop} removing={null} onClose={noop} onConfirm={noop} when={()=>SETTINGS_AGENT_WHEN} y={y}/>;
 if(board===63)return <NsScheduleView language={language} settings={SETTINGS_AVAILABILITY} deviceZone="Asia/Tokyo" calendar email={SETTINGS_EMAIL} onBack={noop} onChange={noop} onManage={noop} onPick={noop} saved y={y}/>;
 if(board===64||board===65)return <NsNotificationsView language={language} data={board===65?null:SETTINGS_NOTIFICATION} failed={board===65} onBack={noop} onRetry={noop} onChange={noop} onTime={noop} onSecretary={noop} y={y}/>;
 if(board===66)return <NsAppearanceView language={language} choice={choice} onLanguage={noop} onTheme={setChoice} onBack={noop} saved y={y}/>;
 if(board<=70){const stage=board===67?'sel':board===68?'run':board===69?'ready':'err';const history=settingsExportHistory(board);return <NsExportsView language={language} stage={stage} data={{...SETTINGS_EXPORT,history}} selected={selected} format={format} onToggle={i=>setSelected(v=>exportToggle(v,i))} onFormat={setFormat} onPrepare={noop} onDownload={noop} onLogin={noop} onBack={noop} y={y}/>;}
 if(board<=74)return <NsDeletionView language={language} step={board===71?1:2} data={SETTINGS_DELETION} password={password} confirmed={confirmed} onPassword={setPassword} onConfirmed={()=>setConfirmed(v=>!v)} onBack={noop} onNext={noop} onExport={noop} onSubmit={noop} onGoogle={noop} wrong={board===73} blocked={board===74} y={y} designOnly/>;
 if(board===75||board===76)return <NsDeletedView language={language} data={{...SETTINGS_DELETION,...SETTINGS_PENDING_DATES}} pending={board===75} onLogout={noop} onCancel={noop} onStart={noop} onLogin={noop}/>;
 return <NsSettingsPermissionsView language={language} onBack={noop} y={y}/>;
}
