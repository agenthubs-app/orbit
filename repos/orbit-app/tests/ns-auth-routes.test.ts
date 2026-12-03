import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import test from "node:test";
import { build } from "esbuild";
import { chromium, type Browser } from "playwright";

const require = createRequire(import.meta.url);
let browser: Browser;
let script: string;

const fixture = `
import { useEffect, useSyncExternalStore } from "react";
import { View } from "react-native-web";
const subscribers = new Set();
let revision = 0;
const state = window.fixture = {
  requests: [], navigation: [], user: null, ...window.initialFixture,
  update(patch) { Object.assign(state, patch); revision++; subscribers.forEach(fn => fn()); },
};
const subscribe = listener => { subscribers.add(listener); return () => subscribers.delete(listener); };
const observe = () => useSyncExternalStore(subscribe, () => revision);

const router = {
  canGoBack: () => false, back: () => state.navigation.push("back"),
  push: href => state.navigation.push(href), replace: href => state.navigation.push(href),
  setParams: params => Object.assign(state.params ??= {}, params),
};
const navigation = { setOptions() {} };
export const Ionicons = () => null;
export const useNavigation = () => navigation;
export const useRouter = () => router;
export const useLocalSearchParams = () => state.params ?? {};
export const Redirect = ({ href }) => {
  useEffect(() => { state.navigation.push("redirect:" + href); }, [href]);
  return null;
};
export const useOnboardingGate = () => { observe(); return { status: state.user ? state.gate ?? "clear" : "off" }; };
export const useLinkingURL = () => state.link ?? null;
export const clearInitialURL = () => {};
export const SafeAreaView = ({ edges, ...props }) => <View {...props} />;
export const useSafeAreaInsets = () => ({ top: 47, bottom: 34, left: 0, right: 0 });
export const withOnlineOnlyRoute = (Screen, options) => props => {
  state.probeOnOpen = options.probeOnOpen;
  return <Screen {...props} />;
};
const request = (action, payload) => { state.requests.push({ action, payload }); };
export const useOrbitAuthSession = () => {
  observe();
  return {
  ready: true, user: state.user, actorId: null, googleEnabled: state.googleEnabled ?? false, cookieHeader: "",
  async signIn(payload) {
    request("signIn", payload);
    return state.rejectLogin ? { success: false, message: "メールアドレスまたはパスワードが正しくありません。" } : { success: true };
  },
  async register(payload) { request("register", payload); return { success: true, mailSentTo: payload.email }; },
  async startGoogleSignIn(payload) {
    request("google", payload);
    const result = state.googleResult ?? { success: true };
    if (result.success) {
      state.update({ user: { id: "signed-in" } });
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
    return result;
  },
  async readPendingWritesOnDevice() { return 0; },
  };
};
export const useOrbitApiBaseUrl = () => ({ ready: true, baseUrl: "https://accounts.example.test" });
const client = { baseUrl: "https://accounts.example.test", async post(action, { body }) {
  request(action, body);
  return { success: true, status: 200, data: { message: "OK" } };
} };
export const useOrbitApiClient = () => client;
export const signupVisitorId = async () => "fixture-visitor";
export const signupSourceOf = () => "direct";
export const reportRegisterOpened = async () => {};
export const authReturnStorage = {
  async read() { return state.returnTo ?? null; },
  async remember(next, scope) { state.returnTo = next; state.returnScope = scope; },
};
export const profileOnboardingStorage = { async writeReturn() {} };
`;

test.before(async () => {
  const result = await build({
    stdin: {
      contents: `
import { createRoot } from "react-dom/client";
import { OrbitLocaleContext, useOrbitLocale } from "./src/i18n/OrbitLocaleContext";
import { createTranslator } from "./src/i18n/messages";
import Landing from "./app/index";
import Login from "./app/account/login";
import Signup from "./app/account/signup";
import Forgot from "./app/account/forgot-password";
import Reset from "./app/account/reset-password";
const Route = { landing: Landing, login: Login, signup: Signup, forgot: Forgot, reset: Reset }[window.initialFixture.mode];
function Root() {
  const locale = useOrbitLocale();
  const language = window.initialFixture.language;
  return language
    ? <OrbitLocaleContext.Provider value={{ ...locale, language, t: createTranslator(language) }}><Route /></OrbitLocaleContext.Provider>
    : <Route />;
}
createRoot(document.getElementById("root")).render(<Root />);
`,
      loader: "tsx", resolveDir: process.cwd(),
    },
    bundle: true, write: false, format: "iife", jsx: "automatic",
    resolveExtensions: [".web.tsx", ".web.ts", ".web.js", ".tsx", ".ts", ".jsx", ".js", ".json"],
    define: { "process.env.NODE_ENV": '"test"', "process.env.EXPO_PUBLIC_ORBIT_INITIAL_ROUTE": "undefined", __DEV__: "false" },
    plugins: [{
      name: "ns-auth-boundaries",
      setup(plugin) {
        plugin.onResolve({ filter: /^react-native$/ }, () => ({ path: require.resolve("react-native-web") }));
        plugin.onResolve({ filter: /^react-native-svg$/ }, () => ({ path: resolve("src/components/ui/svg.ts") }));
        plugin.onResolve({ filter: /^(react-native-reanimated|react-native-gesture-handler|expo-haptics)$/ }, args =>
          ({ path: resolve("tests/helpers/stubs", args.path + ".js") }));
        plugin.onResolve({
          filter: /^(expo-router|expo-linking|react-native-safe-area-context|@expo\/vector-icons)$|\/(AuthSessionProvider|OnboardingGateProvider|ApiBaseUrlProvider|useOrbitApiClient|OnlineOnlyBoundary|signup-funnel|auth-return-storage|profile-onboarding-storage)$/,
        }, () => ({ path: "fixture", namespace: "ns-auth" }));
        plugin.onLoad({ filter: /.*/, namespace: "ns-auth" }, () => ({ contents: fixture, loader: "jsx", resolveDir: process.cwd() }));
      },
    }],
  });
  script = result.outputFiles[0]!.text;
  browser = await chromium.launch({ headless: true });
});
test.after(async () => { await browser?.close(); });

