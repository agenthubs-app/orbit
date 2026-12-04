import assert from 'node:assert/strict';
import test from 'node:test';
import type { Plugin } from 'esbuild';
import type { Browser } from 'playwright';
import { bundleScenarios, launch, openScenario } from './helpers/ui-harness';
const fixture = `
import React from 'react';
const record=(kind,value)=>{(window.calls??=[]).push({kind,value});};
const item=()=>window.uiFixture.item??{id:'new',status:'ready',sourceKind:'url',facts:{title:'Created'},missingFields:[],createdAt:'2026-12-01T00:00:00Z'};
export const pickCardImages=async()=>[1,2,3,4].map(n=>({n,mimeType:'image/jpeg'}));export const preparedImageBytes=async image=>new Uint8Array([image.n]);
const api={uploadPoster:async(bytes,mime)=>{record('upload',{bytes:[...bytes],mime});return {ok:true,data:{posterAssetId:'poster-'+bytes[0]}};},availability:async()=>{record('availability',null);const n=window.calls.filter(c=>c.kind==='availability').length;return {ok:true,data:window.uiFixture.quota&&n>1?{aiReadAvailable:false,monthlyLeft:0,monthlyLimit:10}:{aiReadAvailable:true}};},detail:async()=>({ok:true,data:item()}),create:async v=>{record('create',v);await new Promise(r=>setTimeout(r,40));return {ok:true,data:item()};},fill:async(id,v)=>{record('fill',{id,...v});return {ok:true,data:{...item(),status:'ready'}};},addToPlan:async id=>{record('add',id);return {ok:true};},dismiss:async id=>({ok:true}),remove:async()=>({ok:true})};
export const useEventsApi=()=>api;export const newIdempotencyKey=()=> 'fixture-key';export const eventAssessmentListSchema={safeParse:data=>({success:true,data})};
const pageCopies={};export const usePageCopyResource=path=>{const [,rerender]=React.useReducer(n=>n+1,0);if(!pageCopies[path]){record('read',path);const isList=path==='/api/events/assessments';const state={kind:isList?(window.uiFixture.listState??'success'):'success',error:{message:'Fixture list unavailable'},refreshing:false,data:path.startsWith('/api/events/mine')?{range:path.includes('past')?'past':'upcoming',items:[],upcomingCount:0}:[],refresh(){record('refresh',path);state.kind='success';if(isList)state.data=[item()];rerender();}};pageCopies[path]=state;}return pageCopies[path];};
export const useApiResource=(path,empty,options={})=>{if(options.enabled!==false)record('profileRead',path);return options.enabled===false?{kind:'loading'}:{kind:'success',data:window.uiFixture.profile??null};};
export const SecondaryTitle=p=><h1>{p.title}</h1>;export const SecondaryReadNotice=p=><>{p.message?<><p role='alert'>{p.message}</p><button onClick={p.onRetry}>Retry list</button></>:p.loading?<p>Loading list</p>:null}</>;

const router={push:v=>record('push',v),replace:v=>record('replace',v)};export const useRouter=()=>router;export const useLocalSearchParams=()=>window.uiFixture.params??{};
export const useOrbitAuthSession=()=>({ready:true,signedIn:true,actorId:'a',cookieHeader:'fixture',offline:false});export const useOrbitApiBaseUrl=()=>({baseUrl:'https://orbit.test'});
const toast={error:v=>record('error',v),success(){},info:v=>record('info',v)};export const useToast=()=>toast;export const ActionSheet=()=>null;export const ConfirmDialog=()=>null;
export const useRelevanceT=()=>key=>key;export const relevanceRows=()=>[];export const clipboardEventUrl=v=>v;export const orderAssessed=rows=>rows;export const appEventWhen=v=>v??null;
export const NsGoingView=p=><><h1>Going</h1>{p.notice}<button onClick={p.onCode}>Code</button>{p.sheet}</>;export const NsGoingCodeSheet=p=>p.visible?<><h2>Code entry</h2><input aria-label='Participation code' value={p.value} onChange={e=>p.onChange(e.target.value)}/><button onClick={p.onSubmit}>Open event</button>{p.error?<p role='alert'>Invalid code</p>:null}</>:null;
export const NsAssessView=p=><><h1>Assess</h1>{p.notice}<button onClick={p.onRefresh}>Refresh list</button><input aria-label='URL' value={p.url} onChange={e=>p.onUrl(e.target.value)}/><button disabled={p.busy} onClick={p.onSubmit}>Read</button><output>{JSON.stringify(p.panel)}</output><span data-testid='ai-read'>{String(p.aiRead)}</span><button onClick={()=>p.onCandidate('https://candidate.test/event')}>Candidate</button><button onClick={()=>p.onAdd(p.panel?.id)}>Add</button><button onClick={p.onPoster}>Poster</button></>;
export const NsAssessFillView=p=><><h1>Fill</h1><input aria-label='Venue' value={p.fill.venue} onChange={e=>p.onChange({...p.fill,venue:e.target.value})}/><button onClick={p.onSave}>Save</button></>;
`;
const boundary: Plugin = { name: 'd4-boundaries', setup(b) { b.onResolve({ filter: /^expo-router$|\/(ApiBaseUrlProvider|AuthSessionProvider|usePageCopyResource|useApiResource|events-secondary-components|events-api|events-model|Relevance|NsAssessView|NsAssessFillView|NsGoingView|scan-media)$|\/components\/ui$/ }, () => ({ path: 'fixture', namespace: 'd4' })); b.onLoad({ filter: /.*/, namespace: 'd4' }, () => ({ contents: fixture, loader: 'tsx', resolveDir: process.cwd() })); b.onResolve({ filter: /^expo-clipboard$/ }, () => ({ path: 'clipboard', namespace: 'clip' })); b.onLoad({ filter: /.*/, namespace: 'clip' }, () => ({ contents: 'export const getStringAsync=async()=> "https://clipboard.test";', loader: 'js' })); } };
let browser: Browser, script: string, prepScript: string;
test.before(async () => { script = await bundleScenarios(`import React from 'react';import {createRoot} from 'react-dom/client';import {NsAssessScreen} from './src/ns/pages/events-assess/NsAssessScreen';import {OrbitLocaleContext} from './src/i18n/OrbitLocaleContext';import {createTranslator} from './src/i18n/messages';createRoot(document.getElementById('root')).render(<OrbitLocaleContext.Provider value={{language:'en',t:createTranslator('en')}}><NsAssessScreen/></OrbitLocaleContext.Provider>);`, [boundary]); prepScript = await bundleScenarios(`import React from 'react';import {createRoot} from 'react-dom/client';import {useNsEventsEmptyPreparation} from './src/ns/pages/events/useNsEventsEmptyPreparation';import {OrbitLocaleContext} from './src/i18n/OrbitLocaleContext';import {createTranslator} from './src/i18n/messages';function Probe(){const f=window.uiFixture;const prep=useNsEventsEmptyPreparation({enabled:true,going:{count:1,card:{id:f.item.eventId,title:'Event',month:'12',day:'6',when:'Date'}},upcoming:{items:[f.item]},onEdit:()=>{}});return <output>{JSON.stringify(prep?.checks??[])}</output>;}createRoot(document.getElementById('root')).render(<OrbitLocaleContext.Provider value={{language:'en',t:createTranslator('en')}}><Probe/></OrbitLocaleContext.Provider>);`, [boundary]); browser = await launch(); });
test.after(async () => { await browser?.close(); });
test('prefilled URL never starts AI; explicit double submit creates once and preserves add-to-plan', async (t) => { const p = await openScenario(browser, script, { params: { url: 'https://example.test/event' } }); t.after(() => p.close()); await p.getByRole('heading', { name: 'Assess', exact: true }).waitFor(); assert.equal(await p.getByLabel('URL').inputValue(), 'https://example.test/event'); assert.equal(await p.evaluate(() => (window as any).calls?.filter((c: any) => c.kind === 'create').length ?? 0), 0); await p.getByRole('button', { name: 'Read', exact: true }).dblclick(); await p.locator('output').filter({ hasText: 'Created' }).waitFor(); assert.equal(await p.evaluate(() => (window as any).calls.filter((c: any) => c.kind === 'create').length), 1); await p.getByRole('button', { name: 'Add', exact: true }).click(); await p.waitForTimeout(50); assert.equal(await p.evaluate(() => (window as any).calls.find((c: any) => c.kind === 'add').value), 'new'); });
test('poster correction patches existing id with unknown fields; it never creates another AI read', async (t) => { const p = await openScenario(browser, script, { params: { id: 'poster' }, item: { id: 'poster', status: 'needs_input', sourceKind: 'poster', facts: { title: 'Partial', startsAt: '2026-12-13T10:00:00Z' }, factBasis: { startsAt: 'guessed' }, missingFields: ['venue', 'price'], posterAssetIds: [], createdAt: '2026-12-01T00:00:00Z' } }); t.after(() => p.close()); await p.getByRole('heading', { name: 'Fill', exact: true }).waitFor(); await p.getByLabel('Venue').fill('Tokyo'); await p.getByRole('button', { name: 'Save', exact: true }).click(); await p.getByRole('heading', { name: 'Assess', exact: true }).waitFor(); const calls = await p.evaluate(() => (window as any).calls); assert.equal(calls.filter((c: any) => c.kind === 'create').length, 0); const saved = calls.find((c: any) => c.kind === 'fill').value; assert.equal(saved.id, 'poster'); assert.equal(saved.facts.venue, 'Tokyo'); assert.deepEqual(saved.unknownFields, ['price']); });
test('poster selection uploads at most three images and sends one existing assessment command', async (t) => { const p = await openScenario(browser, script, { item: { id: 'poster', status: 'needs_input', sourceKind: 'poster', facts: { title: 'Poster' }, posterAssetIds: [], missingFields: ['startsAt', 'venue', 'price'], createdAt: '2026-12-01T00:00:00Z' } }); t.after(() => p.close()); await p.getByRole('heading', { name: 'Assess', exact: true }).waitFor(); await p.getByRole('button', { name: 'Poster', exact: true }).click(); await p.getByRole('heading', { name: 'Fill', exact: true }).waitFor(); const calls = await p.evaluate(() => (window as any).calls); assert.equal(calls.filter((c: any) => c.kind === 'upload').length, 3); const create = calls.find((c: any) => c.kind === 'create').value; assert.equal(create.sourceKind, 'poster'); assert.deepEqual(create.posterAssetIds, ['poster-1', 'poster-2', 'poster-3']); assert.equal(calls.filter((c: any) => c.kind === 'create').length, 1); });

