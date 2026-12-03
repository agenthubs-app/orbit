import { nsDesignFixtureOn,nsEnabledPages,nsKeepsOld } from "../../ns-routes";
import { NsHostReport } from "./NsHostReport";
import { NsHostCohosts } from "../cohosts/NsHostCohosts";
/** Auth remains owned by operations/page.tsx. H5 claims only report or the explicit cohosts drawer. */
export async function renderHostH5(eventId:string,search:Record<string,string|string[]|undefined>){
 const cohosts=search.drawer==="cohosts",key=cohosts?"hostCohosts":"hostReport";
 if(!cohosts&&search.tab!=="report")return null;
 if(!nsEnabledPages().includes(key)||nsKeepsOld(key,search))return null;
 // Explicit local review on the coordinator's existing fixture-enabled server.
 // nsEnabledPages still owns rollout; this never opts H5 into NS_LIVE_READY.
 const fixtureOn=nsDesignFixtureOn(key)&&search.nsfx!=="live";
 if(cohosts){
  if(fixtureOn){
   const {nsHostCohostsDesignFixture}=await import("../../../../../../shared/mock/ns-design/host-cohosts");
   const {nsHostReportDesignFixture}=await import("../../../../../../shared/mock/ns-design/host-report");
   return <NsHostCohosts key={`${eventId}:${typeof search.nsfx==="string"?search.nsfx:"found"}`} eventId={eventId} fixture={nsHostCohostsDesignFixture(typeof search.nsfx==="string"?search.nsfx:"found")} reportFixture={search.tab==="report"?nsHostReportDesignFixture(typeof search.nsfx==="string"&&["before","all","me","meNP"].includes(search.nsfx)?search.nsfx:search.view==="mine"||search.view==="me"?"me":"all"):undefined} />;
  }
  return <NsHostCohosts key={eventId} eventId={eventId} />;
 }
 const view=search.view==="mine"||search.view==="me"?"mine":"all";
 if(fixtureOn){const {nsHostReportDesignFixture}=await import("../../../../../../shared/mock/ns-design/host-report");return <NsHostReport eventId={eventId} view={view} fixture={nsHostReportDesignFixture(typeof search.nsfx==="string"?search.nsfx:view==="mine"?"me":"before")} />;}
 return <NsHostReport eventId={eventId} view={view} />;
}
