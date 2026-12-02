import {createRequire} from 'node:module';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(path.resolve('package.json'));
const {build}=require('esbuild'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{chromium}=require('playwright');

test('prep cold read keeps the real fixed cards and disables its checklist in both layouts',async()=>{
 const result=await build({stdin:{contents:`export {NsPrepLoading} from './app/(app)/app/orbit-ns/events/prep/NsPrepScreen';`,resolveDir:process.cwd(),loader:'tsx'},bundle:true,packages:'external',format:'cjs',write:false,jsx:'automatic',loader:{'.css':'empty'},logLevel:'silent',plugins:[{name:'boundaries',setup(b){
  b.onResolve({filter:/(?:NsShell|ns-ui|ns-avatar|ns-overlay|prep-live|orbit-language-context)$|^next\/link$/},a=>({path:a.path,namespace:'stub'}));
  b.onLoad({filter:/.*/,namespace:'stub'},a=>({loader:'tsx',resolveDir:process.cwd(),contents:
   a.path.endsWith('NsShell')?`export const NsShell=({main,mobile})=><div><div className="ns-d">{main}</div><div className="ns-m">{mobile}</div></div>;`:
   a.path.endsWith('ns-ui')?`import {nsText} from ${JSON.stringify(path.resolve('app/(app)/app/orbit-ns/ns-text.ts'))};export const useNsText=()=>(t,p)=>nsText(t,'ja',p);export const I=()=>null;`:
   a.path.endsWith('ns-avatar')?`export const Av=()=>null;`:
   a.path.endsWith('ns-overlay')?`export const go=()=>({});export const useMobile=()=>false;export const useEscape=()=>{};export const NsToast=()=>null;export const nsCopy=()=>Promise.resolve(true);`:
   a.path.endsWith('prep-live')?`export const nsPrepVM=()=>null;export const useNsPrepLive=()=>({});`:
   a.path.endsWith('orbit-language-context')?`export const useOrbitLanguage=()=>({language:'ja'});`:
   `export default ({children,href,...p})=><a href={href} {...p}>{children}</a>;`}));
 }}]});const mod={exports:{}};new Function('require','module','exports',result.outputFiles[0].text)(require,mod,mod.exports);
 const browser=await chromium.launch();try{const page=await browser.newPage();await page.setContent(renderToStaticMarkup(React.createElement(mod.exports.NsPrepLoading,{eventId:'test-event'})));
 for(const surface of ['.ns-d','.ns-m']){
  assert.equal(await page.locator(`${surface} h2`).innerText(),'会う準備');
  assert.deepEqual(await page.locator(`${surface} .card .ch b`).allTextContents(),['当日の席','準備リスト']);
  assert.equal(await page.locator(`${surface} [role=checkbox][aria-disabled=true]`).count(),5);
  assert.equal(await page.locator(`${surface} h2 .bone,${surface} .ch b .bone`).count(),0,'fixed titles are never skeletonized');
 }
 }finally{await browser.close();}
});
