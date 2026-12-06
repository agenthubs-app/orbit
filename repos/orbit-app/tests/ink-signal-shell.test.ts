import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { createRequire } from "node:module";
import test from "node:test";
import { build } from "esbuild";
import { chromium, type Browser, type Page } from "playwright";
import { createElement } from "react";
import { useMobileViewport } from "../src/platform/use-mobile-viewport.web";
import { isPrivateMobileRoute } from "../src/view-models/mobile-route-access";

const require = createRequire(import.meta.url);
const { renderToStaticMarkup } = require("react-dom/server") as {
  renderToStaticMarkup(element: ReturnType<typeof createElement>): string;
};
let browser: Browser;
let server: Server;
let url: string;

test("mobile viewport has an SSR-safe initial state before browser globals exist", () => {
  function Probe() {
    const state = useMobileViewport();
    return createElement("span", null, `${state.keyboardVisible}:${state.visibleHeight}`);
  }

  assert.equal(renderToStaticMarkup(createElement(Probe)), "<span>false:null</span>");
});

// Only OS safe area, keyboard events, icons and router are replaced. AppScreen,
// controls, theme, SVG geometry, text inputs and press handling stay real.
const boundaries = `
import React from "react";
import { View } from "react-native";
export const usePathname = () => new URLSearchParams(location.search).get("path") || "/home";
export const useRootNavigationState = () => undefined;
export const useGlobalSearchParams = () => ({});
export const useRouter = () => ({
  canGoBack: () => location.search.includes("history"),
  back: () => window.fixture.navigation.push({ method: "back" }),
  push: href => window.fixture.navigation.push({ method: "push", href }),
  replace: href => window.fixture.navigation.push({ method: "replace", href })
});
export const SafeAreaView = ({ children, edges, ...props }) => <View {...props}>{children}</View>;
export const useSafeAreaInsets = () => ({ top: 0, bottom: 34, left: 0, right: 0 });
export const BlurView = () => null;
export const Ionicons = ({ size }) => <span aria-hidden="true" style={{ display: "inline-block", width: size, height: size }} />;
`;

