"use client";

import { useRouter } from "next/navigation";
import { I, useNsText } from "../../ns-ui";
import { NsSettingsPage, type NsSettingsMe } from "../NsSettingsFrame";
import { SettingsButton, SettingsCard } from "../settings-parts";
import { ST_G1C as C } from "../settings-copy";

/** settings #22: independent read-failure board. Normal notifications retain the old page pending the cap contract. */
export function NsNotificationFailureScreen({ me }: { me: NsSettingsMe }) {
  const t = useNsText();
  const router = useRouter();
  const refresh = <SettingsButton text={C.refresh} onClick={() => router.refresh()} />;
  const bones = (n: number, mobile: boolean) => Array.from({ length: n }, (_, i) => mobile
    ? <div className="mw-sw" key={i}><div className="m"><span className="bone" style={{ width: `${60 - i * 8}%`, height: 14 }} /><span className="bone" style={{ width: `${40 - i * 4}%`, height: 10 }} /></div><span className="bone" style={{ width: 44, height: 26 }} /></div>
    : <div className="st2-bones" key={i}><span className="bone t" /><span className="bone m" /></div>);
  const cards = (mobile: boolean) => <><SettingsCard title={C.push}>{bones(4, mobile)}</SettingsCard><SettingsCard title={C.quiet}>{bones(2, mobile)}</SettingsCard></>;
  const rail = (mobile: boolean) => <SettingsCard title={C.secretary}><p className={mobile ? "mw-p s" : "st2-s12"}>{t(C.secretaryHint)}</p></SettingsCard>;
  return <NsSettingsPage on="notifications" title={C.notifications} desc={C.notificationSub} me={me}
    body={<><div className="bnr bad"><I n="flag" />{t(C.notificationFailed)}<span className="sp" />{refresh}</div><div className="st2-cols"><div className="st2-col">{cards(false)}</div><div className="st2-col">{rail(false)}</div></div></>}
    mobile={<><div className="bnr"><I n="flag" /><span>{t(C.notificationFailed)}</span>{refresh}</div>{cards(true)}{rail(true)}</>} />;
}
