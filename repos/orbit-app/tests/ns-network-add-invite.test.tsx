import assert from "node:assert/strict";
import { join } from "node:path";
import test from "node:test";

import { build } from "esbuild";
import { chromium, type Browser, type Page } from "playwright";

import { nativeUiStubs } from "./helpers/native-ui-stubs";

// R15 招待コード (DESIGN add-and-invite §2.4–§2.6, §9 #32; b11 A2 ①②③⑤⑦⑧, b9 A5, b5 E6): the App sender page
// `contacts/new/invite`, the receiver pages `i/<code>` / `i`, and the two sheets R11 mounts on an invite
// contact (共有する項目 / つながりを解除), rendered for real with react-native-web in Chromium. The clipboard,
// Linking and the device store are window-driven fakes; every request goes to the in-memory server below,
// which answers like the live routes (envelopes, 404 INVITE_UNAVAILABLE, 409 reasons, 429 rate limit).
const root = new URL("..", import.meta.url).pathname;
let browser: Browser;
let script: string;

test.before(async () => {
  const result = await build({
    stdin: {
      contents: `
import React from "react";
import { createRoot } from "react-dom/client";
import { AddContactScreen } from "./src/screens/add/AddContactScreen";
import { NsInviteScreen as InviteSenderScreen } from "./src/ns/pages/network-add/NsInviteScreen";
import { InviteLandingScreen } from "./src/screens/add/invite/InviteLandingScreen";
import { InviteCodeEntryScreen } from "./src/screens/add/invite/InviteCodeEntryScreen";
import { InviteShareSheet, InviteUnlinkSheet } from "./src/screens/add/invite/InviteConnectionSheets";
import { ToastProvider, UiPortalHost } from "./src/components/ui";
const fixedNow = () => Date.parse("2026-10-11T00:00:00Z");
function Screen({ path }) {
  const [pathname] = path.split("?");
  const landing = pathname.match(/^\\/i\\/([^/]+)$/);
  if (landing) return <InviteLandingScreen key={path} code={decodeURIComponent(landing[1])} />;
  if (pathname === "/i") return <InviteCodeEntryScreen key={path} />;
  if (pathname === "/contacts/new/invite") return <InviteSenderScreen key={path} now={fixedNow} />;
  if (pathname === "/contacts/new") return <AddContactScreen key={path} />;
  if (pathname === "/share-sheet") return <InviteShareSheet visible={window.sheetOpen !== false} contactId="contact-peer" name="松井 遥" onClose={() => { window.addNav.navigation.push({ method: "closeSheet" }); window.sheetOpen = false; window.addNav.render?.(); }} onMerged={(view) => window.addNav.navigation.push({ method: "merged", contactId: view.contactId })} />;
  if (pathname === "/unlink-sheet") return <InviteUnlinkSheet visible={window.sheetOpen !== false} contactId="contact-peer" name="松井 遥" onClose={() => { window.addNav.navigation.push({ method: "closeSheet" }); window.sheetOpen = false; window.addNav.render?.(); }} onUnlinked={(result) => window.addNav.navigation.push({ method: "unlinked", result })} />;
  return <div data-testid="elsewhere">{path}</div>;
}
function Root() {
  const [, force] = React.useState(0);
  window.addNav.render = () => force((n) => n + 1);
  const stack = window.addNav.stack;
  // Like app/_layout: the host knows the route on top, so sheets close when their page is left (R31a).
  return <ToastProvider><UiPortalHost routeKey={stack[stack.length - 1].split("?")[0]}>{stack.map((path, index) => (
    <div key={index + ":" + path} data-testid={index === stack.length - 1 ? "top" : "below"} style={{ display: index === stack.length - 1 ? "flex" : "none", flexDirection: "column", height: "100%" }}><Screen path={path} /></div>
  ))}</UiPortalHost></ToastProvider>;
}
window.fetch = async (input, init) => {
  const parsed = new URL(String(input));
  const raw = init?.body;
  const body = typeof raw === "string" ? JSON.parse(raw) : null;
  const reply = await window.inviteServer(JSON.stringify({ method: init?.method ?? "GET", path: parsed.pathname + parsed.search, body }));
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
        name: "invite-screens",
        setup(plugin) {
          plugin.onResolve({ filter: /^react-native$/ }, () => ({
            path: "native",
            namespace: "invite-native",
          }));
          plugin.onResolve({ filter: /^react-native-web$/ }, () => ({
            path: require.resolve("react-native-web"),
          }));
          plugin.onLoad({ filter: /.*/, namespace: "invite-native" }, () => ({
            contents: `
import * as RNW from "react-native-web";
export * from "react-native-web";
export const findNodeHandle = (instance) => instance ?? null;
export const AccessibilityInfo = { ...RNW.AccessibilityInfo, isReduceMotionEnabled: async () => false, addEventListener: () => ({ remove() {} }), setAccessibilityFocus: (node) => { (window.focused ??= []).push(node?.getAttribute?.("data-testid") ?? String(node)); } };
export const Linking = { ...RNW.Linking, openSettings: async () => {}, openURL: async (url) => { if (window.openFails) throw new Error("no app"); (window.opened ??= []).push(url); } };
export const AppState = { currentState: "active", addEventListener: () => ({ remove() {} }) };
// Android hardware back: listeners run newest first until one returns true (as React Native does).
export const BackHandler = {
  addEventListener: (_name, fn) => { const list = (window.backListeners ??= []); list.push(fn); return { remove() { const at = list.indexOf(fn); if (at >= 0) list.splice(at, 1); } }; },
  exitApp() {},
};
window.hardwareBack = () => { for (const fn of [...(window.backListeners ?? [])].reverse()) if (fn()) return true; return false; };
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
                /^(expo-router|expo-clipboard|@react-native-async-storage\/async-storage)$/,
            },
            (args) => ({ path: args.path, namespace: "invite-stub" }),
          );
          plugin.onResolve(
            { filter: /(AuthSessionProvider|ApiBaseUrlProvider)$/ },
            (args) => ({ path: args.path, namespace: "invite-stub" }),
          );
          plugin.onLoad(
            { filter: /AuthSessionProvider$/, namespace: "invite-stub" },
            () => ({
              contents: `export const useOrbitAuthSession = () => (window.signedIn ? { ready: true, signedIn: true, actorId: "actor-r15", cookieHeader: "c", user: { id: "actor-r15", name: window.accountName ?? "", email: "me@example.com" } } : { ready: true, signedIn: false, actorId: null, cookieHeader: "", user: null });`,
              loader: "js",
            }),
          );
          plugin.onLoad(
            { filter: /ApiBaseUrlProvider$/, namespace: "invite-stub" },
            () => ({
              contents: `export const useOrbitApiBaseUrl = () => ({ ready: true, baseUrl: "http://local.test" });`,
              loader: "js",
            }),
          );
          plugin.onLoad(
            {
              filter: /^@react-native-async-storage\/async-storage$/,
              namespace: "invite-stub",
            },
            () => ({
              contents: `
const store = () => (window.deviceStore ??= {});
export default { getItem: async (key) => store()[key] ?? null, setItem: async (key, value) => { store()[key] = value; } };`,
              loader: "js",
            }),
          );
          plugin.onLoad(
            { filter: /^expo-clipboard$/, namespace: "invite-stub" },
            () => ({
              contents: `
export const setStringAsync = async (text) => { if (window.clipboardFails) throw new Error("denied"); window.clipboard = text; return true; };`,
              loader: "js",
            }),
          );
          plugin.onLoad(
            { filter: /^expo-router$/, namespace: "invite-stub" },
            () => ({
              contents: `
import { useEffect, useRef } from "react";
const nav = () => window.addNav;
const top = () => nav().stack[nav().stack.length - 1];
// A pushed page blurs the pages below it (they stay mounted, as in a native stack).
const blurBelow = () => { for (const onBlur of [...(nav().blurListeners ?? [])]) onBlur(); };
const router = {
  push: (href) => { nav().navigation.push({ method: "push", href }); blurBelow(); nav().stack.push(href); nav().render?.(); },
  replace: (href) => { nav().navigation.push({ method: "replace", href }); nav().stack[nav().stack.length - 1] = href; nav().render?.(); },
  back: () => { nav().navigation.push({ method: "back" }); if (nav().stack.length > 1) nav().stack.pop(); nav().render?.(); },
  canGoBack: () => nav().stack.length > 1,
  dismissTo: () => {}, dismissAll: () => {}, setParams() {},
};
export const useRouter = () => router;
export const usePathname = () => top().split("?")[0];
export const useLocalSearchParams = () => Object.fromEntries(new URLSearchParams(top().split("?")[1] ?? ""));
export const useGlobalSearchParams = useLocalSearchParams;
export const useFocusEffect = (effect) => {
  const latest = useRef(effect);
  latest.current = effect;
  useEffect(() => {
    let cleanup = latest.current();
    const listeners = (nav().blurListeners ??= new Set());
    const onBlur = () => { if (typeof cleanup === "function") cleanup(); cleanup = undefined; };
    listeners.add(onBlur);
    return () => { listeners.delete(onBlur); onBlur(); };
  }, []);
};
export const useIsFocused = () => true;
export const Redirect = () => null;
export const Stack = { Screen: () => null };
window.inviteRouter = router;`,
              loader: "js",
              resolveDir: root,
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

// ── the in-memory server ──

type Body = Record<string, unknown> | null;
interface Call {
  method: string;
  path: string;
  body: Body;
}
type Reply = { status: number; body: unknown };
const ok = (data: unknown, status = 200): Reply => ({
  body: { data, success: true },
  status,
});
const fail = (status: number, code: string, reason?: string): Reply => ({
  body: {
    error: { code, message: code, ...(reason ? { context: { reason } } : {}) },
    success: false,
  },
  status,
});

const LINK = (code: string) => `https://orbitailink.com/i/${code}`;
const MY_PROFILE = {
  displayName: "佐藤 健一",
  handles: { email: "sato@example.jp" },
  offering: ["製造業 SaaS の導入知見"],
  organization: "株式会社ミナトリンク",
  role: "代表取締役",
  seeking: ["投資家の紹介"],
  updatedAt: "2026-10-01T00:00:00Z",
};
const INVITER = {
  displayName: "佐藤 健一",
  offering: ["製造業 SaaS の導入知見"],
  organization: "株式会社ミナトリンク",
  role: "代表取締役 CEO",
  seeking: ["投資家の紹介"],
};

function code(value: string, overrides: Record<string, unknown> = {}) {
  return {
    code: value,
    createdAt: "2026-10-11T09:00:00+09:00",
    expiresAt: "2026-10-18T09:00:00+09:00",
    link: LINK(value),
    maxUses: 10,
    shared: {
      displayName: "佐藤 健一",
      offering: ["製造業 SaaS の導入知見"],
      organization: "株式会社ミナトリンク",
      role: "代表取締役",
    },
    usedCount: 1,
    ...overrides,
  };
}

class FakeInviteServer {
  calls: Call[] = [];
  current: ReturnType<typeof code> | null = code("K7QX-2M9P");
  profile: Record<string, unknown> | null = MY_PROFILE;
  createReason: string | null = null;
  history: unknown[] = [];
  preview: Reply = ok({
    code: "K7QX-2M9P",
    expiresAt: "2026-10-14T09:00:00+09:00",
    shared: INVITER,
  });
  redeem: Reply = ok({
    contactId: "contact-sato",
    outcome: "connected",
    peer: INVITER,
  });
  duplicates: unknown[] = [];
  connection: Reply = ok({
    connectedAt: "2026-10-08T10:00:00+09:00",
    contactId: "contact-peer",
    pausedFields: ["seeking"],
    sharedByMe: ["organization", "offering"],
    sharedByPeer: ["organization"],
    via: { code: "K7QX-2M9P" },
  });
  mergeFails = false;
  seq = 0;

  /** POST …/merge (统合进已有那条：contactId 变成已有那条) and …/merge/dismiss (只去掉建议). */
  mergeOrDismiss(contactId: string, dismiss: boolean): Reply {
    if (this.mergeFails) return fail(500, "INTERNAL");
    type Joined = {
      contactId: string;
      mergeSuggestion?: { contactId: string };
    };
    const settle = <T extends Joined>(person: T): T => {
      if (person.contactId !== contactId) return person;
      const { mergeSuggestion, ...rest } = person;
      return {
        ...rest,
        contactId: dismiss
          ? person.contactId
          : (mergeSuggestion?.contactId ?? person.contactId),
      } as T;
    };
    this.history = (this.history as { joined: Joined[] }[]).map((item) => ({
      ...item,
      joined: item.joined.map(settle),
    }));
    const view = (this.connection.body as { data: Joined }).data;
    const next = view.contactId === contactId ? settle(view) : view;
    this.connection = ok(next);
    return ok(next);
  }

  handle(call: Call): Reply {
    this.calls.push(call);
    const { method, path, body } = call;
    if (method === "GET" && path === "/api/invite-codes/current")
      return ok(this.current);
    if (method === "GET" && path === "/api/invite-codes")
      return ok({ items: this.history });
    if (method === "GET" && path === "/api/profile")
      return ok({ profile: this.profile });
    if (method === "PUT" && path === "/api/profile") {
      this.profile = {
        ...(this.profile ?? {}),
        ...(body ?? {}),
        updatedAt: "2026-10-11T01:00:00Z",
      };
      return ok({ profile: this.profile });
    }
    if (method === "POST" && path === "/api/invite-codes") {
      if (this.createReason === "PROFILE_REQUIRED")
        return fail(409, "CONFLICT", "PROFILE_REQUIRED");
      if (this.createReason === "SAMPLE_READ_ONLY")
        return fail(403, "FORBIDDEN", "SAMPLE_READ_ONLY");
      this.seq += 1;
      this.current = code(`N3WC-QDE${this.seq}`, { usedCount: 0 });
      return ok(this.current, 201);
    }
    const revoke = /^\/api\/invite-codes\/([^/]+)\/revoke$/u.exec(path);
    if (method === "PUT" && path === "/api/invite-codes/current/share") {
      this.current = {
        ...this.current!,
        shared: {
          displayName: "佐藤 健一",
          organization: "株式会社ミナトリンク",
          ...(body?.sharedKeys?.includes("email")
            ? { email: "kenichi@minato.example" }
            : {}),
        },
      };
      return ok(this.current);
    }
    if (method === "POST" && revoke) {
      const revoked = {
        ...this.current!,
        revokedAt: "2026-10-11T10:00:00+09:00",
      };
      this.current = null;
      return ok(revoked);
    }
    if (method === "GET" && /^\/api\/invite-codes\/[^/]+\/preview$/u.test(path))
      return this.preview;
    if (method === "POST" && /^\/api\/invite-codes\/[^/]+\/redeem$/u.test(path))
      return this.redeem;
    if (method === "POST" && path === "/api/contacts/manual/duplicates")
      return ok({ candidates: this.duplicates });
    const merge =
      /^\/api\/invite-codes\/connections\/([^/]+)\/merge(\/dismiss)?$/u.exec(
        path,
      );
    if (method === "POST" && merge)
      return this.mergeOrDismiss(
        decodeURIComponent(merge[1]!),
        Boolean(merge[2]),
      );
    if (
      method === "GET" &&
      path === "/api/invite-codes/connections/contact-peer"
    )
      return this.connection;
    if (
      method === "PUT" &&
      /^\/api\/invite-codes\/connections\/[^/]+\/share$/u.test(path)
    )
      return ok({
        ...(this.connection.body as { data: object }).data,
        sharedByMe: body?.sharedKeys,
      });
    if (
      method === "POST" &&
      path === "/api/invite-codes/connections/contact-peer/unlink"
    )
      return ok({
        keptContactId: body?.keepAsContact ? "contact-peer" : undefined,
        outcome: "unlinked",
      });
    return fail(404, "NOT_FOUND");
  }

  writes() {
    return this.calls.filter(
      (call) =>
        call.method !== "GET" &&
        call.path !== "/api/contacts/manual/duplicates",
    );
  }
}

interface OpenOptions {
  signedIn?: boolean;
  accountName?: string;
  deviceStore?: Record<string, string>;
  setup?: (server: FakeInviteServer) => void;
  openFails?: boolean;
}

async function open(
  t: { after: (fn: () => Promise<void>) => void },
  path: string,
  options: OpenOptions = {},
): Promise<{ page: Page; server: FakeInviteServer }> {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  const server = new FakeInviteServer();
  options.setup?.(server);
  await page.exposeFunction("inviteServer", async (raw: string) =>
    server.handle(JSON.parse(raw) as Call),
  );
  await page.setContent(`<!doctype html><html><body style="margin:0"><div id="root" style="height:100vh;display:flex;flex-direction:column"></div><script>
window.addNav=${JSON.stringify({ navigation: [], stack: [path] })};
window.deviceStore=${JSON.stringify(options.deviceStore ?? {})};
window.signedIn=${options.signedIn ?? true};
window.accountName=${JSON.stringify(options.accountName ?? "")};
window.openFails=${Boolean(options.openFails)};
</script></body></html>`);
  await page.addScriptTag({ content: script });
  return { page, server };
}

type W = {
  addNav: {
    navigation: { method: string; href?: string; result?: unknown }[];
    stack: string[];
  };
  clipboard?: string;
  opened?: string[];
  deviceStore: Record<string, string>;
  focused?: string[];
};
const state = <K extends keyof W>(page: Page, key: K) =>
  page.evaluate((name) => (window as unknown as W)[name], key) as Promise<W[K]>;
const SEEN = { "orbit:add:invite-guide:v1": "true" };

async function noSendButton(page: Page) {
  const labels = await page.getByRole("button").allInnerTexts();
  assert.equal(
    labels.some((label) => /送信|^送る$/u.test(label.trim())),
    false,
    `no send button (${labels.join(" | ")})`,
  );
}

test("A3 invite keeps first-use creation and copies the current link without any send", async (t) => {
  const { page, server } = await open(t, "/contacts/new/invite", {
    setup: (s) => {
      s.current = null;
    },
  });
  await page.getByTestId("invite-intro").waitFor();
  assert.deepEqual(server.writes(), []);
  await page.getByTestId("invite-start").click();
  await page.getByRole("button", { name: "QR コード", exact: true }).waitFor();
  const created = server.writes().find((c) => c.path === "/api/invite-codes")!;
  assert.deepEqual(created.body?.sharedKeys, [
    "organization",
    "offering",
    "seeking",
  ]);
  assert.equal(typeof created.body?.idempotencyKey, "string");
  await page
    .getByRole("button", { name: "リンクをコピー", exact: true })
    .click();
  assert.equal(await state(page, "clipboard"), server.current?.link);
  await noSendButton(page);
  await page.getByRole("button", { name: "英語", exact: true }).click();
  await page
    .getByRole("button", { name: "下書きをコピー", exact: true })
    .click();
  assert.match((await state(page, "clipboard")) ?? "", /Orbit/);
  assert.equal(server.writes().length, 1);
});
test("A3 invite revocation still needs the explicit confirmation", async (t) => {
  const { page, server } = await open(t, "/contacts/new/invite", {
    deviceStore: SEEN,
  });
  await page.getByRole("button", { name: "QR コード", exact: true }).waitFor();
  await page.getByRole("button", { name: "無効にする", exact: true }).click();
  await page.getByRole("button", { name: "キャンセル", exact: true }).click();
  assert.deepEqual(server.writes(), []);
  await page.getByRole("button", { name: "無効にする", exact: true }).click();
  await page
    .locator('[aria-label="このコードを無効にしますか？"]')
    .getByRole("button", { name: "無効にする", exact: true })
    .click();
  await page.getByTestId("invite-nocode").waitFor();
  assert.deepEqual(
    server.writes().map((c) => `${c.method} ${c.path}`),
    ["POST /api/invite-codes/K7QX-2M9P/revoke"],
  );
});
test("A3 invite keeps the previous codes and usage guide reachable from the QR menu", async (t) => {
  const { page } = await open(t, "/contacts/new/invite", { deviceStore: SEEN });
  await page
    .getByRole("button", { name: "QR コード", exact: true })
    .click({ delay: 800 });
  await page
    .getByRole("button", { name: "これまでのコード", exact: true })
    .click();
  await page.getByTestId("invite-history").waitFor();
});