test.before(async () => {
  const result = await build({
    stdin: { contents: `
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { Keyboard, Pressable, Text, TextInput, View } from "react-native";
import { AppScreen } from "./src/components/AppScreen";
import { ShellTabBar } from "./src/components/OrbitTabBar";
import { createControlStyles } from "./src/design/controls";
import { useOrbitTheme } from "./src/design/theme";
const listeners = new Map();
window.fixture = { navigation: [], writes: [], keyboard: event => listeners.get(event)?.forEach(fn => fn()) };
// Native Keyboard.isVisible is an instance method that reads this state.
// RNW's receiver-independent implementation hid a native startup crash.
Keyboard._currentlyShowing = location.search.includes("keyboardOpen") ? {} : null;
Keyboard.isVisible = function () { "use strict"; return !!this._currentlyShowing; };
Keyboard.addListener = (event, fn) => {
  const group = listeners.get(event) || new Set(); group.add(fn); listeners.set(event, group);
  return { remove: () => group.delete(fn) };
};
function Fixture() {
  const { colors } = useOrbitTheme(); const controls = createControlStyles(colors);
  const [draft, setDraft] = useState(""); const [selected, setSelected] = useState(false);
  return <AppScreen backAccessibilityLabel={location.search.includes("localizedBack") ? "Back to People" : undefined} backLabel={location.search.includes("localizedBack") ? "People" : undefined} title={location.search.includes("long") ? "查看活动报名与现场安排，继续处理所有尚未完成的工作" : "人脉"}
    titleAccessory={<Text>247</Text>} headerActions={<Pressable accessibilityRole="button" accessibilityLabel="添加人脉" style={{ minHeight: 44, minWidth: 44 }}><Text>添加</Text></Pressable>}>
    <TextInput accessibilityLabel="备注草稿" style={controls.input} value={draft} onChangeText={setDraft} />
    <Pressable accessibilityRole="button" style={controls.primaryButton} onPress={() => window.fixture.writes.push(draft)}><Text style={controls.primaryButtonText}>保存</Text></Pressable>
    <Pressable accessibilityRole="button" style={controls.secondaryButton}><Text style={controls.secondaryButtonText}>预览</Text></Pressable>
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} aria-selected={selected} onPress={() => setSelected(!selected)} style={[controls.chip, selected && controls.selectedChip]}>
      <Text style={[controls.chipText, selected && controls.selectedChipText]}>只看待办</Text>
    </Pressable>
    <View style={{ height: 1200 }} />
    <Pressable accessibilityRole="button" accessibilityLabel="最后一个操作" style={controls.primaryButton}><Text style={controls.primaryButtonText}>最后一个操作</Text></Pressable>
  </AppScreen>;
}
// R05: the root layout draws the one tab bar over the screen, as here.
function Shell() {
  return <><Fixture /><ShellTabBar /></>;
}
createRoot(document.getElementById("root")).render(<Shell />);
`, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, format: "iife", jsx: "automatic",
    resolveExtensions: [".web.tsx", ".web.ts", ".web.js", ".tsx", ".ts", ".jsx", ".js", ".json"],
    define: { __ORBIT_LEGACY_TEST_LANGUAGE__: '"zh"', "process.env.NODE_ENV": '"test"', __DEV__: "false" },
    plugins: [{ name: "shell-boundaries", setup(plugin) {
      plugin.onResolve({ filter: /^react-native$/ }, () => ({ path: require.resolve("react-native-web") }));
      plugin.onResolve({ filter: /^react-native-svg$/ }, () => ({ path: require.resolve("react-native-svg/lib/module/ReactNativeSVG.web.js") }));
      plugin.onResolve({ filter: /^(expo-router|@expo\/vector-icons|react-native-safe-area-context|expo-blur)$/ }, () => ({ path: "fixture", namespace: "shell" }));
      plugin.onLoad({ filter: /.*/, namespace: "shell" }, () => ({ contents: boundaries, loader: "jsx", resolveDir: process.cwd() }));
    } }]
  });
  server = createServer((_request, response) => {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<style>html,body,#root{margin:0;height:100%}#root{display:flex;flex-direction:column}</style><div id="root"></div><script>` + result.outputFiles[0]!.text + "</script>");
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address(); assert.ok(address && typeof address !== "string");
  url = "http://127.0.0.1:" + address.port;
  browser = await chromium.launch({ headless: true });
});

test.after(async () => {
  await browser?.close();
  if (server) await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

async function open(t: { after: (fn: () => Promise<void>) => void }, path: string, query = "", width = 390): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 844 }, colorScheme: "light" });
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(2000); t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  await page.route("**/*", route => route.request().url().startsWith(url) ? route.continue() : route.abort());
  await page.goto(url + "?path=" + encodeURIComponent(path) + "&" + query);
  await page.getByRole("textbox", { name: "备注草稿" }).waitFor();
  return page;
}

test("only exact primary routes own a tab bar and secondary routes have real parents", () => {
  const nav = existsSync("src/view-models/app-navigation.ts") ? require("../src/view-models/app-navigation") : {};
  assert.equal(typeof nav.mainTabForPath, "function", "primary route classification is missing");
  for (const [path, tab] of [["/home", "home"], ["/contacts", "contacts"], ["/events", "events"], ["/task", "task"], ["/profile", null], ["/ai", null], ["/contacts/one", null], ["/events/one/register", null], ["/tasks", null]]) {
    assert.equal(nav.mainTabForPath(path), tab);
  }
  for (const [path, href, label] of [
    ["/settings/api", "/settings", "设置"], ["/settings", "/profile", "我的"],
    ["/contacts/one", "/contacts", "人脉"], ["/contacts/new/batch/one", "/contacts/new", "添加人脉"],
    ["/events/one/operations/admission", "/events/one/operations", "活动运营"],
    ["/events/one/operations", "/events/center", "运营中心"], ["/tasks/one", "/task?seg=todo", "待办"],
    ["/inbox/one", "/inbox", "收件箱"], ["/schedule/personal/one", "/task?seg=calendar", "日历"],
    ["/notes/one", "/task?seg=memo", "笔记"], ["/profile", "/home", "首页"], ["/profile/edit", "/profile", "我的"]
  ]) assert.deepEqual(nav.parentForPath(path), { href, label });
});

for (const [path, active, other, otherHref] of [["/home", "首页", "活动", "/events"], ["/contacts", "人脉", "活动", "/events"], ["/events", "活动", "任务", "/task"], ["/task", "任务", "首页", "/home"]]) {
  test(path + " has ordered working tabs, an active destination and no back button", async t => {
    const page = await open(t, path!, "history");
    const tabs = page.getByRole("tab");
    assert.deepEqual(await tabs.allTextContents(), ["首页", "人脉", "iOrbit", "活动", "任务"]);
    assert.equal(await page.getByRole("tab", { name: active!, exact: true }).getAttribute("aria-selected"), "true");
    assert.equal(await page.getByRole("button", { name: "返回", exact: true }).count(), 0);
    await page.getByRole("tab", { name: "iOrbit", exact: true }).click();
    await page.getByRole("tab", { name: active!, exact: true }).click();
    await page.getByRole("tab", { name: other!, exact: true }).click();
    // iOrbit opens its full-screen page; the current tab does nothing; another tab replaces.
    assert.deepEqual(await page.evaluate(() => (window as any).fixture.navigation), [{ method: "push", href: { pathname: "/ai", params: { layer: "open" } } }, { method: "replace", href: otherHref }], "iOrbit opens the full-screen layer (the harness router has no container: falls back to push with layer=open)");
  });
}

test("マイページ, iOrbit and the old Task addresses have no tab bar", async t => {
  for (const path of ["/profile", "/ai", "/schedule/personal/one", "/notes/one"]) {
    const page = await open(t, path, "history");
    assert.equal(await page.getByRole("tablist").count(), 0, path);
  }
});

test("secondary page has no tabs, prefers history and has a meaningful direct-open fallback", async t => {
  const history = await open(t, "/settings/api", "history");
  assert.equal(await history.getByRole("tab").count(), 0);
  // R05 rework: the round ‹ button is icon-only; in history its name says just 返回.
  assert.equal(await history.getByRole("button", { name: "返回", exact: true }).count(), 1, "history navigation must not promise an unrelated fallback destination");
  await history.getByRole("button", { name: "返回", exact: true }).click();
  assert.deepEqual(await history.evaluate(() => (window as any).fixture.navigation), [{ method: "back" }]);
  const direct = await open(t, "/settings/api");
  await direct.getByRole("button", { name: "返回设置", exact: true }).click();
  assert.deepEqual(await direct.evaluate(() => (window as any).fixture.navigation), [{ method: "replace", href: "/settings" }]);
});

test("a secondary page can localize its back label without changing navigation", async t => {
  const page = await open(t, "/contacts/dashboard", "history&localizedBack");
  const back = page.getByRole("button", { name: "Back to People", exact: true });
  assert.equal(await back.textContent(), "", "R05 rework: the kit's round ‹ button shows no text");
  await back.click();
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.navigation), [{ method: "back" }]);
});

