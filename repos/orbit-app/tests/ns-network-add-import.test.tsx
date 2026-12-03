import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium, type Browser } from "playwright";
import { IMPORT_DESIGN } from "../src/screens/add/import/import-design";
import type { ContactImportMapping } from "../src/api/contract/contact-import";
const root = new URL("..", import.meta.url).pathname;
let browser: Browser, script: string;
const mapping: ContactImportMapping = {
  name: 0,
  firstName: null,
  lastName: null,
  organization: 1,
  role: null,
  email: 2,
  phone: null,
  location: null,
  country: null,
  linkedinUrl: null,
  connectedOn: null,
  notes: null,
};
const batch = {
  ...IMPORT_DESIGN.review.batch,
  id: "batch/a",
  kind: "csv",
  format: "linkedin",
  mapping,
  headers: ["Name", "Company", "Email"],
  rowCount: 3,
  fileName: "connections.csv",
};
const all = IMPORT_DESIGN.review.rows;
const rows = [
  { ...all[0]!, seq: 1 },
  { ...all[4]!, seq: 2 },
  { ...all.at(-1)!, seq: 3 },
];
test.before(async () => {
  const result = await build({
    stdin: {
      resolveDir: root,
      loader: "tsx",
      contents: `import React from 'react';import{createRoot}from'react-dom/client';import{createOrbitApiClient}from'./src/api/client';import{NsImportBatchScreen}from'./src/ns/pages/network-add/NsImportBatchScreen';window.client=createOrbitApiClient({baseUrl:'http://import.test',fetchImpl:async(url,init)=>{const reply=await window.server(JSON.stringify({path:new URL(String(url)).pathname,method:init?.method??'GET',body:init?.body?JSON.parse(String(init.body)):null}));return Response.json(reply.body,{status:reply.status});}});createRoot(document.getElementById('root')).render(<NsImportBatchScreen batchId="batch/a" returnTo="/start"/>);`,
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
        name: "import-controller-boundaries",
        setup(p) {
          const stubs: Record<string, string> = {
            useOrbitApiClient: `export const useOrbitApiClient=()=>window.client;`,
            OrbitLocaleContext: `const t=key=>key;export const useOrbitLocale=()=>({language:'ja',t});`,
            NsImportView: `import React from 'react';export const NsImportView=p=>{window.view=p;return <div/>;};`,
            ImportScreens: `import React from 'react';export const ImportBatchScreen=p=>{window.legacy=p;return <div data-testid="legacy"/>;};`,
            controls: `export const NsSheet=()=>null;`,
            "network-add-components": `import React from 'react';export const NsAddFrame=({children})=><div>{children}</div>;export const NsAddButton=()=>null;`,
            "expo-router": `export const useRouter=()=>({canGoBack:()=>false,replace:href=>window.navigation.push(href)});`,
            "react-native": `import React from 'react';export const View=({children})=><div>{children}</div>;export const Platform={OS:'web'};`,
            "business-card-ingest": `export const acceptedIngestCreate=()=>{},acceptedIngestDetail=()=>{},INGEST_COLLECTION_PATH='',ingestBatchPath=()=>'',ingestItemPath=()=>'',isHttpSuccess=()=>false,itemReplacePath=()=>'',uploadPendingPass=()=>{};`,
          };
          p.onResolve({ filter: /.*/ }, (a) => {
            const key = a.path.split("/").at(-1)!;
            if (key in stubs) return { path: key, namespace: "import-stub" };
            if (
              a.importer.endsWith("NsImportBatchScreen.tsx") &&
              a.path === "../../../components/ui"
            )
              return { path: "ui", namespace: "import-stub" };
            return undefined;
          });
          p.onLoad({ filter: /.*/, namespace: "import-stub" }, (a) => ({
            contents: stubs[a.path] ?? "export const Skeleton=()=>null;",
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
async function open(
  options: {
    mappingFailure?: boolean;
    commitFailure?: boolean;
    badReceipt?: boolean;
    status?: string;
  } = {},
) {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e.message));
  const calls: { path: string; method: string; body: any }[] = [];
  let commits = 0,
    mappings = 0;
  await page.exposeFunction("server", (raw: string) => {
    const c = JSON.parse(raw);
    calls.push(c);
    const ok = (data: unknown) => ({
      status: 200,
      body: { success: true, data },
    });
    if (c.method === "GET" && c.path.endsWith("/rows"))
      return ok({ rows, nextCursor: null });
    if (c.method === "GET")
      return ok({
        batch: { ...batch, status: options.status ?? batch.status },
      });
    if (c.method === "PATCH" && !c.path.endsWith("/rows")) {
      mappings++;
      if (options.mappingFailure && mappings === 1)
        return {
          status: 500,
          body: {
            success: false,
            error: { code: "FAILED", message: "failed" },
          },
        };
      return ok({ batch: { ...batch, mapping: c.body.mapping } });
    }
    if (c.path.endsWith("/rows"))
      return ok({ batch, updated: c.body.decisions.map((v: any) => v.seq) });
    if (c.path.endsWith("/commit")) {
      commits++;
      if (options.commitFailure && commits === 1)
        return {
          status: 500,
          body: {
            success: false,
            error: { code: "FAILED", message: "failed" },
          },
        };
      return ok({
        ...(options.badReceipt ? {} : { replayed: false }),
        batch: {
          ...batch,
          status: "completed",
          counts: { created: 1, merged: 2, failed: 0, skipped: 0 },
          completedAt: "2026-12-03T00:00:00Z",
        },
      });
    }
    throw new Error("Unexpected request " + c.path);
  });
  await page.setContent('<div id="root"></div>');
  await page.addScriptTag({
    content: "window.__name=(fn)=>fn;window.navigation=[];",
  });
  await page.addScriptTag({ content: script });
  await page.waitForFunction(
    () => (window as any).view || (window as any).legacy,
  );
  return { page, calls };
}
test("A3 import validates mapping before review and preserves the selected columns through a retry", async () => {
  const { page, calls } = await open({ mappingFailure: true });
  await page.waitForFunction(
    () =>
      (window as any).view.stage === 2 &&
      (window as any).view.mapping.length === 3,
  );
  await page.evaluate(() => (window as any).view.onContinue());
  await page.waitForFunction(() => !(window as any).view.busy);
  assert.equal(await page.evaluate(() => (window as any).view.stage), 2);
  await page.evaluate(() => (window as any).view.onContinue());
  await page.waitForFunction(() => (window as any).view.stage === 3);
  const writes = calls.filter((c) => c.method === "PATCH");
  assert.equal(writes.length, 2);
  assert.ok(writes.every((c) => c.path === "/api/contacts/import/batch%2Fa"));
  assert.deepEqual(writes[0]!.body, { mapping });
  assert.deepEqual(writes[1]!.body, { mapping });
  assert.ok(!calls.some((c) => c.method === "POST"));
  await page.close();
});
test("A3 import commits the complete row plan once and reuses its confirmation intent after failure", async () => {
  const { page, calls } = await open({ commitFailure: true });
  await page.evaluate(() => (window as any).view.onContinue());
  await page.waitForFunction(() => (window as any).view.stage === 3);
  const snapshot = await page.evaluate(() => {
    const v = (window as any).view;
    return {
      add: v.add,
      merge: v.merge,
      locked: v.rows.map((r: any) => r.locked),
    };
  });
  assert.deepEqual(snapshot, { add: 1, merge: 2, locked: [true, false] });
  await page.evaluate(() => (window as any).view.onContinue());
  await page.waitForFunction(() => !(window as any).view.busy);
  assert.ok(!(await page.locator("[data-testid=legacy]").count()));
  await page.evaluate(() => (window as any).view.onContinue());
  await page.waitForFunction(() => (window as any).legacy);
  const commits = calls.filter((c) => c.path.endsWith("/commit"));
  assert.equal(commits.length, 2);
  assert.equal(
    commits[0]!.body.confirmationIntentId,
    commits[1]!.body.confirmationIntentId,
  );
  assert.ok(commits[0]!.body.mergeConfirmations.length >= 1);
  assert.equal(
    await page.evaluate(() => (window as any).legacy.returnTo),
    "/start",
  );
  await page.close();
});
test("A3 import keeps expired batches on the existing fallback and does not write", async () => {
  const { page, calls } = await open({ status: "expired" });
  await page.waitForFunction(() => (window as any).legacy);
  assert.ok(calls.every((c) => c.method === "GET"));
  assert.ok(!calls.some((c) => c.path.endsWith("/rows")));
  assert.equal(
    await page.evaluate(() => (window as any).legacy.batchId),
    "batch/a",
  );
  await page.close();
});

test("A3 import rejects an incomplete commit receipt and keeps review available", async () => {
  const { page, calls } = await open({ badReceipt: true });
  await page.evaluate(() => (window as any).view.onContinue());
  await page.waitForFunction(() => (window as any).view.stage === 3);
  await page.evaluate(() => (window as any).view.onContinue());
  await page.waitForFunction(() => !(window as any).view.busy);
  assert.equal(await page.locator("[data-testid=legacy]").count(), 0);
  assert.equal(await page.evaluate(() => (window as any).view.stage), 3);
  assert.ok(calls.some((c) => c.path.endsWith("/commit")));
  await page.close();
});
