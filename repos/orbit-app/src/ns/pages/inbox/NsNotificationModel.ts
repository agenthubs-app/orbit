import type { InboxNotificationDTO } from '../../../api/contract/inbox-notifications';
import type { OrbitLanguage } from '../../../api/contract/language';
import { secretaryKind } from '../../../api/compute/secretary-source';
import { inboxAppTargetHref } from '../../../view-models/inbox-target';
import { inboxNotificationsNsCopy as ja } from '../../../i18n/ja/inboxNotificationsNs';
import { inboxNotificationsNsCopy as zh } from '../../../i18n/zh/inboxNotificationsNs';
import { inboxNotificationsNsCopy as en } from '../../../i18n/en/inboxNotificationsNs';
import type { NsTagTone } from '../../components';
import type { NsNotifFilter } from './ns-inbox-model';
export const notificationCopies = { ja, zh, en };
export type NotificationCopy = (typeof notificationCopies)[OrbitLanguage];
export interface NotificationDetailVM {
 id:string; title:string; kind:string; tone:NsTagTone; reason:string;
 object?:{id:string;name:string;initial:string;sub?:string}; source?:string; sourceIcon?:'pen'|'note'|'bell'; sourceHref?:string; draft?:string;
 buttons:{key:'open'|'read'|'dismiss'|'snooze'|'accept'|'handle';label:string;primary:boolean}[];
}
export interface NotificationSourceVM {
 title:string; subtitle:string; body:string; sourceLabel:string; sourceIcon?:'note'|'bell'; arrived:string;
 notificationTitle:string; kind:string; tone:NsTagTone; noteHref?:string; matches?:readonly string[]; matchCount?:number; eventCount?:number;
 event?:{id:string;title:string;sub:string;href:string;image?:string};
}
/** Match the existing Web source owner/revision checks; no title or keyword inference. */
export function verifiedNotificationNote(raw:unknown,n:InboxNotificationDTO):{title:string;body:string}|null {
 const note=(raw as {note?:Record<string,unknown>}|null)?.note,source=n.sources[0];
 if(!note||source?.sourceKind!=='note'||note.id!==source.sourceId||note.ownerUserId!==n.actorId||note.accountId!==n.actorId||String(note.version)!==source.sourceRevision||typeof note.title!=='string'||typeof note.body!=='string')return null;
 return {title:note.title,body:note.body};
}
export function notificationIndependentHref(n:InboxNotificationDTO):string|null {
 const href=n.target.href;
 if(n.target.status!=='available'||!href||!href.startsWith('/')||href.startsWith('//')||/[\\\u0000-\u001f]/.test(href))return null;
 try{if(new URL(href,'https://orbit.local').origin!=='https://orbit.local')return null;}catch{return null;}
 return inboxAppTargetHref(href);
}
export function nsNotificationDetail(n:InboxNotificationDTO,language:OrbitLanguage):NotificationDetailVM {
 const cp=notificationCopies[language],kind=n.kind==='suggestion'?cp.suggestion:n.kind==='reminder'?cp.reminders:cp.updates;
 const source=n.sources[0],href=notificationIndependentHref(n),active=n.disposition==='open';
 const buttons:NotificationDetailVM['buttons']=[];
 for(const key of ['dismiss','snooze','handle','accept'] as const)if(active&&n.actions.includes(key)&&(key!=='accept'||n.target.status==='available'))buttons.push({key,label:cp[key],primary:key==='accept'&&!href});
 if(active&&href)buttons.push({key:'open',label:n.target.kind==='event'?cp.openEvent:cp.open,primary:true});
 return {id:n.id,title:n.title,kind,tone:n.kind==='suggestion'?'goal':n.kind==='reminder'?'todo':'plain',reason:n.reason,
 ...(n.object?{object:{id:n.object.id,name:n.object.name,initial:Array.from(n.object.name)[0]??''}}:{}),
 ...(source?{source:source.excerpt||[source.sourceKind==='note'?cp.note:cp.source,n.object?.name].filter(Boolean).join(' · '),sourceIcon:source.sourceKind==='note'?'note' as const:'bell' as const}:{}),
 ...(source&&(source.sourceKind==='note'||source.objectId==='discovery')?{sourceHref:`/inbox/sources/${encodeURIComponent(n.id)}`} :{}),buttons};
}
/** Only call with a complete, permission-checked device projection. Network pages are not totals. */
export function notificationFilterCounts(items:readonly InboxNotificationDTO[]):Record<NsNotifFilter,number> {
 const counts={all:0,secretary:0,reminder:0,suggestion:0,update:0,history:0};
 for(const n of items){if(n.readAt||!n.actions.includes('read'))continue;counts.all++;counts.history++;counts[n.kind]++;if(secretaryKind(n)&&n.target.status==='available')counts.secretary++;}
 return counts;
}