test("direct-open login and permissions return to their public account parent", async t => {
  for (const path of ["/account/login", "/account/permissions"]) {
    const page = await open(t, path);
    await page.getByRole("button", { name: "返回账号", exact: true }).click();
    const navigation = await page.evaluate(() => (window as any).fixture.navigation);
    assert.deepEqual(navigation, [{ method: "replace", href: "/account" }]);
    assert.equal(isPrivateMobileRoute(navigation[0]!.href), false, "the fallback must not immediately send a guest back to login");
  }
});

test("compact secondary title grows without clipping at narrow widths and doubled text", async t => {
  const page = await open(t, "/contacts/one", "long", 320);
  const heading = page.getByRole("heading");
  assert.equal(await heading.evaluate(el => getComputedStyle(el).fontSize), "19px", "kit .topbar title (UX-1 scale)");
  await page.addStyleTag({ content: '[role="heading"] { font-size: 32px !important; line-height: 42px !important; }' });
  const box = (await heading.boundingBox())!;
  assert.ok(box.x >= 0 && box.x + box.width <= 320);
  assert.equal(await heading.evaluate(el => el.scrollHeight <= el.clientHeight + 1), true);
});

test("tabs fit 320pt, stay outside the scroll content and never cover its last action", async t => {
  const page = await open(t, "/contacts", "", 320);
  const tabBar = page.getByRole("tablist", { name: "主导航" });
  await tabBar.waitFor();
  for (const tab of await page.getByRole("tab").all()) {
    const box = (await tab.boundingBox())!;
    assert.ok(box.height >= 44 && box.width >= 44 && box.x >= 0 && box.x + box.width <= 320);
  }
  const before = (await tabBar.boundingBox())!;
  assert.equal(before.height, 62, "the NAV-V3 glass capsule is 62pt (kit .tabbar)");
  const last = page.getByRole("button", { name: "最后一个操作" });
  await last.evaluate(el => el.scrollIntoView({ block: "start" }));
  const final = (await last.boundingBox())!;
  assert.ok(final.y + final.height <= before.y, "the last action must be reachable above the floating bar");
  assert.equal((await tabBar.boundingBox())!.y, before.y);
  if (process.env.APP_STYLE_SCREENSHOTS) await page.screenshot({ path: "/tmp/orbit-ink-signal-shell-320.png" });
});

