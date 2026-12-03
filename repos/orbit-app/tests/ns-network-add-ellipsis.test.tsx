import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { build } from "esbuild";

const root = new URL("..", import.meta.url).pathname;
const require = createRequire(new URL("../package.json", import.meta.url));

test("A3 explicit ellipsis reads native layout before a pooled event is released", async () => {
  // Native events may be cleared before React evaluates a queued functional update.
  // Render the actual component with a deferred state boundary, then reproduce that event lifetime.
  const stubs: Record<string, string> = {
    react: `export const useLayoutEffect=()=>{};export const useMemo=f=>f();export const useRef=v=>({current:v});export const useState=initial=>{const i=globalThis.states.length;globalThis.states.push(typeof initial==='function'?initial():initial);return[globalThis.states[i],update=>globalThis.updates.push(()=>{globalThis.states[i]=typeof update==='function'?update(globalThis.states[i]):update})]};`,
    "react-native": `export const Platform={OS:'web'};export const StyleSheet={create:v=>v,absoluteFill:{},flatten:v=>Array.isArray(v)?Object.assign({},...v):v};export const View=()=>null,ScrollView=()=>null;`,
    "expo-router": `export const useRouter=()=>({});`,
    "expo-blur": `export const BlurView=()=>null;`,
    "react-native-safe-area-context": `export const useSafeAreaInsets=()=>({top:47,bottom:34});`,
    Icon: `export const Icon=()=>null;`,
    Pressable: `export const UiPressable=()=>null;`,
    NsText: `export const NsText=()=>null;export const useNsFontsReady=()=>true;`,
    theme: `export const createNsStyles=()=>()=>({s:{},c:{},dark:false});`,
    "network-detail-components": `export const NsDetailIcon=()=>null;`,
    controls: `export const NsButtonRow=()=>null;`,
    svg: `export default()=>null;export const Path=()=>null,Rect=()=>null;`,
    "standard-copy": `export const useStandardCopy=()=>({});`,
    "use-mobile-viewport": `export const useMobileViewport=()=>({keyboardVisible:false});`,
    "shell-navigation": `export const openMainTab=()=>{};`,
    "app-navigation": `export const MAIN_TAB_PATHS={};`,
    OrbitLocaleContext: `export const useOrbitLocale=()=>({language:'ja'});`,
  };
  const result = await build({
    stdin: {
      resolveDir: root,
      loader: "tsx",
      contents: `import{NsAddEllipsisText}from'./src/ns/network-add-components';globalThis.tree=NsAddEllipsisText({children:'省略前の全文',style:{fontSize:12,lineHeight:20}});`,
    },
    bundle: true,
    write: false,
    platform: "node",
    format: "cjs",
    jsx: "automatic",
    packages: "external",
    plugins: [
      {
        name: "native-event-lifetime",
        setup(p) {
          p.onResolve({ filter: /.*/ }, (a) => {
            const key = a.path.split("/").at(-1)!;
            return key in stubs
              ? { path: key, namespace: "a3-ellipsis" }
              : undefined;
          });
          p.onLoad({ filter: /.*/, namespace: "a3-ellipsis" }, (a) => ({
            contents: stubs[a.path]!,
            loader: "tsx",
            resolveDir: root,
          }));
        },
      },
    ],
  });
  const sandbox = {
    states: [] as unknown[],
    updates: [] as (() => void)[],
    tree: null as any,
  };
  const module = { exports: {} };
  new Function(
    "require",
    "module",
    "exports",
    "globalThis",
    result.outputFiles[0]!.text,
  )(require, module, module.exports, sandbox);
  for (const width of [320, 240]) {
    const event: { nativeEvent: { layout: { width: number } } | null } = {
      nativeEvent: { layout: { width } },
    };
    sandbox.tree.props.onLayout(event);
    event.nativeEvent = null;
  }
  assert.doesNotThrow(() => sandbox.updates.forEach((update) => update()));
  assert.equal(sandbox.states[0], 240);
  assert.equal(
    sandbox.tree.props.children[0].props.accessibilityLabel,
    "省略前の全文",
  );
  assert.equal(sandbox.tree.props.children[0].props.ellipsizeMode, "clip");
});
