import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import test from "node:test";
import { build } from "esbuild";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { nsHomeFrame } from "../../app/(app)/app/orbit-ns/home/home-loading";

const resourceState = { current: {} as Record<string, unknown> };
test("home releases ready cards while unrelated resources still load; failures are settled", async () => {
  const result = await build({
    stdin: { contents: `export {useNsHomeLive} from './app/(app)/app/orbit-ns/home/home-live';`, resolveDir: process.cwd(), loader: "tsx" },
    outfile: "/private/tmp/orbit-L1/home-read-test.cjs", bundle: true, packages: "external", format: "cjs", write: false, loader: { ".css": "empty" }, jsx: "automatic", logLevel: "silent",
    plugins: [{ name: "home-read-boundaries", setup(b) {
      b.onResolve({ filter: /(?:use-home-resource|HomeCards|orbit-language-context|next-auth\/react)$/ }, args => ({ path: args.path, namespace: "home-test" }));
      b.onLoad({ filter: /.*/, namespace: "home-test" }, args => ({ contents:
        args.path.endsWith("use-home-resource") ? `export const useHomeResource=(path)=>globalThis.__nsHomeReadState[path]??{kind:'loading'};` :
        args.path.endsWith("HomeCards") ? `export const useSecretaryPreview=()=>({kind:'loading'});export const useGuideProgress=()=>({kind:'loading'});` :
        args.path.endsWith("orbit-language-context") ? `export const useOrbitLanguage=()=>({language:'ja'});` : `export const useSession=()=>({data:{user:{name:'Session name'}}});`, loader: "js" }));
    } }],
  });
  const require = createRequire(resolve("package.json"));
  const mod = { exports: {} as { useNsHomeLive: () => { vm: Parameters<typeof nsHomeFrame>[0] } } };
  new Function("require", "module", "exports", result.outputFiles[0]!.text)(require, mod, mod.exports);
  const store = globalThis as typeof globalThis & { __nsHomeReadState?: Record<string, unknown> };
  const read = () => { let answer: ReturnType<typeof nsHomeFrame> | undefined; function Sample() { answer = nsHomeFrame(mod.exports.useNsHomeLive().vm); return null; } renderToStaticMarkup(createElement(Sample)); return answer!; };
  try {
    store.__nsHomeReadState = resourceState.current;
    const first = read();
    assert.deepEqual(first.pending.kpis, [true, true]);
    assert.equal(first.pending.me, true);
    assert.ok(first.vm.date, "date is local and must not wait for profile");
    resourceState.current["/api/contacts/summary"] = { kind: "ready", data: { total: 7, addedThisMonth: 0, addedByMonth: [], sourceChips: {} } };
    resourceState.current["/api/profile"] = { kind: "ready", data: { profile: { displayName: "Ready Name", organization: "", role: "" } } };
    const partial = read();
    assert.deepEqual(partial.pending.kpis, [false, true]);
    assert.equal(partial.vm.kpis[0]!.value, 7);
    assert.equal(partial.pending.me, false);
    assert.equal(partial.vm.fullName, "Ready Name");
    assert.equal(partial.pending.todo, true);
    resourceState.current["/api/contacts/summary"] = { kind: "error" };
    const failed = read();
    assert.deepEqual(failed.vm.kpis.map(k => k.key), ["events"]);
    assert.deepEqual(failed.pending.kpis, [true]);
  } finally { delete store.__nsHomeReadState; }
});

test("getting-started guide: contacts step not done opens add-contact (scan); done opens the plan", async () => {
  const result = await build({
    stdin: { contents: `export {useNsHomeLive} from './app/(app)/app/orbit-ns/home/home-live';export {ADD_SCAN_HREF} from './app/(app)/app/orbit-2026/add/AddContactDoors';`, resolveDir: process.cwd(), loader: "tsx" },
    outfile: "/private/tmp/orbit-L3/home-guide-test.cjs", bundle: true, packages: "external", format: "cjs", write: false, loader: { ".css": "empty" }, jsx: "automatic", logLevel: "silent",
    plugins: [{ name: "home-guide-boundaries", setup(b) {
      b.onResolve({ filter: /(?:use-home-resource|HomeCards|orbit-language-context|next-auth\/react)$/ }, args => ({ path: args.path, namespace: "home-test" }));
      b.onLoad({ filter: /.*/, namespace: "home-test" }, args => ({ contents:
        args.path.endsWith("use-home-resource") ? `export const useHomeResource=(path)=>path==='/api/guide/state'?{kind:'ready',data:{bannerCollapsed:false}}:{kind:'loading'};` :
        args.path.endsWith("HomeCards") ? `export const useSecretaryPreview=()=>({kind:'loading'});export const useGuideProgress=()=>globalThis.__nsHomeGuide;` :
        args.path.endsWith("orbit-language-context") ? `export const useOrbitLanguage=()=>({language:'ja'});` : `export const useSession=()=>({data:{user:{name:'Session name'}}});`, loader: "js" }));
    } }],
  });
  const require = createRequire(resolve("package.json"));
  const mod = { exports: {} as { ADD_SCAN_HREF: string; useNsHomeLive: () => { vm: Parameters<typeof nsHomeFrame>[0] } } };
  new Function("require", "module", "exports", result.outputFiles[0]!.text)(require, mod, mod.exports);
  const store = globalThis as typeof globalThis & { __nsHomeGuide?: unknown };
  const guideOf = (steps: { contacts: boolean; plan: boolean }) => {
    store.__nsHomeGuide = { kind: "ready", data: { kind: "progress", steps } };
    let answer: ReturnType<typeof nsHomeFrame> | undefined;
    function Sample() { answer = nsHomeFrame(mod.exports.useNsHomeLive().vm); return null; }
    renderToStaticMarkup(createElement(Sample));
    return answer!.vm.guide;
  };
  try {
    assert.equal(mod.exports.ADD_SCAN_HREF, "/app/contacts/new/scan");
    assert.deepEqual(guideOf({ contacts: false, plan: false }), { done: 0, href: mod.exports.ADD_SCAN_HREF });
    assert.deepEqual(guideOf({ contacts: false, plan: true }), { done: 1, href: mod.exports.ADD_SCAN_HREF });
    assert.deepEqual(guideOf({ contacts: true, plan: false }), { done: 1, href: "/app/tasks?tab=plan" });
    assert.equal(guideOf({ contacts: true, plan: true }), null);
  } finally { delete store.__nsHomeGuide; }
});

