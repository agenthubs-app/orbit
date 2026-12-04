import assert from "node:assert/strict";
import { join } from "node:path";
import test from "node:test";

import { build } from "esbuild";
import { chromium, type Browser, type Page } from "playwright";

import { nativeUiStubs } from "./helpers/native-ui-stubs";
import {
  FakeAddServer,
  type Call,
  type Person,
} from "./helpers/add-fake-server";

// R12 人脈を追加 (DESIGN §2.1–2.3, §2.9; b11 A1 / A3, b9 A1 / A2 ④, b1 B1 / B2 / B6): the App add
// screens rendered for real with react-native-web in Chromium. The camera, the photo picker and
// the camera permission are the expo modules' own entry points replaced by window-driven fakes,
// so the screens' permission flow, image preparation (blob photos, real SHA-256) and upload run
// unchanged; every request goes to an in-memory server (tests/helpers/add-fake-server.ts) that
// keeps the 人脈 it writes, so the 完成 numbers can be checked against what was really added.
const root = new URL("..", import.meta.url).pathname;
let browser: Browser;
let script: string;

const PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=";

test.before(async () => {
  const result = await build({
    stdin: {
      contents: `
import React from "react";
import { createRoot } from "react-dom/client";
import { AddContactScreen } from "./src/screens/add/AddContactScreen";
import { AddContactSheet } from "./src/screens/add/AddContactSheet";
import { NsScanScreen as ScanCaptureScreen } from "./src/ns/pages/network-add/NsScanScreen";
import { NsScanBatchScreen as ScanBatchScreen } from "./src/ns/pages/network-add/NsScanBatchScreen";
import { appGuideReturnTo } from "./src/view-models/guide-return-to";
import { NsManualScreen as ManualContactScreen } from "./src/ns/pages/network-add/NsManualScreen";
import { ContactDraftsScreen } from "./src/screens/add/ContactDraftsScreen";
import { ToastProvider, UiPortalHost } from "./src/components/ui";
const fixedNow = () => new Date("2026-10-11T00:00:00Z");
function Screen({ path }) {
  const [pathname, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  const batch = pathname.match(/^\\/contacts\\/new\\/scan\\/([^/]+)$/);
  if (batch) return <ScanBatchScreen key={path} batchId={decodeURIComponent(batch[1])} returnTo={appGuideReturnTo(params.get("returnTo"))} />;
  if (pathname === "/contacts/new/scan") return <ScanCaptureScreen key={path} />;
  if (pathname === "/contacts/new/manual") return <ManualContactScreen now={fixedNow} />;
  if (pathname === "/contacts/new/drafts") return <ContactDraftsScreen key={path} eventId={params.get("eventId")} />;
  if (pathname === "/contacts/new") return <AddContactScreen key={path} />;
  if (pathname === "/sheet") return <AddContactSheet visible draftCount={3} onClose={() => window.addNav.navigation.push({ method: "closeSheet" })} />;
  return <div data-testid="elsewhere">{path}</div>;
}
function Root() {
  const [, force] = React.useState(0);
  window.addNav.render = () => force((n) => n + 1);
  // Like a native stack, pages under the top one stay mounted (a pushed page keeps the one below alive).
  const stack = window.addNav.stack;
  return <ToastProvider><UiPortalHost>{stack.map((path, index) => (
    <div key={index + ":" + path} data-testid={index === stack.length - 1 ? "top" : "below"} style={{ display: index === stack.length - 1 ? "flex" : "none", flexDirection: "column", height: "100%" }}><Screen path={path} /></div>
  ))}</UiPortalHost></ToastProvider>;
}
const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input);
  if (url.startsWith("blob:")) return realFetch(input, init);
  const parsed = new URL(url);
  const raw = init?.body;
  const body = typeof raw === "string" ? JSON.parse(raw) : raw ? { bytes: raw.byteLength ?? 0 } : null;
  const reply = await window.addServer(JSON.stringify({ method: init?.method ?? "GET", path: parsed.pathname + parsed.search, body, headers: init?.headers ?? {} }));
  return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { "Content-Type": "application/json" } });
};
createRoot(document.getElementById("root")).render(<Root />);
`,
      loader: "tsx",
      resolveDir: root,
    },
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    define: {
      __ORBIT_LEGACY_TEST_LANGUAGE__: '"ja"',
      "process.env.NODE_ENV": '"test"',
      "process.env": "{}",
      __DEV__: "false",
    },
    resolveExtensions: [
      ".web.tsx",
      ".web.ts",
      ".web.js",
      ".tsx",
      ".ts",
      ".jsx",
      ".js",
      ".json",
    ],
    plugins: [
      nativeUiStubs,
      {
        name: "add-screens",
        setup(plugin) {
          plugin.onResolve({ filter: /^react-native$/ }, () => ({
            path: "native",
            namespace: "add-native",
          }));
          plugin.onResolve({ filter: /^react-native-web$/ }, () => ({
            path: require.resolve("react-native-web"),
          }));
          plugin.onLoad({ filter: /.*/, namespace: "add-native" }, () => ({
            contents: `
import * as RNW from "react-native-web";
export * from "react-native-web";
export const findNodeHandle = (instance) => instance ?? null;
export const AccessibilityInfo = { ...RNW.AccessibilityInfo, isReduceMotionEnabled: async () => Boolean(window.reduceMotion), addEventListener: () => ({ remove() {} }), setAccessibilityFocus: () => {} };
export const Linking = { ...RNW.Linking, openSettings: async () => { (window.opened ??= []).push("settings"); }, openURL: async (url) => { (window.opened ??= []).push(url); } };
export const AppState = { currentState: "active", addEventListener: (type, listener) => { (window.appStateListeners ??= []).push(listener); return { remove() { window.appStateListeners = window.appStateListeners.filter((entry) => entry !== listener); } }; } };
`,
            loader: "js",
            resolveDir: root,
          }));
          plugin.onResolve({ filter: /^react-native-svg$/ }, () => ({
            path: join(root, "tests/helpers/stubs/react-native-svg.js"),
          }));
          plugin.onResolve(
            { filter: /^react-native-safe-area-context$/ },
            () => ({
              path: join(
                root,
                "tests/helpers/stubs/react-native-safe-area-context.js",
              ),
            }),
          );
          plugin.onResolve(
            {
              filter:
                /^(expo-router|expo-camera|expo-image-picker|expo-crypto|@react-native-async-storage\/async-storage)$/,
            },
            (args) => ({ path: args.path, namespace: "add-stub" }),
          );
          plugin.onResolve(
            { filter: /(AuthSessionProvider|ApiBaseUrlProvider)$/ },
            (args) => ({ path: args.path, namespace: "add-stub" }),
          );
          plugin.onLoad(
            { filter: /AuthSessionProvider$/, namespace: "add-stub" },
            () => ({
              contents: `export const useOrbitAuthSession = () => ({ ready: true, signedIn: true, actorId: window.authActorId ?? "actor-r12", cookieHeader: "c", user: { id: window.authActorId ?? "actor-r12" } });`,
              loader: "js",
            }),
          );
          plugin.onLoad(
            { filter: /ApiBaseUrlProvider$/, namespace: "add-stub" },
            () => ({
              contents: `export const useOrbitApiBaseUrl = () => ({ ready: true, baseUrl: "http://local.test" });`,
              loader: "js",
            }),
          );
          plugin.onLoad(
            {
              filter: /^@react-native-async-storage\/async-storage$/,
              namespace: "add-stub",
            },
            () => ({
              contents: `
const store = () => (window.deviceStore ??= {});
export default { getItem: async (key) => store()[key] ?? null, setItem: async (key, value) => { store()[key] = value; }, removeItem: async (key) => { delete store()[key]; } };`,
              loader: "js",
            }),
          );
          plugin.onLoad(
            { filter: /^expo-crypto$/, namespace: "add-stub" },
            () => ({
              contents: `
import { sha256 } from "./tests/helpers/stubs/sha256.js";
export const CryptoDigestAlgorithm = { SHA256: "SHA-256" };
export const digest = async (algorithm, bytes) => sha256(bytes);
export const randomUUID = () => "uuid-" + Math.random().toString(36).slice(2);`,
              loader: "js",
              resolveDir: root,
            }),
          );
          plugin.onLoad(
            { filter: /^expo-camera$/, namespace: "add-stub" },
            () => ({
              contents: `
import React from "react";
import { View } from "react-native-web";
// The permission lives on window.camera: { permission: { granted, canAskAgain }, onRequest, requests }.
export function useCameraPermissions() {
  const [permission, setPermission] = React.useState(window.camera.permission);
  return [permission, async () => { window.camera.requests += 1; window.camera.permission = window.camera.onRequest; setPermission(window.camera.permission); return window.camera.permission; }, async () => { setPermission(window.camera.permission); return window.camera.permission; }];
}
export const CameraView = React.forwardRef(function CameraView(props, ref) {
  React.useImperativeHandle(ref, () => ({ takePictureAsync: async () => ({ uri: window.newPhoto() }) }));
  return <View testID="camera-live" style={props.style} />;
});`,
              loader: "jsx",
              resolveDir: root,
            }),
          );
          plugin.onLoad(
            { filter: /^expo-image-picker$/, namespace: "add-stub" },
            () => ({
              contents: `
export const UIImagePickerPreferredAssetRepresentationMode = { Current: "current" };
export const launchImageLibraryAsync = async (options) => {
  window.pickerCalls = (window.pickerCalls ?? 0) + 1;
  const count = Math.min(window.pickCount ?? 0, options.selectionLimit ?? 100);
  if (!count) return { canceled: true, assets: null };
  return { canceled: false, assets: Array.from({ length: count }, () => ({ uri: window.newPhoto(), fileName: "album.png", mimeType: "image/png" })) };
};`,
              loader: "js",
            }),
          );
          plugin.onLoad(
            { filter: /^expo-router$/, namespace: "add-stub" },
            () => ({
              contents: `
const nav = () => window.addNav;
const top = () => nav().stack[nav().stack.length - 1];
const router = {
  push: (href) => { nav().navigation.push({ method: "push", href }); nav().stack.push(href); nav().render?.(); },
  replace: (href) => { nav().navigation.push({ method: "replace", href }); nav().stack[nav().stack.length - 1] = href; nav().render?.(); },
  back: () => { nav().navigation.push({ method: "back" }); if (nav().stack.length > 1) nav().stack.pop(); nav().render?.(); },
  canGoBack: () => nav().stack.length > 1,
  // expo-router: pops back to the nearest href in the stack; not in the stack → it replaces the top.
  dismissTo: (href) => { nav().navigation.push({ method: "dismissTo", href }); const at = nav().stack.lastIndexOf(href); if (at >= 0) nav().stack.length = at + 1; else nav().stack[nav().stack.length - 1] = href; nav().render?.(); },
  dismissAll: () => {}, setParams() {},
};
export const useRouter = () => router;
export const usePathname = () => top().split("?")[0];
export const useLocalSearchParams = () => Object.fromEntries(new URLSearchParams(top().split("?")[1] ?? ""));
export const useGlobalSearchParams = useLocalSearchParams;
export const useFocusEffect = () => {};
export const useIsFocused = () => true;
export const Redirect = () => null;
export const Stack = { Screen: () => null };`,
              loader: "js",
            }),
          );
        },
      },
    ],
  });
  script = result.outputFiles[0]!.text;
  browser = await chromium.launch({ headless: true });
});

