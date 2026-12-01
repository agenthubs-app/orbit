"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useOrbitLanguage } from "../../orbit-language-context";
import { nsDesignFixtureOn } from "../ns-routes";
import { useMobile } from "../overlays/ns-overlay";
import { NsGlobalFixtureBackdrop } from "./NsGlobalFixtureBackdrop";
import { NsMatchFieldsConfirm } from "./NsMatchFieldsConfirm";
type Fixture=typeof import("../../../../../shared/mock/ns-design/global-matchfields");
export function useNsMatchFieldsFixture(active:boolean):{desktop?:ReactNode;mobile?:ReactNode} {
 const mobile=useMobile();const {language}=useOrbitLanguage();const [fixture,setFixture]=useState<Fixture|null>(null);
 const on=active&&nsDesignFixtureOn("search",{NODE_ENV:process.env.NODE_ENV,ORBIT_REDESIGN_MOCK:process.env.NEXT_PUBLIC_ORBIT_NS_GLOBAL_FIXTURE});
 const scenario=on&&typeof window!=="undefined"?new URLSearchParams(window.location.search).get("nsmf"):null;
 useEffect(()=>{if(!scenario||!["inferred","edit","miss","fail"].includes(scenario))return;let alive=true;void import("../../../../../shared/mock/ns-design/global-matchfields").then(fx=>{if(alive)setFixture(fx);});return()=>{alive=false;};},[scenario]);
 if(!fixture||!scenario)return {};
 const props={...fixture.nsMatchFieldsFixture(scenario),lang:language,t:(copy:{ja:string;zh:string;en:string})=>copy[language],updatedAt:null,save:fixture.saveFixtureMatchFields,onDone:()=>setFixture(null)};
 return {desktop:<><NsGlobalFixtureBackdrop nodes={fixture.matchBackground.desktop}/>{!mobile?<NsMatchFieldsConfirm {...props} mobile={false}/>:null}</>,mobile:<><NsGlobalFixtureBackdrop nodes={fixture.matchBackground.mobile}/>{mobile?<NsMatchFieldsConfirm {...props} mobile/>:null}</>};
}
