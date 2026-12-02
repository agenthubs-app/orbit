import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import test from "node:test";
import { build } from "esbuild";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

async function bundle(entry: string, stubs: Record<string, string>) {
  const result = await build({
    stdin: { contents: entry, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, packages: "external", format: "cjs", write: false,
    loader: { ".css": "empty", ".module.css": "empty" }, jsx: "automatic", logLevel: "silent",
    plugins: [{ name: "loading-boundaries", setup(b) {
      b.onResolve({ filter: /.*/ }, args => {
        const key = Object.keys(stubs).find(key => args.path.endsWith(key));
        return key ? { path: key, namespace: "loading-test" } : undefined;
      });
      b.onLoad({ filter: /.*/, namespace: "loading-test" }, args => ({ contents: stubs[args.path], loader: "tsx", resolveDir: process.cwd() }));
    } }],
  });
  const mod = { exports: {} as Record<string, any> };
  new Function("require", "module", "exports", result.outputFiles[0]!.text)(createRequire(resolve("package.json")), mod, mod.exports);
  return mod.exports;
}

test("agent loading uses the layout slot with no legacy fallback when new style is enabled", async () => {
  for (const enabled of [true, false]) {
    const mod = await bundle(`export {default as Loading} from './app/(app)/app/agent/loading';`, {
      "../loading": `export default async()=> <div data-legacy />;`,
      "ns-routes": `export const nsEnabledPages=()=>${enabled ? '["agent"]' : '[]'};`,
      "ns-loading-slot": `export const NsRouteLoadingFromSlot=({fallback,enabled})=><div data-slot={enabled.join(',')}>{fallback}</div>;`,
    });
    const html = renderToStaticMarkup(await mod.Loading());
    if (enabled) { assert.match(html, /data-slot="agent"/); assert.doesNotMatch(html, /data-legacy/); }
    else assert.match(html, /data-legacy/);
  }
});

test("iOrbit initial loading renders both real layouts, data bones and a disabled composer without a false empty history", async () => {
  const mod = await bundle(`export {NsIOrbitLoading} from './app/(app)/app/orbit-ns/iorbit/NsIOrbitScreen';`, {
    "/NsShell": `export const NsShell=({active,main,mobile,mobileOverlay})=><div data-active={active}><div data-screen="desktop">{main}</div><div data-screen="mobile">{mobile}{mobileOverlay}</div></div>;`,
    "/ns-ui": `import {nsText} from ${JSON.stringify(resolve("app/(app)/app/orbit-ns/ns-text.ts"))};export const useNsText=()=>(t,p)=>nsText(t,'ja',p);export const I=()=>null;`,
    "/ns-avatar": `export const Av=()=>null;`,
    "/orbit-language-context": `export const useOrbitLanguage=()=>({language:'ja'});`,
    "/ns-pages-context": `export const useNsPages=()=>[];export const nsUsesNewPalette=()=>false;`,
    "/NsNetworkFilters": `export const useDismiss=()=>{};export const usePlace=()=>({});`,
    "/ns-overlay": `export const useMobile=()=>false;export const NsInput=()=>null;export const NsModal=()=>null;export const NsSheet=()=>null;`,
    "/NsIOrbitUsage": `export const NsIOrbitUsage=()=>null;`,
    "/NsSearchIOrbitLanding": `export const NsSearchIOrbitLandingDesktop=()=>null;export const NsSearchIOrbitLandingMobile=()=>null;export const NsSearchIOrbitLandingDock=()=>null;`,
    "orbit-2026/ui": `export const Orbit2026Scope=({children})=>children;`,
    "next/link": `export default ({children,href})=><a href={href}>{children}</a>;`,
  });
  const html = renderToStaticMarkup(createElement(mod.NsIOrbitLoading));
  assert.match(html, /data-active="sparkle"/);
  assert.match(html, /data-screen="desktop"/);
  assert.match(html, /data-screen="mobile"/);
  assert.equal((html.match(/data-ns-iorbit-loading="conversations"/g) ?? []).length, 2);
  assert.match(html, /class="bone"/);
  assert.equal((html.match(/data-ns-iorbit-loading="initial"/g) ?? []).length, 2);
  assert.doesNotMatch(html, /class="hello"|class="mw-hello"|class="sug"|class="mw-q"|iOrbit ができること/);
  assert.equal((html.match(/<textarea[^>]* disabled=""/g) ?? []).length, 2);
  assert.doesNotMatch(html, /まだ会話はありません|data-orbit-2026-shell|data-orbit-2026=/);
});

test("agent loading import graph keeps kit CSS in layout", async () => {
  const result = await build({ entryPoints: [resolve("app/(app)/app/agent/loading.tsx")], bundle: true, packages: "external", write: false, metafile: true, outdir: "/private/tmp/ld3-agent-loading-graph", loader: { ".css": "empty", ".svg": "empty", ".png": "empty" }, jsx: "automatic", logLevel: "silent" });
  const inputs = Object.keys(result.metafile.inputs);
  assert.ok(inputs.some(p => p.endsWith("orbit-ns/ns-loading-slot.tsx")));
  assert.deepEqual(inputs.filter(p => /orbit-ns\/(kit\/.*\.css|frame\.css|product\.css)$/.test(p)), []);
});

test("the shared route slot selects the iOrbit skeleton for /app/agent", async () => {
  const mod = await bundle(`export {NsRouteLoading} from './app/(app)/app/orbit-ns/NsRouteLoading';`, {
    "next/navigation": `export const usePathname=()=>'/app/agent';export const useSearchParams=()=>new URLSearchParams();`,
    "/NsIOrbitScreen": `export const NsIOrbitLoading=()=> <div data-agent-skeleton />;`,
    "/NsShell": `export const NsShell=()=> <div data-shell-only />;`,
    "/NsHomeScreen": `export const NsHomeLoading=()=>null;`,
    "/NsEventsScreen": `export const NsEventsLoading=()=>null;`,
    "/NsGoingScreen": `export const NsGoingLoading=()=>null;`,
    "/NsAssessScreen": `export const NsAssessLoading=()=>null;`,
    "/NsPrepScreen": `export const NsPrepLoading=()=>null;`,
    "/state-parts": `export const NsLoading=()=>null;`,
    "/NsTasksScreen": `export const NsTasksLoading=()=>null;`,
    "/task-frame": `export const NsTaskHeadD=()=>null;export const NsTaskTopM=()=>null;export const TASK_RCOL={};`,
    "/NsInboxScreen": `export const NsInboxLoading=()=>null;`,
    "/NsPlanScreen": `export const NsPlanLoading=()=>null;export const NsTaskPlanLoading=()=>null;`,
    "/NsVenueScreen": `export const NsVenueLoading=()=>null;`,
    "/NsAnalysisScreen": `export const NsAnalysisLoading=()=>null;`,
    "/NsProfileScreen": `export const NsProfileLoading=()=>null;`,
    "/NsSettingsFrame": `export const NsSettingsPage=()=>null;`,
    "/host-loading": `export const NsHostCenterLoading=()=>null;export const NsHostFormLoading=()=>null;export const NsHostSectionLoading=()=>null;`,
    "/NsNetworkScreen": `export const NsNetworkSkeleton=()=>null;`,
    "/NsEventDetailScreen": `export const NsEventDetailScreen=()=>null;`,
  });
  const html = renderToStaticMarkup(createElement(mod.NsRouteLoading, { enabled: ["agent"], fallback: createElement("div", { "data-legacy": true }) }));
  assert.match(html, /data-agent-skeleton/);
  assert.doesNotMatch(html, /data-legacy|data-shell-only/);
});
