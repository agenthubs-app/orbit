"use client";

// 人物ページ（/app/contacts/[id]）· 新风格 P7。DOM 与类名逐段照抄设计稿：
//   电脑 docs/designs/redesign-2026-10/new-style/ja-web-desktop_2026-11-29/contact-new-style-proposal.html（html / htmlNP）
//   手机 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/contact-mobile.html（NAV / HD / ACT / NEXT / TL / INFO / menu / loading）
// 改结构前先改设计稿；样式全部来自 orbit-ns/kit（不在这里写样式）。
// 二级浮层（NSW4-A，network-detail 稿）：その他の操作 菜单 / 面板在这里；編集・共有する項目・つながりを解除・削除 = overlays/NsContactOverlays，
// 連絡する・交流を記録 = NsNetworkActions（与人脈 / ホーム 同一套）。
import type { LocalizedFixture } from "../../../../../shared/mock/ns-design/fixture-locales";
import { useOrbitLanguage } from "../../orbit-language-context";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { scheduleWithContactHref, stashScheduleContact } from "../../orbit-2026/calendar/schedule-contact-handoff";
import { useNetworkT } from "../../orbit-2026/network/ContactDrawer";
import { networkApi } from "../../orbit-2026/network/network-api";
import { NsShell } from "../NsShell";
import { NsBone } from "../ns-loading";
import { I, useNsText, type NsMsg, type NsText } from "../ns-ui";
import { NsNetworkActions, stashNsDeleted, useNsNetworkActions, type NsActionsFixture } from "../network/NsNetworkActions";
import { J, useMobile } from "../overlays/ns-overlay";
import { useNsContactOverlays, type NsContactOverlayFixture } from "../overlays/NsContactOverlays";
import { useDismiss, usePlace } from "../network/NsNetworkFilters";
import { CX } from "./contact-copy";
import { useNsContactLive } from "./contact-live";
import type { NsContactKv, NsContactVM } from "./contact-vm";
import { Av } from "../ns-avatar";

type Sheet = "menu" | null;
const go = (fn: () => void) => ({ role: "button", tabIndex: 0, onClick: fn, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } } });

/**
 * 演示数据（门禁）：fixtureMode + fixture（null = 读取中骨架）、initialSheet / initialToast 选画板；否则读现有接口（contact-live.ts）。
 */
export function NsContactScreen({ contactId, fixtureMode = false, fixture = null, initialSheet = null, initialToast = null, overlayFixture, actionsFixture }: { contactId: string; fixtureMode?: boolean; fixture?: LocalizedFixture<NsContactVM> | null; initialSheet?: Sheet; initialToast?: NsMsg | null; overlayFixture?: NsContactOverlayFixture; actionsFixture?: NsActionsFixture }) {
  const live = useNsContactLive(contactId, !fixtureMode);
  const { language } = useOrbitLanguage();
  const vm = fixtureMode ? (language !== "ja" ? fixture?.locales?.[language] ?? fixture : fixture) : live.vm;
  (require("../../../../rum/content-ready") as typeof import("../../../../rum/content-ready")).useContentReady(`/app/contacts/${encodeURIComponent(vm?.id ?? "")}`, live.state === "ready" ? vm : null);
  return (
    <NsNetworkActions fixture={actionsFixture}>
      <NsContactView vm={vm} state={fixtureMode ? (fixture ? "ready" : "loading") : live.state} live={fixtureMode ? null : live} initialSheet={initialSheet} initialToast={initialToast} overlayFixture={overlayFixture} />
    </NsNetworkActions>
  );
}