test("home omits the name and its punctuation while loading or when the ready name is empty", async () => {
  const result = await build({
    stdin: { contents: `export {NsHomeScreen,NsHomeLoading} from './app/(app)/app/orbit-ns/home/NsHomeScreen';`, resolveDir: process.cwd(), loader: "tsx" },
    outfile: "/private/tmp/orbit-L2/home-presenter-test.cjs", bundle: true, packages: "external", format: "cjs", write: false, loader: { ".css": "empty" }, jsx: "automatic", logLevel: "silent",
    plugins: [{ name: "home-presenter-boundaries", setup(b) {
      b.onResolve({ filter: /(?:NsShell|NsMeMenuHomeEditor|NsNetworkActions|ns-ui|ns-avatar|home-live|AddContactDoors|orbit-language-context|next\/navigation|next\/link)$/ }, args => ({ path: args.path, namespace: "presenter-test" }));
      b.onLoad({ filter: /.*/, namespace: "presenter-test" }, args => ({ contents:
        args.path.endsWith("NsMeMenuHomeEditor") ? `export const NsHomeWorkspace=({main,mobile})=><><div data-screen="desktop">{main}</div><div data-screen="mobile">{mobile}</div></>;` :
        args.path.endsWith("NsShell") ? `export const NsShell=({main,mobile})=><><div data-screen="desktop">{main}</div><div data-screen="mobile">{mobile}</div></>;` :
        args.path.endsWith("NsNetworkActions") ? `export const NsNetworkActions=({children})=>children;export const useNsNetworkActions=()=>({log(){},invite(){}});` :
        args.path.endsWith("ns-ui") ? `import {nsText} from ${JSON.stringify(resolve("app/(app)/app/orbit-ns/ns-text.ts"))};export const useNsText=()=>(text,params)=>nsText(text,'ja',params);export const I=()=>null;` :
        args.path.endsWith("ns-avatar") ? `export const Av=()=>null;export const useNsSelfSeed=()=>null;` :
        args.path.endsWith("AddContactDoors") ? `export const ADD_SCAN_HREF="/app/contacts/new/scan";` :
        args.path.endsWith("home-live") ? `export const headDate=()=>"12月2日（水）";export const useNsHomeLive=()=>{throw Error('fixture only')};` :
        args.path.endsWith("orbit-language-context") ? `export const useOrbitLanguage=()=>({language:'ja'});` :
        args.path.endsWith("navigation") ? `export const useRouter=()=>({push(){}});` : `export default ({children,href,...props})=><a href={href} {...props}>{children}</a>;`, loader: "tsx", resolveDir: process.cwd() }));
    } }],
  });
  const require = createRequire(resolve("package.json"));
  const mod = { exports: {} as { NsHomeScreen: (props: { fixture: ReturnType<typeof nsHomeFrame>["vm"] }) => React.ReactNode; NsHomeLoading: () => React.ReactNode } };
  new Function("require", "module", "exports", result.outputFiles[0]!.text)(require, mod, mod.exports);
  const { emptyNsHomeFrame } = await import("../../app/(app)/app/orbit-ns/home/home-loading");
  const ready = nsHomeFrame(emptyNsHomeFrame(new Date(2026, 11, 2, 20))).vm;
  const empty = renderToStaticMarkup(createElement(mod.exports.NsHomeScreen, { fixture: ready }));
  const loading = renderToStaticMarkup(createElement(mod.exports.NsHomeLoading));
  for (const html of [empty, loading]) {
    assert.doesNotMatch(html, /、さん|· さん|，<|、<|さん/);
    assert.match(html, /data-screen="desktop"/);
    assert.match(html, /data-screen="mobile"/);
  }
  const named = renderToStaticMarkup(createElement(mod.exports.NsHomeScreen, { fixture: { ...ready, surname: "田中", fullName: "田中 花子" } }));
  assert.match(named, /、田中さん/);
  assert.match(named, /田中 花子/);
});
