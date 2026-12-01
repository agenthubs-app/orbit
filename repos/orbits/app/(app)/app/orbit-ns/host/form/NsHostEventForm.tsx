"use client";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useOrbitLanguage } from "../../../orbit-language-context";
import type { EventDraft } from "../../../orbit-2026/host/HostEventForm";
import { NsShell } from "../../NsShell";
import { I, useNsText, type NsTextFn } from "../../ns-ui";
import { go, NsModal, NsSheet, NsTextArea, NsToast, useMobile } from "../../overlays/ns-overlay";
import { NsInputOverlay } from "../../tasks/task-frame";
import { FX, FD, FORM_WEEKDAYS } from "./form-copy";
import { useHostForm } from "./form-live";
import type { FormVM } from "./form-vm";
// Load this page's extensions after its base kit imports.
import "../../kit/ns-ext-host.css";
import "../../kit/ns-mobile-ext-mwh.css";

const SCOPE = "ns-x-host ns-x-mwh";
const RCOL = { "--rcol": "400px" } as CSSProperties;
type FormActions = ReturnType<typeof useHostForm>;
const shortDate = (date: string, t: NsTextFn) => { const d = new Date(`${date}T12:00:00Z`); return Number.isFinite(d.getTime()) ? t(FD.date,{y:d.getUTCFullYear(),m:d.getUTCMonth()+1,d:d.getUTCDate(),w:t(FORM_WEEKDAYS[d.getUTCDay()])}) : date; };

