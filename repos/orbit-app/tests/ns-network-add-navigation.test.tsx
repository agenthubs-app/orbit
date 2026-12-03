import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { build } from "esbuild";

const root = new URL("..", import.meta.url).pathname;
const require = createRequire(new URL("../package.json", import.meta.url));

test("A3 empty suggestions keep the existing main-tab reset and iOrbit push behavior", async () => {
  const stubs: Record<string, string> = {
    "expo-router": `export const useRouter=()=>globalThis.router;`,
    "expo-blur": `export const BlurView=()=>null;`,
    "react-native-safe-area-context": `export const useSafeAreaInsets=()=>({top:47,bottom:globalThis.bottomInset??34});`,
    "react-native": `import React from 'react';export const Platform={OS:'web'};export const StyleSheet={create:v=>v,absoluteFill:{}};export const View=({children})=><div>{children}</div>;export const ScrollView=({children,contentContainerStyle})=>{const style=Object.assign({},...contentContainerStyle);globalThis.paddings.push(style.paddingBottom);return <main>{children}</main>;};`,
    Icon: `export const Icon=()=>null;`,
    Pressable: `import React from 'react';export const UiPressable=({testID,onPress,children})=>{if(testID)globalThis.actions[testID]=onPress;return <button>{children}</button>;};`,
    NsText: `import React from 'react';export const useNsFontsReady=()=>true;export const NsText=({children})=><span>{children}</span>;`,
    theme: `import{nsPalettes}from'./src/ns/tokens';export const createNsStyles=build=>()=>({s:build(nsPalettes.light,false),c:nsPalettes.light,dark:false});`,
    "network-detail-components": `export const NsDetailIcon=()=>null;`,
    controls: `export const NsButtonRow=({children})=>children;`,
    svg: `export default()=>null;export const Path=()=>null,Rect=()=>null;`,
    "standard-copy": `export const useStandardCopy=()=>({nav:{main:'main',home:'home',network:'network',iorbit:'iOrbit',events:'events',task:'task'}});`,
    "use-mobile-viewport": `export const useMobileViewport=()=>({keyboardVisible:false});`,
  };
  const result = await build({
    stdin: {
      resolveDir: root,
      loader: "tsx",
      contents: `import React from 'react';import{renderToStaticMarkup}from'react-dom/server';import{NsAddFrame}from'./src/ns/network-add-components';import{NsManualFrame}from'./src/ns/pages/network-add/NsManualFrame';import{trackRootNavigationState}from'./src/components/shell-navigation';trackRootNavigationState({type:'stack',index:1,routes:[{},{}]});renderToStaticMarkup(<NsAddFrame title="" back="back" onBack={()=>{}} tabs>{null}</NsAddFrame>);globalThis.bottomInset=0;renderToStaticMarkup(<NsAddFrame title="" back="back" onBack={()=>{}} bar={<span/>}>{null}</NsAddFrame>);globalThis.bottomInset=34;renderToStaticMarkup(<NsAddFrame title="" back="back" onBack={()=>{}} bar={<span/>}>{null}</NsAddFrame>);globalThis.bottomInset=0;renderToStaticMarkup(<NsManualFrame title="" onBack={()=>{}} bar={<span/>}>{null}</NsManualFrame>);globalThis.bottomInset=34;renderToStaticMarkup(<NsManualFrame title="" onBack={()=>{}} bar={<span/>}>{null}</NsManualFrame>);`,
    },
    bundle: true,
    write: false,
    platform: "node",
    format: "cjs",
    jsx: "automatic",
    packages: "external",
    plugins: [
      {
        name: "navigation-boundaries",
        setup(p) {
          p.onResolve({ filter: /^react(?:\/.*)?$/ }, (a) => ({
            path: a.path,
            external: true,
          }));
          p.onResolve({ filter: /.*/ }, (a) => {
            const key = a.path.split("/").at(-1)!;
            return key in stubs
              ? { path: key, namespace: "a3-nav" }
              : undefined;
          });
          p.onLoad({ filter: /.*/, namespace: "a3-nav" }, (a) => ({
            contents: stubs[a.path]!,
            loader: "tsx",
            resolveDir: root,
          }));
        },
      },
    ],
  });
  const calls: string[] = [],
    actions: Record<string, () => void> = {};
  const paddings: number[] = [];
  const sandbox = {
    paddings,
    bottomInset: 34,
    actions,
    router: {
      dismissAll: () => calls.push("dismiss"),
      replace: (href: string) => calls.push("replace:" + href),
      push: (href: string) => calls.push("push:" + href),
    },
  };
  const module = { exports: {} };
  new Function(
    "require",
    "module",
    "exports",
    "globalThis",
    result.outputFiles[0]!.text,
  )(require, module, module.exports, sandbox);
  assert.deepEqual(paddings, [150, 150, 166, 150, 166], "scroll reserve follows the footer safe-area increase from 26 to 42, so its last card shadow can be revealed");
  for (const id of ["home", "contacts", "iorbit", "events", "task"]) {
    assert.ok(actions["ns-tab-" + id], id + " remains reachable");
    actions["ns-tab-" + id]!();
  }
  assert.deepEqual(calls, [
    "dismiss",
    "replace:/home",
    "dismiss",
    "replace:/contacts",
    "push:/ai",
    "dismiss",
    "replace:/events",
    "dismiss",
    "replace:/task",
  ]);
});
