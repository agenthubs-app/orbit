"use client";
import { Av } from "../../ns-avatar";
import { I,useNsText } from "../../ns-ui";
import { go } from "../../overlays/ns-overlay";
import { css,H4Band,H4Card } from "./H4Frame";
import { KX } from "./checkin-copy";
import type { CheckinVM,CheckinRowVM } from "./checkin-vm";

export function CheckinBand({vm,mobile=false}:{vm:CheckinVM;mobile?:boolean}) {
 const t=useNsText(),per=mobile&&vm.total>40?Math.ceil(vm.total/40):1,total=Math.ceil(vm.total/per),checked=Math.round((vm.checked-vm.pending)/per),pending=Math.round(vm.pending/per);
 const label=!vm.online?KX.offTitle:KX.title,why=vm.before?KX.beforeWhy:!vm.online?KX.offWhy:{t:KX.dayWhy,p:{n:vm.devices}};
 const say=vm.before?t(KX.beforeSay):<>{t(KX.notArrivedSay)}<b>{t(KX.people,{n:Math.max(0,vm.total-vm.checked)})}</b>{t(KX.sayTail)}</>;
 return <H4Band mobile={mobile} label={label} say={say} why={why}><div className={mobile?"mw-seats":`hs3-seats${vm.total<60?` hs5-c${Math.ceil(vm.total/2)}`:""}`} style={mobile?css({"--c":Math.min(20,Math.ceil(total/2))}):undefined}>{Array.from({length:total},(_,i)=><u key={i} className={i<checked?"a":i<checked+pending?"p":""} />)}</div><div className={mobile?"mw-lg sq":"hs3-lg2"}><span style={css({"--c":"var(--acc)"})}>{t(KX.checked)}</span>{vm.pending>0&&<span style={css({"--c":"var(--acc-2)"})}>{t(KX.pending)}</span>}<span className="e">{t(KX.notArrived)}</span>{!mobile&&<span className="sp" />}{mobile&&per>1&&<><i className="sp" /><small>{t(KX.perCell,{n:per})}</small></>}</div></H4Band>;
}
export function CheckinOffline({mobile=false,onRetry}:{mobile?:boolean;onRetry:()=>void}) {
 const t=useNsText();return <div className="bnr bad" style={mobile?undefined:{marginBottom:12}}><I n="refresh" /><span>{t(KX.network)}<span className="sub">{t(KX.local)}</span></span>{!mobile&&<span className="sp" />}<span className="btn3 xs" {...go(onRetry)}>{t(KX.retry)}</span></div>;
}
export function CheckinRow({row,mobile=false,busy,onAction}:{row:CheckinRowVM;mobile?:boolean;busy?:boolean;onAction:(r:CheckinRowVM)=>void}) {
 const t=useNsText(),button=row.action?<span className={`btn3 xs${row.action==="arrive"&&!row.newcomer?" p":""}`} {...go(()=>onAction(row),busy||row.action==="undo"&&!row.undoable)}>{t(row.action==="arrive"?KX.arrive:row.action==="retry"?KX.resend:row.action==="move"?KX.move:KX.undo)}</span>:null;
 const status=row.state==="pending"?<span className="ptag todo">{t(row.status)}</span>:t(row.status);
 return mobile?<div className="mw-row"><Av cls="avM m" t={row.initial} /><div className="m"><b>{row.name} <span className="co">{row.company}</span></b><div className="s">{row.state==="pending"?<>{status}<span>{t(row.sub)}</span></>:<span>{status} · {t(row.sub)}</span>}</div></div>{button}</div>:<div className="crow"><div className="nm"><Av cls="avM" t={row.initial} /><div style={{minWidth:0}}><b>{row.name}</b><span>{t(row.sub)}</span></div></div><div className="hs2-t2 mut">{row.company}</div><div className={`hs2-t2${row.state==="waiting"?" mut":""}`}>{status}</div><span className="act">{button}</span></div>;
}
export function CheckinPager({total}:{total:number}) {
 const t=useNsText();return <div className="pager"><span className="pcnt"><b className="num">1–20</b> / {total} {t(KX.unit)}</span><span className="ppg">{t(KX.show)} <span className="sel">{t(KX.perPage)} <I n="down" /></span></span><span className="sp" /><span className="pg"><span className="nav"><I n="left" /></span><span className="on">1</span><span>2</span><span>3</span><span className="nav"><I n="right" /></span></span></div>;
}
export function CheckinSide({vm,mobile=false,onQr}:{vm:CheckinVM;mobile?:boolean;onQr:()=>void}) {
 const t=useNsText();return <><H4Card mobile={mobile} title={KX.onsite} right={<span className="btn3 xs" {...go(onQr,!vm.applyPath)}>{t(KX.showQr)}</span>}><p className={mobile?"mw-p s":"hs2-t2 mut"} style={mobile?undefined:{WebkitLineClamp:3}}>{t(KX.onsiteBody)}</p></H4Card><H4Card mobile={mobile} title={KX.recent} cls={mobile?"mw-list":""} right={vm.before?undefined:<span>{vm.updated?t(KX.updated,{at:vm.updated}):""}</span>}>{vm.before?mobile?<div className="mw-empty"><span className="mw-ic"><I n="clock" /></span><b>{t(KX.first)}</b><span>{t(KX.firstBody)}</span></div>:<div className="hs2-emp h160"><div className="none2"><I n="clock" /><b>{t(KX.first)}</b><span>{t(KX.firstBody)}</span></div></div>:vm.recent.map(r=>mobile?<div className="mw-row" key={r.id}><Av cls="avM m" t={r.initial} /><div className="m"><b>{r.name}</b><div className="s"><span>{t(r.detail)}</span></div></div><span className="r one"><span>{r.at}</span></span></div>:<div className="hs2-todo" key={r.id}><Av cls="avM m" t={r.initial} /><div className="m"><b>{r.name}</b><span>{t(r.detail)}</span></div><em>{r.at}</em></div>)}</H4Card></>;
}
