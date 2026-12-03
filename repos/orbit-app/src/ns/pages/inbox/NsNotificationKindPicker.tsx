import { useMemo } from 'react';
import { withoutMailSummary } from '../../../api/compute/secretary-source';
import { useLocalInbox } from '../../../hooks/useLocalInbox';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { localInboxListData } from '../../../view-models/inbox-local';
import { notificationFilterCounts } from './NsNotificationModel';
import { NsNotificationKindSheet } from './NsNotificationViews';
import type { NsNotifFilter } from './ns-inbox-model';
/** The native mirror is complete. A bounded network page cannot supply category totals. */
export function NsNotificationKindPicker({actorId,visible,value,onPick,onClose}:{actorId:string;visible:boolean;value:NsNotifFilter;onPick:(key:NsNotifFilter)=>void;onClose:()=>void}){const local=useLocalInbox(),{language}=useOrbitLocale();const counts=useMemo(()=>{
 if(!visible||!local.available||!local.freshness.readable)return undefined;
 const complete=localInboxListData(withoutMailSummary(local.rows),{actorId,filter:'history',language,nowMs:Date.now()});
 return complete?notificationFilterCounts(complete.items):undefined;
 },[actorId,visible,local.available,local.freshness.readable,local.rows,language]);
 return <NsNotificationKindSheet visible={visible} value={value} onPick={onPick} onClose={onClose} {...(counts?{counts}:{})}/>;
}
