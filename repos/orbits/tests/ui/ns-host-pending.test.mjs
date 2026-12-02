import {createRequire} from 'node:module';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(path.resolve('package.json'));
const {build}=require('esbuild'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{chromium}=require('playwright');
async function presenters(){
 const result=await build({stdin:{contents:`export {NsHostMatching} from './app/(app)/app/orbit-ns/host/matching/NsHostMatching';export {NsHostPeople} from './app/(app)/app/orbit-ns/host/people/NsHostPeople';export {NsHostConsole} from './app/(app)/app/orbit-ns/host/console/NsHostConsole';`,resolveDir:process.cwd(),loader:'tsx'},bundle:true,packages:'external',format:'cjs',write:false,jsx:'automatic',loader:{'.css':'empty'},logLevel:'silent',plugins:[{name:'boundaries',setup(b){
  b.onResolve({filter:/(?:NsShell|ns-ui|ns-avatar|ns-overlay|NsNetworkFilters|NsNetworkScreen|matching-live|people-live|console-live)$|^next\/(?:navigation|link)$/},a=>({path:a.path,namespace:'stub'}));
  b.onLoad({filter:/.*/,namespace:'stub'},a=>({loader:'tsx',resolveDir:process.cwd(),contents:
   a.path.endsWith('NsShell')?`export const NsShell=({main,mobile,mobileOverlay})=><div><div className="ns-d">{main}</div><div className="ns-m">{mobile}{mobileOverlay}</div></div>;`:
   a.path.endsWith('ns-ui')?`import {nsText} from ${JSON.stringify(path.resolve('app/(app)/app/orbit-ns/ns-text.ts'))};export const useNsText=()=>(t,p)=>nsText(t,globalThis.__hostLang??'ja',p);export const I=()=>null;`:
   a.path.endsWith('ns-avatar')?'export const Av=()=>null;':
   a.path.endsWith('ns-overlay')?`export const go=(_,disabled)=>disabled?({'aria-disabled':true}):({});export const useMobile=()=>false;export const nsCopy=async()=>true;export const NsDrawer=()=>null,NsSheet=()=>null,NsToast=()=>null,NsModal=()=>null,NsSelect=()=>null,NsInput=()=>null,NsTextArea=()=>null;`:
   a.path.endsWith('NsNetworkFilters')?'export const usePlace=()=>{};export const useDismiss=()=>{};':
   a.path.endsWith('NsNetworkScreen')?'export const SearchBox=()=>null;':
   a.path.endsWith('matching-live')?'export const useHostRead=()=>({value:null});export const useHostMatching=()=>({vm:null,failed:globalThis.__hostFailed??false,reload(){}});':
   a.path.endsWith('people-live')?'export const personVM=()=>null;export const useHostPeople=()=>({vm:null,failed:globalThis.__hostFailed??false,reload(){}});':
   a.path.endsWith('console-live')?'export const useHostConsole=()=>({vm:null,failed:globalThis.__hostFailed??false,reload(){}});':
   a.path==='next/link'?`export default function Link({href,children,...props}){return <a href={href} {...props}>{children}</a>}`:
   `export const useRouter=()=>({push(){}}),useSearchParams=()=>new URLSearchParams();`}));
 }}]});const mod={exports:{}};new Function('require','module','exports',result.outputFiles[0].text)(require,mod,mod.exports);return mod.exports;
}
test('host pending reads retain navigation and use content bones without spinner or invented counts',async()=>{
 const mod=await presenters();
 for(const [name,title] of [['NsHostMatching','マッチング'],['NsHostPeople','参加者'],['NsHostConsole',null]]){
  globalThis.__hostFailed=false;
  const html=renderToStaticMarkup(React.createElement(mod[name],{eventId:'event'}));
  if(process.env.U4_PENDING_OUT){mkdirSync(process.env.U4_PENDING_OUT,{recursive:true});writeFileSync(path.join(process.env.U4_PENDING_OUT,name+'.html'),html);}
  assert.match(html,/class="ptabs"/,name+': keep tabs');assert.match(html,/class="card hs3-hd"/,name+': keep header');
  assert.doesNotMatch(html,/class="spin"/,name+': initial reads use bones');assert.match(html,/aria-busy="true"/,name+': pending content is marked busy');
  if(title)assert.ok(html.includes(`<h2>${title}</h2>`),name+': fixed mobile title');
  assert.doesNotMatch(html,/1件/,name+': pending item count is unknown');
 }
});
test('host read failures keep the frame and retry action without a loading spinner',async()=>{
 const mod=await presenters();globalThis.__hostFailed=true;
 try{for(const name of ['NsHostMatching','NsHostPeople','NsHostConsole']){
  const html=renderToStaticMarkup(React.createElement(mod[name],{eventId:'event'}));assert.match(html,/class="ptabs"/);assert.match(html,/role="alert"/);assert.doesNotMatch(html,/class="spin"/);
 }}finally{globalThis.__hostFailed=false;}
});
