"use client";
import {useEffect, useRef, useState} from "react";
import {agentMemoryListSchema} from "../../../../../../shared/api-schema/agent-v1";
import {planV2SummaryResponseSchema} from "../../../../../../shared/api-schema/plan-v2";
import type {AgentMemoryListContract} from "../../../../../../shared/contract/agent-v1";
import type {AccountRecommendationBasisPreferenceContract} from "../../../../../../shared/contract/account-recommendation-basis";
import type {AccountRecommendationBasis, AccountRecommendationBasisPreferenceSaveInput} from "../../../../../../features/account-recommendation-basis/contract";
import {readAccountRecommendationBasis,saveAccountRecommendationBasis} from "../../../../../../features/account-recommendation-basis/client";
import {FRESH,answerFresh,lastAnswer,rememberAnswer,onAnswersStale} from "../../../orbit-last-answer";
import {useSharedReadAccount} from "../../../orbit-shared-read-account";
import {getSharedReadAccount} from "../../../orbit-shared-read";
import {readSemanticPreference,writeSemanticPreference,fetchGlobalSearch,searchUrl} from "../../../orbit-2026/search/use-global-search";
import type {NsIorbitFixture} from "./NsIorbitScreen";
const KEY="settings:ns-iorbit";
type Answer={basis:AccountRecommendationBasisPreferenceContract;memories:AgentMemoryListContract;goal:string|null;bio:string;asks:string[];semanticAvailable:boolean};
async function json(url:string,init?:RequestInit){const r=await fetch(url,init??{cache:"no-store"});const b=await r.json();if(!r.ok||b.success!==true)throw Error("iOrbit settings unavailable");return b.data;}
/** Read only the page's existing sources; never generate a bio or invoke a paid model. */
export async function readNsIorbitAnswer():Promise<Answer>{
 const [basis,memories,profile,plan,semantic]=await Promise.all([
  readAccountRecommendationBasis(),json("/api/agent/memory").then(v=>agentMemoryListSchema.parse(v)),json("/api/profile"),
  json("/api/agent/plans/v2/summary").then(v=>planV2SummaryResponseSchema.parse(v)),
  fetchGlobalSearch(searchUrl({query:"",filter:"all"})),
 ]);
 const p=profile.profile;
 if(p!==null&&(!p||typeof p.bio!=="string"&&p.bio!==undefined||!Array.isArray(p.seeking??[])))throw Error("Invalid profile");
 return {basis,memories,goal:plan.current?.goal??null,bio:p?.bio??"",asks:(p?.seeking??[]).filter((v:unknown):v is string=>typeof v==="string"),semanticAvailable:semantic.ok&&semantic.data.semantic.available};
}
export function useNsIorbitLive(){
 const {account:owner,ready:accountReady}=useSharedReadAccount();
 const [answer,setAnswer]=useState<Answer|null>(()=>lastAnswer<Answer>(KEY)??null);
 const [failed,setFailed]=useState(false),[busy,setBusy]=useState(false),[semantic,setSemantic]=useState(false);
 const answerOwner=useRef(owner);
 const visible=answerOwner.current===owner?answer:null;
 const pending=useRef(false),retry=useRef<AccountRecommendationBasisPreferenceSaveInput|null>(null),current=useRef(visible);
 const generation=useRef(0);
 current.current=visible;
 const publish=(value:Answer)=>{answerOwner.current=getSharedReadAccount();current.current=value;rememberAnswer(KEY,value);setAnswer(value);};
 useEffect(()=>{
  if(!accountReady)return;
  const epoch=++generation.current;let alive=true;let reading=false;
  const valid=()=>alive&&epoch===generation.current&&owner===getSharedReadAccount();
  answerOwner.current=owner;setAnswer(lastAnswer<Answer>(KEY)??null);retry.current=null;setSemantic(readSemanticPreference());
  const refresh=async(force=true)=>{
   if(reading||pending.current||(!force&&answerFresh(KEY,FRESH.slow)))return;
   reading=true;
   try{const value=await readNsIorbitAnswer();if(valid()){publish(value);setFailed(false);}}catch{if(valid())setFailed(true);}finally{reading=false;}
  };
  void refresh(false);
  const focus=()=>void refresh();
  window.addEventListener("focus",focus);
  const off=onAnswersStale(()=>void refresh());
  return()=>{alive=false;off();window.removeEventListener("focus",focus);};
 },[owner,accountReady]);
 const mutate=async(action:()=>Promise<void>)=>{
  if(pending.current)return;pending.current=true;setBusy(true);setFailed(false);
  const epoch=generation.current,actor=getSharedReadAccount();
  try{await action();if(epoch!==generation.current||actor!==getSharedReadAccount())return;}
  catch{if(epoch===generation.current&&actor===getSharedReadAccount())setFailed(true);}
  finally{pending.current=false;if(epoch===generation.current)setBusy(false);}
 };
 const persist=async(input:AccountRecommendationBasisPreferenceSaveInput)=>{
  const actor=getSharedReadAccount(),epoch=generation.current;retry.current=input;
  const result=await saveAccountRecommendationBasis(input);
  if(actor!==getSharedReadAccount()||epoch!==generation.current)return;
  if(result.state==="conflict"){
   const latest=await readAccountRecommendationBasis();
   if(actor!==getSharedReadAccount()||epoch!==generation.current)return;
   publish({...current.current!,basis:latest});retry.current={...input,expectedUpdatedAt:latest.updatedAt,mutationId:crypto.randomUUID()};
   throw Error("Recommendation basis changed; review and retry");
  }
  retry.current=null;publish({...current.current!,basis:result.receipt});
 };
 const basis=(next:AccountRecommendationBasis)=>void mutate(()=>persist({basis:next,expectedUpdatedAt:current.current!.basis.updatedAt,mutationId:crypto.randomUUID()}));
 const switchTo=(index:number,on:boolean)=>{
  if(index===2){if(!visible?.semanticAvailable)return;writeSemanticPreference(on);setSemantic(on);return;}
  void mutate(async()=>{
   const actor=getSharedReadAccount(),epoch=generation.current;
   await json("/api/agent/memory/settings",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({[index===0?"enabled":"allowConversationLearning"]:on})});
   const list=agentMemoryListSchema.parse(await json("/api/agent/memory"));
   if(actor===getSharedReadAccount()&&epoch===generation.current)publish({...current.current!,memories:list});
  });
 };
 const remove=(id:string)=>void mutate(async()=>{
  const entry=current.current!.memories.memories.find(v=>v.memoryId===id);if(!entry)throw Error("Missing memory version");
  const actor=getSharedReadAccount(),epoch=generation.current;
  const r=await fetch(`/api/agent/memory/${encodeURIComponent(id)}?expectedRevision=${entry.revision}`,{method:"DELETE"});
  if(!r.ok)throw Error("Memory delete unconfirmed");
  const list=agentMemoryListSchema.parse(await json("/api/agent/memory"));
  if(actor===getSharedReadAccount()&&epoch===generation.current)publish({...current.current!,memories:list});
 });
 const refresh=()=>{if(retry.current){void mutate(()=>persist(retry.current!));return;}void mutate(async()=>{const actor=getSharedReadAccount(),epoch=generation.current;const value=await readNsIorbitAnswer();if(actor===getSharedReadAccount()&&epoch===generation.current)publish(value);});};
 const view:NsIorbitFixture|null=visible?{me:{name:"",email:"",seed:null,tier:""},empty:!visible.goal,remove:false,goal:visible.goal??"",bio:visible.bio,asks:visible.asks,memories:visible.memories.memories.map(v=>({id:v.memoryId,text:v.content,source:v.source==="conversation"?"conversation":"memo",date:v.updatedAt.slice(0,10)}))}:null;
 return {view,failed,busy,basis:visible?.basis.basis??"plan",switches:[visible?.memories.settings.enabled??false,visible?.memories.settings.allowConversationLearning??false,semantic],semanticAvailable:visible?.semanticAvailable??false,changeBasis:basis,switchTo,remove,retry:refresh};
}
export type NsIorbitLive=ReturnType<typeof useNsIorbitLive>;
