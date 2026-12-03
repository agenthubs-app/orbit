import assert from "node:assert/strict";
import { createServer } from "node:http";
import { build } from "esbuild";
import { chromium } from "playwright";
import { nativeUiStubs } from "./helpers/native-ui-stubs";

// Keep the kiosk store, API adapter, private guard, QR sheet, and route real.
// Stub the device and the HTTP transport. No account or service credentials are used.
const device = `
import React from "react";
export const state = window.fixture = { online: true, requests: [], postBodies: [], confirms: [], ...window.initialFixture };
const auth = { ready: true, signedIn: true, accountId: "account:kiosk-test", actorId: "account:kiosk-test" };
export const useOrbitAuthSession = () => auth;
export const useOrbitApiBaseUrl = () => ({ baseUrl: "http://fixture", ready: true });
export const useLocalSearchParams = () => state.params;
export const useGlobalSearchParams = () => state.params;
export const usePathname = () => state.pathname;
export const useRouter = () => ({ canGoBack: () => false, back() {}, replace() {} });
export const useIsFocused = () => true;
export const Redirect = () => null;
export const Stack = { Screen: () => null };
export const useSafeAreaInsets = () => ({ top: 0, bottom: 0, left: 0, right: 0 });
export const SafeAreaView = ({ children }) => children;
export const SafeAreaProvider = SafeAreaView;
export const randomUUID = () => crypto.randomUUID();
export const digestStringAsync = async () => "a".repeat(64);
export const CryptoDigestAlgorithm = { SHA256: "SHA-256" };
export const CameraView = ({ onBarcodeScanned }) => React.createElement(
  "button", { onClick: () => onBarcodeScanned({ data: "kiosk-test-qr" }) }, "Read test QR");
export const useCameraPermissions = () => [{ granted: true }, async () => null, async () => null];
export const UIImagePickerPreferredAssetRepresentationMode = { Current: "current" };
export const launchImageLibraryAsync = async () => ({ canceled: true });
export const getLocales = () => [{ languageTag: "ja-JP", languageCode: "ja" }];
export const getCalendars = () => [{ timeZone: "Asia/Tokyo" }];
export const createURL = () => "orbit://";
const Stub = () => null;
export const Ionicons = Stub, Svg = Stub, Path = Stub, Circle = Stub, Rect = Stub, Line = Stub, Defs = Stub,
  G = Stub, Ellipse = Stub, Polygon = Stub, Polyline = Stub, LinearGradient = Stub, Stop = Stub, TSpan = Stub, Text = Stub;
export default Object.assign(Stub, { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} });
function answer(method, path) {
  state.requests.push(method + ":" + path);
  if (!state.online) return { success: false, status: 0, error: { code: "ORBIT_APP_NETWORK_ERROR", message: "offline" } };
  const result = state.responses[path] ?? state.responses[path.split("?")[0]];
  return result ? { success: true, status: 200, data: result, meta: {} }
    : { success: false, status: 404, error: { code: "NOT_FOUND", message: "missing fixture" } };
}
const client = {
  async get(path) { return answer("get", path); },
  async post(path, options) { state.postBodies.push({ path, body: options.body }); return answer("post", path); }
};
export const useOrbitApiClient = () => client;
`;

export async function startCheckInHarness() {
  const bundle = await build({
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from "react";
      import { createRoot } from "react-dom/client";
      import Route from "./app/events/[id]/operations/check-in";
      import { registerFeedbackPresenter } from "./src/components/ui/feedback-requests";
      import { UiPortalHost } from "./src/components/ui/Portal";
      import { OrbitLocaleContext } from "./src/i18n/OrbitLocaleContext";
      import { createTranslator } from "./src/i18n/messages";
      registerFeedbackPresenter(request => {
        const state = window.fixture;
        state.confirms.push({ title: request.title });
        request.resolve(Boolean(state.confirmNext));
      });
      const locale = { language: "ja", t: createTranslator("ja") };
      createRoot(document.getElementById("root")).render(
        <OrbitLocaleContext.Provider value={locale}><UiPortalHost><Route /></UiPortalHost></OrbitLocaleContext.Provider>);
    ` },
    bundle: true, write: false, format: "iife", jsx: "automatic",
    resolveExtensions: [".web.tsx", ".web.ts", ".tsx", ".ts", ".jsx", ".js", ".json"],
    alias: { "react-native": "react-native-web" },
    define: { __DEV__: "false", "process.env": "{}", "process.env.NODE_ENV": '"test"' },
    plugins: [nativeUiStubs, {
      name: "kiosk-test-device",
      setup(plugin) {
        plugin.onResolve({
          filter: /^(?:expo-router(?:\/react-navigation)?|expo-camera|expo-image-picker|expo-localization|expo-linking|expo-crypto|react-native-safe-area-context|react-native-svg|@expo\/vector-icons|@react-native-async-storage\/async-storage)$|\/(?:useOrbitApiClient|AuthSessionProvider|ApiBaseUrlProvider)$/,
        }, () => ({ path: "device", namespace: "kiosk-test" }));
        plugin.onLoad({ filter: /^device$/, namespace: "kiosk-test" }, () => ({ contents: device, loader: "js", resolveDir: process.cwd() }));
      },
    }],
  });
  const server = createServer((_request, response) => {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<style>html,body,#root{height:100%;margin:0}</style><div id="root"></div><script>${bundle.outputFiles[0]!.text}</script>`);
  });
  const browser = await chromium.launch({ headless: true, ...(process.env.ORBIT_TEST_CHROME_PATH ? { executablePath: process.env.ORBIT_TEST_CHROME_PATH } : {}) });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}`;
  return {
    async open(t: { after(fn: () => Promise<void>): void }, state: Record<string, unknown>, withClock: boolean) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      page.setDefaultTimeout(5000);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      t.after(async () => { await page.close(); assert.deepEqual(errors, [], "no route page errors"); });
      if (withClock) await page.clock.install();
      await page.addInitScript((initialFixture) => { Reflect.set(window, "initialFixture", initialFixture); }, state);
      await page.goto(url);
      return page;
    },
    async close() {
      await browser.close();
      await new Promise<void>((done, fail) => server.close((error) => error ? fail(error) : done()));
    },
  };
}
