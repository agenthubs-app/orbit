"use client";
import { Av } from "../../ns-avatar";
import { I, useNsText } from "../../ns-ui";
import { go, NsDrawer, NsModal, NsSheet } from "../../overlays/ns-overlay";
import { HOST_SCOPE } from "../host-parts";
import { H3Card, style } from "../matching/MatchingView";
import { MX } from "../matching/matching-copy";
import type { PersonVM } from "./people-vm";

export function PersonDetails({person,mobile,onClose,onCancel}:{person:PersonVM;mobile:boolean;onClose:()=>void;onCancel:()=>void}){
 const t=useNsText();const answers=<>{person.answers.map((a,i)=><div className={mobile?"mw-kv st":"hs2-qa"} key={i}><span className={mobile?"l":undefined}>{t(a.label)}</span>{mobile?<><span /><div className="v">{a.value}</div></>:<b>{a.value}</b>}</div>)}</>;
 const profile=<>{person.profile.map((a,i)=><div className={mobile?(a.missing?"mw-kv":"mw-kv st"):"hs2-kv"} key={i}><span className="l">{t(a.label)}</span>{mobile?<>{!a.missing&&<span />}<div className={`v${a.missing?" b":""}`}>{t(a.value)}</div></>:<span className="v" style={a.missing?{color:"var(--ink)",fontWeight:600}:undefined}>{t(a.value)}</span>}</div>)}</>;
 const results=<>{person.matching&&(mobile?<p className="mw-p s">{t(person.matching)}</p>:<div className="hs2-t2 mut">{t(person.matching)}</div>)}{person.tables.map((tb,i)=><div className={mobile?"mw-kv st":"hs2-qa"} key={i}><span>{t(tb.label)}</span><b>{tb.mates}</b>{tb.why&&<span>{tb.why}</span>}</div>)}{person.recommendations.map((p,i)=><div className={mobile?"mw-kv st":"hs2-qa"} key={i}><b>{p.name}</b>{p.reason&&<span>{p.reason}</span>}</div>)}</>;
 const cancel=<span className={mobile?"btnS":"btn3"} {...go(onCancel,!person.canCancel)}>{t(MX.revoke)}</span>;
 if(!mobile)return <NsDrawer scope={HOST_SCOPE} wide title={person.name} sub={t(person.detail)} headerStart={<Av t={person.initial} cls="avM" />} headerEnd={<span className="ptag goal">{t(person.status)}</span>} onClose={onClose} foot={<><span className="nt"><I n="lock" />{t(MX.privateReason)}</span><span className="sp" />{cancel}</>}><div className="sect">{t(MX.answers)}</div><div>{answers}</div><div className="sect">{t(MX.profileCol)}{person.score!=null?` · ${person.score}%`:""}</div><div>{profile}</div><div className="sect">{t(MX.matchingResults)}</div>{results}</NsDrawer>;
 return <><div className="mw-nav"><span className="bk" {...go(onClose)}><I n="left" />{t(MX.people)}</span><span className="sp" /></div><div className="card mw-hd"><Av t={person.initial} cls="avM" /><div className="id"><div className="t"><h3>{person.name}</h3><span className="ptag goal">{t(person.status)}</span></div><span>{t(person.detail)}</span></div></div><H3Card title={MX.answers} mobile>{answers}</H3Card><H3Card title={MX.profileCol} mobile x right={person.score!=null?<span className="pg"><i style={style({"--p":`${person.score}%`})}><u /></i>{person.score}%</span>:undefined}>{profile}</H3Card><H3Card title={MX.matchingResults} mobile>{results}</H3Card><div className="mw-actbar"><div className="nt"><I n="lock" />{t(MX.privateReason)}</div><div className="bts">{cancel}</div></div></>;
}
export function CancelParticipation({person,mobile,busy,onClose,onConfirm}:{person:PersonVM;mobile:boolean;busy:boolean;onClose:()=>void;onConfirm:()=>void}){
 const t=useNsText();const obj=<div className={mobile?"mw-obj":"hs4-obj"}><Av t={person.initial} cls="avM" /><div className="m"><b>{person.name}</b><span>{t(person.cancelDetail??person.detail)}</span></div></div>;
 const consequences=[["lock",MX.privateReason],["layers",MX.removeMatching],["users",MX.freeSeat]] as const;
 const body=<>{obj}<div className={mobile?"mw-ul":"hs2-ul"}>{consequences.filter((_,i)=>!mobile||i>0).map(([icon,msg])=>mobile?<span key={icon}><I n={icon} /><span>{t(msg)}</span></span>:<span key={icon}><I n={icon} />{t(msg)}</span>)}</div></>;
 const buttons=<><span className={mobile?"btnS":"btn3"} {...go(onClose,busy)}>{t(MX.stop)}</span><span className={mobile?"btnP":"btn3 p"} {...go(onConfirm,busy||!person.canCancel)}>{t(MX.revoke)}</span></>;
 return mobile?<NsSheet title={t(MX.revokeTitle)} onClose={onClose} busy={busy}><p className="mw-p s">{t(MX.revokeSub)}</p>{body}<div className="ft">{buttons}</div></NsSheet>:<NsModal scope={HOST_SCOPE} size="s" title={t(MX.revokeTitle)} sub={t(MX.revokeSub)} onClose={onClose} busy={busy} foot={<><span className="sp" />{buttons}</>}>{body}</NsModal>;
}
