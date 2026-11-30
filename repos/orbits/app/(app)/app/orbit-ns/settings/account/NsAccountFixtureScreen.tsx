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
import type { NsAccountFixture, NsAccountVariant } from "./account-vm";

/** Exact design-fixture pages. Real account-rights routes keep their existing implementation. */
export function NsAccountFixtureScreen({ vm, variant }: { vm: NsAccountFixture; variant: NsAccountVariant }) {
  const t = useNsText();
  const router = useRouter();
  const mobile = useMobile();
  const [password, setPassword] = useState("••••••••••");
  const [confirmed, setConfirmed] = useState(true);
  const account = () => router.push("/app/settings/account");
  const leave = () => router.push("/app/settings/account/delete");
  const verify = () => router.push("/app/settings/account/delete?nsfx=verify");
  const exportPage = () => router.push("/app/settings/exports");
  const button = (label: NsMsg, cls: string, fn: () => void, icon?: string) => <span className={cls} {...go(fn)}>{icon ? <I n={icon} /> : null}{t(label)}</span>;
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
  const desktopAccount = <>{card(undefined,<>{section(C.loginInfo,C.loginHint,<>{row(C.emailAddress,vm.me.email,<><I n="lock" />{t(C.locked)}</>)}{row(C.loginMethod,t(C.passwordLogin))}</>)}{section(C.data,C.dataHint,row(C.export,t(C.exportFormats),button(C.exportGo,"btn3 xs",exportPage,"share")))}</>)}{card(C.deleteTitle,<>{timeline(false,true)}{foot(<><span className="sp" />{button(C.deleteGo,"btn3 st2-dng",leave)}</>)}</>)}</>;
  const mobileAccount = <>{card(C.loginInfo,<><div className="mw-kv st"><span className="l">{t(C.emailAddress)}</span><span className="mw-src"><I n="lock" />{t(C.locked)}</span><div className="v">{vm.me.email}</div></div><div className="mw-kv st"><span className="l">{t(C.loginMethod)}</span><span /><div className="v">{t(C.passwordLogin)}</div></div></>)}{card(C.data,<><p className="mw-p s">{t(C.dataHint)}</p><div className="mw-kv st"><span className="l">{t(C.export)}</span>{button(C.exportGo,"btn3 xs",exportPage,"share")}<div className="v">{t(C.exportFormats)}</div></div></>)}{card(C.deleteTitle,<>{timeline(true,true)}<div className="mw-btns">{button(C.deleteGo,"btn3",leave)}</div></>)}</>;
  const step = (n: number, m: boolean) => m ? <div className="mw-stp" style={{"--n":2} as CSSProperties}><div className="t"><b>{t(n===1 ? C.deleteList : C.verify)}</b><span className="sp" /><em>{n} / 2</em></div><div className="trk"><i className={n===1 ? "cur" : "done"} /><i className={n===2 ? "cur" : ""} /></div><div className="lbs"><span className={n===1 ? "cur" : "done"}>{t(C.deleteList)}</span><span className={n===2 ? "cur" : ""}>{t(C.verify)}</span></div></div> : <div className="stp"><div className={`st ${n===1 ? "cur" : "done"}`}><i>{n===1 ? "1" : <I n="check" />}</i>{t(C.deleteList)}</div><span className="ln" /><div className={`st ${n===2 ? "cur" : ""}`}><i>2</i>{t(C.verify)}</div></div>;
  const desktopLeave = <>{step(1,false)}<div className="st2-cols"><div className="st2-col">{card(C.deleteList,<>{vm.rows.map((r,i)=><div className="st2-del" key={i}><div className="t"><b>{t(r.label)}</b><span>{r.sub}</span></div><span className="mk2 del"><I n="x" />{t(C.deleteTag)}</span></div>)}{foot(<><span className="nt">{t(C.exportFirstNote)}</span><span className="sp" />{button(C.stop,"btnS",account)}{button(C.next,"btnP",verify)}</>)}</>)}</div><div className="st2-col">{card(C.undo30,timeline(false))}{card(C.exportFirst,<p className="st2-s12">{t(C.exportAll)}</p>,button(C.exportPage,"btn3 xs",exportPage,"share"))}{card(C.loginLinks,<p className="st2-s12">{t(C.loginLinksHint)}</p>)}</div></div></>;
  const mobileLeave = <>{step(1,true)}{card(C.deleteList,vm.rows.map((r,i)=><div className="mw-sw" key={i}><div className="m"><b>{t(r.label)}</b><span>{r.sub}</span></div><span /></div>))}{card(C.undo30,timeline(true))}{card(C.exportFirst,<p className="mw-p s">{t(C.exportAll)}</p>,button(C.exportPageMobile,"btn3 xs",exportPage,"share"))}{card(C.loginLinks,<p className="mw-p s">{t(C.loginLinksHint)}</p>)}</>;
  const isVerify = ["verify","password","host"].includes(variant);
  const host = variant === "host", pw = variant === "password";
  const object = (m: boolean, event = false) => {
    const lead = event ? <span className={m ? "mw-ic sq" : "lic2"}><I n="brief" /></span> : <Av cls={m ? "avM self m" : "avM self"} t={[...vm.me.name][0]} seed={null} />;
    const title = event ? vm.host.name : vm.me.name, sub = event ? vm.host.sub : vm.organizationRole;
    const status = <span className={m ? `mw-st ${event ? "acc" : "k"}` : `st2-st${event ? " acc" : ""}`}>{event ? t(ST.running) : vm.purgeStatus}</span>;
    return m ? <div className="card mw-list"><div className="mw-row">{lead}<div className="m"><b>{title}</b><div className="s"><span>{sub}</span></div></div><span className="r">{status}</span></div></div> : <div className="st4-obj">{lead}<div className="m"><b>{title}</b><span>{sub}</span></div>{status}</div>;
  };
  const verifyForm = (m: boolean) => <><div className="fld"><label>{t(C.emailAddress)}</label><div className={`inp${m ? " ph" : ""}`}><I n="lock" />{vm.me.email}</div></div><div className="fld"><label>{t(C.password)}</label><NsInput value={password} onChange={setPassword} label={t(C.password)} autoFocus={!pw} err={pw} />{pw ? <span className="emsg">{t(C.passwordError)}</span> : null}</div><div className={`opt cb${confirmed ? " on" : ""}`} {...go(()=>setConfirmed(v=>!v))}><i>{confirmed ? <I n="check" /> : null}</i>{t(C.understand)}</div></>;
  const hostNotice = (m: boolean) => host ? <><div className={m ? "bnr" : "bnr bad"}><I n="flag" />{m ? <span>{t(C.hostBlocked)}</span> : t(C.hostBlocked)}</div>{object(m,true)}</> : null;
  const request = () => { if (!host && confirmed && password) router.push("/app/account/pending"); };
  const verifyDesktop = isVerify && !mobile ? <NsModal scope="ns-x-settings" bodyCls="st2-form" title={t(C.verify)} sub={t(C.verifySub)} onClose={leave} foot={<><span className="sp" />{button(C.cancel,"btn3",leave)}{button(C.requestDelete,"btn3 p",request)}</>}>{step(2,false)}{object(false)}{hostNotice(false)}{verifyForm(false)}</NsModal> : undefined;
  const verifyMobile = <>{step(2,true)}{object(true)}{hostNotice(true)}{card(undefined,<div className="mw-form">{verifyForm(true)}</div>)}</>;
  if (variant === "pending" || variant === "deleted") {
    const pending = variant === "pending";
    const actions = (m: boolean) => pending ? <>{button(C.logout,"btnS",()=>router.push("/app/account/login"))}{button(C.undoDelete,"btnP",account)}</> : button(C.start,"btnP",()=>router.push("/app"));
    const heading = (m: boolean) => m ? <div className={`mw-done${pending ? " mut" : ""}`}><i><I n={pending ? "clock" : "check"} /></i><b>{t(pending ? C.pending : C.deleted)}</b><span>{pending ? t(C.pendingHint) : <>{t(C.thanks)}<br />{t(C.deletedHint)}</>}</span></div> : <div className="hdc"><span className="ic"><I n={pending ? "clock" : "check"} /></span><h2>{t(pending ? C.pending : C.deleted)}</h2><p>{pending ? t(C.pendingHint) : <>{t(C.thanks)}<br />{t(C.deletedHint)}</>}</p></div>;
    const brand = (m: boolean) => <div className={m ? "mw-brand" : "st2-brand"}><span className="lg g" dangerouslySetInnerHTML={{__html:NS_LOGO_GLYPH}} />Orbit</div>;
    return <NsRoot rootClass="ns-x-settings ns-x-mwg" frameClass="st2-solo" desktop={<section className="main3">{brand(false)}<div className="st2-ctr">{heading(false)}{pending ? <>{card(C.untilDelete,<><div className="st2-big"><b className="num">{vm.daysLeft}</b><span>{t(C.day)}</span></div><span className="st2-bar"><i style={{width:"3%"}} /></span><div className="st2-dates"><span>{vm.requestedStatus}</span><span>{vm.deletedStatus}</span></div></>)}<p className="st2-s12">{t(C.reconnect)}</p></> : null}{foot(actions(false))}</div></section>} mobile={<><div className="mw-v">{brand(true)}{heading(true)}{pending ? <>{card(C.untilDelete,<div className="mw-stack s"><div className="mw-big"><b>{vm.daysLeft}</b><span>{t(C.day)}</span></div><span className="mw-pb w" style={{"--p":"3%"} as CSSProperties}><i /></span><div className="mw-line"><span>{vm.requestedStatus}</span><span className="sp" /><span>{vm.deletedStatus}</span></div></div>)}<p className="mw-p s">{t(C.reconnect)}</p></> : null}</div>{bar(actions(true))}</>} />;
  }
  const isAccount = variant === "account";
  return <NsSettingsPage on="account" title={isAccount ? C.account : C.leave} desc={isAccount ? C.accountSub : C.leaveSub} me={vm.me} body={isAccount ? desktopAccount : desktopLeave} mobile={isAccount ? mobileAccount : isVerify ? verifyMobile : mobileLeave} over={verifyDesktop} back={isAccount ? undefined : {label:C.account,href:"/app/settings/account"}} mobileBack={isAccount ? undefined : {label:isVerify ? C.leave : C.account,href:isVerify ? "/app/settings/account/delete" : "/app/settings/account"}} mobileTitle={isVerify ? C.verify : undefined} mobileDesc={isVerify ? C.verifySub : undefined} bar={isAccount ? undefined : isVerify ? bar(<>{button(C.cancel,"btnS",leave)}{button(C.requestDelete,`btnP${host ? " off" : ""}`,request)}</>) : bar(<>{button(C.stop,"btnS",account)}{button(C.next,"btnP",verify)}</>,t(C.exportFirstNote))} />;
}