function NsContactView({ vm, state, live, initialSheet, initialToast, overlayFixture }: { vm: NsContactVM | null; state: string; live: ReturnType<typeof useNsContactLive> | null; initialSheet: Sheet; initialToast: NsMsg | null; overlayFixture?: NsContactOverlayFixture }) {
  const t = useNsText();
  const nt = useNetworkT();
  const router = useRouter();
  const actions = useNsNetworkActions();
  const mobile = useMobile();
  const [sheet, setSheet] = useState<Sheet>(initialSheet);
  const [toast, setToast] = useState<NsMsg | null>(initialToast);
  const toastTimer = useRef<number | undefined>(undefined);
  const moreBtn = useRef<HTMLSpanElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  usePlace(sheet === "menu" && !mobile, moreBtn, pop);
  const closeSheet = useCallback(() => setSheet(null), []);
  useDismiss(sheet === "menu" && !mobile, closeSheet, [pop, moreBtn]);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);
  const say = (m: NsMsg) => {
    window.clearTimeout(toastTimer.current);
    setToast(m);
    toastTimer.current = window.setTimeout(() => setToast(null), 2000);
  };

  const overlays = useNsContactOverlays({
    person: { id: vm?.id ?? "", name: vm?.name ?? "", initial: vm?.initial ?? "", orgShort: vm?.orgShort ?? "", interactions: vm?.interactions ?? 0, memos: (overlayFixture?.contact ?? live?.contact)?.notes.length ?? 0 },
    contact: live?.contact ?? null, connection: live?.connection ?? null, fixture: overlayFixture, say,
    onChanged: () => live?.reload(),
    onDeleted: () => { if (vm) stashNsDeleted({ id: vm.id, name: vm.name }); router.replace("/app/contacts"); },
  });
  const setOverlay = overlays.start;
  const backLink = (cls: string) => <Link className={cls} href="/app/contacts"><I n="left" />{t(CX.back)}</Link>;
  if (!vm) {
    const failed = state === "not_found" || state === "failed";
    const msg = failed ? <p style={{ fontSize: 14, color: "var(--ink-3)", margin: "24px 0" }} role="alert">{t(state === "not_found" ? CX.notFound : CX.loadFailed)}</p> : null;
    return <NsShell active="users" main={failed ? <>{backLink("back")}{msg}</> : <DesktopLoading backLink={backLink("back")} />} mobileBare mobile={failed ? <><div className="mw-nav">{backLink("bk")}<span className="sp" /></div>{msg}</> : <MobileLoading backLink={backLink("bk")} />} />;
  }

  const reach = () => actions.reach(vm.id, vm.name);
  const schedule = () => { stashScheduleContact({ id: vm.id, name: vm.name }); router.push(scheduleWithContactHref(vm.id)); };
  const copy = (value: string, name: NsText) => {
    void (navigator.clipboard?.writeText(value) ?? Promise.reject(new Error("no clipboard"))).then(() => say({ t: CX.copied, p: { name } }), () => say(CX.copyFailed));
  };
  const decide = async (decision: "accept" | "dismiss") => {
    if (!vm.fit || !live) return;
    const r = await networkApi.decide(vm.fit.planId, vm.fit.itemId, vm.id, decision);
    if (r.ok) { live.dropFit(); live.reload(); say(CX.fitDone); } else say(CX.fitFailed);
  };
  const menuItems: [icon: string, label: string, run: () => void][] = [
    ["pen", nt("detailEdit"), () => setOverlay("edit")],
    ...(vm.linked ? [["share", t(CX.shareFields), () => setOverlay("share")], ["link", nt("detailUnlink"), () => setOverlay("unlink")]] as [string, string, () => void][] : []),
    ["trash", nt("detailDelete"), () => setOverlay("delete")],
  ];
  const pick = (run: () => void) => () => { setSheet(null); run(); };
  const dots = vm.strength ? <span className="dots" style={{ fontSize: 9, letterSpacing: 2 }}>{"●".repeat(vm.strength)}<em>{"●".repeat(3 - vm.strength)}</em></span> : null;
  const contactForLog = { id: vm.id, name: vm.name, sub: vm.orgShort };
  const openLog = () => actions.log(contactForLog, () => live?.reload());
  const kvValue = (row: NsContactKv) => (row.via ? t(row.via) : row.value);

  /* ——— 出会ったイベント（电脑 / 手机共用的行；用语同 会場の記録） ——— */
  const met = vm.met ?? null;
  const metRows: { icon: string; label: string; value: string; small?: string }[] = met ? [
    ...(met.why ? [{ icon: "target", label: t(CX.metReason), value: met.why, ...(met.whyDetail ? { small: met.whyDetail } : {}) }] : []),
    ...met.tables.map((r) => ({ icon: "users", label: t(CX.metTable), value: t(CX.metTableRow, { r: r.round, t: r.table }) })),
    ...(met.intro ? [{ icon: "user", label: t(CX.metIntro), value: met.intro }] : []),
    ...met.answers.map((a) => ({ icon: "flag", label: a.q, value: a.a })),
    ...(met.memo ? [{ icon: "note", label: t(CX.metMemo), value: met.memo }] : []),
  ] : [];

  /* ——— 电脑 ——— */
  const why = vm.why;
  const desktop = (
    <>
      {backLink("back")}
      <div className="card pf">
        <Av cls={`avM ${vm.tone} xl`} t={vm.initial} seed={vm.id} avatar={vm.avatar} />
        <div className="m"><h2>{vm.name} {dots}</h2>{vm.org ? <div className="co">{vm.org}</div> : null}
          {vm.facts.length ? <div className="tg">{vm.facts.map((f, k) => <span key={k} className={`chipS${f.self ? " self" : ""}`}><I n={f.icon} />{t(f.text)}</span>)}</div> : null}</div>
        <div className="acts">
          {vm.email ? <a className="ib3" href={`mailto:${vm.email}`} aria-label={nt("detailMail")}><I n="mail" /></a> : null}
          {vm.phone ? <a className="ib3" href={`tel:${vm.phone}`} aria-label={nt("detailCall")}><I n="phone" /></a> : null}
          <span className={`ib3${sheet === "menu" ? " anc" : ""}`} ref={moreBtn} aria-label={t(CX.more)} aria-expanded={sheet === "menu"} {...go(() => setSheet(sheet ? null : "menu"))}><I n="more" /></span>
          <span className="btnP" {...go(reach)}><I n="send" />{t(CX.reach)}</span>
        </div>
      </div>
      <div className="grid p2">
        <div className="col">
          {vm.fit ? (
            <div className="card why2" data-ns-contact-fit="">
              <div className="ch"><b>{t(CX.fitTitle, { label: vm.fit.label })}</b><span className="sp" /><span className="btn3 xs" {...go(() => void decide("dismiss"))}>{t(CX.fitNo)}</span><span className="btn3 xs p" {...go(() => void decide("accept"))}>{t(CX.fitYes)}</span></div>
              <div className="basis">{t(CX.basis)}<span>{t(vm.fit.basis)}</span></div>
            </div>
          ) : null}
          {why ? (
            <div className="card why2">
              <div className="ch"><b>{t(why.title)}</b><span className="sp" /></div>
              {why.tags.length ? <div className="pts">{why.tags.map((g, k) => <span key={k} className={`ptag ${g.kind}`}>{t(g.text)}</span>)}</div> : null}
              {why.text ? <p>{why.text}</p> : null}
              {why.basis.length ? <div className="basis">{t(CX.basis)}{why.basis.map((b, k) => <BasisItem key={k} first={k === 0} icon={b.icon} text={t(b.text)} />)}</div> : null}
            </div>
          ) : null}
          <div className="card">
            <div className="ch"><b>{t(CX.timeline)}</b>{vm.timeline.length ? <span style={{ font: "600 12px var(--num)", color: "var(--ink-3)" }}>{vm.timeline.length}</span> : null}<span className="sp" /><span className="btn3 xs" {...go(openLog)}><I n="plus" />{t(CX.log)}</span></div>
            {vm.timeline.length ? (
              <div className="tl">{vm.timeline.map((e) => <div key={e.id} className="ti"><span className="ic"><I n={e.icon} /></span><div><b>{t(e.title)}</b><p>{e.body}</p></div><span className="d">{e.date}</span></div>)}</div>
            ) : <p style={{ fontSize: 12, color: "var(--ink-3)" }}>{t(CX.noTimeline)}</p>}
          </div>
          {vm.profile.length ? (
            <div className="card">
              <div className="ch"><b>{t(CX.profile)}</b><span className="sp" /><span className="btn3 xs" {...go(() => setOverlay("edit"))}><I n="pen" />{t(CX.edit)}</span></div>
              {vm.profile.map((row, k) => <div key={k} className="kv2"><div className="l"><span>{t(row.label)}</span>{row.src ? <span className={`chipS${row.own ? " self" : ""}`}>{t(row.src)}</span> : null}</div><div className="v">{kvValue(row) ?? t(CX.none)}</div></div>)}
            </div>
          ) : null}
        </div>
        <div className="col">
          {vm.next ? (
            <div className="card nx">
              <div className="ch"><b>{t(CX.next)}</b><span className="sp" /></div>
              <div className="sg"><b>{vm.next.title}</b>{vm.next.sub ? <span>{t(vm.next.sub)}</span> : null}</div>
              <div className="bt"><span className="btnP" {...go(reach)}><I n="pen" />{t(CX.draft)}</span><span className="btnS" {...go(schedule)}><I n="calendar" />{t(CX.schedule)}</span></div>
              <div className="ns"><I n="lock" /></div>
            </div>
          ) : null}
          {vm.methods.length ? (
            <div className="card">
              <div className="ch"><b>{t(CX.methods)}</b><span className="sp" /></div>
              {(vm.desktopMethods ?? vm.methods).map((m) => <div key={m.icon} className="ct"><span className="cm"><I n={m.icon} /></span><span className="v">{m.value}</span>{m.mail ? <a className="btn3 xs" href={`mailto:${m.value}`}>{t(CX.mail)}</a> : null}<span className="btn3 xs" {...go(() => copy(m.value, m.name))}>{t(CX.copy)}</span></div>)}
            </div>
          ) : null}
          {vm.via ? (
            <div className="card via">
              <div className="ch"><b>{t(CX.via)}</b><span className="sp" /></div>
              <div>{t(vm.via.text)}</div>
              {vm.via.mutual ? <div className="mut"><span className="avs2">{vm.via.mutual.avatars.map((a, k) => <Av key={k} cls={`avM ${a.tone}`} t={a.initial} />)}</span><span>{t(CX.mutual, { names: vm.via.mutual.names })}</span></div> : null}
            </div>
          ) : null}
          {met ? (
            <div className="card" data-ns-contact-met="">
              <div className="ch"><b>{t(CX.met)}</b><span className="sp" /></div>
              <div className="kv2"><div className="l"><span>{t(CX.met)}</span></div><div className="v"><Link href={`/app/events/${encodeURIComponent(met.eventId)}`}>{met.title}</Link>{met.date ? ` · ${met.date}` : ""}</div></div>
              {metRows.map((row, k) => <div key={k} className="kv2"><div className="l"><span>{row.label}</span></div><div className="v">{row.value}{row.small ? <small style={{ display: "block", color: "var(--ink-3)" }}>{row.small}</small> : null}</div></div>)}
            </div>
          ) : null}
        </div>
      </div>
      {sheet === "menu" && !mobile ? (
        <div className="pop nw2-at-more ns-x-network" ref={pop} role="menu">
          {menuItems.map(([icon, label, run], k) => <Fragment key={icon}>{k > 0 && (icon === "link" || (icon === "trash" && !vm.linked)) ? <div className="sep" /> : null}<div className={`mi${icon === "link" || icon === "trash" ? " dng" : ""}`} role="menuitem" {...go(pick(run))}><J n={icon} />{label}</div></Fragment>)}
        </div>
      ) : null}
      {toast ? <div className="tst ns-fixed" role="status"><I n="check" /><span>{t(toast)}</span></div> : null}
    </>
  );

  /* ——— 手机 ——— */
  const nudge = vm.next || why;
  const mobileView = (
    <>
      <div className="mw-nav">{backLink("bk")}<span className="sp" /><span className={`ib3${sheet ? " on" : ""}`} aria-label={t(CX.more)} {...go(() => setSheet("menu"))}><I n="more" /></span></div>
      <div className="card mw-hd c">
        <div className="id"><h2>{vm.name}</h2>{vm.org ? <span>{vm.org}</span> : null}</div>
        <Nums vm={vm} />
      </div>
      <div className="mw-add raised c q4">
        {([["send", CX.reach, reach, true], ["mail", CX.mail, () => { window.location.href = `mailto:${vm.email}`; }, Boolean(vm.email)], ["phone", CX.call, () => { window.location.href = `tel:${vm.phone}`; }, Boolean(vm.phone)], ["plus", CX.logShort, openLog, true]] as const).map(([icon, label, run, ok]) => (
          <div key={icon} className={ok ? undefined : "off"} {...(ok ? go(run) : { "aria-disabled": true })}><span className="ai"><I n={icon} /></span><b>{t(label)}</b></div>
        ))}
      </div>
      {vm.fit ? (
        <div className="card mw-fit"><span className="ic"><I n="target" /></span><div className="m"><b>{t(CX.fitAsk, { label: vm.fit.label })}</b><span>{t(vm.fit.basis)}</span></div>
          <div className="mw-btns"><span className="btn3 xs" {...go(() => void decide("dismiss"))}>{t(CX.fitNo)}</span><span className="btn3 xs p" {...go(() => void decide("accept"))}>{t(CX.fitYes)}</span></div></div>
      ) : nudge ? (
        <div className="card mw-nudge">
          <div className="ctx">{vm.next?.cal ? <span className="mw-cal"><small>{t(vm.next.cal.month)}</small><b>{vm.next.cal.day}</b></span> : <span className="th ic"><I n={vm.next ? "flag" : "target"} /></span>}<div className="m"><b>{vm.next ? t(CX.next) : why ? t(why.title) : ""}</b>{vm.next?.sub ? <span>{t(vm.next.sub)}</span> : null}</div><span /></div>
          {vm.next ? <h4>{vm.next.short ?? vm.next.title}</h4> : null}
          {why?.text ? <p className="mw-p s">{why.mobileText ?? why.text}</p> : null}
          {why?.tags.length ? <div className="pts">{why.tags.map((g, k) => <span key={k} className={`ptag ${g.kind}`}>{t(g.text)}</span>)}</div> : null}
          <div className="ft"><span className="sp" /><span className="btn3 xs" {...go(schedule)}><I n="calendar" />{t(CX.schedule)}</span><span className="btn3 xs p" {...go(reach)}><I n="pen" />{t(CX.draft)}</span></div>
        </div>
      ) : null}
      {vm.timeline.length ? (
        <div className="card"><div className="mw-tl">{vm.timeline.map((e) => <div key={e.id}><span className="ic"><I n={e.icon} /></span><div className="m"><b>{t(e.title)}</b>{e.body ? <span>{e.body}</span> : null}</div><time>{e.date}</time></div>)}</div></div>
      ) : <div className="card"><div className="mw-empty inl"><span>{t(CX.noTimeline)}</span></div></div>}
      <div className="card">
        {vm.mobileProfile.map((row, k) => {
          const value = kvValue(row);
          return <div key={k} className="mw-kv st i"><span className="ic"><I n={row.icon} /></span><span className="l">{t(row.label)}</span>{row.src ? <span className={`mw-src${row.own ? " own" : ""}`}>{t(row.src)}</span> : <span />}<div className={`v${value ? "" : " none"}`}>{value || t(CX.none)}{row.small ? <small>{row.small}</small> : null}</div></div>;
        })}
      </div>
      {met ? (
        <div className="card" data-ns-contact-met="">
          <div className="mw-kv st i"><span className="ic"><I n="ticket" /></span><span className="l">{t(CX.met)}</span><span /><div className="v"><Link href={`/app/events/${encodeURIComponent(met.eventId)}`}>{met.title}</Link>{met.date ? <small>{met.date}</small> : null}</div></div>
          {metRows.map((row, k) => <div key={k} className="mw-kv st i"><span className="ic"><I n={row.icon} /></span><span className="l">{row.label}</span><span /><div className="v">{row.value}{row.small ? <small>{row.small}</small> : null}</div></div>)}
        </div>
      ) : null}
      {vm.methods.length ? (
        <div className="card">{vm.methods.map((m) => (
          <div key={m.icon} className="mw-li nr" {...go(() => (m.icon === "mail" ? (window.location.href = `mailto:${m.value}`) : m.icon === "phone" ? (window.location.href = `tel:${m.value}`) : copy(m.value, m.name)))}>
            <span className="mw-ic"><I n={m.icon} /></span><div className="m"><span>{m.value}</span></div>
            <span className="ib3 s" aria-label={t(CX.copy)} {...go(() => copy(m.value, m.name))} onClick={(e) => { e.stopPropagation(); copy(m.value, m.name); }}><I n="copy" /></span>
          </div>
        ))}</div>
      ) : null}
    </>
  );
  const mobileOverlay = (
    <>
      {sheet === "menu" && mobile ? (
        <>
          <div className="mw-ovl" onClick={() => setSheet(null)} />
          <div className="mw-sheet" role="dialog" aria-label={t(CX.more)}>
            <span className="gr" />
            <div className="sh"><b>{t(CX.more)}</b><span className="sp" /><span className="ib3 xs" aria-label="×" {...go(() => setSheet(null))}><I n="x" /></span></div>
            <div className="mw-obj"><Av cls="avM" t={vm.initial} seed={vm.id} avatar={vm.avatar} /><div className="m"><b>{vm.name}</b>{vm.orgShort ? <span>{vm.orgShort}</span> : null}</div></div>
            <div className="mw-ml">{menuItems.map(([icon, label, run]) => <div key={icon} className="mw-mi" role="menuitem" {...go(pick(run))}><J n={icon === "trash" ? "x" : icon} /><span>{label}</span></div>)}</div>
          </div>
        </>
      ) : null}
      {toast ? <div className="tst mw-tst ns-fixed" role="status"><I n="check" /><span>{t(toast)}</span></div> : null}
    </>
  );

  return (
    <>
      <NsShell active="users" main={desktop} mobile={mobileView} mobileBare mobileOverlay={mobileOverlay} layers={overlays.layers(mobile)} />
    </>
  );
}

