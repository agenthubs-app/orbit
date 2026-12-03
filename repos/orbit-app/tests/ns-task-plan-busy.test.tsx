import assert from 'node:assert/strict';
import test from 'node:test';
import type {Plugin} from 'esbuild';
import type {Browser} from 'playwright';
import {bundleScenarios,launch,openScenario} from './helpers/ui-harness';

const boundary:Plugin={name:'plan-busy-boundaries',setup(p){
 p.onResolve({filter:/^react-native-safe-area-context$/},()=>({path:process.cwd()+'/tests/helpers/stubs/react-native-safe-area-context.js'}));
 p.onResolve({filter:/^expo-router$/},()=>({path:'router',namespace:'plan-busy-test'}));
 p.onLoad({filter:/.*/,namespace:'plan-busy-test'},()=>({contents:'export const useRouter=()=>({push(){},back(){},canGoBack:()=>false});export const useFocusEffect=()=>{};export const Redirect=()=>null;export const useLocalSearchParams=()=>({});',loader:'js'}));
}};
let browser:Browser,script:string;
test.before(async()=>{
 script=await bundleScenarios(`import React from 'react';import {createRoot} from 'react-dom/client';import {NsPlanTypeView} from './src/ns/pages/task-plan/NsPlanTypeView';import {nsPlanTypeDesignFixture} from './fixtures/ns-task-plan-mobile';import {OrbitLocaleContext} from './src/i18n/OrbitLocaleContext';import {createTranslator} from './src/i18n/messages';const noop=()=>{};const actions={back:noop,record:noop,menu:noop,pick:noop,award:noop,propose:noop,event:noop,intro:()=>window.introCalls=(window.introCalls??0)+1,skip:noop,unskip:noop,close:noop};createRoot(document.getElementById('root')).render(<OrbitLocaleContext.Provider value={{language:'ja',t:createTranslator('ja')}}><NsPlanTypeView data={nsPlanTypeDesignFixture('in')} actions={actions} busy={window.uiFixture.busy}/></OrbitLocaleContext.Provider>);`,[boundary]);
 browser=await launch();
});
test.after(async()=>browser?.close());
test('an introduction draft remains disabled while the screen is busy or cannot write',async t=>{
 const p=await openScenario(browser,script,{busy:true});t.after(()=>p.close());
 const button=p.getByRole('button',{name:'依頼文を下書き',exact:true}).first();await button.waitFor();
 assert.equal(await button.isDisabled(),true);
 assert.equal(await p.evaluate(()=>(window as any).introCalls??0),0);
});
test('an available introduction draft still invokes its selected route callback',async t=>{
 const p=await openScenario(browser,script,{busy:false});t.after(()=>p.close());
 const button=p.getByRole('button',{name:'依頼文を下書き',exact:true}).first();await button.click();
 assert.equal(await p.evaluate(()=>(window as any).introCalls),1);
});