function CardM({ title, sub, cls = "", children }: { title: string; sub?: string; cls?: string; children: ReactNode }) {
 return <><div className="mw-sec"><b>{title}</b><span className="sp" /></div><div className={`card${sub ? " mw-stack" : ""}${cls ? ` ${cls}` : ""}`}>{sub ? <><p className="mw-p s">{sub}</p><div>{children}</div></> : children}</div></>;
}
function Section({ mobile, title, sub, children }: { mobile: boolean; title: string; sub?: string; children: ReactNode }) {
 return mobile ? <CardM title={title} sub={sub}><div className="mw-form">{children}</div></CardM> : <div className="hs4-sec"><div className="hs4-sh"><b>{title}</b>{sub && <span>{sub}</span>}</div>{children}</div>;
}
function Field({ label, tag, hint, error, children }: { label: ReactNode; tag?: boolean; hint?: ReactNode; error?: string; children: ReactNode }) {
 const t = useNsText();
 return <div className="fld"><label>{label}{tag && <span className="ptag goal">{t(FX.readTag)}</span>}</label>{children}{hint !== undefined && <span className="hint">{hint}</span>}{error && <span className="emsg">{error}</span>}</div>;
}
function CapacityInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
 const t=useNsText();const box=useRef<HTMLDivElement>(null);const text=useRef<HTMLSpanElement>(null);
 useLayoutEffect(()=>{if(box.current&&text.current)box.current.style.setProperty("--ns-srch-x",`${text.current.offsetLeft}px`);});
 return <div ref={box} className={`inp${value?" num":" ph"} ns-srch`}><span ref={text} style={value?{color:"var(--ink)"}:undefined}>{value?t(FX.capUnit,{n:value}):t(FX.capNone)}</span><input className="ns-srch-in" type="text" inputMode="numeric" aria-label={t(FX.capacity)} value={value} onChange={e=>onChange(e.target.value.replace(/[^0-9]/gu,""))} /></div>;
}
function CoverThumb({ vm, a, mobile }: { vm: FormVM; a: FormActions; mobile: boolean }) {
 const drag=useRef<{y:number;focus:number}|null>(null);
 return <span className={mobile?"mw-th":"hs2-thumb"} style={{backgroundImage:`url('${vm.coverUrl}')`,...(vm.coverFocus===undefined?{}:{backgroundPosition:`50% ${vm.coverFocus*100}%`})}}
  onPointerDown={e=>{if(vm.coverFocus===undefined||a.busy)return;drag.current={y:e.clientY,focus:vm.coverFocus};e.currentTarget.setPointerCapture(e.pointerId);}}
  onPointerMove={e=>{if(drag.current)a.cropCover(drag.current.focus,e.clientY-drag.current.y,e.currentTarget.getBoundingClientRect());}}
  onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}} />;
}
function AgendaRows({ mobile, children }: { mobile: boolean; children: ReactNode }) { return mobile ? <div className="mw-stack s">{children}</div> : <>{children}</>; }
function FormFields({ vm, a, mobile }: { vm: FormVM; a: FormActions; mobile: boolean }) {
 const t = useNsText();
 const [feeOpen, setFeeOpen] = useState(false);
 const picker = useRef<HTMLInputElement>(null);
 const d = vm.draft;
 const set = <K extends keyof EventDraft>(key: K, value: EventDraft[K]) => a.setDraft({ ...d, [key]: value });
 const read = (key: keyof EventDraft | "cover") => vm.read?.fields.includes(key);
 const required = (label: string) => <>{label}<span className="req">*</span></>;
 const text = (key: keyof EventDraft, placeholder: string, cls = "", icon?: string, shown?: string) => <NsInputOverlay as="div" cls={`inp${cls ? ` ${cls}` : ""}${!d[key] ? " ph" : ""}`} value={String(d[key] ?? "")} placeholder={placeholder} onChange={value => set(key, value as never)} lead={icon ? <I n={icon} /> : undefined} textCls="ns-inp-tx">{shown ? <span className="ns-sr">{shown}</span> : null}</NsInputOverlay>;
 const money = d.feeAmount ? t(FD.yen, { n: Number(d.feeAmount).toLocaleString("ja-JP") }) : "";
 const fee = d.feeKind === "free" ? t(FX.feeFree) : d.feeKind === "external_link" ? t(FX.feeLink) : t(d.feeKind === "pay_at_door" ? FX.feeDoor : FX.feeAmount,{a:money});
 const endMissing = Boolean(vm.read && !d.end);
 const field = (key: keyof EventDraft, label: string, placeholder: string, cls = "", icon?: string) => <Field label={label}>{text(key,placeholder,cls,icon)}</Field>;
 const coverBody = vm.coverUrl ? (mobile ? <div className="mw-line"><CoverThumb vm={vm} a={a} mobile /><span>{t(vm.read ? FX.coverFromPosterM : vm.coverFocus===undefined?FX.coverSaved:FX.coverDrag)}</span><span className="sp" /><span className="btn3 xs" {...go(()=>picker.current?.click(), a.busy)}>{t(FX.change)}</span><span className="btn3 xs" {...go(a.removeCover,a.busy)}>{t(FX.remove)}</span></div> : <div className="hs2-link"><CoverThumb vm={vm} a={a} mobile={false} /><span className="hint" style={{flex:1}}>{t(vm.read ? FX.coverFromPoster : vm.coverFocus===undefined?FX.coverSaved:FX.coverDrag)}</span><span className="btn3 xs" {...go(()=>picker.current?.click(),a.busy)}>{t(FX.change)}</span><span className="btn3 xs" {...go(a.removeCover,a.busy)}>{t(FX.remove)}</span></div>)
 : mobile ? <div className="mw-li do"><span className="mw-ic"><I n="image" /></span><div className="m"><b>{t(FX.coverPickM)}</b><span>{t(FX.coverTypes)}</span></div><span className="btn3 xs" {...go(()=>picker.current?.click(),a.busy)}>{t(FX.coverPickBtn)}</span></div>
 : <div className="drop" {...go(()=>picker.current?.click(),a.busy)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const file=e.dataTransfer.files[0];if(file)void a.setCover(file);}}><I n="image" /><b>{t(FX.coverDrop)}</b><span>{t(FX.coverTypes)}</span></div>;
 const dateLabel = vm.dateLabel ? t(vm.dateLabel) : d.date ? shortDate(d.date,t) : t(FX.datePh);
 const date = <Field label={required(t(FX.date))} tag={read("date")}><div className={`sel ns-srch${d.date ? "" : " ph"}`}><input className="ns-srch-in" type="date" aria-label={t(FX.date)} value={d.date} disabled={a.busy || !vm.canEdit} onChange={e=>set("date",e.target.value)} /><I n="calendar" /><span>{dateLabel}</span><I n="down" /></div></Field>;
 const times = <div className="frow">{field("start",t(FX.start),"19:00","num")}<Field label={t(FX.end)} error={endMissing ? t(FX.endErr) : undefined}>{text("end",t(FX.endPh),`${endMissing ? "err" : ""}${mobile || !endMissing ? " num" : ""}`.trim())}</Field></div>;
 const capacity = <Field label={t(FX.capacity)}><CapacityInput value={d.capacity} onChange={v=>set("capacity",v)} /></Field>;
 const feeField = <Field label={t(FX.fee)} tag={read("feeKind")}><div className="sel ns-sel"><select aria-label={t(FX.fee)} value={d.feeKind} disabled={a.busy || !vm.canEdit} onChange={e=>{set("feeKind",e.target.value as EventDraft["feeKind"]);setFeeOpen(e.target.value!=="free");}}>{(["free","amount","pay_at_door","external_link"] as const).map(k=><option key={k} value={k}>{t(k==="free"?FX.feeFree:k==="amount"?FX.feeAmountKind:k==="pay_at_door"?FX.feeDoorKind:FX.feeLink)}</option>)}</select><span>{fee}</span><I n="down" /></div>{feeOpen && <>{field("feeAmount",t(FX.feeAmountLabel),"")}{d.feeKind==="external_link"&&field("feeUrl",t(FX.feeUrlLabel),"https://")}</>}</Field>;
 const profile = vm.profiles.find(p=>p.id===d.organizerProfileId);
 const body = <>
  <Section mobile={mobile} title={t(FX.secCover)} sub={t(FX.secCoverSub)}><Field label={mobile ? <>{t(FX.coverLabelM)}<em>{t(FX.coverOptM)}</em></> : t(FX.coverLabel)} tag={read("cover")}>{coverBody}</Field><Field label={required(t(FX.name))} tag={read("title")}>{text("title",t(FX.namePh))}</Field></Section>
  <Section mobile={mobile} title={t(FX.secWhen)} sub={t(FX.secWhenSub)}>{mobile ? <>{date}{times}</> : <div className="frow">{date}{times}</div>}<Field label={required(t(FX.venue))} tag={read("venueName")}>{text("venueName",t(FX.venuePh),"","pin")}{!mobile&&<span className={`opt cb${d.online?" on":""}`} {...go(()=>set("online",!d.online),a.busy)} role="checkbox" aria-checked={d.online}><i />{t(FX.online)}</span>}</Field>{mobile&&<span className={`opt cb${d.online?" on":""}`} {...go(()=>set("online",!d.online),a.busy)} role="checkbox" aria-checked={d.online}><i />{t(FX.online)}</span>}</Section>
  <Section mobile={mobile} title={t(FX.secFee)} sub={mobile ? undefined : t(FX.secFeeSub)}>{mobile ? <>{capacity}{feeField}</> : <div className="frow">{capacity}{feeField}</div>}</Section>
  <Section mobile={mobile} title={t(FX.secOrg)} sub={t(FX.secOrgSub,{url:`orbit.app/o/${profile?.slug ?? ""}`})}><Field label={required(t(FX.orgLabel))}><div className="sel ns-sel"><select aria-label={t(FX.orgLabel)} value={d.organizerProfileId} disabled={a.busy || !vm.canEdit} onChange={e=>set("organizerProfileId",e.target.value)}>{vm.profiles.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}{!vm.profiles.length&&<option value="">{t(FX.orgNone)}</option>}</select><I n="building" /><span>{profile?.name ?? t(FX.orgNone)}</span><I n="down" /></div></Field></Section>
  <Section mobile={mobile} title={t(FX.secDesc)} sub={t(FX.secDescSub)}><Field label={t(FX.desc)} tag={read("description")} hint={t(FX.count,{n:vm.descriptionCount ?? [...d.description].length,max:2000})}><NsTextArea value={d.description} label={t(FX.desc)} onChange={v=>set("description",v)} maxLength={2000} disabled={a.busy || !vm.canEdit} placeholder={t(FX.descPh)} cls={`${mobile ? "" : "hs2-md"}${!d.description ? " ph" : ""}`.trim()} /></Field></Section>
  {vm.showAgenda&&<Section mobile={mobile} title={t(FX.secAgenda)} sub={mobile ? undefined : t(FX.secAgendaSub)}><Field label={mobile ? <>{t(FX.agendaM)}<em>{t(FX.agendaCountM,{n:d.agenda?.length??0})}</em></> : t(FX.agenda,{n:d.agenda?.length??0})}><AgendaRows mobile={mobile}>{(d.agenda??[]).map((row,i)=><div key={i} className={mobile ? "mwh-agr" : "hs2-ag"}><NsInputOverlay cls={`inp${mobile ? " num" : ""}`} value={row.at} placeholder={t(FX.agendaTime)} onChange={v=>set("agenda",d.agenda!.map((r,k)=>k===i?{...r,at:v}:r))} /><NsInputOverlay cls="inp" value={row.title} placeholder={t(FX.agendaTitle)} onChange={v=>set("agenda",d.agenda!.map((r,k)=>k===i?{...r,title:v}:r))} /><span className={`ib3${mobile?"":" xs"}`} aria-label={t(FX.remove)} {...go(()=>set("agenda",d.agenda!.filter((_,k)=>k!==i)),a.busy)}><I n="x" /></span></div>)}<div><span className="btn3 xs" {...go(()=>{if((d.agenda?.length??0)<40)set("agenda",[...(d.agenda??[]),{at:"",title:"",detail:""}]);},a.busy)}><I n="plus" />{t(FX.agendaAdd)}</span></div></AgendaRows></Field><div className="frow">{field("wechatId",t(mobile ? FX.wechatM : FX.wechat),"")}{field("lineId",t(FX.line),t(FX.optional))}</div></Section>}
 </>;
 return <>{mobile ? body : <div className="card hs4-form"><div className="ch"><b>{t(FX.basics)}</b><span className="sp" /><span>{t(FX.required)}</span></div>{body}</div>}<input className="ns-sr" ref={picker} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" aria-label={t(FX.coverPickM)} onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void a.setCover(file);}} /></>;
}
function ImportStart({ vm, a, mobile }: { vm: FormVM; a: FormActions; mobile: boolean }) {
 const t = useNsText(); const [url,setUrl] = useState(""); const file = useRef<HTMLInputElement>(null);
 const start = () => { if(/^https?:\/\//u.test(url))void a.read(url); };
 const upload = <input ref={file} className="ns-sr" type="file" accept="image/jpeg,image/png,image/heic,image/heif" aria-label={t(FX.posterPick)} onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void a.read("",f);}} />;
 if(vm.read) return <div className="bnr ok"><I n="check" /><span>{t(vm.read.kind==="poster"?FX.readPosterDone:FX.readDone,{s:vm.read.seconds})}<span className="sub">{` · ${vm.read.source}`}{!vm.draft.end&&t(FX.readMissing,{what:t(FX.endTime)})}</span></span>{!mobile&&<><span className="sp" /><span className="btn3 xs" {...go(a.tryOther,a.busy)}>{t(FX.readOther)}</span></>}</div>;
 const input=<div className={mobile?"mw-inb":"hs2-link"}><NsInputOverlay cls={`inp${url?"":" ph"}`} value={url} placeholder={t(FX.urlPh)} onChange={setUrl} lead={<I n="link" />} onEnter={start} /><span className={mobile?"btnP":"btn3 p"} {...go(start,a.busy)}>{t(FX.read)}</span></div>;
 const form=<div className={mobile?"mw-form":"frow"}><Field label={t(FX.urlLabel)} hint={t(FX.urlHint)}>{input}</Field>{mobile ? <div className="mw-li do"><span className="mw-ic"><I n="image" /></span><div className="m"><b>{t(FX.posterM)}</b><span>{t(FX.posterSubM)}</span></div><span className="btn3 xs" {...go(()=>file.current?.click(),a.busy)}>{t(FX.posterPick)}</span></div> : <div className="drop" {...go(()=>file.current?.click(),a.busy)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)void a.read("",f);}}><I n="image" /><b>{t(FX.posterDrop)}</b><span>{t(FX.posterSub)}</span></div>}</div>;
 const templates=<div className={mobile?"mwh-goals":"frow"}>{([["mixer","users",FX.tplMixer,FX.tplMixerSub],["study","book",FX.tplStudy,FX.tplStudySub],["roundtable","grid",FX.tplRound,FX.tplRoundSub],[null,"pen",FX.tplBlank,FX.tplBlankSub]] as const).map(([id,icon,title,sub])=><div className="ocard" key={id??"blank"} {...go(()=>a.template(id),a.busy)}><I n={icon} /><div><b>{t(title)}</b><span>{t(sub)}</span></div></div>)}</div>;
 return <>{mobile ? <><CardM title={t(FX.noticeTitle)} sub={t(FX.noticeSub)}>{form}</CardM><CardM title={t(FX.tplTitle)} sub={t(FX.tplSub)}>{templates}</CardM></> : <><div className="card"><div className="ch"><b>{t(FX.noticeTitle)}</b><span className="sp" /><span>{t(FX.noticeSub)}</span></div>{form}</div><div className="card"><div className="ch"><b>{t(FX.tplTitle)}</b><span className="sp" /><span>{t(FX.tplSub)}</span></div>{templates}</div></>}{upload}</>;
}
function Preview({ vm, mobile }: { vm: FormVM; mobile: boolean }) {
 const t = useNsText(); const d=vm.draft;
 const profile=vm.profiles.find(p=>p.id===d.organizerProfileId);
 const when=vm.previewWhen ? t(vm.previewWhen) : d.date ? `${shortDate(d.date,t)}${d.start ? ` ${d.start}`:""}${d.venueName ? ` · ${d.venueName}`:""}` : t(FX.pvWhen);
 const fee=d.feeKind==="free"?t(FX.feeFree):d.feeKind==="external_link"?t(FX.feeLink):d.feeAmount?t(FX.feePreview,{a:t(FD.yen,{n:Number(d.feeAmount).toLocaleString("ja-JP")})}):t(d.feeKind==="pay_at_door"?FX.feeDoorKind:FX.feeAmountKind);
 const date=d.date.split("-");
 const cover=vm.coverUrl ? <div className="cv" style={{backgroundImage:`url('${vm.coverUrl}')`,...(vm.coverFocus===undefined?{}:{backgroundPosition:`50% ${vm.coverFocus*100}%`})}}>{d.date&&<span className="dtc"><small>{t(FD.month,{m:Number(date[1])})}</small><b>{Number(date[2])}</b></span>}</div> : <div className={mobile?"cv none":"cv hs2-nocv"}><I n="image" /></div>;
 if(mobile)return <><div className="mw-sec"><b>{t(FX.previewM)}</b><span>{t(FX.previewMSub)}</span></div><div className="mw-ev">{cover}<div className="b"><b>{d.title||t(FX.pvTitle)}</b><span>{when}</span><span>{fee}{profile?` · ${profile.name}`:""}</span></div></div></>;
 return <><div className="sect">{t(FX.preview)}</div><div className="card hov ec">{cover}<div className="bd"><b>{d.title||t(FX.pvTitle)}</b><span className="w"><I n="clock" />{when}</span><div className="ft"><span>{fee}</span><span>{profile?.name}</span></div></div></div></>;
}
function Publish({ vm, a, mobile }: { vm: FormVM; a: FormActions; mobile: boolean }) {
 const t=useNsText();const d=vm.draft;const p=vm.profiles.find(p=>p.id===d.organizerProfileId);
 const sub=p&&p.followers!==null?t(FX.pubSub,{org:p.name,n:p.followers}):t(FX.pubSubNoOrg);
 const when=vm.publishWhen?t(vm.publishWhen):`${shortDate(d.date,t)} ${d.start}–${d.end}`;
 const rows=[[FX.pubWhen,when],[FX.pubCap,d.capacity?t(FX.pubCapFirst,{n:d.capacity}):t(FX.pubCapNone)],[FX.pubDeadline,t(FX.pubDeadlineEnd)]] as const;
 const obj=<div className={mobile?"mw-obj":"hs4-obj"}><span className={mobile?"mw-th":"hs2-thumb"} style={vm.coverUrl?{backgroundImage:`url('${vm.coverUrl}')`}:undefined} /><div className="m"><b>{d.title}</b><span>{d.venueName}{d.feeAmount?` · ${t(FX.feePreview,{a:t(FD.yen,{n:Number(d.feeAmount).toLocaleString("ja-JP")})})}`:""}</span></div></div>;
 const list=<div>{rows.map(([l,v],i)=>mobile?<div className="mw-kv st" key={i}><span className="l">{t(l)}</span><span /><div className="v">{i===0?<span className="num">{v}</span>:v}</div></div>:<div className="hs2-chg" key={i}><span className="l">{t(l)}</span><span className={i===0?"num":undefined}>{v}</span></div>)}</div>;
 if(mobile)return <NsSheet title={t(FX.pubTitle)} onClose={a.closePublish} busy={a.busy}><p className="mw-p s">{sub}</p>{obj}{list}<div className="ft"><span className="btnS" {...go(a.closePublish,a.busy)}>{t(FX.cancel)}</span><span className="btnP" {...go(()=>void a.publish(),a.busy)}>{t(FX.publish)}</span></div></NsSheet>;
 return <NsModal size="s" scope={SCOPE} title={t(FX.pubTitle)} sub={sub} onClose={a.closePublish} busy={a.busy} foot={<><span className="sp" /><span className="btn3" {...go(a.closePublish,a.busy)}>{t(FX.cancel)}</span><span className="btn3 p" {...go(()=>void a.publish(),a.busy)}>{t(FX.publish)}</span></>}>{obj}{list}</NsModal>;
}
export function NsHostEventForm({ mode, eventId, fixture }: { mode: "create" | "edit"; eventId?: string; fixture?: FormVM }) {
 const a=useHostForm({mode,eventId,fixture});const t=useNsText();const mobile=useMobile();const router=useRouter();
 const back=<span className="bk" {...go(()=>router.push("/app/events/center"))}><I n="left" />{t(FX.back)}</span>;
 const title=t(mode==="create"?FX.createTitle:FX.editTitle);
 const vm=a.vm;
 const buttons=<><span className="btnS" {...go(()=>void a.save(false),a.busy||!vm?.canEdit)}>{t(FX.saveDraft)}</span><span className="btnP" {...go(()=>void a.save(mode==="create"),a.busy||!vm?.canEdit)}>{t(mode==="create"?FX.toPublish:FX.saveChanges)}</span></>;
 const state=vm?.status??"draft";const tag=<span className={`ptag ${state==="published"?"goal":"plain"}`}>{t(state==="published"?FX.sPublished:state==="cancelled"?FX.sCancelled:state==="archived"?FX.sArchived:FX.sDraft)}</span>;
 const overlay=a.publishOpen&&vm?<Publish vm={mobile?{...vm,coverUrl:vm.coverUrlM??vm.coverUrl}:vm} a={a} mobile={mobile} />:null;
 const toast=a.toast?<NsToast msg={a.toast} mobile={mobile} />:null;
 const feedback=<>{a.failed&&<div className="bnr"><span>{t(a.failed)}</span><span className="btn3 xs" {...go(()=>void a.retry())}>{t(FX.reload)}</span></div>}{a.conflict&&<div className="bnr"><span>{t(FX.conflict)}</span><span className="btn3 xs" {...go(()=>void a.retry())}>{t(FX.reload)}</span></div>}{vm&&!vm.canEdit&&<div className="bnr"><span>{t(FX.readOnly)}</span></div>}</>;
 const change=a.change?<NsModal size="s" scope={SCOPE} title={t(FX.chgTitle)} sub={t(FX.chgSub,{n:a.change.preview.approvedCount,w:a.change.preview.waitlistedCount})} onClose={a.closeChange} busy={a.busy} foot={<><span className="sp" /><span className="btn3" {...go(()=>void a.confirmChange(false),a.busy)}>{t(FX.chgSilent)}</span><span className="btn3 p" {...go(()=>void a.confirmChange(true),a.busy)}>{t(FX.chgNotify)}</span></>}><div className="hs2-chg"><span>{t(FX.chgBefore)}</span><span>{[a.change.preview.beforeStartsAt,a.change.preview.beforeVenue].filter(Boolean).join(" · ")}</span></div><div className="hs2-chg"><span>{t(FX.chgAfter)}</span><span>{[a.change.preview.afterStartsAt,a.change.preview.afterVenue].filter(Boolean).join(" · ")}</span></div></NsModal>:null;
 const main=<><div className="back" {...go(()=>router.push("/app/events/center"))}><I n="left" />{t(FX.back)}</div><div className="hs2-ttl"><h2>{title}</h2>{tag}<span className="sub">{vm?.savedTime?t(FX.tempSaved,{time:vm.savedTime}):""}</span><span className="sp" />{buttons}</div>{feedback}{vm&&<div className="grid"><div className="col">{mode==="create"&&<ImportStart vm={vm} a={a} mobile={false} />}<FormFields vm={vm} a={a} mobile={false} /></div><div className="col"><Preview vm={vm} mobile={false} /></div></div>}</>;
 const phone=<><div className="mw-nav">{back}<span className="sp" /></div><div className="mw-top"><h2>{title}</h2>{tag}</div>{vm?.savedTime&&<div className="mw-sub">{t(FX.tempSaved,{time:vm.savedTime})}</div>}{feedback}{vm&&<>{mode==="create"&&<ImportStart vm={vm} a={a} mobile />}<FormFields vm={{...vm,coverUrl:vm.coverUrlM??vm.coverUrl}} a={a} mobile /><Preview vm={{...vm,coverUrl:vm.coverUrlM??vm.coverUrl}} mobile /></>}</>;
 return <NsShell active="host" rootClass={SCOPE} mainStyle={RCOL} main={main} mobile={phone} mobileBare mobileOverlay={<div className="mw-actbar"><div className="bts">{buttons}</div></div>} layers={{desktop:!mobile?<>{overlay}{change}{toast}</>:null,mobileOverlay:mobile?<>{overlay}{change}{toast}</>:null}} />;
}