test.after(async () => {
  await browser?.close();
});

interface OpenOptions {
  stack?: string[];
  people?: Partial<Person>[];
  setup?: (server: FakeAddServer) => void;
  dark?: boolean;
  reduceMotion?: boolean;
  camera?: { granted: boolean; canAskAgain: boolean };
  onRequest?: { granted: boolean; canAskAgain: boolean };
  deviceStore?: Record<string, string>;
  pickCount?: number;
  actorId?: string;
}

async function open(
  t: { after: (fn: () => Promise<void>) => void },
  path: string,
  options: OpenOptions = {},
): Promise<{ page: Page; server: FakeAddServer }> {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    colorScheme: options.dark ? "dark" : "light",
  });
  page.setDefaultTimeout(5000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  const server = new FakeAddServer(options.people ?? []);
  options.setup?.(server);
  await page.exposeFunction("addServer", async (raw: string) => {
    const reply = await server.handle(JSON.parse(raw) as Call);
    return (
      reply ?? {
        body: {
          error: { code: "NOT_FOUND", message: "unexpected" },
          success: false,
        },
        status: 404,
      }
    );
  });
  const camera = options.camera ?? { canAskAgain: true, granted: true };
  await page.setContent(`<!doctype html><html><body style="margin:0"><div id="root" style="height:100vh;display:flex;flex-direction:column"></div><script>
window.reduceMotion=${Boolean(options.reduceMotion)};
window.addNav=${JSON.stringify({ navigation: [], stack: options.stack ?? [path] })};
window.deviceStore=${JSON.stringify(options.deviceStore ?? {})};
window.authActorId=${JSON.stringify(options.actorId ?? "actor-r12")};
window.camera={ permission: ${JSON.stringify(camera)}, onRequest: ${JSON.stringify(options.onRequest ?? { canAskAgain: true, granted: true })}, requests: 0 };
window.pickCount=${options.pickCount ?? 0};
window.photoSeq=0;
window.newPhoto=()=>{ const png=Uint8Array.from(atob("${PNG}"), (c)=>c.charCodeAt(0)); const tail=new TextEncoder().encode("photo-"+(++window.photoSeq)); const bytes=new Uint8Array(png.length+tail.length); bytes.set(png); bytes.set(tail, png.length); return URL.createObjectURL(new Blob([bytes], { type: "image/png" })); };
</script></body></html>`);
  await page.addScriptTag({ content: script });
  return { page, server };
}