async function open(t: { after(callback: () => Promise<void>): void }, options: Record<string, unknown>) {
  const page = await browser.newPage({ viewport: { width: Number(options.width ?? 390), height: 844 } });
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  page.setDefaultTimeout(3000);
  await page.route("**/*", route => route.abort());
  await page.setContent('<html lang="ja"><body style="margin:0"><div id="root" style="height:844px;display:flex;flex-direction:column"></div></body></html>');
  await page.evaluate(value => { Reflect.set(window, "initialFixture", value); }, options);
  await page.addScriptTag({ content: script });
  return page;
}

const state = <T>(page: Awaited<ReturnType<typeof open>>, key: string): Promise<T> =>
  page.evaluate(key => Reflect.get(window, "fixture")[key] as T, key);

test("index opens the redesigned landing and Google continues to onboarding", async t => {
  const page = await open(t, { mode: "landing", googleEnabled: true });
  await page.getByRole("heading", { name: /名刺の束/ }).waitFor();
  await page.getByRole("button", { name: "Google で続ける", exact: true }).first().click();
  await page.waitForFunction(() => Reflect.get(window, "fixture").navigation.length > 0);
  assert.deepEqual(await state(page, "navigation"), ["/profile/onboarding?next=%2Fhome"]);
});

test("a cancelled landing Google flow stays on the landing and can retry", async t => {
  const page = await open(t, {
    mode: "landing", googleEnabled: true,
    googleResult: { success: false, message: "Google ログインをキャンセルしました。" },
  });
  const button = page.getByRole("button", { name: "Google で続ける", exact: true }).first();
  await button.click();
  await page.getByRole("alert").waitFor();
  assert.deepEqual(await state(page, "navigation"), []);
  await page.evaluate(() => Reflect.get(window, "fixture").update({ googleResult: { success: true } }));
  await button.click();
  await page.waitForFunction(() => Reflect.get(window, "fixture").navigation.length > 0);
  assert.deepEqual(await state(page, "navigation"), ["/profile/onboarding?next=%2Fhome"]);
});

test("signed-in index retains Home and required onboarding redirects", async t => {
  for (const [gate, href] of [["clear", "/home"], ["required", "/profile/onboarding?next=%2Fhome"]]) {
    const page = await open(t, { mode: "landing", user: { id: "existing" }, gate });
    await page.waitForFunction(() => Reflect.get(window, "fixture").navigation.length > 0);
    assert.deepEqual(await state(page, "navigation"), ["redirect:" + href]);
    assert.equal(await page.getByRole("heading", { name: /名刺の束/ }).count(), 0);
  }
});

test("Google opens the existing pending-deletion route for that account state", async t => {
  const page = await open(t, { mode: "landing", googleEnabled: true, googleResult: { success: true, pendingDeletion: true } });
  await page.getByRole("button", { name: "Google で続ける", exact: true }).first().click();
  await page.waitForFunction(() => Reflect.get(window, "fixture").navigation.length > 0);
  assert.deepEqual(await state(page, "navigation"), ["/account/pending"]);
});

test("signed-in index waits for the onboarding gate before redirecting", async t => {
  const page = await open(t, { mode: "landing", user: { id: "existing" }, gate: "unknown" });
  assert.deepEqual(await state(page, "navigation"), []);
  assert.equal(await page.getByRole("heading", { name: /名刺の束/ }).count(), 0);
  await page.evaluate(() => Reflect.get(window, "fixture").update({ gate: "required" }));
  await page.waitForFunction(() => Reflect.get(window, "fixture").navigation.length > 0);
  assert.deepEqual(await state(page, "navigation"), ["redirect:/profile/onboarding?next=%2Fhome"]);
});

