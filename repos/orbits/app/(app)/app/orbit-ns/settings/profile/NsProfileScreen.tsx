"use client";

import { useRouter } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import { NsBone } from "../../ns-loading";
import { Av } from "../../ns-avatar";
import { I, useNsText, type NsMsg } from "../../ns-ui";
import { go } from "../../overlays/ns-overlay";
import { NS_AVATAR_ROW_LABEL, NsAvatarChangeButton } from "../../overlays/NsAvatarPicker";
import { NsSettingsPage, useNsSettingsMe } from "../NsSettingsFrame";
import { NsSettingsIndexMobile } from "../NsSettingsIndex";
import { SettingsButton, SettingsCard } from "../settings-parts";
import { ST } from "../settings-copy";
import type { NsProfileVM, ProfileSource } from "./profile-vm";

const labels = [ST.companyRole, ST.offer, ST.seek, ST.bio];
const srcLabels = { self: ST.selfSource, card: ST.cardSource, ai: ST.aiSource };
const srcIcons = { self: "user", card: "card", ai: "sparkle" };

/** avatarEntry（12-01，默认画；设计稿也画）：「名前・会社・役職」第二行 = プロフィール画像（当前头像 + XS「変更」→ 选头像浮层；settings 稿 avRow）。 */
export function NsProfileScreen({ vm, index = false, onEdit, avatarEntry = true, loading = false }: { vm: NsProfileVM; index?: boolean; onEdit?: () => void; avatarEntry?: boolean; loading?: boolean }) {
  const t = useNsText();
  const router = useRouter();
  // Fixture callers can open the design editor; live callers retain the existing editor.
  const edit = onEdit ?? (() => router.push("/app/profile?edit=1"));
  const companyRole = [vm.organization, vm.role].filter(Boolean).join(" · ");
  const initial = [...vm.me.name][0] ?? "·";
  const button = (text: NsMsg = ST.add, mobile = false) => <SettingsButton text={text} icon="plus" mobile={mobile} onClick={edit} />;
  const miss = (text: NsMsg = ST.unset, mobile = false) => <span className={mobile ? "none" : "st3-miss"}>{t(text)}</span>;
  const chips = (values: readonly string[], mobile: boolean) => <div className={mobile ? "mw-choice" : "st2-tags"}>{values.map(v => <span className={mobile ? "mw-chip s" : "chipS"} key={v}>{v}</span>)}</div>;
  const source = (s: ProfileSource | undefined, mobile: boolean) => mobile && !s ? <span /> : <span className={mobile ? "mw-src" : "st3-src"}>{s ? <><I n={srcIcons[s]} />{t(srcLabels[s])}</> : null}</span>;
  const valueBone = <NsBone w="12em" h="1em" />;
  // The measured three-line intro uses the same .v line boxes as the body;
  // the card itself remains content-sized, including after loading.
  const bioBone = <>{[0, 1, 2].map(line => <div key={line}><NsBone w={line === 2 ? "70%" : "100%"} h="1em" /></div>)}</>;
  const row = (label: NsMsg | string, value: ReactNode, s: ProfileSource | undefined, mobile: boolean, top = false) => mobile
    ? <div className="mw-kv st"><span className="l">{t(label)}</span>{source(s, true)}<div className="v">{loading ? valueBone : value}</div></div>
    : <div className={`st3-r${top ? " top" : ""}`}><span className="l">{t(label)}</span><div className="v">{loading ? label === ST.body && !mobile ? bioBone : valueBone : value}</div>{source(s, false)}</div>;
  const section = (title: NsMsg, desc: NsMsg | null, children: ReactNode, mobile: boolean) => mobile
    ? <SettingsCard title={title}>{desc && title === ST.bio ? <p className="mw-p s">{t(desc)}</p> : null}{children}</SettingsCard>
    : <div className="st3-sec"><div className="st3-sh"><b>{t(title)}</b>{desc ? <span>{t(desc)}</span> : null}</div>{children}</div>;
  const avatarRow = (mobile: boolean) => !avatarEntry ? null : mobile
    ? <div className="mw-kv st"><span className="l">{t(NS_AVATAR_ROW_LABEL)}</span><NsAvatarChangeButton name={vm.me.name} /><div className="v">{loading ? <span className="avM self"><NsBone w="100%" h="100%" r="50%" /></span> : <Av cls="avM self" t={initial} seed={vm.me.seed} />}</div></div>
    : <div className="st3-r"><span className="l">{t(NS_AVATAR_ROW_LABEL)}</span><div className="v">{loading ? <span className="avM m self"><NsBone w="100%" h="100%" r="50%" /></span> : <Av cls="avM m self" t={initial} seed={vm.me.seed} />}</div><span className="st3-src"><NsAvatarChangeButton name={vm.me.name} /></span></div>;
  const fields = (mobile: boolean) => {
    const sections = <>
      {section(ST.names, ST.companyHint, <>{row(ST.name, vm.me.name, vm.sources.name, mobile)}{avatarRow(mobile)}{row(ST.company, vm.organization || button(ST.add, mobile), vm.sources.organization, mobile)}{row(ST.role, vm.role || button(ST.add, mobile), vm.sources.role, mobile)}</>, mobile)}
      {section(ST.offerSeek, ST.offerHint, <>{row(ST.offer, vm.offering.length ? chips(vm.offering, mobile) : <div className={mobile ? "mw-choice" : "st2-tags"}>{button(ST.offerExample, mobile)}{button(ST.industryOffer, mobile)}</div>, vm.sources.offering, mobile)}
        {row(ST.seek, vm.seeking.length ? chips(vm.seeking, mobile) : vm.suggestions.length ? <div className={mobile ? "mw-choice" : "st2-tags"}>{vm.suggestions.map((v,i) => mobile
          ? <span className="mw-chip s" key={v} {...go(edit)}><I n="plus" />{v}</span>
          : <span className={`st3-sug${i === 0 ? " hv" : ""}`} key={v} {...go(edit)}><I n="plus" />{v}{i === 0 ? <i><I n="x" /></i> : null}</span>)}{button(ST.add, mobile)}</div> : <div className={mobile ? "mw-choice" : "st2-tags"}>{button(ST.seekExample, mobile)}{button(ST.industrySeek, mobile)}</div>, vm.sources.seeking, mobile)}</>, mobile)}
      {section(ST.bio, vm.bio && !vm.visibility.intro ? ST.bioOff : null, row(ST.body, vm.bio || button(ST.add, mobile), vm.sources.bio, mobile, loading || Boolean(vm.bio)), mobile)}
      {section(ST.contacts, ST.contactHint, <>{row("LINE", vm.contacts.lineId || button(ST.add, mobile), vm.sources.lineId, mobile)}{row("WeChat", vm.contacts.wechatId || button(ST.add, mobile), vm.sources.wechatId, mobile)}{row(ST.email, vm.contacts.email || button(ST.add, mobile), vm.sources.email, mobile)}{row(ST.phone, vm.contacts.phone || button(ST.add, mobile), vm.sources.phone, mobile)}</>, mobile)}
    </>;
    return mobile ? sections : <SettingsCard title={ST.profile}>{sections}</SettingsCard>;
  };
  const checks = (mobile: boolean) => mobile
    ? <div className="mw-chk i">{labels.map((label,i) => <div className={vm.complete[i] ? "d" : ""} key={i}><i>{vm.complete[i] ? <I n="check" /> : null}</i><span>{t(label)}</span></div>)}</div>
    : <ul className="st3-ck">{labels.map((label,i) => <li className={vm.complete[i] ? "ok" : ""} key={i}><i>{vm.complete[i] ? <I n="check" /> : null}</i>{t(label)}</li>)}</ul>;
  const addMissing = vm.complete[0] ? ST.addSeek : ST.addCompany;
  const progress = (mobile: boolean) => mobile
    ? <SettingsCard title={ST.completeness}><div className="mw-band sp2"><div className="say"><p>{loading ? valueBone : t(vm.progress)}</p>{checks(true)}</div><div className="mw-ring" style={{ "--p": vm.score } as CSSProperties}><span>{loading ? <NsBone w={32} h={12} /> : `${vm.score}%`}</span></div></div><div className="mw-btns">{button(addMissing, true)}</div></SettingsCard>
    : <div className="st3-cmp"><div className="st3-ring"><svg viewBox="0 0 88 88" aria-hidden="true"><circle className="tr" cx="44" cy="44" r="36" /><circle className="ar" cx="44" cy="44" r="36" strokeDasharray={`${(2*Math.PI*36*vm.score/100).toFixed(1)} ${(2*Math.PI*36).toFixed(1)}`} transform="rotate(-90 44 44)" /></svg><b>{loading ? <NsBone w={32} h={12} /> : `${vm.score}%`}</b></div><div className="t"><span className="k">{t(ST.completeness)}</span><p>{loading ? valueBone : t(vm.progress)}</p>{checks(false)}<div>{button(addMissing)}</div></div></div>;
  const previewMini = (mobile: boolean) => mobile
    ? <div className="mw-pvc"><div className="hd"><Av cls="avM" t={initial} seed={vm.me.seed} /><div><b>{loading ? valueBone : vm.me.name}</b><span>{loading ? valueBone : companyRole || t(ST.hiddenParen)}</span></div></div>{vm.offering.length ? <div className="tg">{vm.offering.map(v => <span className="mw-chip s" key={v}>{v}</span>)}</div> : null}<span className="hid"><I n="lock" />{t(ST.bioHidden)}</span></div>
    : <div className="st3-pvc"><div className="hd"><Av cls="avM" t={initial} seed={vm.me.seed} /><div className="m"><b>{loading ? valueBone : vm.me.name}</b><span>{loading ? valueBone : companyRole || t(ST.hiddenParen)}</span></div></div>{vm.offering.length ? chips(vm.offering, false) : null}<div className="hid"><I n="lock" />{t(ST.bioHidden)}</div></div>;
  const vis = [
    [ST.name, true, ST.public], [ST.companyRole, Boolean(companyRole), companyRole ? ST.public : ST.unset],
    [ST.offerSeek, vm.offering.length > 0, vm.offering.length ? ST.public : ST.unset],
    [ST.bio, false, vm.bio ? ST.hidden : ST.unset], [ST.contacts, false, vm.contacts.email ? ST.exchangeOnly : ST.unset],
  ] as const;
  const preview = (mobile: boolean) => <SettingsCard title={ST.preview} right={<span>{t(ST.othersSee)}</span>}>{mobile
    ? <><div className="mw-line"><span>{t(ST.previewWhere)}</span></div>{previewMini(true)}<div className="mw-grp">{t(ST.visibleFields)}</div>{vis.map(([label,on,status],i) => <div className="mw-sw" key={i}><div className="m t">{t(label)}</div><span className="mw-line"><span className={`mw-st${on ? " acc" : ""}`}>{t(status)}</span></span></div>)}</>
    : <><div className="st3-stage s"><div className="cap"><span>{t(ST.previewWhere)}</span></div>{previewMini(false)}</div><div className="st3-vis"><div className="st3-sh"><b>{t(ST.visibleFields)}</b></div>{vis.map(([label,on,status],i) => <div className="r" key={i}><span>{t(label)}</span><span className={`st2-st${on ? " acc" : ""}`}>{t(status)}</span></div>)}</div></>}</SettingsCard>;
  const events = (hosted: boolean, mobile: boolean) => {
    const list = hosted ? vm.hosted : vm.attending;
    if (hosted && !list.length) return null;
    const href = hosted ? "/app/events/center" : "/app/events?tab=going";
    return <SettingsCard title={hosted ? ST.hosted : ST.attending} cls={mobile && list.length ? "mw-list" : ""} right={list.length ? <>{hosted && vm.hostedSummary ? <span>{t(vm.hostedSummary)}</span> : null}<a href={href}>{t(ST.all)}<I n="right" /></a></> : null}>
      {list.length ? list.map((event,i) => mobile
        ? <div className="mw-row" key={i} {...go(() => router.push(event.href))}><span className="mw-ic sq"><I n={event.icon} /></span><div className="m"><b>{event.title}</b><div className="s"><span>{event.sub}</span></div></div><span className="r"><span className="mw-line"><span className="mw-st acc">{t(event.status)}</span></span></span></div>
        : <div className="st2-row" key={i} {...go(() => router.push(event.href))}><span className="lic2"><I n={event.icon} /></span><div className="t"><span>{event.title}</span><em>{event.sub}</em></div><span className={`st2-st ${hosted ? "acc" : "ok"}`}>{t(event.status)}</span></div>)
        : mobile ? <div className="mw-note"><I n="calendar" /><span>{t(ST.noEvents)}</span></div> : <div className="none"><I n="calendar" />{t(ST.noEvents)}</div>}
    </SettingsCard>;
  };
  const invite = (mobile: boolean) => <SettingsCard title={ST.invite} right={<SettingsButton text={ST.createCode} icon="plus" mobile={mobile} onClick={() => router.push("/app/contacts/new?add=invite")} />}><p className={mobile ? "mw-p s" : "st2-s12"}>{t(ST.inviteHint)}</p></SettingsCard>;
  const banner = (mobile: boolean) => vm.suggestionNotice ? <div className="bnr"><I n="refresh" /><span>{t(vm.suggestionNotice)}</span>{mobile ? null : <span className="sp" />}<SettingsButton text={ST.review} mobile={mobile} onClick={() => router.push("/app/profile/suggestions")} /></div> : null;
  const desktop = <>{banner(false)}<SettingsCard title={ST.card} right={<SettingsButton text={ST.edit} icon="pen" onClick={edit} />}><div className="st3-hero"><div className="st3-stage"><div className="st3-nc"><div className="nh"><Av cls="avM l self" t={initial} seed={vm.me.seed} /><div className="m"><b>{loading ? valueBone : vm.me.name}</b>{loading ? <span>{valueBone}</span> : companyRole ? <span>{companyRole}</span> : miss(ST.addCompany)}</div></div><div className="nb"><div className="ng"><span className="l">{t(ST.offer)}</span>{loading ? <div className="st2-tags"><span className="chipS">{valueBone}</span></div> : vm.offering.length ? chips(vm.offering,false) : <div>{miss()}</div>}</div><div className="ng"><span className="l">{t(ST.seek)}</span><div>{loading ? <span className="st3-miss">{valueBone}</span> : miss()}</div></div></div></div></div>{progress(false)}</div></SettingsCard><div className="st2-cols"><div className="st2-col">{fields(false)}{events(false,false)}{events(true,false)}</div><div className="st2-col">{preview(false)}{invite(false)}</div></div></>;
  const mobile = <>{banner(true)}<div className="mw-sec"><b>{t(ST.card)}</b><span className="sp" /><SettingsButton text={ST.edit} icon="pen" mobile onClick={edit} /></div><div className="mw-paper"><div className="pc"><div className="co"><i />{loading ? valueBone : vm.organization || miss(ST.companyEmpty,true)}</div><div className="nm">{loading ? <small>{valueBone}</small> : vm.role ? <small>{vm.role}</small> : null}<b>{loading ? valueBone : vm.me.name}</b>{loading ? <span>{valueBone}</span> : vm.offering.length ? <span>{vm.offering.join(" · ")}</span> : null}</div><div className="ct">{loading ? valueBone : vm.contacts.email || vm.contacts.lineId ? <>{vm.contacts.email ? <span><I n="mail" />{vm.contacts.email}</span> : null}{vm.contacts.lineId ? <span><I n="msg" />LINE {vm.contacts.lineId}</span> : null}</> : miss(ST.contactsEmpty,true)}</div></div></div>{progress(true)}{fields(true)}{preview(true)}{events(false,true)}{events(true,true)}{invite(true)}</>;
  return <NsSettingsPage on="profile" title={ST.profile} desc={ST.intro} mobileDesc={null} me={vm.me} body={desktop} mobile={mobile} mobileRaw={index ? <NsSettingsIndexMobile me={vm.me} /> : undefined} />;
}

export function pendingProfile(me: NsProfileVM["me"]): NsProfileVM {
  return { me, organization: "", role: "", offering: [], seeking: [], bio: "", contacts: { lineId: "", wechatId: "", email: "", phone: "" }, sources: {}, suggestions: [], score: 0, complete: [], progress: "", suggestionNotice: null, visibility: { companyRole: false, offeringSeeking: false, intro: false }, attending: [], hosted: [], hostedSummary: null };
}
export function NsProfileLoading({ index = false }: { index?: boolean }) {
  const me = useNsSettingsMe();
  return <NsProfileScreen vm={pendingProfile(me)} loading index={index} />;
}