/** 根拠 一项：设计稿「根拠：<span>…</span>·<span>…</span>」（项之间是一个「·」文字）。 */
function BasisItem({ first, icon, text }: { first: boolean; icon: string; text: string }) {
  return <>{first ? null : "·"}<span><I n={icon} />{text}</span></>;
}

/** 手机头卡三格：やりとり 回 / 共通の知人 人 / 関係の強さ（没有数据的格不画）。 */
function Nums({ vm }: { vm: NsContactVM | null }) {
  const t = useNsText();
  const pending = vm === null;
  const count = (value: number | undefined, key: string) => pending ? <span data-ns-loading-key={key} data-ns-loading-type="number" style={{ display: "inline-block", position: "relative", verticalAlign: "top", font: "inherit", color: "inherit", letterSpacing: "inherit" }}><span aria-hidden="true" style={{ visibility: "hidden", font: "inherit" }}>0</span><span style={{ position: "absolute", left: 0, right: 0, top: "50%", height: "1em", transform: "translateY(-50%)", display: "flex", font: "inherit" }}><NsBone w="100%" h="100%" r={3} /></span></span> : <span data-ns-loading-key={key} data-ns-loading-type="number" style={{ display: "contents", font: "inherit", color: "inherit" }}>{value}</span>;
  const cells: ReactNode[] = [<div key="talk"><span>{t(CX.numTalk)}</span><b>{count(vm?.interactions,"contact-interactions")}{t(CX.numTalkUnit) ? <small>{t(CX.numTalkUnit)}</small> : null}</b></div>];
  if (pending || vm?.mutual !== null) cells.push(<div key="mutual"><span>{t(CX.numMutual)}</span><b>{count(vm?.mutual ?? undefined,"contact-mutual")}{t(CX.numMutualUnit) ? <small>{t(CX.numMutualUnit)}</small> : null}</b></div>);
  if (pending || vm?.strength) cells.push(<div key="rel"><span>{t(CX.numStrength)}</span><span className="mw-pips">{[0, 1, 2].map((k) => <i key={k} className={!pending && k < (vm?.strength ?? 0) ? "on" : ""}>{pending?<NsBone w="100%" h="100%" r="50%"/>:null}</i>)}</span></div>);
  return <div className="mw-nums" style={cells.length === 3 ? undefined : ({ ["--n" as string]: cells.length } as React.CSSProperties)}>{cells}</div>;
}

