"use client";

import type { CSSProperties, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { NsShell } from "../NsShell";
import { NsBone } from "../ns-loading";
import { I, useNsText } from "../ns-ui";
import { go } from "../overlays/ns-overlay";
import { H4Frame, H4Title } from "./checkin/H4Frame";
import { KX } from "./checkin/checkin-copy";
import { SX } from "./setup/setup-copy";
import { MX } from "./matching/matching-copy";
import { RX } from "./report/report-copy";
import { FX } from "./form/form-copy";
import { CX } from "./center/center-copy";
import { HOST_SCOPE } from "./host-parts";
import type { HostHeadVM } from "./console/console-vm";

const PENDING_HEAD: HostHeadVM = { title: "", when: "", cover: null, status: "", tone: "plain", numbers: [] };
const SECTION_TITLES = { matching: MX.matching, people: MX.people, checkin: KX.title, setup: SX.title, report: RX.report };

/** Same host frame as the settled sections; no overview read or action runs here. */
export function NsHostSectionLoading({ eventId, tab, body = null }: { eventId: string; tab: keyof typeof SECTION_TITLES; body?: ReactNode }) {
  return <H4Frame eventId={eventId} head={PENDING_HEAD} tab={tab} rcol={tab === "setup" ? 400 : 340} desktop={body}
    mobile={<><H4Title eventId={eventId} head={PENDING_HEAD} title={SECTION_TITLES[tab]} />{body}</>} />;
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
