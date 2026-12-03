import type { OrbitLanguage } from '../../../api/contract/language';
import type { AccountUsageContract, AccountUsageTierLimitContract } from '../../../api/contract/account-usage';
import type { AgentScheduledTaskContract, AgentScheduledTaskFormContract } from '../../../api/contract/agent-v1';
import { settingsNsCopy as ja } from '../../../i18n/ja/settingsNs';
import { settingsNsCopy as zh } from '../../../i18n/zh/settingsNs';
import { settingsNsCopy as en } from '../../../i18n/en/settingsNs';
export const settingsCopies={ja,zh,en};
export type SettingsCopy={ [K in keyof typeof ja]:string };
export type SettingsKey=keyof SettingsCopy;
export const settingsText=(text:string,params:Record<string,string|number>)=>text.replace(/\{(\w+)\}/gu,(all,k:string)=>params[k]===undefined?all:String(params[k]));
export function settingsParam(value:string|string[]|undefined):string|null{return (Array.isArray(value)?value[0]:value)||null;}
export const USAGE_FEATURES=['agent_chat','card_scan','plan_new_goal'] as const;
export const COMPARE_FEATURES=[...USAGE_FEATURES,'plan_revise','plan_review','event_assessment','manual_reanalysis','instant_insight','background_insight','memo_extraction','draft_assist'] as const;
export const localeOf=(l:OrbitLanguage)=>l==='ja'?'ja-JP':l==='zh'?'zh-CN':'en-US';
export const settingsNumber=(n:number,l:OrbitLanguage)=>new Intl.NumberFormat(localeOf(l)).format(n);
export const planUnit=(feature:string,l:OrbitLanguage)=>{const c=settingsCopies[l];return feature==='card_scan'?c.image:feature==='plan_new_goal'?c.planUnit:c.round;};
export function planLimit(feature:string,limit:AccountUsageTierLimitContract,l:OrbitLanguage):string{
 const c=settingsCopies[l],u=planUnit(feature,l),part=(key:'perMonth'|'perDay',n:number|undefined)=>n===undefined?null:settingsText(c[key],{n:settingsNumber(n,l),u});
 const month=part('perMonth',limit.month),day=part('perDay',limit.day);const values=(feature==='agent_chat'?[month,day]:[day,month]).filter(Boolean);
 if(feature==='draft_assist'&&values.length)values[0]=c.total+values[0];return values.join(' · ');
}
export function planRows(usage:AccountUsageContract|null,l:OrbitLanguage){return USAGE_FEATURES.map(feature=>{
 const item=usage?.items.find(v=>v.feature===feature);const limit=item?.limit??null,used=item?.used??null;
 return {feature,label:settingsCopies[l][`feature_${feature}`],used,limit,out:used!==null&&limit!==null&&used>=limit,pct:used===null||limit===null?0:Math.max(0,Math.min(100,Math.round(used/Math.max(1,limit)*100)))};
});}
export function planComparison(usage:AccountUsageContract|null,l:OrbitLanguage){if(!usage)return [];return COMPARE_FEATURES.flatMap(feature=>{
 const a=usage.tiers.free[feature],b=usage.tiers.pro[feature];if(!a||!b)return [];
 const same=a.day===b.day&&a.month===b.month;
 return [{feature,label:settingsCopies[l][`feature_${feature}`],detail:same?settingsText(settingsCopies[l].common,{limit:planLimit(feature,a,l)}):`Free ${planLimit(feature,a,l)} · Pro ${planLimit(feature,b,l)}`,out:usage.items.some(v=>v.feature===feature&&v.used>=v.limit)}];
});}
export interface SettingsMemory{id:string;text:string;source:'memo'|'conversation';date:string;revision:number}
export interface SettingsTaskRow{id:string;title:string;summary:string;next:string|null;status:'active'|'paused'|'completed';attention:boolean}
export interface SettingsWeekDay{label:string;times:{clock:string;attention:boolean}[]}
export function taskRows(tasks:readonly AgentScheduledTaskContract[],l:OrbitLanguage):SettingsTaskRow[]{return tasks.map(v=>({id:v.id,title:v.title,summary:[v.summary?.schedule,...v.rows.filter(r=>['scope','basis'].includes(r.field)).map(r=>r.value)].filter(Boolean).join(' · '),next:v.nextRunAt&&Number.isFinite(Date.parse(v.nextRunAt))?new Intl.DateTimeFormat(localeOf(l),{month:'numeric',day:'numeric',weekday:'short',hour:'numeric',minute:'2-digit',hour12:false,timeZone:v.timeZone??undefined}).format(new Date(v.nextRunAt)):null,status:v.status,attention:Boolean(v.needsAttention)}));}
export function validTaskForm(f:AgentScheduledTaskFormContract):boolean{
 const parsedDate=f.validUntil===null?null:new Date(`${f.validUntil}T12:00:00Z`);
 const validDate=f.validUntil===null||/^\d{4}-\d{2}-\d{2}$/u.test(f.validUntil)&&Number.isFinite(parsedDate?.getTime())&&parsedDate!.toISOString().slice(0,10)===f.validUntil;
 return validDate&&/^([01]\d|2[0-3]):[0-5]\d$/u.test(f.schedule.time)&&(f.schedule.kind!=='weekly'||f.schedule.daysOfWeek.length>0)&&Number.isInteger(f.maxItems)&&f.maxItems>=1&&f.maxItems<=20&&(f.basis.kind!=='note'||Boolean(f.basis.noteId))&&(f.basis.kind!=='topic'||Boolean(f.basis.words.trim()));
}
