import {createRequire} from 'node:module';
import path from 'node:path';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(path.resolve('package.json'));
const {build}=require('esbuild'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{chromium}=require('playwright');
async function presenter(sourceFile, area='going') {
 const file=path.resolve(`app/(app)/app/orbit-ns/events/going/Ns${area==='going'?'Going':'Assess'}Screen.tsx`);
 const result=await build({stdin:{contents:readFileSync(sourceFile,'utf8')+`\nexport {nsGoingDesignFixture,nsAssessDesignFixture} from ${JSON.stringify(path.resolve('shared/mock/ns-design/events-going.ts'))};`,resolveDir:path.dirname(file),loader:'tsx'},bundle:true,packages:'external',format:'cjs',write:false,jsx:'automatic',loader:{'.css':'empty'},logLevel:'silent',plugins:[{name:'boundaries',setup(b){
  b.onLoad({filter:/\/NsGoingScreen\.tsx$/},a=>process.env.LD4_GOING_SOURCE?({contents:readFileSync(process.env.LD4_GOING_SOURCE,'utf8'),loader:'tsx',resolveDir:path.dirname(a.path)}):undefined);
  b.onResolve({filter:/(?:NsShell|ns-avatar|ns-ui|ns-overlay|ev-parts|going-live|assess-live|events-live|orbit-language-context|next\/link|next\/navigation)$/},a=>({path:a.path,namespace:'stub'}));
  b.onLoad({filter:/.*/,namespace:'stub'},a=>({loader:'tsx',resolveDir:process.cwd(),contents:
   a.path.endsWith('NsShell')?`export const NsShell=({main,mobile,rootClass=''})=><div className={'ns-root '+rootClass}><div className="m3 norail refined dkB dkB2 f1 ns-d"><aside className="side3"/><section className="main3">{main}</section></div><div className="m3 norail refined f1 mw dkB dkB2 ns-m"><div className="mw-v">{mobile}</div></div></div>;`:
   a.path.endsWith('ns-avatar')?`export const Av=({cls,t})=><span className={'avM '+cls}>{t}</span>;`:
   a.path.endsWith('ns-ui')?`import {nsText} from ${JSON.stringify(path.resolve('app/(app)/app/orbit-ns/ns-text.ts'))};export const useNsText=()=>(t,p)=>nsText(t,'ja',p);export const I=()=>null;`:
   a.path.endsWith('ns-overlay')?`export const J=()=>null;export const NsInput=()=>null;export const NsTextArea=()=>null;export const NsToast=()=>null;export const NsModal=()=>null;export const go=(fn)=>({onClick:fn});export const useEscape=()=>{};export const useMobile=()=>false;`:
   a.path.endsWith('ev-parts')?`export const EV_ROOT='ns-x-events ns-x-mwe2';export const Step=()=>null;`:
   a.path.endsWith('going-live')?`export const useNsGoingLive=()=>null;export const codeValid=()=>false;export const codeHref=()=>'';`:
   a.path.endsWith('assess-live')?`export const useNsAssessLive=()=>({vm:null,actions:{}});`:
   a.path.endsWith('events-live')?`export const nsWhen=()=>'';`:
   a.path.endsWith('orbit-language-context')?`export const useOrbitLanguage=()=>({language:'ja'});`:
   a.path==='next/navigation'?`export const useRouter=()=>({push(){}});`:
   `export default ({children,...props})=><a {...props}>{children}</a>;` }));
 }}]});const mod={exports:{}};new Function('require','module','exports',result.outputFiles[0].text)(require,mod,mod.exports);return mod.exports;
}

test('going page keeps its real headings, search, code card and row geometry during a cold read',async()=>{
 const mod=await presenter(process.env.LD4_GOING_SOURCE??path.resolve('app/(app)/app/orbit-ns/events/going/NsGoingScreen.tsx'));
 const css=['kit/tokens.css','kit/ui.css','kit/ns.css','kit/ns-mobile.css','kit/ns-ext-events.css','kit/ns-mobile-ext-mwe2.css','frame.css','product.css'].map(p=>readFileSync(path.resolve('app/(app)/app/orbit-ns',p),'utf8')).join('\n');
 const browser=await chromium.launch();const rows=[];
 try{for(const width of [390,1440]){const page=await browser.newPage({viewport:{width,height:900}}),frames={};
  for(const loading of [true,false]){const fixture=mod.nsGoingDesignFixture('default');const element=React.createElement(mod.NsGoingScreen,loading?{}:{fixture});await page.setContent(`<style>body{margin:0}${css}.ns-root{--ns-font-inter:Arial;--ns-font-jp:sans-serif}</style>${renderToStaticMarkup(element)}`);
   frames[loading?'before':'after']=await page.evaluate(width=>{const root=document.querySelector(width<1024?'.ns-m':'.ns-d'),head=root.querySelector(width<1024?'.mw-top':'.phd'),row=root.querySelector(width<1024?'.mw-row':'.crow');const count=head?.querySelector('.hm>b'),bone=count?.querySelector('.bone'),range=document.createRange();if(count)range.selectNodeContents(count);const number=count?(bone??range).getBoundingClientRect().toJSON():null;return{number,head:head?.getBoundingClientRect().toJSON(),heading:head?.querySelector('h2')?.textContent,row:row?.getBoundingClientRect().toJSON(),bones:root.querySelectorAll('.bone').length,text:root.textContent};},width);
  }
  rows.push({width,...frames});if(width===1440){assert.ok(Math.abs(frames.before.number.height-frames.after.number.height)<=4,'participation count height');assert.ok(Math.abs(frames.before.number.y-frames.after.number.y)<=2,'participation count baseline');}assert.ok(frames.before.bones>0,'a cold read has real skeleton slots');assert.equal(frames.before.heading,frames.after.heading,'the page title is present in the first frame');assert.ok(frames.before.text.includes('参加コード'),'the fixed code card is present immediately');assert.ok(Math.abs(frames.before.head.height-frames.after.head.height)<=2,'header height');assert.ok(Math.abs(frames.before.row.height-frames.after.row.height)<=2,`row height ${frames.before.row.height} → ${frames.after.row.height}`);await page.close();}
 }finally{if(process.env.LD4_GEOMETRY_OUT){mkdirSync(process.env.LD4_GEOMETRY_OUT,{recursive:true});writeFileSync(path.join(process.env.LD4_GEOMETRY_OUT,'going.json'),JSON.stringify(rows,null,2));}await browser.close();}
});

test('assessment renders its static input form at the final dimensions while history loads',async()=>{
 const mod=await presenter(process.env.LD4_ASSESS_SOURCE??path.resolve('app/(app)/app/orbit-ns/events/going/NsAssessScreen.tsx'),'assess');
 const css=['kit/tokens.css','kit/ui.css','kit/ns.css','kit/ns-mobile.css','kit/ns-ext-events.css','kit/ns-mobile-ext-mwe2.css','frame.css','product.css'].map(p=>readFileSync(path.resolve('app/(app)/app/orbit-ns',p),'utf8')).join('\n');
 const browser=await chromium.launch();const rows=[];
 try{for(const width of [390,1440]){const page=await browser.newPage({viewport:{width,height:900}}),frames={};
  for(const loading of [true,false]){const fixture={...mod.nsAssessDesignFixture('default'),head:{going:0,attended:0,next:null,tabCount:0},band:null,rows:[],selected:null,panel:null,url:'',busy:false,aiRead:false,fill:null};const element=React.createElement(mod.NsAssessScreen,loading?{}:{fixture});await page.setContent(`<style>body{margin:0}${css}.ns-root{--ns-font-inter:Arial;--ns-font-jp:sans-serif}</style>${renderToStaticMarkup(element)}`);
   frames[loading?'before':'after']=await page.evaluate(width=>{const root=document.querySelector(width<1024?'.ns-m':'.ns-d'),form=root.querySelector('[data-ns-loading-static="assessment-input"]');return{form:form?.getBoundingClientRect().toJSON(),title:root.querySelector('h2')?.textContent};},width);
  }
  rows.push({width,...frames});assert.ok(frames.before.form,'the fixed form is present in the first frame');assert.equal(frames.before.title,frames.after.title);for(const axis of ['x','y','width','height'])assert.ok(Math.abs(frames.before.form[axis]-frames.after.form[axis])<=2,`${width}: form ${axis}`);await page.close();}
 }finally{if(process.env.LD4_GEOMETRY_OUT){mkdirSync(process.env.LD4_GEOMETRY_OUT,{recursive:true});writeFileSync(path.join(process.env.LD4_GEOMETRY_OUT,'assess.json'),JSON.stringify(rows,null,2));}await browser.close();}
});
