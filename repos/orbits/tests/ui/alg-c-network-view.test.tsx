import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {createRequire} from "node:module";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {build} from "esbuild";

async function renderView(basis: "none" | "profile") {
  const code = await build({stdin: {contents: `export {NsNetworkView} from './app/(app)/app/orbit-ns/network/NsNetworkScreen';`,resolveDir: process.cwd(),loader: "tsx"}, outfile: "/private/tmp/ALG-C/network-view.cjs",bundle: true,packages: "external",format: "cjs",write:false,jsx:"automatic",logLevel:"silent",loader:{".css":"empty"},
    plugins:[{name:"view-boundaries",setup(b){
      b.onLoad({filter:/NsNetworkScreen\.tsx$/},args=>({contents:readFileSync(args.path,"utf8")+'\nexport {NsNetworkView};',loader:"tsx",resolveDir:resolve(args.path,"..")}));
      b.onResolve({filter:/(?:NsShell|ns-ui|ns-avatar|NsNetworkActions|NsNetworkFilters|network-live|ContactDrawer|orbit-language-context|next\/navigation|next\/link|AddContactDoors)$/},args=>({path:args.path,namespace:"stub"}));
      b.onLoad({filter:/.*/,namespace:"stub"},args=>({contents:
        args.path.endsWith("NsShell")?'export const NsShell=({main,mobile,mobileOverlay})=><><section data-desktop>{main}</section><section data-mobile>{mobile}{mobileOverlay}</section></>;':
        args.path.endsWith("ns-ui")?'export const I=()=>null;export const useNsText=()=>v=>typeof v==="string"?v:v?.ja??"";':
        args.path.endsWith("ns-avatar")?'export const Av=()=>null;':
        args.path.endsWith("NsNetworkActions")?'export const NsNetworkActions=({children})=>children;export const useNsNetworkActions=()=>({});':
        args.path.endsWith("NsNetworkFilters")?'export const NsFilterPopover=()=>null;export const NsFilterSheet=()=>null;export const NsSourceMenu=()=>null;export const useChipLabel=()=>()=>"";':
        args.path.endsWith("network-live")?'export const NS_EMPTY_FILTERS={statuses:[],industries:[],mets:[],densities:[],tiers:[],chips:[]};export const nsFilterCount=()=>0;export const useNsNetworkLive=()=>({});':
        args.path.endsWith("ContactDrawer")?'export const useNetworkT=()=>key=>key;':
        args.path.endsWith("orbit-language-context")?'export const useOrbitLanguage=()=>({language:"ja"});':
        args.path.endsWith("AddContactDoors")?'export const ADD_SCAN_HREF="/app/contacts/new/scan";':
        args.path.endsWith("navigation")?'export const useRouter=()=>({push(){}});export const useSearchParams=()=>null;':'export default ({children,...p})=><a {...p}>{children}</a>;',loader:"tsx",resolveDir:process.cwd()}));
    }}]});
  const mod={exports:{} as {NsNetworkView:(props: Record<string, unknown>)=>React.ReactNode}};
  new Function("require","module","exports",code.outputFiles[0]!.text)(createRequire(resolve("package.json")),mod,mod.exports);
  const vm={total:2,goalBasis:basis,addedThisMonth:0,addedPeople:[],addedOthers:0,tabs:{all:2,goal:0,follow:0},people:[],mobilePeople:[],opportunities:[],many:false,paging:{page:1,pages:1,from:0,to:0,matched:0,mobileHasMore:false},inviteCode:null,analysis:{structure:{industry:[],met:[],seniority:null},strength:null,talked:null,gap:null,insight:null},tiers:null,monthlyAddedBars:[]};
  return renderToStaticMarkup(createElement(mod.exports.NsNetworkView,{vm,tab:"goal",setTab(){},query:"",setQuery(){},filterLocally:false,goPage(){},loadMore(){},filters:{statuses:[],industries:[],mets:[],densities:[],tiers:[],chips:[]},setFilters(){},summary:null,reload(){},initialFilterOpen:null}));
}
test("a missing goal guides on desktop and mobile and hides the misleading zero",async()=>{
  const html=await renderView("none");
  assert.match(html.replace(/<span aria-hidden="true"[^>]*>.*?<\/span>/gu, "").replace(/<[^>]+>/gu, ""),/目標に関係 —/u);
  assert.equal((html.match(/目標を追加しましょう/gu)??[]).length,2);
  assert.match(html,/プロフィールを編集/u);
});
test("a real profile matching basis may show an honest zero",async()=>{
  const html=await renderView("profile");
  assert.match(html.replace(/<span aria-hidden="true"[^>]*>.*?<\/span>/gu, "").replace(/<[^>]+>/gu, ""),/目標に関係 0/u);
  assert.doesNotMatch(html,/目標を追加しましょう/u);
});
