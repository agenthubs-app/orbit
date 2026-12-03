import { useEffect,useRef,useState } from 'react';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { useOrbitAuthSession } from '../../../api/AuthSessionProvider';
import type { InboxDeliveryPreferencesDTO } from '../../../api/contract/notification-delivery-policy';
import { inboxDeliveryPreferencesSchema } from '../../../api/schema/notification-delivery-policy';
import type { ClientGet,ClientPost } from '../../../screens/inbox/inbox-requests';
import { notificationCopies } from './NsNotificationModel';
import { NsNotificationStatus } from './NsNotificationViews';
/** Like Web: absent usage/preferences are omitted, never zero-filled. Only the empty state mounts this card. */
export function NsNotificationLiveStatus({actorId,clientGet,clientPost,isCurrent,onPreferences}:{actorId:string;clientGet:ClientGet;clientPost:ClientPost;isCurrent:()=>boolean;onPreferences:()=>void}){const auth=useOrbitAuthSession(),{language}=useOrbitLocale(),cp=notificationCopies[language];const [prefs,setPrefs]=useState<InboxDeliveryPreferencesDTO|null>(null),[usage,setUsage]=useState<{used:number;cap:number}|null>(null),[attempt,setAttempt]=useState(0),[busy,setBusy]=useState(false);const lock=useRef(false);
 const read=(raw:unknown)=>{const parsed=inboxDeliveryPreferencesSchema.safeParse(raw);return parsed.success&&parsed.data.actorId===actorId?parsed.data:null;};
 useEffect(()=>{const abort=new AbortController();setPrefs(null);setUsage(null);if(!auth.offline&&isCurrent()){
 void clientGet('/api/inbox/delivery/preferences',{signal:abort.signal}).then(r=>{if(!abort.signal.aborted&&isCurrent())setPrefs(r.success?read(r.data):null);}).catch(()=>{});
 void clientGet('/api/inbox/delivery/usage',{signal:abort.signal}).then(r=>{const v=r.success?r.data as {actorId?:unknown;used?:unknown;cap?:unknown}:null;if(!abort.signal.aborted&&isCurrent()&&v?.actorId===actorId&&Number.isSafeInteger(v.used)&&(v.used as number)>=0&&Number.isSafeInteger(v.cap)&&(v.cap as number)>0)setUsage({used:v.used as number,cap:v.cap as number});}).catch(()=>{});
 }return()=>abort.abort();},[actorId,clientGet,isCurrent,attempt,auth.offline]); // eslint-disable-line react-hooks/exhaustive-deps
 async function toggle(){if(!prefs||busy||lock.current||auth.offline||!isCurrent())return;lock.current=true;setBusy(true);try{const r=await clientPost('/api/inbox/delivery/preferences',{quietHoursEnabled:!prefs.quietHoursEnabled,expectedRevision:prefs.revision});if(!isCurrent())return;const next=r.success?read(r.data):null;if(next)setPrefs(next);else setAttempt(v=>v+1);}catch{if(isCurrent())setAttempt(v=>v+1);}finally{lock.current=false;if(isCurrent())setBusy(false);}}
 if(!prefs||!usage||auth.offline)return null;return <NsNotificationStatus used={usage.used} cap={usage.cap} start={prefs.quietStart??''} end={prefs.quietEnd??''} on={prefs.quietHoursEnabled} summary={prefs.quietHoursEnabled?[prefs.quietStart&&prefs.quietEnd?`${prefs.quietStart}–${prefs.quietEnd}`:'',prefs.meetingException?cp.exceptionShort:''].filter(Boolean).join(' · '):cp.quietOff} disabled={busy} onToggle={()=>void toggle()} onPreferences={onPreferences}/>;
}
