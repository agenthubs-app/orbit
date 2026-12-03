import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium, type Browser, type Page } from "playwright";
import {
  profilePayload,
  readyProfileSuggestionsPayload,
  acceptedProfileSuggestionPayload,
  profileExtractionPayload,
} from "./helpers/profile-detail-fixtures";
const root = new URL("..", import.meta.url).pathname;
let browser: Browser, script: string;
test.before(async () => {
  const result = await build({
    stdin: {
      resolveDir: root,
      loader: "tsx",
      contents: `
import React from 'react';import{createRoot}from'react-dom/client';import{createOrbitApiClient}from'./src/api/client';import{NsSuggestionsScreen}from'./src/ns/pages/network-add/NsSuggestionsScreen';
window.client=createOrbitApiClient({baseUrl:'http://test.local',fetchImpl:async(url,init)=>{const reply=await window.server(JSON.stringify({path:new URL(String(url)).pathname,method:init?.method??'GET',body:init?.body?JSON.parse(String(init.body)):null}));return Response.json({success:true,data:reply});}});createRoot(document.getElementById('root')).render(<NsSuggestionsScreen/>);`,
    },
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    define: {
      "process.env.NODE_ENV": '"test"',
      "process.env": "{}",
      __DEV__: "false",
    },
    plugins: [
      {
        name: "controller-boundaries",
        setup(p) {
          const stubs: Record<string, string> = {
            useAccountEditor: `export const useAccountEditor=()=>window.editor;`,
            useOrbitApiClient: `export const useOrbitApiClient=()=>window.client;`,
            useAccountDesign: `export const useAccountDesign=()=>null;`,
            OrbitLocaleContext: `const t=key=>key;export const useOrbitLocale=()=>({language:'ja',t});`,
            "standard-copy": `export const useStandardCopy=()=>({error:{needsNetwork:'offline'}});`,
            NsSuggestionsView: `import React from 'react';export function NsSuggestionsView(p){window.view=p;return <div/>;}`,
            NsText: `import React from 'react';export const NsText=({children})=><span>{children}</span>;`,
            "network-detail-components": `import React from 'react';export const NsDetailSelect=()=>null;export const NsDetailInput=({value,onChangeText})=><input value={value} onChange={e=>onChangeText(e.target.value)}/>;`,
            controls: `import React from 'react';export const NsSheet=({visible,children,footer})=>visible?<div>{children}{footer}</div>:null;export const NsButton=({label,onPress,disabled})=><button disabled={disabled} onClick={onPress}>{label}</button>;`,
            theme: `export const useOrbitTheme=()=>({colors:{}});`,
            Toast: `export const useToast=()=>({success:()=>{}});`,
            "expo-router": `export const useRouter=()=>({push:()=>{},canGoBack:()=>false,replace:()=>{}});`,
            "react-native": `export const Platform={OS:'web'};`,
            "expo-crypto": `export const randomUUID=()=>String(Math.random());`,
            "expo-document-picker": `export const getDocumentAsync=async()=>({canceled:true});`,
            "expo-image-picker": `export const launchCameraAsync=async()=>({canceled:true}),launchImageLibraryAsync=launchCameraAsync,requestCameraPermissionsAsync=async()=>({granted:true}),requestMediaLibraryPermissionsAsync=requestCameraPermissionsAsync;`,
            "expo-file-system": `export class File{}`,
            "batch-images": `export const encodeDirectScanImage=async()=>{};`,
            "profile-onboarding": `export const scanOwnBusinessCard=async()=>{};`,
            AppScreen: `export const AppScreen=()=>null;`,
            AccountSuggestionsContent: `export const AccountSuggestionsContent=()=>null;`,
          };
          p.onResolve({ filter: /.*/ }, (args) => {
            const key = args.path.split("/").at(-1)!;
            if (key in stubs) return { path: key, namespace: "a3-stub" };
            if (
              args.importer.endsWith("NsSuggestionsScreen.tsx") &&
              args.path === "../../components"
            )
              return { path: "card", namespace: "a3-stub" };
            if (
              args.importer.endsWith("NsSuggestionsScreen.tsx") &&
              args.path === "../../../components/ui"
            )
              return { path: "ui", namespace: "a3-stub" };
            return undefined;
          });
          p.onLoad({ filter: /.*/, namespace: "a3-stub" }, (a) => ({
            contents:
              stubs[a.path] ??
              `import React from 'react';export const NsCard=({children})=><div>{children}</div>;export const Button=()=>null,Card=()=>null,OfflineBar=()=>null,Skeleton=()=>null,TextField=()=>null,UiText=()=>null,presentActionSheet=async()=>null;`,
            loader: "tsx",
            resolveDir: root,
          }));
        },
      },
    ],
  });
  script = result.outputFiles[0]!.text;
  browser = await chromium.launch();
});
test.after(async () => {
  await browser?.close();
});
async function open() {
  const page = await browser.newPage();
  page.on("pageerror", (error) => console.error(error.message));
  const calls: any[] = [];
  await page.exposeFunction("server", (raw: string) => {
    const c = JSON.parse(raw);
    calls.push(c);
    if (c.method === "GET") return readyProfileSuggestionsPayload;
    if (c.path.includes("/extractions/"))
      return {
        ...profileExtractionPayload,
        kind: "resume",
        draft: { ...profileExtractionPayload.draft, kind: "resume" },
      };
    if (c.method === "PUT") {
      const at = "2026-12-03T00:00:00Z";
      return {
        ...profilePayload,
        mutationId: c.body.mutationId,
        onboarding: { policyVersion: 1, status: "complete", missingFields: [] },
        profile: { ...profilePayload.profile, ...c.body, updatedAt: at },
        editor: { ...profilePayload.editor, lastSavedAt: at },
      };
    }
    return c.path.endsWith("/accept")
      ? { ...acceptedProfileSuggestionPayload, mutationId: c.body.mutationId }
      : {
          state: "dismissed",
          dismissedSuggestion: {
            ...readyProfileSuggestionsPayload.suggestions[0],
            status: "dismissed",
          },
          dismissedAt: "2026-12-03T00:00:00Z",
          mutationId: c.body.mutationId,
          provenance: readyProfileSuggestionsPayload.provenance,
          nextAction: "Review",
        };
  });
  await page.setContent('<div id="root"></div>');
  await page.addScriptTag({ content: "window.__name=(fn)=>fn;" });
  await page.evaluate((profile) => {
    (window as any).editor = {
      scope: "test",
      path: "/api/profile",
      baseProfile: profile,
      offline: false,
      refresh: () => {},
    };
  }, profilePayload.profile);
  await page.addScriptTag({ content: script });
  await page.waitForFunction(
    () =>
      (window as any).view &&
      !(window as any).view.busy &&
      (window as any).view.cards.length === 1,
  );
  return { page, calls };
}
test("A3 suggestions keep a decision local until apply, then PUT profile before accept", async () => {
  const { page, calls } = await open();
  await page.evaluate(() => {
    let v = (window as any).view;
    v.onDecision(v.cards[0].rows[0].id, "yes");
  });
  assert.equal(calls.length, 1);
  await page.evaluate(() => (window as any).view.onApply());
  await page.waitForFunction(() => !(window as any).view.busy);
  assert.deepEqual(
    calls.slice(1).map((c) => [c.method, c.path]),
    [
      ["PUT", "/api/profile"],
      ["POST", "/api/profile/update-suggestions/suggestion%3A1/accept"],
    ],
  );
  assert.equal(
    calls[1].body.expectedUpdatedAt,
    profilePayload.profile.updatedAt,
  );
  await page.close();
});
test("A3 suggestions skip sends dismiss without writing profile", async () => {
  const { page, calls } = await open();
  await page.evaluate(() => {
    let v = (window as any).view;
    v.onDecision(v.cards[0].rows[0].id, "no");
  });
  assert.equal(calls.length, 1);
  await page.evaluate(() => (window as any).view.onApply());
  await page.waitForFunction(() => !(window as any).view.busy);
  assert.deepEqual(
    calls.slice(1).map((c) => c.method),
    ["POST"],
  );
  assert.ok(calls[1].path.endsWith("/dismiss"));
  await page.waitForFunction(() => (window as any).view.cards.length === 0);
  await page.close();
});
test("A3 suggestions discard an unaccepted extraction locally without profile or decision writes", async () => {
  const { page, calls } = await open();
  await page.evaluate(() => (window as any).view.onText());
  await page.locator("input").fill("My resume");
  await page.getByRole("button", { name: "下書きを作る" }).click();
  await page.waitForFunction(() => (window as any).view.cards.length === 2);
  const before = calls.length;
  await page.evaluate(() => {
    let v = (window as any).view;
    for (const r of v.cards[0].rows) v.onDecision(r.id, "no");
  });
  await page.evaluate(() => (window as any).view.onApply());
  await page.waitForFunction(() => !(window as any).view.busy);
  assert.equal(calls.length, before);
  await page.waitForFunction(() => (window as any).view.cards.length === 1);
  await page.evaluate(() => (window as any).view.onApply());
  await page.waitForFunction(() => !(window as any).view.busy);
  assert.equal(calls.length, before);
  await page.close();
});