for (const width of [360, 390, 430]) {
  test(`phoneweb shell stays within the ${width}px viewport`, async t => {
    const page = await open(t, "/contacts", "", width);
    const bar = page.getByRole("tablist", { name: "主导航" });
    await bar.waitFor();
    const bounds = (await bar.boundingBox())!;
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      true,
      "the shell must not add horizontal page overflow"
    );
    if (process.env.APP_STYLE_SCREENSHOTS) {
      await page.screenshot({ path: `/tmp/orbit-phoneweb-pw0002-shell-${width}.png` });
    }
  });
}

test("all navigation labels stay inside their targets at doubled text size", async t => {
  const page = await open(t, "/home", "", 320);
  await page.getByRole("tablist").waitFor();
  await page.getByRole("tab").locator("[dir='auto']").evaluateAll(nodes => nodes.forEach(node => {
    const el = node as HTMLElement, s = getComputedStyle(el);
    el.style.fontSize = parseFloat(s.fontSize) * 2 + "px";
    el.style.lineHeight = parseFloat(s.lineHeight) * 2 + "px";
  }));
  for (const tab of await page.getByRole("tab").all()) {
    const box = (await tab.boundingBox())!, label = (await tab.locator("[dir='auto']").boundingBox())!;
    assert.ok(label.x >= box.x && label.x + label.width <= box.x + box.width + 0.01, "the label stays inside its target");
    assert.ok(label.y >= box.y && label.y + label.height <= box.y + box.height + 0.01);
  }
});

test("keyboard hides the floating bar and restores it without dropping drafts", async t => {
  const page = await open(t, "/contacts");
  const bar = page.getByRole("tablist", { name: "主导航" }); await bar.waitFor();
  await page.getByRole("textbox", { name: "备注草稿" }).fill("下次见面带资料");
  await page.evaluate(() => (window as any).fixture.keyboard("keyboardDidShow"));
  await bar.waitFor({ state: "hidden" });
  await page.evaluate(() => (window as any).fixture.keyboard("keyboardDidHide"));
  await bar.waitFor();
  assert.equal(await page.getByRole("textbox", { name: "备注草稿" }).inputValue(), "下次见面带资料");
});

