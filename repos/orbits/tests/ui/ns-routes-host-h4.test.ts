import assert from "node:assert/strict";
import test from "node:test";
import {nsEnabledPages,nsPageFor,nsDesignFixtureOn} from "../../app/(app)/app/orbit-ns/ns-routes";
import {checkinVM} from "../../app/(app)/app/orbit-ns/host/checkin/checkin-live";
import {setupVM,setupReadOnly} from "../../app/(app)/app/orbit-ns/host/setup/setup-live";
import {insertLibrary,libraryRoom,libraryRows} from "../../app/(app)/app/orbit-ns/host/setup/library-live";
import {nsText} from "../../app/(app)/app/orbit-ns/ns-text";
import type {HostKioskResponse,HostSetupResponse} from "../../shared/contract/host-console";
const head={title:"Event",when:"",cover:null,status:"",tone:"plain",numbers:[]};
test("H4 route selection and shell preserve legacy, other tabs and production",()=>{
 const enabled=nsEnabledPages({NODE_ENV:"development",ORBIT_NS:"all",ORBIT_REDESIGN_MOCK:"ns-hostOps,ns-hostCheckin,ns-hostSetup"});
 assert.equal(nsPageFor('/app/events/e/operations',enabled,new URLSearchParams('tab=setup')),'hostSetup');
 assert.equal(nsPageFor('/app/events/e/operations/check-in',enabled,new URLSearchParams()),'hostCheckin');
 // 12-02 用户开关后 hostCohosts 已上线，但它只接 概要 / レポート 页签上的 drawer；申込設定 页签上的 drawer 仍走旧页。
 for(const query of ['tab=setup&legacy=1','tab=setup&drawer=cohosts'])assert.equal(nsPageFor('/app/events/e/operations',enabled,new URLSearchParams(query)),null);
 assert.equal(nsPageFor('/app/events/e/operations/check-in',enabled,new URLSearchParams('legacy=1')),null);
 // 12-02：H4 进 NS_LIVE_READY：开关打开即生效（开发、生产都一样）。
 for(const NODE_ENV of ['development','production'])for(const key of ['hostSetup','hostCheckin'])assert.ok(nsEnabledPages({NODE_ENV,ORBIT_NS:'all'}).includes(key as 'hostSetup'));
});
test("H4 check-in uses durable pending queue without inventing newcomers or seats",()=>{
 const row={participantId:'p',initial:'P',name:'Person',org:null,role:null,status:'not_arrived',receptionNumber:null,undoable:false};
 const data={checkedIn:2,total:3,rows:[row],recent:[],staffName:'Staff',staffRole:'Admin',venue:null,devices:1,now:'2026-12-06T09:00:00Z'} as unknown as HostKioskResponse;
 const vm=checkinVM(data,head,false,[{eventId:'e',participantId:'p',name:'Person',org:null,at:'2026-12-06T09:00:00Z',idempotencyKey:'key'}],data.rows,null);
 assert.equal(vm.checked,3);assert.equal(vm.pending,1);assert.equal(vm.rows[0].state,'pending');assert.equal(vm.rows[0].newcomer,undefined);assert.equal(vm.applyPath,null);assert.equal(vm.recent.length,1);
 const closed=checkinVM({...data,closed:true},head,true,[],data.rows,null);assert.equal(closed.rows[0].action,null);
});
test("H4 registration keeps review policy and missing values truthful",()=>{
 const data={event:{startsAt:'2026-12-06T09:00:00Z',venueName:null},formPublished:true,unpublishedChanges:0,applyPath:null,notices:[],hostNote:null} as unknown as HostSetupResponse;
 const vm=setupVM(data,head,{description:'',questions:[],capacity:null,registrationClosesAt:null,admissionMode:'review',wechatAutoAdmit:false});
 assert.equal(vm.hasDeadline,false);assert.equal(vm.instant,false);assert.equal(vm.capacity,null);assert.equal(vm.contact,null);assert.equal(vm.agendaCount,0);assert.equal(vm.applyPath,null);assert.equal(vm.questions.length,0);
 for(const language of ['ja','zh','en'])assert.ok(!nsText(vm.previewWhen,language).endsWith(' · '));
});
test("H4 question library reuses five-question capacity and selection limit",()=>{
 const questions=Array.from({length:4},(_,i)=>({id:`q${i}`,prompt:`Question ${i}`,kind:'free' as const,options:[],required:false}));
 assert.equal(libraryRoom(questions),1);
 const next=insertLibrary(questions,['lib-industry','lib-company-stage'],'en');assert.equal(next.length,5);assert.equal(next[4].id,'lib-industry');assert.ok(!/[\u3040-\u30ff]/u.test(next[4].prompt));
});
test("H4 fixtures cover all six scoped states without loading mocks into live route",async()=>{
 if(!nsDesignFixtureOn('hostCheckin',{NODE_ENV:'development',ORBIT_REDESIGN_MOCK:'ns-hostCheckin'}))return;
 const {nsHostCheckinDesignFixture}=await import('../../shared/mock/ns-design/host-checkin');
 const {nsHostSetupDesignFixture}=await import('../../shared/mock/ns-design/host-setup');
 for(const state of ['before','day','offline']){const vm=nsHostCheckinDesignFixture(state);assert.equal(vm.rows.filter(r=>r.newcomer).length,state==='before'?0:3);assert.equal(vm.online,state!=='offline');for(const row of vm.recent)assert.doesNotMatch(nsText(row.detail,'ja'),/·\s*·/u);}
 for(const state of ['empty','published','library']){const vm=nsHostSetupDesignFixture(state);assert.equal(vm.questions.length,state==='empty'?0:4);assert.ok(nsText(vm.head.when,'ja'));for(const q of vm.questions)assert.doesNotMatch(nsText(q.summary!,'ja'),/·\s*·|·\s*$/u);}
});

test("H4 question summaries keep one separator and no empty option suffix in every language",()=>{
 for(const language of ['ja','zh','en'] as const){const rows=libraryRows('','all',[],language);assert.ok(rows.length>0);for(const row of rows)assert.doesNotMatch(nsText(row.summary,language),/·\s*·|·\s*$/u);}
});

test("H4 registration prevents edits and publish after end, cancellation or archive",()=>{
 for(const status of ["ended","cancelled","archived"])assert.equal(setupReadOnly(status),true);
 for(const status of ["draft","published","live",undefined])assert.equal(setupReadOnly(status),false);
});
