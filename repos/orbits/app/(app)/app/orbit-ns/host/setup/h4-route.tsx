import {nsDesignFixtureOn,nsEnabledPages,nsKeepsOld} from "../../ns-routes";
import {NsHostSetup} from "./NsHostSetup";
import {NsHostCheckin} from "../checkin/NsHostCheckin";
type Search=Record<string,string|string[]|undefined>;
export async function renderHostH4Setup(eventId:string,search:Search) {
 if(search.tab!=="setup"||!nsEnabledPages().includes("hostSetup")||nsKeepsOld("hostSetup",search))return null;
 if(nsDesignFixtureOn("hostSetup")) {const {nsHostSetupDesignFixture}=await import("../../../../../../shared/mock/ns-design/host-setup");return <NsHostSetup eventId={eventId} fixture={nsHostSetupDesignFixture(typeof search.nsfx==="string"?search.nsfx:"published")} />;}
 return <NsHostSetup eventId={eventId} />;
}
export async function renderHostH4Checkin(eventId:string,search:Search) {
 if(!nsEnabledPages().includes("hostCheckin")||nsKeepsOld("hostCheckin",search))return null;
 if(nsDesignFixtureOn("hostCheckin")){const {nsHostCheckinDesignFixture}=await import("../../../../../../shared/mock/ns-design/host-checkin");return <NsHostCheckin eventId={eventId} fixture={nsHostCheckinDesignFixture(typeof search.nsfx==="string"?search.nsfx:"before")} />;}
 return <NsHostCheckin eventId={eventId} />;
}
