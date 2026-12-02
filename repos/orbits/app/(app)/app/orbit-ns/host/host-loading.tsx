"use client";

import type { CSSProperties, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { NsShell } from "../NsShell";
import { NsBone } from "../ns-loading";
import { I, useNsText, type NsMsg } from "../ns-ui";
import { go } from "../overlays/ns-overlay";
import { H4Frame, H4Title } from "./checkin/H4Frame";
import { KX } from "./checkin/checkin-copy";
import { SX } from "./setup/setup-copy";
import { MX } from "./matching/matching-copy";
import { RX } from "./report/report-copy";
import { FX } from "./form/form-copy";
import { CX } from "./center/center-copy";
import { HOST_SCOPE, HostBand, HostHeader, HostMobileNav, HostMobileHub } from "./host-parts";
import { HX } from "./console/console-copy";
import { ConsoleActions, ConsoleTrend, ConsoleLink, ConsoleMix } from "./console/ConsoleOverview";
import { pendingConsole } from "./console/console-pending";
import type { HostHeadVM } from "./console/console-vm";

const PENDING_HEAD: HostHeadVM = { title: "", when: "", cover: null, status: "", tone: "plain", numbers: [] };
const SECTION_TITLES = { overview: HX.overview, matching: MX.matching, people: MX.people, checkin: KX.title, setup: SX.title, report: RX.report };

/** Same host frame as the settled sections; no overview read or action runs here. */
export function NsHostSectionLoading({ eventId, tab, body, head = PENDING_HEAD }: { eventId: string; tab: keyof typeof SECTION_TITLES; body?: ReactNode; head?: HostHeadVM }) {
  const router = useRouter();
  const content = (mobile: boolean) => body === undefined && ["overview", "matching", "people"].includes(tab)
    ? <HostContentLoading eventId={eventId} tab={tab} mobile={mobile} /> : body;
  const back = () => router.push(`/app/events/${encodeURIComponent(eventId)}/operations?legacy=1`);
  return <H4Frame eventId={eventId} head={head} tab={tab} rcol={tab === "setup" ? 400 : 340} desktop={content(false)}
    mobile={<>{tab === "overview" ? <><HostMobileNav menu={false} onMenu={back} onCohosts={() => router.push(`/app/events/${encodeURIComponent(eventId)}/operations?drawer=cohosts`)} /><HostHeader head={head} mobile onMenu={back} onCohosts={() => router.push(`/app/events/${encodeURIComponent(eventId)}/operations?drawer=cohosts`)} /></> : <H4Title eventId={eventId} head={head} title={SECTION_TITLES[tab]} />}{content(true)}</>} />;
}

/** Host loading-board row sizes; only data slots are unknown, never numeric zero. */
function HostContentLoading({ eventId, tab, mobile }: { eventId: string; tab: keyof typeof SECTION_TITLES; mobile: boolean }) {
  const title = tab === "overview" ? HX.todo : tab === "matching" ? MX.matching : MX.people;
  const side = tab === "matching" ? MX.conditions : tab === "people" ? MX.setup : HX.trend;
  const t = useNsText();
  if (tab === "overview") {
    const vm = pendingConsole(eventId), noop = () => undefined;
    const actions = <ConsoleActions vm={vm} mobile={mobile} onAction={noop} />;
    const trend = <ConsoleTrend vm={vm} mobile={mobile} />;
    const mix = <ConsoleMix vm={vm} mobile={mobile} />;
    const link = <ConsoleLink vm={vm} mobile={mobile} onCopy={noop} onQr={noop} />;
    return <div aria-busy="true"><HostBand loading progress={vm.progress} mobile={mobile} />{mobile ? <>{actions}{trend}{mix}{link}<HostMobileHub eventId={eventId} /></> : <div className="grid"><div className="col">{actions}{mix}</div><div className="col">{trend}{link}</div></div>}</div>;
  }
  const rows = (count: number) => Array.from({ length: count }, (_, i) => mobile
    ? <div className="mw-sk" key={i}><span className="bone c" /><div><span className="bone" style={{ width: "72%" }} /><span className="bone" style={{ width: "46%" }} /></div><NsBone w="2em" h="1em" /></div>
    : <div className="hs2-skl in" key={i}><span className="bone c" /><span className="g"><span className="bone w60" /><span className="bone w30" /></span><NsBone w="2em" h="1em" /></div>);
  const card = (label: NsMsg, count: number) => mobile
    ? <><div className="mw-sec"><b>{t(label)}</b><span className="sp" /><NsBone w="2em" h="1em" /></div><div className="card mw-list">{rows(count)}</div></>
    : <div className="card"><div className="ch"><b>{t(label)}</b><span className="sp" /><NsBone w="2em" h="1em" /></div>{rows(count)}</div>;
  const band = <div className={mobile ? "card mw-band" : "card hs3-band"}><div className={mobile ? "mw-bones" : "say"}><NsBone w="6em" h="1em" /><p><NsBone w="16em" h="1em" /></p><NsBone w="12em" h="1em" /></div><div className="fig"><NsBone w="12em" h={48} /></div></div>;
  const tables = <div className={mobile ? "mw-stack l" : "hs2-tg"}>{[0, 1, 2].map(i => mobile ? <div className="mw-bones" key={i}><span className="bone t" style={{ width: "34%" }} />{rows(3)}</div> : <div className="hs2-tb" key={i}><div className="th"><NsBone w="4em" h="1em" /><span className="sp" /><NsBone w="2em" h="1em" /></div>{rows(3)}</div>)}</div>;
  const main = tab === "matching" ? <div className={mobile ? "card mw-stack" : "card"}>{tables}</div> : card(title, 6);
  return <div aria-busy="true">{band}{mobile ? <>{main}{card(side, 3)}</> : <div className="grid"><div className="col">{main}</div><div className="col">{card(side, 3)}</div></div>}</div>;
}

/** Creation/editing are known from the URL even before the form resource arrives. */
export function NsHostFormLoading({ mode }: { mode: "create" | "edit" }) {
  const t = useNsText(), router = useRouter();
  const back = () => router.push("/app/events/center");
  const title = t(mode === "create" ? FX.createTitle : FX.editTitle);
  const tag = <span className="ptag plain"><NsBone w="4em" h="1em" /></span>;
  const buttons = <><span className="btnS" {...go(() => undefined, true)}>{t(FX.saveDraft)}</span><span className="btnP" {...go(() => undefined, true)}>{t(mode === "create" ? FX.toPublish : FX.saveChanges)}</span></>;
  return <NsShell active="host" rootClass={HOST_SCOPE} mainStyle={{ "--rcol": "400px" } as CSSProperties} mobileBare
    main={<><div className="back" {...go(back)}><I n="left" />{t(FX.back)}</div><div className="hs2-ttl"><h2>{title}</h2>{tag}<span className="sub" /><span className="sp" />{buttons}</div></>}
    mobile={<><div className="mw-nav"><span className="bk" {...go(back)}><I n="left" />{t(FX.back)}</span><span className="sp" /></div><div className="mw-top"><h2>{title}</h2>{tag}</div></>}
    mobileOverlay={<div className="mw-actbar"><div className="bts">{buttons}</div></div>} />;
}

export function NsHostCenterLoading() {
  const t = useNsText();
  return <NsShell active="host" rootClass={HOST_SCOPE} mobileTop={false}
    main={<div className="phd"><div className="r1"><h2>{t(CX.title)}</h2></div></div>}
    mobile={<div className="mw-top"><h2>{t(CX.title)}</h2></div>} />;
}
