import {createRequire} from 'node:module';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(path.resolve('package.json'));
const {build}=require('esbuild'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{chromium}=require('playwright');
async function presenters(){
 const result=await build({entryPoints:[path.resolve('app/(app)/app/orbit-ns/host/host-loading.tsx')],bundle:true,packages:'external',format:'cjs',write:false,jsx:'automatic',loader:{'.css':'empty'},logLevel:'silent',plugins:[{name:'boundaries',setup(b){
  b.onResolve({filter:/(?:NsShell|ns-ui|ns-overlay)$|^next\/navigation$/},a=>({path:a.path,namespace:'stub'}));
  b.onLoad({filter:/.*/,namespace:'stub'},a=>({loader:'tsx',resolveDir:process.cwd(),contents:
   a.path.endsWith('NsShell')?`export const NsShell=({main,mobile,mobileOverlay})=><div><div className="ns-d">{main}</div><div className="ns-m">{mobile}{mobileOverlay}</div></div>;`:
   a.path.endsWith('ns-ui')?`import {nsText} from ${JSON.stringify(path.resolve('app/(app)/app/orbit-ns/ns-text.ts'))};export const useNsText=()=>(t,p)=>nsText(t,'ja',p);export const I=()=>null;`:
   a.path.endsWith('ns-overlay')?`export const go=(_,disabled)=>disabled?({role:"button",tabIndex:-1,"aria-disabled":true}):({});`:
   `export const useRouter=()=>({push(){}});`}));
 }}]});const mod={exports:{}};new Function('require','module','exports',result.outputFiles[0].text)(require,mod,mod.exports);return mod.exports;
}
test('host section loading keeps each route title, tabs and four metric slots without a resource',async()=>{
 const mod=await presenters(),browser=await chromium.launch();try{const page=await browser.newPage();
 for(const [tab,title] of Object.entries({matching:'マッチング',people:'参加者',checkin:'受付',setup:'申込設定',report:'レポート'})){
  await page.setContent(renderToStaticMarkup(React.createElement(mod.NsHostSectionLoading,{eventId:'event',tab})));
  assert.equal(await page.locator('.ns-m h2').innerText(),title);assert.equal(await page.locator('.ns-m h2 .bone').count(),0);
  assert.equal(await page.locator('.ns-d .ptabs').count(),1);assert.equal(await page.locator('.ns-d .nums>div').count(),4);
 }
 }finally{await browser.close();}
});
test('host create, edit and center headings exist before any form read; write controls stay disabled',async()=>{
 const mod=await presenters(),browser=await chromium.launch();try{const page=await browser.newPage();
 for(const [mode,title] of [['create','イベントを作成'],['edit','基本情報を編集']]){
  await page.setContent(renderToStaticMarkup(React.createElement(mod.NsHostFormLoading,{mode})));
  for(const root of ['.ns-d','.ns-m'])assert.equal(await page.locator(`${root} h2`).innerText(),title);
  assert.equal(await page.locator('.ns-d [aria-disabled=true][tabindex="-1"]').count(),2);assert.equal(await page.locator('.ns-m .mw-actbar [aria-disabled=true][tabindex="-1"]').count(),2);
 }
 await page.setContent(renderToStaticMarkup(React.createElement(mod.NsHostCenterLoading)));
 assert.deepEqual(await page.locator('h2').allTextContents(),['主催','主催']);
 }finally{await browser.close();}
});
