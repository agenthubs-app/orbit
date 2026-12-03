import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import {useLocalSearchParams,useRouter,type Href} from 'expo-router';
import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {AppState,Platform,View} from 'react-native';
import type {AccountUsageContract} from '../../../api/contract/account-usage';
import {useOrbitAuthSession} from '../../../api/AuthSessionProvider';
import {useOrbitApiBaseUrl} from '../../../api/ApiBaseUrlProvider';
import {publishEmailVerification} from '../../../api/email-verification';
import {ORBIT_API_ENDPOINTS} from '../../../api/endpoints';
import {resetStackTo} from '../../../components/shell-navigation';
import {clearProfileEditSession} from '../../../data/profile-edit-session';
import {useEmailVerification} from '../../../email-verification/EmailVerificationContext';
import {emailSendText} from '../../../email-verification/EmailNotice';
import {useApiResource} from '../../../hooks/useApiResource';
import {useOrbitApiClient} from '../../../hooks/useOrbitApiClient';
import {useOrbitLocale} from '../../../i18n/OrbitLocaleContext';
import {createAccountRightsApi} from '../../../screens/account-rights/api';
import {useAccountSettingsApi} from '../../../screens/me/useAccountSettingsApi';
import {useAccountEditor} from '../../../screens/me/useAccountEditor';
import {integrationState,integrationAuthorizePath,type AccountMemoryList} from '../../../screens/me/settings-api';
import {readAccountSemantic,writeAccountSemantic} from '../../../screens/me/semantic-preference';
import {AccountIorbitScreen} from '../../../screens/me/AccountIorbitScreen';
import {SettingsBanner,SettingsButton,SettingsCard,SettingsFrame,SettingsRow,SettingsStatus,SettingsText} from '../../settings-components';
import {NsAccountView} from './NsAccountView';
import {NsPlanView} from './NsPlanView';
import {NsIorbitSettingsView} from './NsIorbitSettingsView';
import {NsIntegrationsView,type SettingsService} from './NsIntegrationsView';
import {localeOf,settingsCopies,settingsParam,type SettingsMemory} from './ns-settings-model';
const lastMemoryList=new WeakMap<object,AccountMemoryList>();
/** Remount all view state on account, session or server change; late reads cannot reach another owner. */
function Scoped({kind}:{kind:'account'|'plan'|'iorbit'|'integrations'}){const auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl();const Component={account:AccountSession,plan:PlanSession,iorbit:IorbitRoute,integrations:IntegrationsSession}[kind];return <Component key={JSON.stringify([auth.actorId,auth.cookieHeader,server.baseUrl])}/>;}
export function NsAccountScreen(){return <Scoped kind="account"/>;}
export function NsPlanScreen(){return <Scoped kind="plan"/>;}
export function NsIorbitSettingsScreen(){return <Scoped kind="iorbit"/>;}
export function NsIntegrationsScreen(){return <Scoped kind="integrations"/>;}
function useLife(){const alive=useRef(true),lock=useRef(false),abort=useRef(new AbortController());useEffect(()=>{alive.current=true;if(abort.current.signal.aborted)abort.current=new AbortController();return()=>{alive.current=false;abort.current.abort();};},[]);return{alive,lock,abort};}
export function SettingsReadState({title,failed,retry}:{title:string;failed:boolean;retry:()=>void}){const {language}=useOrbitLocale(),cp=settingsCopies[language],router=useRouter();return <SettingsFrame title={title} backLabel={cp.settings} onBack={()=>router.back()}><SettingsCard>{failed?<SettingsBanner text={cp.failed} action={<SettingsButton label={cp.retry} onPress={retry}/>}/>:<SettingsText small tone="ink2">{cp.loading}</SettingsText>}</SettingsCard></SettingsFrame>;}
function Feedback({message,retry}:{message:string;retry:()=>void}){return message?<View style={{position:'absolute',left:14,right:14,bottom:36}}><SettingsBanner text={message} action={<RetryButton onPress={retry}/>}/></View>:null;}
function RetryButton({onPress}:{onPress:()=>void}){const {language}=useOrbitLocale();return <SettingsButton label={settingsCopies[language].retry} onPress={onPress}/>;}
function AccountSession(){
 const router=useRouter(),auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl(),client=useOrbitApiClient(),{t,language}=useOrbitLocale(),cp=settingsCopies[language],life=useLife();
 const rights=useMemo(()=>createAccountRightsApi({baseUrl:server.baseUrl,cookieHeader:auth.cookieHeader,client}),[server.baseUrl,auth.cookieHeader,client]);
 const state=useApiResource<unknown>(ORBIT_API_ENDPOINTS.accountMe,()=>false,{scopeKey:JSON.stringify([auth.actorId,auth.cookieHeader,server.baseUrl])});
 const [method,setMethod]=useState<'credentials'|'google'|null>(null),[error,setError]=useState('');
 useEffect(()=>{let active=true;if(!auth.signedIn||auth.offline)return;void rights.deletion().then(request=>{if(active&&(request?.status==='pending'||request?.status==='purging'))router.replace('/account/pending');}).catch(()=>{});void rights.method().then(v=>{if(active)setMethod(v);}).catch(()=>{});return()=>{active=false;};},[rights,auth.signedIn,auth.offline,router]);
 useEffect(()=>{if(state.kind==='success')publishEmailVerification(server.baseUrl,state.data);},[state,server.baseUrl]);
 const verification=useEmailVerification();
 async function logout(){if(life.lock.current)return;life.lock.current=true;const result=await auth.signOut();life.lock.current=false;if(!result.success){if(life.alive.current)setError(result.message??cp.generalError);return;}if(auth.actorId)clearProfileEditSession({actorId:auth.actorId,apiOrigin:server.baseUrl});resetStackTo(router,'/account/login');}
 const extras:ReactNode=<><SettingsCard>{verification?<><SettingsRow title={t('auth.emailRow')} detail={verification.verified?undefined:emailSendText(verification,t)??undefined} right={<SettingsStatus label={t(verification.verified?'auth.emailVerified':'auth.emailUnverified')} tone={verification.verified?'acc':'plain'}/>}/>{!verification.verified&&verification.send.kind!=='sent'?<SettingsButton label={t(verification.mailed?'auth.emailResend':'auth.emailSendFirst')} disabled={verification.send.kind==='sending'} onPress={verification.requestMail}/>:null}</>:null}{method==='credentials'?<SettingsRow title={cp.changePassword} onPress={()=>router.push('/account/change-password')}/>:null}<SettingsRow title={t('account.permissions')} onPress={()=>router.push('/account/permissions')}/><SettingsRow title={cp.logout} onPress={()=>void logout()}/><SettingsRow title={t('account.serverSettings')} onPress={()=>router.push('/settings/api')}/></SettingsCard>{error?<SettingsBanner text={error}/>:null}</>;
 if(!auth.ready||state.kind==='loading')return <SettingsReadState title={cp.account} failed={false} retry={state.refresh}/>;
 if(state.kind!=='success'&&state.kind!=='empty')return <SettingsReadState title={cp.account} failed retry={state.refresh}/>;
 return <NsAccountView language={language} email={auth.user?.email??''} method={method===null?'—':method==='google'?cp.googleLogin:cp.passwordLogin} onBack={()=>router.back()} onExport={()=>router.push('/account/exports')} onDelete={()=>router.push('/account/deletion')} extra={extras}/>;
}
function PlanSession(){const {language}=useOrbitLocale(),router=useRouter(),auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl();const state=useApiResource<AccountUsageContract>('/api/account/usage',()=>false,{scopeKey:JSON.stringify([auth.actorId,auth.cookieHeader,server.baseUrl]),cachePolicy:'network-only'});const usage=(state.kind==='success'||state.kind==='empty')&&Array.isArray(state.data?.items)&&state.data?.tiers?state.data:null;return <NsPlanView language={language} usage={usage} loading={state.kind==='loading'} failed={state.kind!=='loading'&&!usage} onBack={()=>router.back()} onRetry={state.refresh} onContact={()=>router.push('/settings/help')}/>;}
/** The memory deep link is an existing full editor outside boards 53–55. Keep its editing, revision and validation behavior. */
function IorbitRoute(){const params=useLocalSearchParams<{memory?:string|string[]}>();return settingsParam(params.memory)?<AccountIorbitScreen/>:<IorbitSession/>;}
function IorbitSession(){
 const state=useAccountEditor(true),api=useAccountSettingsApi(),router=useRouter(),{language}=useOrbitLocale(),cp=settingsCopies[language],life=useLife();
 const [list,setList]=useState<AccountMemoryList|null>(null),[goal,setGoal]=useState<Awaited<ReturnType<typeof api.goal>>>(),[semantic,setSemantic]=useState(false),[available,setAvailable]=useState(false),[failed,setFailed]=useState(false),[busy,setBusy]=useState(false),[version,setVersion]=useState(0),[removing,setRemoving]=useState<SettingsMemory|null>(null);
 useEffect(()=>{let active=true;const abort=new AbortController();setFailed(false);void api.memories(abort.signal).then(value=>{if(!active)return;if(value){lastMemoryList.set(api,value);setList(value);}else if(state.offline&&lastMemoryList.has(api))setList(lastMemoryList.get(api)!);else setFailed(true);}).catch(()=>{if(active)setFailed(true);});void api.goal(abort.signal).then(value=>{if(active)setGoal(value);}).catch(()=>{});if(!state.offline)void api.semanticAvailable(abort.signal).then(v=>{if(active)setAvailable(v);}).catch(()=>{});void readAccountSemantic(AsyncStorage).then(v=>{if(active)setSemantic(v);}).catch(()=>{if(active)setFailed(true);});return()=>{active=false;abort.abort();};},[api,version,state.offline]);
 async function mutate(action:()=>Promise<boolean>){if(life.lock.current||state.offline||!life.alive.current)return;life.lock.current=true;setBusy(true);try{const ok=await action();if(!life.alive.current)return;if(!ok)setFailed(true);else{setRemoving(null);setVersion(v=>v+1);}}catch{if(life.alive.current)setFailed(true);}finally{life.lock.current=false;if(life.alive.current)setBusy(false);}}
 const memories:SettingsMemory[]=(list?.memories??[]).map(v=>({id:v.memoryId,text:v.content,revision:v.revision,source:v.source==='conversation'?'conversation':'memo',date:new Intl.DateTimeFormat(localeOf(language),{month:'2-digit',day:'2-digit'}).format(new Date(v.updatedAt))}));
 if(!state.session)return <SettingsReadState title={cp.iorbit} failed={failed||state.resource.kind!=='loading'&&!state.session} retry={()=>{state.refresh();setVersion(v=>v+1);}}/>;
 return <><NsIorbitSettingsView language={language} goal={goal?.goal??null} goalReady={goal!==undefined} memoriesReady={list!==null} bio={state.session.draft.bio} asks={[...(state.session.draft.seeking??[])]} memories={memories} canPlan={Boolean(goal)} canSemantic={available} switches={[list?.settings.enabled??false,list?.settings.allowConversationLearning??false,semantic]} basis={null} onBasis={()=>{}} onSwitch={(i,on)=>{if(i===2){if(!available)return;void writeAccountSemantic(AsyncStorage,on).then(()=>{if(life.alive.current)setSemantic(on);}).catch(()=>{if(life.alive.current)setFailed(true);});}else void mutate(()=>api.memorySettings({[i===0?'enabled':'allowConversationLearning']:on},life.abort.current.signal));}} removing={removing} onRemove={setRemoving} onClose={()=>{if(!busy)setRemoving(null);}} onConfirm={()=>{if(removing)void mutate(()=>api.removeMemory(removing.id,life.abort.current.signal,removing.revision));}} onBack={()=>router.back()} onGoal={()=>router.push((goal?`/task?seg=plan&plan=${encodeURIComponent(goal.planId)}`:'/task?seg=plan') as Href)} onEdit={()=>router.push('/profile/edit')} busy={busy} offline={state.offline}/><Feedback message={failed?cp.generalError:''} retry={()=>setVersion(v=>v+1)}/></>;
}
function IntegrationsSession(){
 const api=useAccountSettingsApi(),server=useOrbitApiBaseUrl(),{language}=useOrbitLocale(),cp=settingsCopies[language],router=useRouter(),life=useLife();const [records,setRecords]=useState<Awaited<ReturnType<typeof api.integrations>>>(null),[failed,setFailed]=useState(false),[busy,setBusy]=useState(false),[removing,setRemoving]=useState<SettingsService|null>(null),[version,setVersion]=useState(0);
 useEffect(()=>{let active=true;const abort=new AbortController();const load=async()=>{const values=await api.integrations(abort.signal);if(!active)return;setRecords(values);setFailed(values===null);};void load().catch(()=>{if(active)setFailed(true);});const listener=AppState.addEventListener('change',v=>{if(v==='active')void load().catch(()=>{if(active)setFailed(true);});});return()=>{active=false;abort.abort();listener.remove();};},[api,version]);
 async function connect(v:SettingsService){if(!v.provider||life.lock.current)return;life.lock.current=true;setBusy(true);try{await WebBrowser.openBrowserAsync(`${server.baseUrl.replace(/\/$/,'')}${integrationAuthorizePath(v.provider,Platform.OS!=='web')}`);if(life.alive.current)setVersion(n=>n+1);}catch{if(life.alive.current)setFailed(true);}finally{life.lock.current=false;if(life.alive.current)setBusy(false);}}
 async function disconnect(){if(!removing?.provider||life.lock.current)return;life.lock.current=true;setBusy(true);try{const ok=await api.disconnect(removing.provider,life.abort.current.signal);if(!life.alive.current)return;if(ok){setRemoving(null);setVersion(v=>v+1);}else setFailed(true);}catch{if(life.alive.current)setFailed(true);}finally{life.lock.current=false;if(life.alive.current)setBusy(false);}}
 const services:SettingsService[]=([{provider:'gmail',name:'Gmail'},{provider:'google_calendar',name:cp.d145}] as const).map(v=>({...v,status:integrationState(records?.find(r=>r.provider===v.provider))}));services.push({provider:null,name:cp.d147,status:'preparing'});
 if(!records)return <SettingsReadState title={cp.integrations} failed={failed} retry={()=>setVersion(v=>v+1)}/>;
 return <><NsIntegrationsView language={language} services={services} removing={removing} onRemove={setRemoving} onConnect={v=>void connect(v)} onClose={()=>{if(!busy)setRemoving(null);}} onConfirm={()=>void disconnect()} onBack={()=>router.back()} busy={busy}/><Feedback message={failed?cp.generalError:''} retry={()=>setVersion(v=>v+1)}/></>;
}