test('legacy code entry reads participation only and keeps validation and the existing normalized register route', async (t) => {
    const p = await openScenario(browser, script, { params: { mode: 'code' } });
    t.after(() => p.close());
    await p.getByRole('heading', { name: 'Code entry', exact: true }).waitFor();
    await p.getByLabel('Participation code').fill('ABC');
    await p.getByRole('button', { name: 'Open event', exact: true }).click();
    await p.getByRole('alert').waitFor();
    assert.equal(await p.evaluate(() => (window as any).calls.some((c: any) => c.kind === 'push')), false);
    await p.getByLabel('Participation code').fill('k7q2-9m3a');
    await p.getByRole('button', { name: 'Open event', exact: true }).click();
    const calls = await p.evaluate(() => (window as any).calls);
    assert.equal(calls.find((c: any) => c.kind === 'push').value, '/register/K7Q29M3A');
    assert.equal(calls.some((c: any) => c.kind === 'availability' || c.kind === 'create' || c.kind === 'read' && c.value.includes('assessments')), false);
    assert.equal(calls.filter((c: any) => c.kind === 'read' && c.value.includes('/api/events/mine')).length, 2);
});

test('list failures and offline reads expose retry and recover without starting AI', async (t) => {
    for (const listState of ['failure', 'offline']) {
        const p = await openScenario(browser, script, { listState });
        t.after(() => p.close());
        await p.getByRole('alert').filter({ hasText: 'Fixture list unavailable' }).waitFor();
        await p.getByRole('button', { name: 'Retry list', exact: true }).click();
        await p.locator('output').filter({ hasText: 'Created' }).waitFor();
        assert.equal(await p.getByRole('alert').count(), 0);
        const calls = await p.evaluate(() => (window as any).calls);
        assert.equal(calls.filter((c: any) => c.kind === 'refresh').length, 1);
        assert.equal(calls.some((c: any) => c.kind === 'create'), false);
    }
});
test('an initial list read shows loading and native refresh recovers without starting AI', async (t) => {
    const p = await openScenario(browser, script, { listState: 'loading' });
    t.after(() => p.close());
    await p.getByText('Loading list', { exact: true }).waitFor();
    await p.getByRole('button', { name: 'Refresh list', exact: true }).click();
    await p.locator('output').filter({ hasText: 'Created' }).waitFor();
    assert.equal(await p.getByText('Loading list', { exact: true }).count(), 0);
    assert.equal(await p.evaluate(() => (window as any).calls.some((c: any) => c.kind === 'create')), false);
});
test('preparation reads profile only when an Orbit event can display its completion checks', async (t) => {
    for (const item of [{ eventId: 'private', privateEvent: true }, { eventId: 'assessment:external' }, { eventId: 'orbit' }]) {
        const p = await openScenario(browser, prepScript, { item: { ...item, status: 'registered' }, profile: { completeness: { card: { items: [] } } } });
        t.after(() => p.close());
        await p.locator('output').waitFor();
        const checks = JSON.parse(await p.locator('output').textContent() ?? '[]');
        const reads = await p.evaluate(() => (window as any).calls?.filter((c: any) => c.kind === 'profileRead').length ?? 0);
        assert.equal(reads, item.eventId === 'orbit' ? 1 : 0);
        assert.equal(checks.length, item.eventId === 'orbit' ? 4 : 0);
    }
});