/** 设计稿 loading()：骨架与真实布局同形（头卡两行 + 三格 → 四个动作块半透明不可点 → 提醒卡 → 时间线）。 */
function MobileLoading({ backLink }: { backLink: ReactNode }) {
  const t = useNsText();
  const B = (w: string, c = "") => <span className={`bone${c ? ` ${c}` : ""}`} style={{ width: w }} />;
  return (
    <>
      <div className="mw-nav">{backLink}<span className="sp" /><span className="ib3"><I n="more" /></span></div>
      <div className="card mw-hd c"><div className="mw-bones">{B("46%", "t")}{B("70%")}</div>
        <div className="mw-nums">{[0, 1, 2].map(k => <div key={k}><div className="mw-bones">{B("60%")}{B("40%", "t")}</div></div>)}</div></div>
      <div className="mw-add raised c q4">{([["send", CX.reach], ["mail", CX.mail], ["phone", CX.call], ["plus", CX.logShort]] as const).map(([icon, label]) => <div key={icon} className="off"><span className="ai"><I n={icon} /></span><b>{t(label)}</b></div>)}</div>
      <div className="card mw-nudge"><div className="ctx"><span className="bone th" /><div className="mw-bones">{B("40%")}{B("64%")}</div><span /></div><div className="mw-bones">{B("80%", "t")}{B("56%")}</div></div>
      <div className="card"><div className="mw-tl">{[0, 1, 2].map((k) => <div key={k}><span className="bone c ic" /><div className="mw-bones">{B("58%")}{B("86%")}</div></div>)}</div></div>
    </>
  );
}

