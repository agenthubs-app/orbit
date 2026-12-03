import assert from "node:assert/strict";
import test from "node:test";
import { nsDesignFixtureOn, nsPageFor, NS_PAGES } from "../../app/(app)/app/orbit-ns/ns-routes";
import { searchGroups, searchResultForFilter } from "../../app/(app)/app/orbit-ns/global/search-vm";
import type { GlobalSearchResponse } from "../../shared/contract/global-search";
test("global search fixture is opt-in and cannot activate in production",()=>{
 assert.equal(nsDesignFixtureOn("search",{NODE_ENV:"production",ORBIT_REDESIGN_MOCK:"ns-search"}),false);
 assert.equal(nsDesignFixtureOn("search",{NODE_ENV:"development",ORBIT_REDESIGN_MOCK:"ns-network"}),false);
 assert.equal(nsDesignFixtureOn("search",{NODE_ENV:"development",ORBIT_REDESIGN_MOCK:"ns-search"}),true);
});
test("global overlay key never claims an application page",()=>{
 for(const route of ["/app/contacts","/app/agent","/app/settings","/app/home","/app/account/login"]){
  assert.equal(NS_PAGES.search.test(route),false);
  assert.notEqual(nsPageFor(route,["search"]),"search");
 }
});
test("search projection honors the chosen type without changing the server answer",()=>{
 const result:GlobalSearchResponse={query:"q",types:["people","events","conversations"],people:{total:1,items:[{contactId:"p",name:"Person",initial:"P",highlights:[],href:"/app/contacts/p"}]},events:{total:1,items:[{eventId:"e",title:"Event",emoji:"",startsAt:"2026-12-01",note:"",highlights:[],href:"/app/events/e"}]},conversations:{total:1,items:[{id:"c",kind:"iorbit",title:"Conversation",subtitle:"",highlights:[],href:"/app/agent"}]},semantic:{available:false,enabled:false},searchedPeople:1,examples:[],suggestions:[],alternatives:[]};
 assert.deepEqual(searchGroups(result,"events"),{people:[],events:result.events.items,conversations:[]});
 assert.deepEqual(searchGroups(null,"all"),{people:[],events:[],conversations:[]});
 assert.equal(result.people.total,1);
});


test("people-only empty state excludes conversation hits without mutating the answer",()=>{
 const result:GlobalSearchResponse={query:"q",types:["people","conversations"],people:{total:0,items:[]},events:{total:0,items:[]},conversations:{total:1,items:[{id:"c",kind:"iorbit",title:"Conversation",subtitle:"",highlights:[],href:"/app/agent"}]},semantic:{available:false,enabled:false},searchedPeople:1,examples:[],suggestions:[],alternatives:[]};
 const people=searchResultForFilter(result,"people")!;
 assert.equal(people.people.items.length,0);
 assert.equal(people.conversations?.items.length,0);
 assert.equal(result.conversations?.items.length,1);
 assert.equal(searchResultForFilter(result,"all"),result);
 assert.equal(searchResultForFilter(null,"people"),null);
});

test("⌘K uses the new panel only when the search key is on (12-02: search is live-ready, so production follows ORBIT_NS)",async()=>{
 const { nsEnabledPages } = await import("../../app/(app)/app/orbit-ns/ns-routes");
 const { nsUsesNewPalette } = await import("../../app/(app)/app/orbit-ns/ns-pages-context");
 assert.equal(nsUsesNewPalette(nsEnabledPages({ORBIT_NS:"all",NODE_ENV:"production",ORBIT_REDESIGN_MOCK:"all"})),true);
 assert.equal(nsUsesNewPalette(nsEnabledPages({ORBIT_NS:"network,home",NODE_ENV:"production"})),false);
 assert.equal(nsUsesNewPalette(nsEnabledPages({ORBIT_NS:"network,home",NODE_ENV:"development",ORBIT_REDESIGN_MOCK:"all"})),false);
 assert.equal(nsUsesNewPalette(nsEnabledPages({ORBIT_NS:"search",NODE_ENV:"development",ORBIT_REDESIGN_MOCK:"ns-search"})),true);
 // NsShell wires both branches off that one switch: the new hook stays inert, the old palette renders.
 const { readFileSync } = await import("node:fs");
 const shell = readFileSync(new URL("../../app/(app)/app/orbit-ns/NsShell.tsx", import.meta.url), "utf8");
 assert.match(shell, /const newPalette = nsUsesNewPalette\(useNsPages\(\)\);/u);
 assert.match(shell, /useNsCommandPalette\(newPalette && palette, \(\) => setPalette\(false\), newPalette\)/u);
 assert.match(shell, /\{newPalette \? null : <Orbit2026Scope language=\{language\}><CommandPalette open=\{palette\} onClose=\{\(\) => setPalette\(false\)\} \/><\/Orbit2026Scope>\}/u);
 const layout = readFileSync(new URL("../../app/(app)/app/layout.tsx", import.meta.url), "utf8");
 assert.match(layout, /<NsPagesProvider pages=\{nsPages\}>/u);
});