const nav = (page: Page) =>
  page.evaluate(
    () =>
      (
        window as unknown as {
          addNav: {
            navigation: { method: string; href?: string }[];
            stack: string[];
          };
        }
      ).addNav,
  );
const top = (page: Page) => page.getByTestId("top");
const GUIDE_DONE = {
  "orbit:add:scan-guide:v1": JSON.stringify({ hidden: false, shown: 3 }),
};

test("A3 manual save opens the receipt contact, sends the note, and undo keeps the server contract", async (t) => {
  const { page, server } = await open(t, "/contacts/new/manual");
  await page
    .getByRole("textbox", { name: "名前", exact: true })
    .fill("A3 Person");
  await page
    .getByRole("textbox", { name: "メモ", exact: true })
    .fill("Met at the demo");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await page.getByTestId("elsewhere").waitFor();
  const call = server.calls.find(
    (c) => c.method === "POST" && c.path === "/api/contacts/manual",
  );
  assert.ok(call);
  assert.equal((call.body as Record<string, unknown>).note, "Met at the demo");
  assert.equal(server.people.length, 1);
  assert.match((await nav(page)).stack.at(-1) ?? "", /^\/contacts\//);
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();
  await page.getByRole("textbox", { name: "名前", exact: true }).waitFor();
  assert.equal(server.people.length, 0);
});
test("A3 manual duplicate needs a decision and merges only the explicitly selected differing field", async (t) => {
  const { page, server } = await open(t, "/contacts/new/manual", {
    people: [
      {
        displayName: "石川 陽介",
        id: "contact-ishikawa",
        organization: "ミライ精機",
        role: "生産技術部",
      },
    ],
  });
  await page
    .getByRole("textbox", { name: "名前", exact: true })
    .fill("石川 陽介");
  await page
    .getByRole("textbox", { name: "会社", exact: true })
    .fill("ミライ精機株式会社");
  await page.getByRole("button", { name: "統合", exact: true }).waitFor();
  await page.getByRole("button", { name: "保存", exact: true }).click();
  assert.equal(
    server.writes().filter((w) => w === "POST /api/contacts/manual").length,
    0,
  );
  await page.getByRole("button", { name: "統合", exact: true }).click();
  await page
    .getByRole("radio", { name: "会社: ミライ精機", exact: true })
    .click();
  assert.equal(await page.getByRole("radio").count(), 2);
  await page.getByRole("button", { name: "統合して保存", exact: true }).click();
  await page.getByTestId("elsewhere").waitFor();
  const call = server.calls.find(
    (c) => c.method === "POST" && c.path === "/api/contacts/manual",
  )!;
  assert.deepEqual((call.body as Record<string, unknown>).fieldChoices, {
    organization: "existing",
  });
  assert.equal(server.people.length, 1);
});
test("A3 scan stages selected photos before any server batch or OCR work", async (t) => {
  const { page, server } = await open(t, "/contacts/new/scan?mode=photos");
  await page
    .getByRole("button", { name: "ファイルを選ぶ", exact: true })
    .waitFor();
  assert.deepEqual(server.writes(), []);
  await page.evaluate(() => {
    (window as unknown as { pickCount: number }).pickCount = 3;
  });
  await page
    .getByRole("button", { name: "ファイルを選ぶ", exact: true })
    .click();
  await page.getByText("名刺をまとめて追加", { exact: true }).waitFor();
  assert.deepEqual(server.writes(), []);
  await page
    .getByRole("button", { name: "前の名刺の裏にする", exact: true })
    .nth(1)
    .click();
  assert.equal(
    await page.getByRole("button", { name: "裏を外す", exact: true }).count(),
    1,
  );
  assert.deepEqual(server.writes(), []);
});

test("A3 scan review keeps duplicate merge explicit, imports a clean card once, and returns to the guide", async (t) => {
  const returnTo = "/profile/onboarding?screen=5";
  const { page, server } = await open(
    t,
    `/contacts/new/scan?mode=photos&returnTo=${encodeURIComponent(returnTo)}`,
    {
      pickCount: 2,
      people: [
        {
          id: "existing",
          displayName: "高橋 美咲",
          organization: "青葉",
          email: "misaki@example.test",
        },
      ],
    },
  );
  server.readings = [
    {
      kind: "read",
      fields: {
        name: "高橋 美咲",
        organization: "青葉ベンチャーズ",
        email: "misaki@example.test",
      },
    },
    { kind: "read", fields: { name: "林 悦", organization: "星野" } },
  ];
  await page.route("http://local.test/api/contact-drafts/**/image", (route) =>
    route.fulfill({
      contentType: "image/png",
      body: Buffer.from(PNG, "base64"),
    }),
  );
  await page
    .getByRole("button", { name: "ファイルを選ぶ", exact: true })
    .click();
  await page
    .getByRole("button", { name: "読み取りを開始（2枚）", exact: true })
    .click();
  await page.waitForFunction(() =>
    window.addNav.stack.at(-1).includes("/scan/batch-"),
  );
  const id = [...server.batches.keys()][0]!;
  server.completeReading(id);
  const merge = page.getByRole("button", {
    name: "高橋 美咲 に統合して次へ",
    exact: true,
  });
  await merge.waitFor({ timeout: 15000 });
  assert.equal(
    server.calls.filter(
      (c) => /\/(confirm|manual-entry)$/.test(c.path) && c.method === "POST",
    ).length,
    1,
    "only the clean card was added automatically",
  );
  assert.equal(server.people.find((p) => p.id === "existing")!.merged, 0);
  await merge.click();
  await page
    .getByText("2人を追加しました", { exact: true })
    .waitFor({ timeout: 10000 });
  assert.equal(server.people.find((p) => p.id === "existing")!.merged, 1);
  const writes = server.calls.filter(
    (c) => /\/(confirm|manual-entry)$/.test(c.path) && c.method === "POST",
  );
  assert.equal(writes.length, 2);
  assert.equal(new Set(writes.map((c) => c.path)).size, 2);
  await page.getByRole("button", { name: "人脈で見る", exact: true }).click();
  assert.equal((await nav(page)).stack.at(-1), returnTo);
});

// F 画板 1 / 2：`/contacts/new/scan` 默认 = 原生相机页；先自家说明、「続ける」才弹系统框。
const cameraRequests = (page: Page) =>
  page.evaluate(() => (window as unknown as { camera: { requests: number } }).camera.requests);

test("F camera is the default scan page: it explains first, and あとで leaves without the system prompt", async (t) => {
  const { page, server } = await open(t, "/contacts/new/scan", {
    stack: ["/contacts", "/contacts/new/scan"],
    camera: { granted: false, canAskAgain: true },
  });
  const explain = page.getByTestId("ns-camera-explain");
  await explain.getByText("カメラを使います", { exact: true }).waitFor();
  assert.equal(await page.getByTestId("camera-live").count(), 0);
  await explain.getByRole("button", { name: "あとで", exact: true }).click();
  assert.equal(await cameraRequests(page), 0);
  assert.deepEqual((await nav(page)).stack, ["/contacts"]);
  assert.deepEqual(server.writes(), []);
});

test("F camera: 続ける asks once, shots stay on the device until 完了 opens the reading batch", async (t) => {
  const returnTo = "/profile/onboarding?screen=5";
  const { page, server } = await open(t, `/contacts/new/scan?returnTo=${encodeURIComponent(returnTo)}`, {
    camera: { granted: false, canAskAgain: true },
    onRequest: { granted: true, canAskAgain: true },
  });
  await page.getByTestId("ns-camera-explain").getByRole("button", { name: "続ける", exact: true }).click();
  await page.getByTestId("camera-live").waitFor();
  assert.equal(await cameraRequests(page), 1);
  const shutter = page.getByRole("button", { name: "撮影", exact: true });
  await shutter.click();
  await page.getByText("連続 · 1 枚", { exact: true }).waitFor();
  await shutter.click();
  await page.getByText("連続 · 2 枚", { exact: true }).waitFor();
  assert.deepEqual(server.writes(), []);
  await page.getByRole("button", { name: "完了", exact: true }).click();
  await page.waitForFunction(() => window.addNav.stack.at(-1).includes("/scan/batch-"));
  assert.equal(server.batches.size, 1);
  const top = (await nav(page)).stack.at(-1)!;
  assert.match(top, /^\/contacts\/new\/scan\/batch-[^?]+\?returnTo=/);
  assert.equal(new URL(top, "http://x").searchParams.get("returnTo"), returnTo);
});

test("F camera denied: 設定を開く goes to the system settings, 写真から選ぶ opens the photo page with returnTo", async (t) => {
  const returnTo = "/profile/onboarding?screen=5";
  const { page } = await open(t, `/contacts/new/scan?returnTo=${encodeURIComponent(returnTo)}`, {
    camera: { granted: false, canAskAgain: false },
  });
  const denied = page.getByTestId("ns-camera-denied");
  await denied.getByText("設定でカメラを許可してください", { exact: true }).waitFor();
  await denied.getByRole("button", { name: "設定を開く", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => (window as unknown as { opened?: string[] }).opened), ["settings"]);
  assert.equal(await cameraRequests(page), 0);
  await denied.getByRole("button", { name: "写真から選ぶ", exact: true }).click();
  assert.equal((await nav(page)).stack.at(-1), `/contacts/new/scan?mode=photos&returnTo=${encodeURIComponent(returnTo)}`);
  await page.getByRole("button", { name: "ファイルを選ぶ", exact: true }).waitFor();
});
