"use client";
import Link from "next/link";
import { useState } from "react";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { filterPublicFaq } from "../../../orbit-2026/auth-public/public-faq-search";
import { publicFaqSearchKeywords } from "../../../orbit-2026/copy/public";
import { supportEmail } from "../../../../../../shared/config/support";
import { I, useNsText } from "../../ns-ui";
import { NsSettingsPage, type NsSettingsMe } from "../NsSettingsFrame";
import { ST_G1G as C } from "../settings-copy";
import { GCols } from "../g1d-parts";
import { go } from "../../overlays/ns-overlay";

/** Settings #34; same FAQ source and search semantics as HelpCenterBody. */
export function NsHelpScreen({me}:{me?:NsSettingsMe}) {
 const t=useNsText();
 const {language}=useOrbitLanguage();
 const [query,setQuery]=useState("");
 const rows=filterPublicFaq(([['send',C.sendQ,C.sendA],['gmail',C.gmailQ,C.gmailA],['card',C.cardQ,C.cardA]] as const).map(([id,q,a])=>({id,question:t(q),answer:t(a),searchKeywords:Object.values(publicFaqSearchKeywords[id])})),query);
 const faq=(m:boolean)=><div className="card" data-ns-loading-static="help-faq"><div className="ch"><b>{t(C.faq)}</b><span className="sp"/><span>{t(C.faqCount,{n:rows.length})}</span></div>{m?<div className="mw-ul n">{rows.map(r=><div key={r.id}><i>Q</i><div><b>{r.question}</b><span>{r.answer}</span></div></div>)}</div>:rows.map(r=><div className="st4-faq" key={r.id}><i>Q</i><div><b>{r.question}</b><span>{r.answer}</span></div></div>)}</div>;
 const contact=<div className="card" data-ns-loading-static="help-contact"><div className="ch"><b>{t(C.contact)}</b><span className="sp"/><span className="btn3 xs" inert={!supportEmail} {...(supportEmail?go(()=>window.location.assign(`mailto:${supportEmail}`)): {})}><I n="mail"/>{t(C.mail)}</span></div><p className="st2-s12">{t(C.contactSub)}</p></div>;
 const search=(m:boolean)=>m?<div className="mw-tool"><span className="lsrch ns-srch"><I n="search"/><span>{query||t(C.search)}</span><input className="ns-srch-in" type="search" aria-label={t(C.search)} value={query} onChange={e=>setQuery(e.target.value)}/></span></div>:<div className={`inp ${query?"":"ph "}st2-q ns-srch`}><I n="search"/>{query||t(C.search)}<input className="ns-srch-in" type="search" aria-label={t(C.search)} value={query} onChange={e=>setQuery(e.target.value)}/></div>;
 const legal=(m:boolean)=>m?<div className="card" data-ns-loading-static="help-legal">{[["book",C.terms,"/terms"],["lock",C.privacy,"/privacy"]].map(([icon,label,href])=><Link key={href as string} className="mw-li" href={href as string}><span className="mw-ic sq"><I n={icon as string}/></span><div className="m t">{t(label as typeof C.terms)}</div><em/><I n="right"/></Link>)}</div>:<>{[[C.terms,"/terms"],[C.privacy,"/privacy"]].map(([l,href])=><div className="card" key={href as string} data-ns-loading-static={`help-legal:${href}`}><div className="ch"><b>{t(l as typeof C.terms)}</b><span className="sp"/><Link href={href as string}>{t(C.open)}<I n="right"/></Link></div></div>)}</>;
 return <NsSettingsPage on="help" title={C.help} desc={C.helpSub} me={me} body={<>{search(false)}<GCols main={faq(false)} rail={<>{contact}{legal(false)}</>}/></>} mobile={<>{search(true)}{faq(true)}<div className="card" data-ns-loading-static="help-contact"><div className="ch"><b>{t(C.contact)}</b><span className="sp"/><span className="btn3 xs" inert={!supportEmail}><I n="mail"/>{t(C.mail)}</span></div><p className="mw-p s">{t(C.contactSub)}</p></div>{legal(true)}</>}/>;
}
