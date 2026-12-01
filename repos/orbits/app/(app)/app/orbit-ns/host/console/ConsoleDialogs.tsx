"use client";
import { useState } from "react";
import { Av } from "../../ns-avatar";
import { I, useNsText } from "../../ns-ui";
import { go, NsModal, NsSheet, NsTextArea } from "../../overlays/ns-overlay";
import { HOST_SCOPE } from "../host-parts";
import { HX } from "./console-copy";
import type { HostConsoleVM, HostDialog } from "./console-vm";

/** Date-change dialog accepts a pending edit callback; the form owner supplies it when that batch migrates. */
export function ConsoleDialog({ vm, kind, mobile, busy, onClose, onConfirm }: {vm:HostConsoleVM;kind:Exclude<HostDialog,null>;mobile:boolean;busy:boolean;onClose:()=>void;onConfirm:(note:string,notify:boolean)=>void}) {
 const t=useNsText(), [note,setNote]=useState("");
 const notice=kind==="notice", change=kind==="change";
 const n=notice?vm.notice?.recipients??0:Number(vm.head.numbers[0]?.value)||0;
 const title=t(notice?HX.noticeTitle:change?HX.changeTitle:HX.cancelTitle,{n});
 const sub=t(notice?HX.noticeDesc:change?HX.changeSub:HX.cancelSub,{n});
 const cover=mobile?vm.head.coverM??vm.head.cover:vm.head.cover;
 const object=<div className={mobile?"mw-obj":"hs4-obj"}>{notice?<span className={mobile?"mw-avs":"hs3-stk"}>{vm.notice?.initials.slice(0,mobile?3:7).map(initial=><Av key={initial} cls="avM" t={initial} />)}</span>:<span className={mobile?"mw-th":"hs2-thumb"} style={cover?{backgroundImage:`url('${cover}')`}:undefined} /> }<div className="m"><b>{notice?vm.notice?.names:vm.head.title}</b><span>{notice?t(HX.recipients,{title:vm.head.title}):t(change?vm.change?.when??vm.head.when:vm.head.when)}</span></div></div>;
 const attachment=<div className="att"><div className="ah"><I n="bell" /><b>{vm.notice?.title||t(HX.noticeHeading)}</b>{mobile&&<span className="sp" />}<span className="n">{vm.notice?.organizer} · {t(HX.now)}</span></div>{mobile?<div className="ab">{vm.notice?.body||t(HX.noticeBody,{title:vm.head.title})}</div>:<div className="ab drf2"><p>{vm.notice?.body||t(HX.noticeBody,{title:vm.head.title})}</p></div>}</div>;
 const cancel=<><div className={mobile?"mw-ul":"hs2-ul"}>{([["layers",HX.cancelGroups],["wallet",HX.refund],["users",{t:HX.tellCohosts,p:{n:vm.cohosts}}],["lock",HX.invalidate]] as const).map(([icon,msg],i)=><span key={i}><I n={icon} />{mobile?<span>{t(msg)}</span>:t(msg)}</span>)}</div><div className="fld"><label>{t(HX.hostNote)}</label><NsTextArea value={note} onChange={setNote} label={t(HX.hostNote)} placeholder={t(HX.hostNotePlaceholder)} cls={!note?"ph":""} maxLength={140} disabled={busy} /><span className="hint">{t(HX.noteHint,{n:note.length})}</span></div></>;
 const changes=<div>{([[HX.start,vm.change?.beforeStart,vm.change?.afterStart],[HX.end,vm.change?.beforeEnd,vm.change?.afterEnd]] as const).map(([label,before,after],i)=>mobile?<div className="mw-kv st" key={i}><span className="l">{t(label)}</span><span className="mk2 chg"><I n="pen" />{t(HX.change)}</span><div className="v"><s>{before}</s> <I n="right" /><b>{after}</b></div></div>:<div className="hs2-chg" key={i}><span className="l">{t(label)}</span><s className="num">{before}</s><I n="right" /><b className="num">{after}</b><span className="sp" /><span className="mk2 chg"><I n="pen" />{t(HX.change)}</span></div>)}</div>;
 const disabled=busy||(!change&&!notice&&(note.length>140||/(https?:\/\/|www\.)/i.test(note)))||(notice&&(!vm.notice||vm.notice.remainingSends<=0));
 const buttons=<><span className={mobile?"btnS":"btn3"} {...go(change?()=>onConfirm("",false):onClose,busy)}>{t(change?HX.saveQuiet:notice?HX.cancel:HX.stop)}</span><span className={mobile?"btnP":`btn3 p${!change&&!notice?" dng":""}`} {...go(()=>onConfirm(note,true),disabled)}>{t(change?HX.saveNotify:notice?HX.send:HX.cancelConfirm,{n})}</span></>;
 const body=<>{object}{notice?attachment:change?changes:cancel}</>;
 if(mobile)return <NsSheet title={title} onClose={onClose} busy={busy}><p className="mw-p s">{sub}</p>{body}{notice&&<div className="mw-note"><I n="bell" /><span>{t(HX.noticeDelivery)}</span></div>}<div className="ft">{buttons}</div></NsSheet>;
 return <NsModal size={notice?"":"s"} title={title} sub={sub} scope={HOST_SCOPE} onClose={onClose} busy={busy} foot={<>{notice&&<span className="nt"><I n="bell" />{t(HX.noticeDelivery)}</span>}<span className="sp" />{buttons}</>}>{body}</NsModal>;
}
