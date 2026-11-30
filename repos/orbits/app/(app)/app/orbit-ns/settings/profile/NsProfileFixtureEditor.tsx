"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Av } from "../../ns-avatar";
import { I, useNsText, type NsMsg } from "../../ns-ui";
import { go, NsDrawer, NsInput, NsLayersProvider, NsModal, NsSheet, useMobile } from "../../overlays/ns-overlay";
import { SettingsCard } from "../settings-parts";
import { ST, ST_G1B as C } from "../settings-copy";
import { NsProfileScreen } from "./NsProfileScreen";
import type { NsProfileVM } from "./profile-vm";

/** Only mounted by the non-production design-fixture branch. No profile API or persistence. */
export function NsProfileFixtureEditor({ vm, variant, longBio }: { vm: NsProfileVM; variant: string; longBio: string }) {
  const t = useNsText();
  const router = useRouter();
  const mobile = useMobile();
  const error = variant === "error";
  const [discard, setDiscard] = useState(variant === "discard");
  const [name, setName] = useState(error ? "" : vm.me.name);
  const [organization, setOrganization] = useState(vm.organization);
  const [role, setRole] = useState(vm.role);
  const [bio, setBio] = useState(error ? longBio : vm.bio);
  const [contacts, setContacts] = useState(vm.contacts);
  const [visibility, setVisibility] = useState([true, true, false]);
  const close = () => router.push("/app/profile?nsfx=used");
  const button = (label: NsMsg, cls: string, fn: () => void) => <span className={cls} {...go(fn)}>{t(label)}</span>;
  const preview = (m: boolean) => <div className={m ? "mw-pvc" : "st3-pvc"}><div className="hd"><Av cls="avM" t={[...name][0] ?? ""} seed={null} /><div className={m ? undefined : "m"}>{name ? <b>{name}</b> : m ? <b><span className="none">{t(ST.unset)}</span></b> : <span className="st3-miss">{t(ST.unset)}</span>}<span>{[organization, role].filter(Boolean).join(" · ")}</span></div></div><div className={m ? "tg" : "st2-tags"}>{vm.offering.map(v => <span className={m ? "mw-chip s" : "chipS"} key={v}>{v}</span>)}</div>{m ? <span className="hid"><I n="lock" />{t(ST.bioHidden)}</span> : <div className="hid"><I n="lock" />{t(ST.bioHidden)}</div>}</div>;
  const caption = (m: boolean) => m ? <div className="mw-line"><span>{t(ST.preview)}</span><span className="sp" /><span>{t(C.instantPreview)}</span></div> : <div className="cap"><span>{t(ST.preview)}</span><span>{t(C.instantPreview)}</span></div>;
  const field = (label: NsMsg | string, content: ReactNode, count?: ReactNode) => <div className="fld"><label>{t(label)}{count}</label>{content}</div>;
  const nameField = <div className="fld"><label>{t(ST.name)} <span className="req">*</span></label><NsInput value={name} onChange={setName} label={t(ST.name)} autoFocus={!error} err={error} />{error ? <span className="emsg">{t(C.nameError)}</span> : null}</div>;
  const tags = (m: boolean, values: readonly string[], placeholder: NsMsg) => <div className={m ? "inp tg" : "st2-tin"}>{values.map(v => <span className={m ? "mw-chip s" : "chipS"} key={v}>{v}<I n="x" /></span>)}<span className={m ? "none" : "ph"}>{t(placeholder)}</span></div>;
  const counter = (m: boolean, text: string, bad = false) => m ? <em className={bad ? "err" : undefined}>{text}</em> : <span className={`st2-cnt${bad ? " bad" : ""}`}>{text}</span>;
  const companyFields = <>{field(ST.company, <NsInput value={organization} onChange={setOrganization} label={t(ST.company)} />)}{field(ST.role, <NsInput value={role} onChange={setRole} label={t(ST.role)} />)}</>;
  const tagFields = (m: boolean) => <>{field(C.provide, tags(m, vm.offering, ST.add), counter(m,"2 / 5"))}{field(ST.seek, tags(m, [], C.seekPlaceholder), counter(m,"0 / 5"))}</>;
  const bioField = (m: boolean) => field(ST.body, <><div className={`tarea${error ? " err" : ""}`} contentEditable suppressContentEditableWarning role="textbox" aria-label={t(ST.body)} onBlur={e => setBio(e.currentTarget.textContent ?? "")}>{bio}</div>{error ? <span className="emsg">{t(C.bioError)}</span> : null}</>, counter(m,error ? "92 / 80" : "56 / 80",error));
  const contactField = (key: keyof typeof contacts, label: NsMsg | string, placeholder?: NsMsg) => field(label, <NsInput value={contacts[key]} onChange={v => setContacts(c => ({ ...c, [key]: v }))} label={t(label)} placeholder={placeholder ? t(placeholder) : undefined} />);
  const contactFields = <>{contactField("lineId","LINE")}{contactField("wechatId","WeChat",C.wechatPlaceholder)}{contactField("email",ST.email)}{contactField("phone",ST.phone,C.phonePlaceholder)}</>;
  const switches = (m: boolean) => [ST.companyRole,ST.offerSeek,ST.bio].map((label,i) => <div className={m ? "mw-sw" : "st2-row"} key={i}><div className={m ? "m t" : "t"}>{m ? t(label) : <span>{t(label)}</span>}</div>{m ? <span className="mw-line"><span className={`sw ${visibility[i] ? "on" : ""}`} {...go(() => setVisibility(v => v.map((x,j) => j===i ? !x : x)))}><i /></span></span> : <span className={`sw ${visibility[i] ? "on" : ""}`} {...go(() => setVisibility(v => v.map((x,j) => j===i ? !x : x)))}><i /></span>}</div>);
  const heading = (label: NsMsg, hint?: NsMsg) => <div className="st3-sh"><b>{t(label)}</b>{hint ? <span>{t(hint)}</span> : null}</div>;
  const banner = (m: boolean) => <div className={m ? "bnr" : "bnr bad"}><I n="flag" />{m ? <span>{t(C.saveError)}</span> : t(C.saveError)}</div>;
  const desktopBody = <><div className="st3-stage s st3-live">{caption(false)}{preview(false)}</div>{nameField}{heading(ST.companyRole,ST.companyHint)}<div className="frow">{companyFields}</div>{heading(ST.offerSeek,C.maxTags)}{tagFields(false)}{heading(ST.bio,C.bioLimit)}{bioField(false)}{heading(ST.contacts,ST.contactHint)}<div className="frow">{contactField("lineId","LINE")}{contactField("wechatId","WeChat",C.wechatPlaceholder)}</div><div className="frow">{contactField("email",ST.email)}{contactField("phone",ST.phone,C.phonePlaceholder)}</div>{heading(ST.visibleFields)}<div>{switches(false)}</div>{error ? banner(false) : null}</>;
  const desktopDiscard = <NsModal scope="ns-x-settings" bodyCls="st2-form" size="s" title={t(C.discardTitle)} onClose={() => setDiscard(false)} foot={<><span className="sp" />{button(C.continueEdit,"btn3",()=>setDiscard(false))}{button(C.discard,"btn3 p",close)}</>}><div className="st4-obj"><Av cls="avM self" t={[...vm.me.name][0]} seed={null} /><div className="m"><b>{vm.me.name}</b><span>{t(ST.edit)}</span></div></div><p className="st2-p mut">{t(C.discardHint)}</p></NsModal>;
  const desktop = discard ? desktopDiscard : <NsDrawer wide scope="ns-x-settings" bodyCls="st2-form" title={t(ST.edit)} sub={t(C.editSub)} onClose={()=>setDiscard(true)} foot={<><span className="nt"><I n="flag" />{t(ST.oneLeft)}</span><span className="sp" />{button(C.cancel,"btn3",()=>setDiscard(true))}{button(C.save,"btn3 p",close)}</>}>{desktopBody}</NsDrawer>;
  const mCard = (title: NsMsg, children: ReactNode, hint?: NsMsg) => <SettingsCard title={title} right={hint ? <span>{t(hint)}</span> : undefined}>{children}</SettingsCard>;
  const mobileBody = <><div className="mw-nav"><span className="bk" {...go(()=>setDiscard(true))}><I n="left" />{t(ST.profile)}</span><span className="sp" /></div><div className="mw-top"><h2>{t(ST.edit)}</h2><span className="sp" /></div><div className="card mw-stack">{caption(true)}{preview(true)}</div>{error ? banner(true) : null}{mCard(ST.name,<div className="mw-form">{nameField}</div>)}{mCard(ST.companyRole,<div className="mw-form">{companyFields}</div>,C.publicHint)}{mCard(ST.offerSeek,<div className="mw-form">{tagFields(true)}</div>,C.maxTags)}{mCard(ST.bio,<div className="mw-form">{bioField(true)}</div>,C.bioLimit)}{mCard(ST.contacts,<div className="mw-stack"><div className="mw-form">{contactFields}</div></div>)}{mCard(ST.visibleFields,switches(true))}</>;
  const mobileBar = <div className="mw-actbar"><div className="nt"><I n="flag" />{t(ST.oneLeft)}</div><div className="bts">{button(C.cancel,"btnS",()=>setDiscard(true))}{button(C.save,`btnP${error ? " off" : ""}`,error ? ()=>{} : close)}</div></div>;
  const mobileDiscard = discard ? <NsSheet title={t(C.discardTitle)} onClose={()=>setDiscard(false)}><div className="mw-obj"><Av cls="avM self" t={[...vm.me.name][0]} seed={null} /><div className="m"><b>{vm.me.name}</b><span>{t(ST.edit)}</span></div><span /></div><p>{t(C.discardHint)}</p><div className="mw-btns w">{button(C.continueEdit,"btnS",()=>setDiscard(false))}{button(C.discard,"btnP",close)}</div></NsSheet> : null;
  return <NsLayersProvider value={mobile ? { mobilePage: { body: mobileBody, bar: mobileBar }, mobileOverlay: mobileDiscard } : { desktop }}><NsProfileScreen vm={vm} /></NsLayersProvider>;
}

/** Read fixture entry: visual markup stays in NsProfileScreen; only the edit destination differs. */
export function NsProfileFixtureRead({ vm, index = false }: { vm: NsProfileVM; index?: boolean }) {
  const router = useRouter();
  return <NsProfileScreen vm={vm} index={index} onEdit={() => router.push("/app/profile?nsfx=edit&edit=1")} />;
}
