"use client";

import { useRouter } from "next/navigation";
import { useState, type CSSProperties, type ReactNode } from "react";
import { NS_LOGO_GLYPH } from "../../kit/avatars.generated";
import { Av } from "../../ns-avatar";
import { I, NsRoot, useNsText, type NsMsg } from "../../ns-ui";
import { go, NsInput, NsModal, useMobile } from "../../overlays/ns-overlay";
import { NsSettingsPage } from "../NsSettingsFrame";
import { SettingsCard } from "../settings-parts";
import { ST, ST_G1B as C } from "../settings-copy";
import type { NsAccountActions, NsAccountFixture, NsAccountVariant } from "./account-vm";

/** Design DOM shared by fixture and live adapters. Actions are supplied only by the live adapter. */
export function NsAccountFixtureScreen({ vm, variant, actions }: { vm: NsAccountFixture; variant: NsAccountVariant; actions?: NsAccountActions }) {
  const t = useNsText();
  const router = useRouter();
  const mobile = useMobile();
  const [password, setPassword] = useState(actions ? "" : "••••••••••");
  const [confirmed, setConfirmed] = useState(!actions);
  const account = () => router.push("/app/settings/account");
  const leave = () => router.push("/app/settings/account/delete");
  const verify = () => actions ? actions.next() : router.push("/app/settings/account/delete?nsfx=verify");
  const close = () => actions ? actions.close() : leave();
  const exportPage = () => router.push("/app/settings/exports");
  const button = (label: NsMsg, cls: string, fn: () => void, icon?: string, disabled = false) => actions ? <button type="button" className={`${cls}${disabled ? " off" : ""}`} disabled={actions.busy || disabled} onClick={fn}>{icon ? <I n={icon} /> : null}{t(label)}</button> : <span className={cls} {...go(fn)}>{icon ? <I n={icon} /> : null}{t(label)}</span>;
  const foot = (children: ReactNode) => <div className="st2-foot">{children}</div>;
  const bar = (children: ReactNode, note?: ReactNode) => <div className="mw-actbar">{note ? <div className="nt">{note}</div> : null}<div className="bts">{children}</div></div>;
  const card = (label: NsMsg | undefined, children: ReactNode, right?: ReactNode) => <SettingsCard title={label} right={right}>{children}</SettingsCard>;
  const section = (label: NsMsg, hint: NsMsg, children: ReactNode) => <div className="st3-sec"><div className="st3-sh"><b>{t(label)}</b><span>{t(hint)}</span></div>{children}</div>;
  const row = (label: NsMsg, value: ReactNode, right?: ReactNode) => <div className="st3-r st4-w"><span className="l">{t(label)}</span><div className="v">{value}</div><span className="st3-src">{right}</span></div>;
  const timeline = (m: boolean, overview = false) => {
    const labels = overview ? [C.apply,C.undoPeriod,C.deleteAll] : [C.apply,C.undo,C.purge];
    const dates = overview ? [t(C.logoutNow),t(C.days30),t(C.deleteKinds)] : [vm.requested,"",vm.purgeOn];
    return <div className={m ? "mw-tl h" : "st4-tl"} style={{ ...(m ? {} : {"--n":3}), gridTemplateColumns: m ? "1fr 1.3fr 1fr" : "1fr 2fr 1fr" } as CSSProperties}>{labels.map((label,i) => <div key={i} className={m ? "" : ["pa","pb","pc"][i]} style={m ? {"--c":i===0 ? "var(--acc)" : i===1 ? "var(--acc-2)" : "var(--ink)", ...(i<2 ? {"--l":"var(--acc-2)"} : {})} as CSSProperties : undefined}><i /><span>{t(label)}</span><time>{dates[i]}</time></div>)}</div>;
  };
  const desktopAccount = <>{card(undefined,<>{section(C.loginInfo,C.loginHint,<>{row(C.emailAddress,vm.me.email,<><I n="lock" />{t(C.locked)}</>)}{row(C.loginMethod,t(vm.loginMethod ?? C.passwordLogin))}</>)}{section(C.data,C.dataHint,row(C.export,t(C.exportFormats),button(C.exportGo,"btn3 xs",exportPage,"share")))}</>)}{card(C.deleteTitle,<>{timeline(false,true)}{foot(<><span className="sp" />{button(C.deleteGo,"btn3 st2-dng",leave)}</>)}</>)}</>;
  const mobileAccount = <>{card(C.loginInfo,<><div className="mw-kv st"><span className="l">{t(C.emailAddress)}</span><span className="mw-src"><I n="lock" />{t(C.locked)}</span><div className="v">{vm.me.email}</div></div><div className="mw-kv st"><span className="l">{t(C.loginMethod)}</span><span /><div className="v">{t(vm.loginMethod ?? C.passwordLogin)}</div></div></>)}{card(C.data,<><p className="mw-p s">{t(C.dataHint)}</p><div className="mw-kv st"><span className="l">{t(C.export)}</span>{button(C.exportGo,"btn3 xs",exportPage,"share")}<div className="v">{t(C.exportFormats)}</div></div></>)}{card(C.deleteTitle,<>{timeline(true,true)}<div className="mw-btns">{button(C.deleteGo,"btn3",leave)}</div></>)}</>;
  const step = (n: number, m: boolean) => m ? <div className="mw-stp" style={{"--n":2} as CSSProperties}><div className="t"><b>{t(n===1 ? C.deleteList : C.verify)}</b><span className="sp" /><em>{n} / 2</em></div><div className="trk"><i className={n===1 ? "cur" : "done"} /><i className={n===2 ? "cur" : ""} /></div><div className="lbs"><span className={n===1 ? "cur" : "done"}>{t(C.deleteList)}</span><span className={n===2 ? "cur" : ""}>{t(C.verify)}</span></div></div> : <div className="stp"><div className={`st ${n===1 ? "cur" : "done"}`}><i>{n===1 ? "1" : <I n="check" />}</i>{t(C.deleteList)}</div><span className="ln" /><div className={`st ${n===2 ? "cur" : ""}`}><i>2</i>{t(C.verify)}</div></div>;
  const desktopLeave = <>{step(1,false)}<div className="st2-cols"><div className="st2-col">{card(C.deleteList,<>{vm.rows.map((r,i)=><div className="st2-del" key={i}><div className="t"><b>{t(r.label)}</b><span>{t(r.sub)}</span></div><span className="mk2 del"><I n="x" />{t(C.deleteTag)}</span></div>)}{foot(<><span className="nt">{t(C.exportFirstNote)}</span><span className="sp" />{button(C.stop,"btnS",account)}{button(C.next,"btnP",verify,undefined,actions?.blocked)}</>)}</>)}</div><div className="st2-col">{card(C.undo30,timeline(false))}{card(C.exportFirst,<p className="st2-s12">{t(C.exportAll)}</p>,button(C.exportPage,"btn3 xs",exportPage,"share"))}{card(C.loginLinks,<p className="st2-s12">{t(C.loginLinksHint)}</p>)}</div></div></>;
  const mobileLeave = <>{step(1,true)}{card(C.deleteList,vm.rows.map((r,i)=><div className="mw-sw" key={i}><div className="m"><b>{t(r.label)}</b><span>{t(r.sub)}</span></div><span /></div>))}{card(C.undo30,timeline(true))}{card(C.exportFirst,<p className="mw-p s">{t(C.exportAll)}</p>,button(C.exportPageMobile,"btn3 xs",exportPage,"share"))}{card(C.loginLinks,<p className="mw-p s">{t(C.loginLinksHint)}</p>)}</>;
  const isVerify = ["verify","password","host"].includes(variant);
  const host = variant === "host" || Boolean(actions?.blocked), pw = variant === "password" || Boolean(actions?.passwordError);
  const object = (m: boolean, event = false) => {
    const lead = event ? <span className={m ? "mw-ic sq" : "lic2"}><I n="brief" /></span> : <Av cls={m ? "avM self m" : "avM self"} t={[...vm.me.name][0]} seed={null} />;
    const title = event ? vm.host.name : vm.me.name, sub = event ? vm.host.sub : vm.organizationRole;
    const status = <span className={m ? `mw-st ${event ? "acc" : "k"}` : `st2-st${event ? " acc" : ""}`}>{event ? t(vm.host.status ?? ST.running) : t(vm.purgeStatus)}</span>;
    return m ? <div className="card mw-list"><div className="mw-row">{lead}<div className="m"><b>{title}</b><div className="s"><span>{t(sub)}</span></div></div><span className="r">{status}</span></div></div> : <div className="st4-obj">{lead}<div className="m"><b>{title}</b><span>{t(sub)}</span></div>{status}</div>;
  };
  const verifyForm = (m: boolean) => <><div className="fld"><label>{t(C.emailAddress)}</label><div className={`inp${m ? " ph" : ""}`}><I n="lock" />{vm.me.email}</div></div>{actions?.method === "google" ? <div className="fld">{button(C.googleVerify,"btn3",actions.google)}{actions.googleReady ? <span>{t(C.googleReady)}</span> : null}</div> : <div className="fld"><label>{t(C.password)}</label><NsInput value={password} onChange={setPassword} label={t(C.password)} type={actions ? "password" : "text"} disabled={actions?.busy} autoFocus={!pw} err={pw} />{pw ? <span className="emsg">{t(C.passwordError)}</span> : null}</div>}<div className={`opt cb${confirmed ? " on" : ""}`} {...go(()=>setConfirmed(v=>!v))}><i>{confirmed ? <I n="check" /> : null}</i>{t(C.understand)}</div></>;
  const hostNotice = (m: boolean) => host ? <><div className={m ? "bnr" : "bnr bad"}><I n="flag" />{m ? <span>{t(C.hostBlocked)}</span> : t(C.hostBlocked)}</div>{object(m,true)}</> : null;
  const request = () => { if (actions) actions.request(password,confirmed); else if (!host && confirmed && password) router.push("/app/account/pending"); };
  const requestDisabled = Boolean(actions && (host || !confirmed || (actions.method === "credentials" ? !password : !actions.googleReady)));
  const notice = actions ? <>{actions.unsynced ? <p className="st2-s12">{t(C.unsynced)}</p> : null}{actions.problem ? <p role="alert" className="emsg">{t(actions.problem)}</p> : null}</> : null;
  const verifyDesktop = isVerify && !mobile ? <NsModal scope="ns-x-settings" bodyCls="st2-form" title={t(C.verify)} sub={t(C.verifySub)} onClose={close} foot={<><span className="sp" />{button(C.cancel,"btn3",close)}{button(C.requestDelete,"btn3 p",request,undefined,requestDisabled)}</>}>{step(2,false)}{object(false)}{hostNotice(false)}{verifyForm(false)}{notice}</NsModal> : undefined;
  const verifyMobile = <>{step(2,true)}{object(true)}{hostNotice(true)}{card(undefined,<div className="mw-form">{verifyForm(true)}{notice}</div>)}</>;
  if (variant === "pending" || variant === "deleted") {
    const pending = variant === "pending";
    const resultActions = (m: boolean) => pending ? <>{button(C.logout,"btnS",()=>actions ? actions.logout() : router.push("/app/account/login"))}{button(C.undoDelete,"btnP",()=>actions ? actions.cancel() : account(),undefined,actions ? !actions.canCancel : false)}</> : button(C.start,"btnP",()=>router.push("/app"));
    const heading = (m: boolean) => m ? <div className={`mw-done${pending ? " mut" : ""}`}><i><I n={pending ? "clock" : "check"} /></i><b>{t(pending ? C.pending : C.deleted)}</b><span>{pending ? t(C.pendingHint) : <>{t(C.thanks)}<br />{t(C.deletedHint)}</>}</span></div> : <div className="hdc"><span className="ic"><I n={pending ? "clock" : "check"} /></span><h2>{t(pending ? C.pending : C.deleted)}</h2><p>{pending ? t(C.pendingHint) : <>{t(C.thanks)}<br />{t(C.deletedHint)}</>}</p></div>;
    const brand = (m: boolean) => <div className={m ? "mw-brand" : "st2-brand"}><span className="lg g" dangerouslySetInnerHTML={{__html:NS_LOGO_GLYPH}} />Orbit</div>;
    return <NsRoot rootClass="ns-x-settings ns-x-mwg" frameClass="st2-solo" desktop={<section className="main3">{brand(false)}<div className="st2-ctr">{heading(false)}{pending ? <>{card(C.untilDelete,<><div className="st2-big"><b className="num">{vm.daysLeft}</b><span>{t(C.day)}</span></div><span className="st2-bar"><i style={{width:`${vm.progressPercent ?? 3}%`}} /></span><div className="st2-dates"><span>{t(vm.requestedStatus)}</span><span>{t(vm.deletedStatus)}</span></div></>)}<p className="st2-s12">{t(C.reconnect)}</p></> : null}{notice}{foot(resultActions(false))}</div></section>} mobile={<><div className="mw-v">{brand(true)}{heading(true)}{pending ? <>{card(C.untilDelete,<div className="mw-stack s"><div className="mw-big"><b>{vm.daysLeft}</b><span>{t(C.day)}</span></div><span className="mw-pb w" style={{"--p":`${vm.progressPercent ?? 3}%`} as CSSProperties}><i /></span><div className="mw-line"><span>{t(vm.requestedStatus)}</span><span className="sp" /><span>{t(vm.deletedStatus)}</span></div></div>)}<p className="mw-p s">{t(C.reconnect)}</p></> : null}{notice}</div>{bar(resultActions(true))}</>} />;
  }
  const isAccount = variant === "account";
  return <NsSettingsPage on="account" title={isAccount ? C.account : C.leave} desc={isAccount ? C.accountSub : C.leaveSub} me={vm.me} body={<>{isAccount ? desktopAccount : desktopLeave}{!isVerify ? notice : null}</>} mobile={<>{isAccount ? mobileAccount : isVerify ? verifyMobile : mobileLeave}{!isVerify ? notice : null}</>} over={verifyDesktop} back={isAccount ? undefined : {label:C.account,href:"/app/settings/account"}} mobileBack={isAccount ? undefined : {label:isVerify ? C.leave : C.account,href:isVerify ? "/app/settings/account/delete" : "/app/settings/account"}} mobileTitle={isVerify ? C.verify : undefined} mobileDesc={isVerify ? C.verifySub : undefined} bar={isAccount ? undefined : isVerify ? bar(<>{button(C.cancel,"btnS",close)}{button(C.requestDelete,`btnP${host ? " off" : ""}`,request,undefined,requestDisabled)}</>) : bar(<>{button(C.stop,"btnS",account)}{button(C.next,"btnP",verify,undefined,actions?.blocked)}</>,t(C.exportFirstNote))} />;
}
