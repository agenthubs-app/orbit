import assert from 'node:assert/strict';
import test from 'node:test';
import { planRows, planComparison, taskRows, validTaskForm, settingsParam, settingsCopies } from '../src/ns/pages/settings/ns-settings-model';
import type { AccountUsageContract } from '../src/api/contract/account-usage';

test('missing usage never invents used numbers, limits or comparison values',()=>{
 assert.equal(planRows(null,'ja').every(r=>r.used===null&&r.limit===null),true);
 assert.deepEqual(planComparison(null,'ja'),[]);
});
test('usage honours server limits, cap and tier comparisons',()=>{
 const usage={tier:'free',items:[{feature:'agent_chat',used:7,limit:7,retryOn:'2026-12-31T15:00:00Z'}],tiers:{free:{agent_chat:{month:7,day:3}},pro:{agent_chat:{month:25,day:3}}}} as unknown as AccountUsageContract;
 const rows=planRows(usage,'ja');assert.equal(rows[0]?.out,true);assert.equal(rows[0]?.pct,100);assert.equal(rows[1]?.used,null);
 assert.equal(planComparison(usage,'ja')[0]?.detail,'Free 月7回 · 1日3回 · Pro 月25回 · 1日3回');assert.equal(planComparison(usage,'ja').length,1);
});
test('task rows preserve server summaries, status and missing next time',()=>{
 const rows=taskRows([{id:'t',title:'A',summary:{schedule:'Fri',status:''},rows:[{field:'scope',value:'scope'}],status:'paused',needsAttention:true,nextRunAt:null}] as any,'ja');
 assert.equal(rows[0]?.summary,'Fri · scope');assert.equal(rows[0]?.next,null);assert.equal(rows[0]?.attention,true);
});
test('form validates real clock, calendar date, weekdays and required note',()=>{
 const form={title:'',schedule:{kind:'weekly',daysOfWeek:[5],time:'09:00',timeZone:'Asia/Tokyo'},domain:'event',window:'weekend',basis:{kind:'field',field:'startsAt'},maxItems:3,validUntil:null,push:false} as const;
 assert.equal(validTaskForm(form as any),true);assert.equal(validTaskForm({...form,schedule:{...form.schedule,time:'29:99'}} as any),false);
 assert.equal(validTaskForm({...form,schedule:{...form.schedule,daysOfWeek:[]}} as any),false);
 assert.equal(validTaskForm({...form,basis:{kind:'note',noteId:'',title:''}} as any),false);
 assert.equal(validTaskForm({...form,validUntil:'2026-02-30'} as any),false);
});
test('legacy route parameters accept scalar and array forms',()=>{assert.equal(settingsParam(['id','other']),'id');assert.equal(settingsParam(undefined),null);});

test('settings copy is complete and placeholders agree in all three languages',()=>{
 const keys=Object.keys(settingsCopies.ja);for(const lang of ['ja','zh','en'] as const){assert.deepEqual(Object.keys(settingsCopies[lang]),keys);for(const key of keys){const text=settingsCopies[lang][key as keyof typeof settingsCopies.ja];assert.ok(text.trim(),`${lang}.${key}`);const params=(v:string)=>[...v.matchAll(/\{(\w+)\}/gu)].map(v=>v[1]).sort();assert.deepEqual(params(text),params(settingsCopies.ja[key as keyof typeof settingsCopies.ja]),`${lang}.${key}`);}}
 assert.equal(Object.values(settingsCopies.zh).some(v=>v.includes('・')),false);
});
