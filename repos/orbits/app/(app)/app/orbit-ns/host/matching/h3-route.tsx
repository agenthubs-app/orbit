import { nsDesignFixtureOn, nsEnabledPages, nsKeepsOld } from "../../ns-routes";
import { NsHostMatching } from "./NsHostMatching";
import { NsHostPeople } from "../people/NsHostPeople";

/** Shared operations route calls this before its overview/legacy dispatch.
 * Returns null for every tab outside H3. Auth remains in the existing route.
 */
export async function renderHostH3(eventId:string, search:Record<string,string|string[]|undefined>) {
 const tab=Array.isArray(search.tab)?search.tab[0]:search.tab;
 if(tab!=="matching"&&tab!=="people")return null;
 const key=tab==="matching"?"hostMatching":"hostPeople";
 if(!nsEnabledPages().includes(key)||nsKeepsOld(key,search))return null;
 const name=typeof search.nsfx==="string"?search.nsfx:tab==="matching"?"empty":"many";
 if(tab==="matching"){
  if(nsDesignFixtureOn(key)){
   const {nsHostMatchingDesignFixture}=await import("../../../../../../shared/mock/ns-design/host-matching");
   return <NsHostMatching eventId={eventId} fixture={nsHostMatchingDesignFixture(name)} />;
  }
  return <NsHostMatching eventId={eventId} />;
 }
 if(nsDesignFixtureOn(key)){
  const {nsHostPeopleDesignFixture}=await import("../../../../../../shared/mock/ns-design/host-people");
  return <NsHostPeople eventId={eventId} fixture={nsHostPeopleDesignFixture(name)} />;
 }
 return <NsHostPeople eventId={eventId} />;
}