test('choosing a candidate updates the source input and starts only the chosen URL', async (t) => {
    const p = await openScenario(browser, script, { params: { url: 'https://old.test' } });
    t.after(() => p.close());
    await p.getByRole('button', { name: 'Candidate', exact: true }).click();
    await p.locator('output').filter({ hasText: 'Created' }).waitFor();
    assert.equal(await p.getByLabel('URL').inputValue(), 'https://candidate.test/event');
    const calls = await p.evaluate(() => (window as any).calls.filter((c: any) => c.kind === 'create'));
    assert.equal(calls.length, 1);
    assert.equal(calls[0].value.url, 'https://candidate.test/event');
});
test('quota failures refresh availability and retain numbered monthly feedback for legacy detail entries', async (t) => {
    const p = await openScenario(browser, script, { params: { id: 'quota' }, quota: true, item: { id: 'quota', status: 'failed', failureReason: 'quota_exceeded', sourceKind: 'url', facts: { url: 'https://quota.test' }, missingFields: [], createdAt: '2026-12-01T00:00:00Z' } });
    t.after(() => p.close());
    await p.getByTestId('ai-read').filter({ hasText: 'false' }).waitFor();
    const panel = JSON.parse(await p.locator('output').textContent() ?? '{}');
    assert.equal(panel.kind, 'failed');
    assert.match(panel.quotaText, /10/u);
    assert.doesNotMatch(panel.quotaText, /\{[a-zA-Z]/u);
    const calls = await p.evaluate(() => (window as any).calls);
    assert.equal(calls.filter((c: any) => c.kind === 'availability').length, 2);
    assert.equal(calls.filter((c: any) => c.kind === 'create').length, 0);
    assert.equal(calls.find((c: any) => c.kind === 'info').value, panel.quotaText);
});