test("mobile Web visual viewport keeps editing controls visible without treating desktop resize as a keyboard", async t => {
  const page = await open(t, "/contacts");
  const bar = page.getByRole("tablist", { name: "主导航" });
  await bar.waitFor();
  await page.getByRole("textbox", { name: "备注草稿" }).fill("浏览器键盘草稿");
  await page.evaluate(() => {
    const viewport = window.visualViewport;
    if (!viewport) throw new Error("VisualViewport is required for the mobile Web scenario");
    Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: 5 });
    Object.defineProperty(viewport, "height", { configurable: true, value: 500 });
    viewport.dispatchEvent(new Event("resize"));
  });
  await bar.waitFor({ state: "hidden" });
  assert.equal(await page.getByRole("textbox", { name: "备注草稿" }).inputValue(), "浏览器键盘草稿");

  await page.evaluate(() => {
    const viewport = window.visualViewport!;
    Object.defineProperty(viewport, "height", { configurable: true, value: window.innerHeight });
    Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: 0 });
    viewport.dispatchEvent(new Event("resize"));
  });
  await page.setViewportSize({ width: 390, height: 640 });
  assert.equal(await bar.count(), 1, "a desktop/layout viewport resize must not remain classified as a software keyboard");
});

test("mobile Web resizes-content still recognizes a focused software keyboard", async t => {
  const page = await open(t, "/contacts");
  const bar = page.getByRole("tablist", { name: "主导航" });
  await bar.waitFor();
  await page.getByRole("textbox", { name: "备注草稿" }).focus();
  await page.evaluate(() => {
    const viewport = window.visualViewport;
    if (!viewport) throw new Error("VisualViewport is required for the mobile Web scenario");
    Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: 5 });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 500 });
    Object.defineProperty(viewport, "height", { configurable: true, value: 500 });
    viewport.dispatchEvent(new Event("resize"));
  });
  await bar.waitFor({ state: "hidden" });
});

test("mobile Web pinch zoom never masquerades as a software keyboard", async t => {
  const page = await open(t, "/contacts");
  const bar = page.getByRole("tablist", { name: "主导航" });
  await bar.waitFor();
  await page.evaluate(() => {
    const viewport = window.visualViewport;
    if (!viewport) throw new Error("VisualViewport is required for the mobile Web scenario");
    Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: 5 });
    Object.defineProperty(viewport, "height", { configurable: true, value: 420 });
    Object.defineProperty(viewport, "scale", { configurable: true, value: 2 });
    viewport.dispatchEvent(new Event("resize"));
  });
  assert.equal(await bar.count(), 1);
});

test("native keyboard visibility initializes without losing its receiver and respects an already open keyboard", async t => {
  const page = await open(t, "/contacts", "keyboardOpen");
  const bar = page.getByRole("tablist", { name: "主导航" });
  assert.equal(await bar.count(), 0);
  await page.getByRole("textbox", { name: "备注草稿" }).fill("保留正在编辑的草稿");
  await page.evaluate(() => (window as any).fixture.keyboard("keyboardDidHide"));
  await bar.waitFor();
  assert.equal(await page.getByRole("textbox", { name: "备注草稿" }).inputValue(), "保留正在编辑的草稿");
});

test("ink actions, outlined secondary and selected chips retain drafts and real writes across appearance", async t => {
  const page = await open(t, "/home");
  const primary = page.getByRole("button", { name: "保存", exact: true });
  const secondary = page.getByRole("button", { name: "预览", exact: true });
  assert.equal(await primary.evaluate(el => getComputedStyle(el).backgroundColor), "rgb(30, 26, 36)");
  assert.deepEqual(await secondary.evaluate(el => { const s = getComputedStyle(el); return [s.backgroundColor, s.borderTopWidth, s.borderTopColor]; }), ["rgb(255, 255, 255)", "1px", "rgb(30, 26, 36)"]);
  const chip = page.getByRole("button", { name: "只看待办", exact: true });
  await chip.click();
  assert.equal(await chip.evaluate(el => getComputedStyle(el).backgroundColor), "rgb(30, 26, 36)");
  await page.getByRole("textbox", { name: "备注草稿" }).fill("保留备注");
  await page.emulateMedia({ colorScheme: "dark" });
  assert.equal(await page.getByRole("textbox", { name: "备注草稿" }).inputValue(), "保留备注");
  assert.equal(await chip.getAttribute("aria-selected"), "true");
  await primary.click();
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.writes), ["保留备注"]);
});
