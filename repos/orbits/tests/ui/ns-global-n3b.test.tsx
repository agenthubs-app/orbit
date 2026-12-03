import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import test from "node:test";
import { build } from "esbuild";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { act, create } from "react-test-renderer";

// Keep the actual shell, failure card and editor. Only unrelated providers and
// the layout network boundary are replaced; no database or write is exercised.
async function screens() {
  const result = await build({
    stdin: { contents: `export {NsShell} from './app/(app)/app/orbit-ns/NsShell';export {NsHomeWorkspace} from './app/(app)/app/orbit-ns/global/NsMeMenuHomeEditor';`, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, outdir: "out", platform: "node", format: "cjs", packages: "external", jsx: "automatic", loader: { ".module.css": "local-css", ".css": "empty" },
    plugins: [{ name: "n3b-boundaries", setup(b) {
      b.onResolve({ filter: /(?:next\/link|next\/navigation|next-auth\/react|orbit-language-context|CommandPalette|Orbit2026Shell|orbit-2026\/ui|ns-ui|ns-avatar|avatars.generated|orbit-2026\/ui\/Basics|NsCommandPalette|matchfields-fixture|ns-global-frames|NsGlobalStateHost|NsMeMenu|ns-pages-context|ns-overlay|use-home-layout|use-card-drag)$/ }, args => ({ path: args.path, namespace: "n3b" }));
      b.onLoad({ filter: /.*/, namespace: "n3b" }, args => {
        const name = args.path;
        const contents = name.endsWith("next/link") ? `export default ({children,href,...p})=><a href={href} {...p}>{children}</a>;` :
          name.endsWith("next/navigation") ? `export const usePathname=()=>'/app/home';export const useSearchParams=()=>new URLSearchParams('edit=1');export const useRouter=()=>({replace:()=>{}});` :
          name.endsWith("next-auth/react") ? `export const useSession=()=>({data:{user:{name:'Person',id:'test'}}});` :
          name.endsWith("orbit-language-context") ? `export const useOrbitLanguage=()=>({language:'en'});` :
          name.endsWith("/CommandPalette") ? `export const CommandPalette=()=>null;export const useCommandPaletteShortcut=()=>{};` :
          name.endsWith("Orbit2026Shell") ? `export const useInboxDot=()=>false;` :
          name.endsWith("orbit-2026/ui") ? `export const Orbit2026Scope=({children})=>children;` :
          name.endsWith("ns-ui") ? `import {nsText} from ${JSON.stringify(resolve("app/(app)/app/orbit-ns/ns-text.ts"))};export const useNsText=()=>(v,p)=>nsText(v,'en',p);export const I=({n})=><svg data-icon={n}/>;export const NsRoot=({desktop,mobile})=><><div data-frame="desktop">{desktop}</div><div data-frame="mobile">{mobile}</div></>;` :
          name.endsWith("ns-avatar") ? `export const Av=()=>null;` :
          name.endsWith("avatars.generated") ? `export const NS_LOGO_GLYPH='';` :
          name.endsWith("Basics") ? `export const initials=()=>'';` :
          name.endsWith("NsCommandPalette") ? `export const useNsCommandPalette=()=>({});` :
          name.endsWith("matchfields-fixture") ? `export const useNsMatchFieldsFixture=()=>({});` :
          name.endsWith("ns-global-frames") ? `export const useNsGlobalFrames=()=>{};` :
          name.endsWith("NsGlobalStateHost") ? `export const NsGlobalStateHost=({children})=>children;` :
          name.endsWith("NsMeMenu") ? `export const useNsMeMenu=()=>({me:{name:'Person'},title:'Account'});` :
          name.endsWith("ns-pages-context") ? `export const useNsPages=()=>[];export const nsUsesNewPalette=()=>false;` :
          name.endsWith("ns-overlay") ? `export const useNsLayers=()=>null;export const useMobile=()=>false;export const NsDrawer=()=>null;export const off=()=>undefined;export const go=(fn,disabled)=>({role:'button',tabIndex:disabled?-1:0,onClick:disabled?undefined:fn});` :
          name.endsWith("use-home-layout") ? `export const useHomeLayout=()=>globalThis.__n3bLayout;` :
          `export const useCardDrag=()=>({bind:()=>({})});`;
        return { contents, loader: "tsx", resolveDir: process.cwd() };
      });
    } }],
  });
  const mod = { exports: {} as Record<string, (props: any) => React.ReactNode> };
  new Function("require", "module", "exports", result.outputFiles.find(file => file.path.endsWith(".js"))!.text)(createRequire(resolve("package.json")), mod, mod.exports);
  return mod.exports;
}

test("noActiveNav is opt-in and removes selection in both shell navigations", async () => {
  const { NsShell } = await screens();
  for (const active of ["home", "users", "sparkle", "calendar", "task", "inbox", "settings", "host"]) {
    const render = (extra = {}) => renderToStaticMarkup(createElement(NsShell!, { active, main: "Main", mobile: "Mobile", ...extra }));
    const normal = render();
    assert.equal(normal, render({ noActiveNav: false }));
    assert.match(normal, /aria-current="page"/);
    const inactive = render({ noActiveNav: true });
    assert.doesNotMatch(inactive, /aria-current="page"|class="on"|ib3 on/);
    assert.equal((normal.match(/href=/g) ?? []).length, (inactive.match(/href=/g) ?? []).length);
    assert.match(inactive, /Main/);
    assert.match(inactive, /Mobile/);
  }
});

test("failed home-layout reads use RetryCard in both inline editor frames; retry reads again without saving", async () => {
  // N3c replaced the standalone editor with the Home workspace's inline edit mode.
  const { NsHomeWorkspace } = await screens();
  const store = globalThis as any;
  const oldWindow = globalThis.window;
  globalThis.window = new EventTarget() as unknown as Window & typeof globalThis;
  let reloads = 0;
  store.IS_REACT_ACT_ENVIRONMENT = true;
  store.__n3bLayout = { state: "error", layout: { revision: 0, app: [], web: [] }, reload: () => { reloads++; }, save: () => assert.fail("a failed read must never save") };
  let view: ReturnType<typeof create> | undefined;
  try {
    await act(async () => { view = create(createElement(NsHomeWorkspace!, { main: "Main", mobile: "Mobile" })); });
    const cards = view!.root.findAll(node => node.props.role === "alert");
    assert.deepEqual(cards.map(card => card.props.className), ["card gl-mid ns-x-global", "card ns-x-mwg"]);
    const retry = view!.root.findAll(node => node.props.className === "btn3 p");
    assert.equal(retry.length, 2);
    for (const button of retry) await act(async () => { button.props.onClick(); });
    assert.equal(reloads, 2);
  } finally {
    await act(async () => { view?.unmount(); });
    globalThis.window = oldWindow;
    delete store.__n3bLayout;
    delete store.IS_REACT_ACT_ENVIRONMENT;
  }
});