for (const [language, google] of [["ja", "Google で続ける"], ["zh", "使用 Google 继续"], ["en", "Continue with Google"]] as const) {
  test(`375 pt landing fits ${language} action labels and the Google mark`, async t => {
    const page = await open(t, { mode: "landing", width: 375, language, googleEnabled: true });
    await page.getByRole("button", { name: google, exact: true }).first().waitFor();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const clipped = await page.getByRole("button").evaluateAll(buttons => buttons.filter(button => {
      const box = button.getBoundingClientRect();
      return box.left < 0 || box.right > 376 || Array.from(button.querySelectorAll(":scope > [dir]"))
        .some(text => text.scrollWidth > text.clientWidth + 1);
    }).map(button => button.getAttribute("aria-label")));
    assert.deepEqual(clipped, []);
  });
}

test("login preserves the email prefill and normalized next and displays the credential error", async t => {
  const page = await open(t, { mode: "login", params: { next: ["/events/one?tab=people"], email: ["hello@example.test"] }, rejectLogin: true });
  assert.equal(await page.getByLabel("メールアドレス", { exact: true }).inputValue(), "hello@example.test");
  assert.equal(await state(page, "probeOnOpen"), true);
  await page.getByLabel("パスワード", { exact: true }).fill("fixture8");
  await page.getByRole("button", { name: "ログイン", exact: true }).click();
  await page.getByRole("alert").waitFor();
  assert.deepEqual(await state(page, "requests"), [{
    action: "signIn", payload: { email: "hello@example.test", password: "fixture8", redirectTo: "/events/one?tab=people" },
  }]);
  assert.deepEqual(await state(page, "navigation"), []);
});

test("signup requires consent, presents a redacted preview and continues only on acknowledgement", async t => {
  const page = await open(t, { mode: "signup", params: { next: "/task" } });
  await page.getByLabel("メールアドレス", { exact: true }).fill("signup@example.test");
  await page.getByLabel("パスワード", { exact: true }).fill("fixture8");
  const submit = page.getByRole("button", { name: "登録する", exact: true });
  await submit.click();
  await page.getByRole("alert").waitFor();
  assert.deepEqual(await state(page, "requests"), []);
  await page.getByRole("checkbox").click();
  await submit.click();
  await page.getByRole("heading", { name: "確認メールを送りました" }).waitFor();
  assert.equal(await page.getByRole("button", { name: "閉じる", exact: true }).count(), 0);
  assert.equal(await page.getByText("signup@example.test", { exact: true }).count(), 1);
  assert.equal(await page.getByText("accounts.example.test/verify-email#token=…", { exact: true }).count(), 1);
  assert.deepEqual(await state(page, "navigation"), []);
  await page.getByRole("button", { name: "わかりました", exact: true }).click();
  assert.deepEqual(await state(page, "navigation"), ["/profile/onboarding?next=%2Ftask"]);
});

test("forgot password confirms generically and remembers the return route", async t => {
  const page = await open(t, { mode: "forgot", params: { next: "/task?seg=memo" } });
  await page.getByLabel("メールアドレス", { exact: true }).fill(" visitor@example.test ");
  await page.getByRole("button", { name: "再設定リンクを送る", exact: true }).click();
  await page.getByRole("heading", { name: "受け付けました" }).waitFor();
  assert.deepEqual(await state(page, "requests"), [{ action: "/api/auth/password-reset/request", payload: { email: "visitor@example.test" } }]);
  assert.equal(await state(page, "returnScope"), "reset");
  await page.getByRole("button", { name: "ログインに戻る", exact: true }).click();
  assert.deepEqual(await state(page, "navigation"), ["/account/login?next=%2Ftask%3Fseg%3Dmemo"]);
});

test("reset validates equality and consumes the existing fragment with a single confirmation", async t => {
  const token = "a".repeat(43);
  const page = await open(t, { mode: "reset", link: "orbit://account/reset-password#token=" + token, returnTo: "/task" });
  await page.getByLabel("新しいパスワード", { exact: true }).fill("fixture8");
  const confirmation = page.getByLabel("新しいパスワードを確認", { exact: true });
  await confirmation.fill("other123");
  const submit = page.getByRole("button", { name: "変更してログインへ", exact: true });
  await submit.click();
  await page.getByRole("alert").waitFor();
  assert.deepEqual(await state(page, "requests"), []);
  await confirmation.fill("fixture8");
  await submit.click();
  await page.getByRole("heading", { name: "パスワードを更新しました" }).waitFor();
  assert.deepEqual(await state(page, "requests"), [{ action: "/api/auth/password-reset/confirm", payload: { token, password: "fixture8" } }]);
  await page.getByRole("button", { name: "新しいパスワードでログイン", exact: true }).click();
  assert.deepEqual(await state(page, "navigation"), ["/account/login?next=%2Ftask"]);
});
