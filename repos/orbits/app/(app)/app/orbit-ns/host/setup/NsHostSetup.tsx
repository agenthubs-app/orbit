"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {useOrbitLanguage} from "../../../orbit-language-context";
import {I,useNsText} from "../../ns-ui";
import {go,NsModal,NsSheet,NsInput,NsToast,nsCopy,useMobile} from "../../overlays/ns-overlay";
import {HOST_SCOPE} from "../host-parts";
import {H4Frame,H4Title} from "../checkin/H4Frame";
import {KX} from "../checkin/checkin-copy";
import {blankQuestion,templateQuestions,moveItem,switchKind} from "../../../orbit-2026/host/setup-model";
import {SX} from "./setup-copy";
import {SetupBand,SetupDescription,SetupQuestions,SetupSettings,SetupPreview,SetupTemplates,SetupNotices} from "./SetupView";
import {QuestionLibraryView} from "./QuestionLibraryView";
import {insertLibrary} from "./library-live";
import {useSetup} from "./setup-live";
import type {SetupVM,SetupQuestionVM} from "./setup-vm";

export function NsHostSetup({eventId,fixture}:{eventId:string;fixture?:SetupVM}) {
 const t=useNsText(),mobile=useMobile(),router=useRouter(),{language}=useOrbitLanguage(),live=useSetup(eventId,!fixture);
 const [local,setLocal]=useState(fixture),[library,setLibrary]=useState(fixture?.dialog??false),[edit,setEdit]=useState<SetupQuestionVM|null>(null),[capacity,setCapacity]=useState<string|null>(null),[confirm,setConfirm]=useState(false),[toast,setToast]=useState(false);
 const vm=fixture?local:live.vm??(live.failed?null:pendingSetup());
 const change=(patch:Partial<Pick<SetupVM,"description"|"questions"|"capacity">>)=>{if(!vm||vm.loading||live.ended)return;if(fixture)setLocal({...vm,...patch,descriptionCount:patch.description==null?vm.descriptionCount:Array.from(patch.description).length,changes:vm.published?vm.changes+1:0});else if(live.draft)live.change({...live.draft,...patch});};
 const addLibrary=(picked:string[])=>{if(vm)change({questions:insertLibrary(vm.questions,picked,language)});setLibrary(false);};
 const publish=()=>{if(vm?.loading)return;if(fixture&&vm){setLocal({...vm,published:true,changes:0,questions:vm.questions.map(q=>({...q,changed:false}))});setConfirm(false);return;}setConfirm(false);void live.publish();};
 const onPublish=()=>{if(vm?.published&&(fixture||live.applied>0))setConfirm(true);else publish();};
 const save=()=>{if(vm?.loading)return;if(fixture)setToast(true);else void live.save();};
 const copy=async()=>{if(vm?.applyPath&&await nsCopy(new URL(vm.applyPath,window.location.origin).href)){setToast(true);setTimeout(()=>setToast(false),2000);}};
 const legacy=()=>router.push(`/app/events/${encodeURIComponent(eventId)}/operations?tab=setup&legacy=1`);
 const templates=(m:boolean)=><SetupTemplates mobile={m} onPick={key=>{const questions=templateQuestions(key,language).map(q=>({...q,options:[...q.options]}));change({questions});if(key==="blank")setEdit(questions[0]);}} />;
 const head=vm?.head??{title:"",when:"",cover:null,status:"",tone:"plain",numbers:[]};
 if(!vm)return <H4Frame eventId={eventId} head={head} tab="setup" desktop={<div className="card"><div className="prog"><span>{t(KX.error)}</span><span className="btn3" {...go(()=>void live.reload())}>{t(KX.retry)}</span></div></div>} mobile={<><H4Title eventId={eventId} head={head} title={SX.title} /><div className="card mw-stack">{t(KX.error)}</div></>} />;
 const status=live.saveState==="conflict"?SX.conflict:live.saveState==="invalid"?SX.invalid:live.saveState==="error"?KX.failed:undefined;
 const description=(m:boolean)=><SetupDescription vm={vm} mobile={m} onChange={description=>change({description})} />;
 const questions=(m:boolean)=><SetupQuestions vm={vm} mobile={m} onEdit={setEdit} onAdd={()=>{if(vm.questions.length>=5)return;setEdit({...blankQuestion("single"),options:[""]});}} onLibrary={()=>setLibrary(true)} onMove={(from,to)=>change({questions:moveItem(vm.questions,from,to)})} />;
 const settings=(m:boolean)=><SetupSettings vm={vm} mobile={m} onCapacity={()=>setCapacity(vm.capacity?.toString()??"")} onCopy={()=>void copy()} />;
 const toolbar=<>{!vm.published&&<span className="btn3" {...go(save,live.busy||vm.loading)}>{t(SX.save)}</span>}<span className="btn3 p" {...go(onPublish,live.busy||vm.loading||live.saveState==="invalid"||live.saveState==="conflict"||live.ended||vm.published&&vm.changes===0&&live.saveState==="saved")}>{t(vm.published?SX.publishChanges:SX.publish)}</span></>;
 const desktop=<><SetupBand vm={vm} status={status} /><div className="grid"><div className="col">{!vm.published&&templates(false)}{description(false)}{questions(false)}{vm.published&&<SetupNotices vm={vm} onEdit={legacy} />}</div><div className="col">{settings(false)}<SetupPreview vm={vm} /></div></div></>;
 const phone=library?<QuestionLibraryView vm={vm} mobile onClose={()=>setLibrary(false)} onAdd={addLibrary} />:<><H4Title eventId={eventId} head={vm.head} title={SX.title} /><SetupBand vm={vm} mobile status={status} />{!vm.published&&templates(true)}{description(true)}{questions(true)}{vm.published&&<SetupNotices vm={vm} mobile onEdit={legacy} />}{settings(true)}<SetupPreview vm={vm} mobile /></>;
 const bar=!library?<div className="mw-actbar"><div className="bts">{!vm.published&&<span className="btnS" {...go(save,live.busy||vm.loading)}>{t(SX.save)}</span>}<span className="btnP" {...go(onPublish,live.busy||vm.loading||live.saveState==="invalid"||live.saveState==="conflict"||live.ended||vm.published&&vm.changes===0&&live.saveState==="saved")}>{t(vm.published?SX.publishChanges:SX.publish)}</span></div></div>:null;
 const close=()=>{setEdit(null);setCapacity(null);setConfirm(false);};
 const commitQuestion=()=>{if(!edit)return;const clean={...edit,summary:undefined};change({questions:vm.questions.some(q=>q.id===edit.id)?vm.questions.map(q=>q.id===edit.id?clean:q):[...vm.questions,clean].slice(0,5)});setEdit(null);};
 const editor=edit?<><div className="fld"><label>{t(SX.questions)}</label><NsInput label={t(SX.questions)} value={edit.prompt} onChange={prompt=>setEdit({...edit,prompt})} maxLength={120} /></div><div className="seg3">{(["single","multiple","free"] as const).map(kind=><span key={kind} className={edit.kind===kind?"on":""} {...go(()=>setEdit({...switchKind(edit,kind),options:[...switchKind(edit,kind).options]}))}>{t(SX[kind])}</span>)}</div>{edit.kind!=="free"&&edit.options.map((option,i)=><NsInput key={i} label={`${i+1}`} value={option} onChange={value=>setEdit({...edit,options:edit.options.map((v,j)=>i===j?value:v)})} maxLength={60} />)}{edit.kind!=="free"&&<span className="btn3" {...go(()=>setEdit({...edit,options:[...edit.options,""]}),edit.options.length>=12)}><I n="plus" /></span>}<span className={`opt cb${edit.required?" on":""}`} {...go(()=>setEdit({...edit,required:!edit.required}))}><i>{edit.required&&<I n="check" />}</i>{t(SX.required)}</span></>:capacity!=null?<NsInput label={t(SX.capacity)} type="number" value={capacity} onChange={setCapacity} />:confirm?<p>{t(SX.confirmBody)}</p>:null;
 const editorFoot=<><span className="sp" /><span className="btn3" {...go(close)}>{t(SX.cancel)}</span>{edit&&<span className="btn3" {...go(()=>{change({questions:vm.questions.filter(q=>q.id!==edit.id)});setEdit(null);})}><I n="trash" /></span>}<span className="btn3 p" {...go(()=>{if(edit)commitQuestion();else if(capacity!=null){const n=Number(capacity);if(capacity===""||Number.isInteger(n)&&n>0&&n<=10000){change({capacity:capacity===""?null:n});setCapacity(null);}}else publish();})}>{t(confirm?SX.publishChanges:SX.save)}</span></>;
 const editorTitle=t(edit?SX.questions:capacity!=null?SX.capacity:SX.confirmPublish);
 const editorOverlay=editor?mobile?<NsSheet title={editorTitle} onClose={close} btns={editorFoot}>{editor}</NsSheet>:<NsModal scope={HOST_SCOPE} title={editorTitle} onClose={close} foot={editorFoot}>{editor}</NsModal>:null;
 return <H4Frame eventId={eventId} head={vm.head} tab="setup" rcol={400} toolbar={toolbar} desktop={desktop} mobile={phone} overlay={!mobile?<>{library&&<QuestionLibraryView vm={vm} mobile={false} onClose={()=>setLibrary(false)} onAdd={addLibrary} />}{editorOverlay}{toast&&<NsToast mobile={false} msg={SX.saved} />}</>:null} bar={<>{bar}{mobile&&editorOverlay}{mobile&&toast&&<NsToast mobile msg={SX.saved} />}</>} />;
}

function pendingSetup():SetupVM {
 return {loading:true,head:{title:"",when:"",cover:null,status:"",tone:"plain",numbers:[]},published:false,changes:0,description:"",descriptionCount:0,questions:[],capacity:null,closes:"",instant:false,applyPath:null,applyLabel:null,previewWhen:"",previewDescription:"",previewQuestions:[],contact:null,agendaCount:0,agendaSummary:null,noticesCount:0,hasNote:false};
}
