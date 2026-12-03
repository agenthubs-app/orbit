"use client";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { applyAccountAppearanceToElement, readAccountAppearanceFromElement, accountAppearanceCookieString } from "../../../../../../features/account-appearance/cookie";
import { ACCOUNT_ACCENT_CODES, type AccountAppearance } from "../../../../../../features/account-appearance/contract";
import { readNsAppearancePreference, saveNsAppearancePreference } from "./appearance-live";
import type { AccountAppearancePreferenceSaveInput } from "../../../../../../features/account-appearance/contract";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { getOrbitThemePreference, setOrbitThemePreference, type OrbitThemePreference } from "../../../orbit-theme";
import { I, useNsText } from "../../ns-ui";
import { go } from "../../overlays/ns-overlay";
import { NsSettingsPage, type NsSettingsMe } from "../NsSettingsFrame";
import { SettingsCard } from "../settings-parts";
import { GToast } from "../g1d-parts";
import { ST_G1D as C } from "../settings-copy";
export function NsAppearanceScreen({ me }: { me?: NsSettingsMe }) {
 const fixture=Boolean(me),t=useNsText();const {language,setLanguage}=useOrbitLanguage();
 const [theme,setTheme]=useState<OrbitThemePreference>("system");
 const [appearance,setAppearance]=useState<AccountAppearance>({accent:"indigo",background:"accent"});
 const [ready,setReady]=useState(fixture),[failed,setFailed]=useState(false),[saved,setSaved]=useState(fixture);
 const version=useRef<string|null>(null), pending=useRef(false), retry=useRef<AccountAppearancePreferenceSaveInput|null>(null);
 const read=async()=>{const value=await readNsAppearancePreference();version.current=value.updatedAt;return value;};
 useEffect(()=>{setTheme(fixture?"system":getOrbitThemePreference());setAppearance(readAccountAppearanceFromElement(document.documentElement));if(fixture)return;let alive=true;void read().then(v=>{if(alive){setAppearance({accent:v.accent,background:v.background});applyAccountAppearanceToElement(document.documentElement,v);setReady(true);}}).catch(()=>{if(alive)setFailed(true);});return()=>{alive=false;};},[fixture]);
 const persist=async(input:AccountAppearancePreferenceSaveInput)=>{
  if(pending.current)return;
  pending.current=true;setReady(false);setFailed(false);retry.current=input;
  try {
   const result=await saveNsAppearancePreference(input);
   if(result.state==="conflict"){
    const latest=await read();retry.current={...input,expectedUpdatedAt:latest.updatedAt,mutationId:crypto.randomUUID()};
    throw Error("Appearance changed in another session");
   }
   version.current=result.receipt.updatedAt;retry.current=null;
   document.cookie=accountAppearanceCookieString(input,location.protocol==="https:");setSaved(true);
  } catch {setFailed(true);} finally {pending.current=false;setReady(true);}
 };
 const change=(next:AccountAppearance)=>{
  if(!ready||pending.current)return;
  setAppearance(next);applyAccountAppearanceToElement(document.documentElement,next);setFailed(false);
  if(fixture){setSaved(true);return;}
  void persist({...next,expectedUpdatedAt:version.current,mutationId:crypto.randomUUID()});
 };
 const themes=[{key:"light" as const,label:C.light,cls:""},{key:"dark" as const,label:C.dark,cls:"dk"},{key:"system" as const,label:C.system,cls:"sys"}];
 const accents=[{key:"plum" as const,label:C.plum,hex:"#6E628A"},{key:"indigo" as const,label:C.indigo,hex:"#4F5BD5"},{key:"teal" as const,label:C.teal,hex:"#1F7F73"},{key:"coral" as const,label:C.coral,hex:"#C4573F"},{key:"graphite" as const,label:C.graphite,hex:"#3B3A42"}];
 const mini=(mobile:boolean,cls="",accent?:string)=>mobile?<div className={`mwg-mini ${cls}`} style={accent?{"--k":accent} as CSSProperties:undefined}><i/><div className="b"><u className="k"/><u/><u/><u/></div></div>:<div className={`st2-mini ${cls}`} data-k={accent}><div className="r"><i/><i/><i/><i/></div><div className="b"><i className="w"/><i/><i/><i/><i/></div></div>;
 const check=<span className="ck"><I n="check"/></span>;
 const body=(mobile:boolean)=><>
  <SettingsCard title={C.language} right={mobile?null:<span>{t(C.d170)}</span>}>{mobile?<div className="mw-stack"><p className="mw-p s">{t(C.d170)}</p>{langs(true)}</div>:langs(false)}</SettingsCard>
  <SettingsCard title={C.theme}><div className={mobile?"mw-tiles":"st2-tiles"} data-ns-loading-static="appearance-theme">{themes.map(v=>mobile?<div className={theme===v.key?"on":""} key={v.key} {...go(()=>{setOrbitThemePreference(v.key);setTheme(v.key);setSaved(true);})}>{mini(true,v.cls)}<b>{t(v.label)}</b>{v.key==="system"?<span>{t(C.d171)}</span>:null}</div>:<div className={`ocard st2-tile ${theme===v.key?"on":""}`} key={v.key} {...go(()=>{setOrbitThemePreference(v.key);setTheme(v.key);setSaved(true);})}>{mini(false,v.cls)}<div className="lb"><b>{t(v.label)}</b>{v.key==="system"?<span>{t(C.d172)}</span>:null}{check}</div></div>)}</div></SettingsCard>
  <SettingsCard title={C.accent} right={mobile?null:<span>{t(C.d173)}</span>}>{mobile?<div className="mw-stack"><p className="mw-p s">{t(C.d173)}</p>{colors(true)}</div>:colors(false)}</SettingsCard>
  <SettingsCard title={C.background}><div className={mobile?"mw-tiles c2":"st2-tiles c2"} data-ns-loading-static="appearance-background">{[{key:"accent" as const,cls:"tn",label:C.matchAccent,sub:C.tintBackground},{key:"neutral" as const,cls:"nt",label:C.neutral,sub:C.grayBackground}].map(v=>mobile?<div data-bgk={v.cls} key={v.key} className={appearance.background===v.key?"on":""} {...go(()=>change({...appearance,background:v.key}),!ready)}>{mini(true,v.cls)}<b>{t(v.label)}</b><span>{t(v.sub)}</span></div>:<div data-bgk={v.cls} key={v.key} className={`ocard st2-tile ${appearance.background===v.key?"on":""}`} {...go(()=>change({...appearance,background:v.key}),!ready)}>{mini(false,v.cls)}<div className="lb"><b>{t(v.label)}</b><span>{t(v.sub)}</span>{check}</div></div>)}</div></SettingsCard>
 </>;
 const langs=(mobile:boolean)=><div className={mobile?"mw-tiles":"st2-tiles"} data-ns-loading-static="appearance-language">{[{key:"ja" as const,native:C.nativeJa,sub:C.japanese},{key:"en" as const,native:C.nativeEn,sub:C.english},{key:"zh" as const,native:C.nativeZh,sub:C.chinese}].map(v=><div key={v.key} className={mobile?language===v.key?"on":"":`ocard st2-lang ${language===v.key?"on":""}`} {...go(()=>setLanguage(v.key))}>{mobile?<><b>{t(v.native)}</b><span>{t(v.sub)}</span></>:<><div><b>{t(v.native)}</b><span>{t(v.sub)}</span></div>{check}</>}</div>)}</div>;
 const colors=(mobile:boolean)=><div className={mobile?"mw-tiles":"st2-tiles c5"} data-ns-loading-static="appearance-accent">{accents.filter(v=>ACCOUNT_ACCENT_CODES.includes(v.key)).map(v=><div data-k={mobile?undefined:v.key} data-acc={v.key} className={mobile?appearance.accent===v.key?"on":"":`ocard st2-tile sm ${appearance.accent===v.key?"on":""}`} key={v.key} {...go(()=>change({...appearance,accent:v.key}),!ready)}>{mini(mobile,mobile?"":"s",mobile?v.hex:v.key)}{mobile?<b>{t(v.label)}</b>:<div className="lb st2-sw"><i/><b>{t(v.label)}</b>{check}</div>}</div>)}</div>;
 const error=failed?<div className="bnr" role="alert"><I n="flag"/>{t(C.d174)}<span className="btn3 xs" {...go(()=>{if(retry.current)void persist(retry.current);else void read().then(v=>{setAppearance(v);applyAccountAppearanceToElement(document.documentElement,v);setReady(true);setFailed(false);}).catch(()=>setFailed(true));})}>{t(C.d161)}</span></div>:null;
 return <NsSettingsPage on="appearance" title={C.appearance} desc={C.appearanceDesc} me={me} body={<>{error}{body(false)}</>} mobile={<>{error}{body(true)}</>} over={saved?<GToast mobile={false}>{t(C.d164)}</GToast>:null} mobileOver={saved?<GToast mobile>{t(C.d164)}</GToast>:null}/>;
}
