import assert from 'node:assert/strict';
import test from 'node:test';
import { startOfflinePageHarness, requestsOf } from './helpers/offline-page-harness';
let h:Awaited<ReturnType<typeof startOfflinePageHarness>>;
test.before(async()=>{h=await startOfflinePageHarness([{name:'followups',importPath:'./tests/helpers/ns-todo-session-fixture',exportName:'NsTodoFollowupsFixture'}]);});
test.after(async()=>h?.close());
const path='/api/relationship-tasks/page?mode=open&limit=30';
const item=(n:number)=>({itemKey:`f${n}`,taskId:`t${n}`,connectionId:'conn:1',contactId:'c1',contactNamePreview:'Maya',titlePreview:`Follow ${n}`,status:'open',dueAt:'2026-12-01T00:00:00Z'});
const page=(n:number,more=false)=>({actorId:'account:one',mode:'open',items:[item(n)],total:2,asOf:'2026-12-01T00:00:00Z',hasMore:more,nextCursor:more?'next-1':null});
test('later follow-up windows load only on demand and append without losing the first row',async t=>{
 const p=await h.open(t,{screen:'followups',responses:{[path]:page(1,true),[path+'&cursor=next-1']:page(2)}});
 await p.getByTestId('followup-count').getByText('Follow 1',{exact:true}).waitFor();assert.equal((await requestsOf(p)).some(x=>x.includes('&cursor=')),false);
 await p.getByRole('button',{name:'More',exact:true}).click();await p.getByText('Follow 1|Follow 2',{exact:true}).waitFor();assert.equal((await requestsOf(p)).filter(x=>x.includes('&cursor=next-1')).length,1);
});
test('foreign later pages are rejected without replacing the owned rows',async t=>{
 const p=await h.open(t,{screen:'followups',responses:{[path]:page(1,true),[path+'&cursor=next-1']:{...page(2),actorId:'foreign'}}});
 await p.getByText('Follow 1',{exact:true}).waitFor();await p.getByRole('button',{name:'More',exact:true}).click();await p.waitForFunction(()=>(window as any).fixture.requests.some((x:string)=>x.includes('&cursor=next-1')));await p.waitForTimeout(100);assert.equal(await p.getByTestId('followup-count').innerText(),'Follow 1');
});
test('refresh revokes an in-flight later cursor response',async t=>{
 const p=await h.open(t,{screen:'followups',slowPrefix:path+'&cursor=',slowMs:500,responses:{[path]:page(1,true),[path+'&cursor=next-1']:page(2)}});
 await p.getByText('Follow 1',{exact:true}).waitFor();await p.getByRole('button',{name:'More',exact:true}).click();await p.getByRole('button',{name:'Refresh',exact:true}).click();await p.waitForTimeout(700);assert.equal(await p.getByTestId('followup-count').innerText(),'Follow 1');
});