/** The fixed desktop profile and timeline frame remain visible during the read. */
function DesktopLoading({ backLink }: { backLink: ReactNode }) {
  const t = useNsText();
  return <>{backLink}
    <div className="card pf" aria-busy="true">
      <span className="avM xl"><NsBone w="100%" h="100%" r="50%" /></span>
      <div className="m"><h2><NsBone w="10ch" h="1lh" /></h2><div className="co"><NsBone w="18ch" h="1lh" /></div></div>
      <div className="acts"><span className="ib3" aria-disabled="true"><I n="more" /></span><span className="btnP" aria-disabled="true"><I n="send" />{t(CX.reach)}</span></div>
    </div>
    <div className="grid p2"><div className="col"><div className="card" aria-busy="true">
      <div className="ch"><b>{t(CX.timeline)}</b><span className="sp" /><span className="btn3 xs" aria-disabled="true"><I n="plus" />{t(CX.log)}</span></div>
      <div className="tl">{[0, 1, 2].map(k => <div className="ti" key={k}><span className="ic"><NsBone w="100%" h="100%" r="50%" /></span><div><b><NsBone w="12ch" h="1lh" /></b><p><NsBone w="20ch" h="1lh" /></p></div><span className="d"><NsBone w="5ch" h="1lh" /></span></div>)}</div>
    </div></div><div className="col" /></div>
  </>;
}
