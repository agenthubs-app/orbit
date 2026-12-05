import assert from "node:assert/strict";
import test from "node:test";

import { fixtureValue, requestsOf, startOfflinePageHarness } from "./helpers/offline-page-harness";
import { profilePayload } from "./helpers/profile-detail-fixtures";

// NS ホーム（2026-11-30 新风格，home-mobile.html）：接原来首页的数据源（今日やること / 引导进度 / 资料 / 活动 / 秘书提醒），
// 画法见 src/ns/pages/home/NsHomeView.tsx；这里只测行为与数据接法。
const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const emptyTodo = {
  date, timeZone: "Asia/Tokyo", asOf: new Date().toISOString(),
  counts: { decisions: 0, nextMoves: 0, followups: 0, overdue: 0 },
  countsCapped: { decisions: false, nextMoves: false },
  decisions: { items: [], next: {} }, nextMoves: { items: [], next: {} }, followups: { items: [], next: {} },
  sources: { task: "ok" },
};
const guide = { kind: "progress", completed: 0, confirmedContacts: 0, nextStep: "contacts", steps: { contacts: false, goal: true, plan: false } };
const responses = {
  "/api/home/guide-progress": guide,
  "/api/guide/state": { bannerCollapsed: false },
  "/api/todo/page": emptyTodo,
};

let harness: Awaited<ReturnType<typeof startOfflinePageHarness>>;
test.before(async () => { harness = await startOfflinePageHarness([{ name: "home", importPath: "./src/ns/pages/home/NsHomeScreen", exportName: "NsHomeScreen" }]); });
test.after(async () => { await harness?.close(); });

test("NS home: a new account sees the 2-step guide bar and the empty 今日やること with a scan button", async (t) => {
  const page = await harness.open(t, { screen: "home", responses });
  await page.getByText("开始的 2 步").waitFor();
  await page.getByText("已完成 0 / 2 · 人脉 · 计划").waitFor();
  await page.getByText("登记名片后，致谢和联系的安排会列在这里").waitFor();
  await page.getByRole("button", { name: "扫描名片" }).click();
  assert.ok((await fixtureValue<string[]>(page, "navigation")).includes("/contacts/new/scan"));
});

test("NS home: × closes the guide bar and saves bannerCollapsed; a collapsed or finished guide is not shown", async (t) => {
  const page = await harness.open(t, { screen: "home", responses });
  await page.getByText("开始的 2 步").waitFor();
  await page.getByRole("button", { name: "关闭" }).click();
  await page.getByText("开始的 2 步").waitFor({ state: "detached" });
  assert.ok((await requestsOf(page)).includes("patch:/api/guide/state"));

  const collapsed = await harness.open(t, { screen: "home", responses: { ...responses, "/api/guide/state": { bannerCollapsed: true } } });
  await collapsed.getByText("今天要做").waitFor();
  assert.equal(await collapsed.getByText("开始的 2 步").count(), 0);
  const done = await harness.open(t, { screen: "home", responses: { ...responses, "/api/home/guide-progress": { ...guide, steps: { contacts: true, goal: true, plan: true } } } });
  await done.getByText("今天要做").waitFor();
  assert.equal(await done.getByText("开始的 2 步").count(), 0);
});

test("NS home: the guide bar opens the step still open (人脉 first, then 计划)", async (t) => {
  const page = await harness.open(t, { screen: "home", responses: { ...responses, "/api/home/guide-progress": { ...guide, steps: { contacts: true, goal: true, plan: false } } } });
  await page.getByText("已完成 1 / 2 · 人脉 · 计划").click();
  // Task 是主页签：openMainTab 换掉当前页（replace:）。
  assert.ok((await fixtureValue<string[]>(page, "navigation")).some((href) => href.endsWith("/task?seg=plan")));
});

test("NS home: 今日やること lists follow-ups (overdue first) then today's moves, at most three, with the total count", async (t) => {
  const page = await harness.open(t, { screen: "home", responses: { ...responses, "/api/todo/page": { ...emptyTodo,
    counts: { decisions: 2, nextMoves: 2, followups: 2, overdue: 1 },
    followups: { items: [
      { key: "f1", source: "relationship_task", sourceId: "f1", titlePreview: "给伊藤发感谢信", kind: "lifecycle", taskId: "t1", status: "open", overdue: false, createdAt: "2026-11-01T00:00:00Z" },
      { key: "f2", source: "relationship_task", sourceId: "f2", titlePreview: "把资料再发给山本", kind: "task", taskId: "t2", status: "open", overdue: true, dueAt: "2026-11-20T03:00:00Z", createdAt: "2026-11-01T00:00:00Z" },
    ], next: {} },
    nextMoves: { items: [
      { key: "m1", source: "plan_today_chance", sourceId: "m1", titlePreview: "给高桥发 DD 资料", reasonPreview: "Step 3 · 10/20 前", draftAvailable: false, createdAt: "2026-11-01T00:00:00Z" },
      { key: "m2", source: "agent_action", sourceId: "m2", titlePreview: "第四行不显示", draftAvailable: false, createdAt: "2026-11-01T00:00:00Z" },
    ], next: {} } } } });
  await page.getByText("把资料再发给山本").waitFor();
  const body = await page.locator("body").innerText();
  assert.ok(body.indexOf("把资料再发给山本") < body.indexOf("给伊藤发感谢信"), "the overdue follow-up comes first");
  assert.match(body, /11\/20\s*已逾期/u);
  assert.match(body, /约定/u);
  assert.doesNotMatch(body, /Step 3 · 10\/20 前/u, "Home uses one line; the memo stays in Task details");
  assert.doesNotMatch(body, /第四行不显示/u);
  assert.equal(await page.getByTestId("ns-home-todo").getByText("4").count(), 1, "the badge is followups + moves");
  await page.getByText("给伊藤发感谢信").click();
  await page.getByRole("link", { name: "今天要做 全部" }).click();
  assert.equal((await fixtureValue<string[]>(page, "navigation")).filter((href) => href.endsWith("/task?seg=todo")).length, 2);
});

test("NS home: the shell avatar opens 我的, and the sub line uses the profile card's name and the intro card shows it", async (t) => {
  const page = await harness.open(t, { screen: "home", responses: { ...responses, "/api/profile": profilePayload } });
  await page.getByText(/· 程川/u).waitFor();
  await page.getByText("你的介绍名片").waitFor();
  await page.getByRole("button", { name: "我的" }).click();
  await page.getByTestId("ns-avatar-profile").press("Enter");
  assert.ok((await fixtureValue<string[]>(page, "navigation")).includes("/profile"));
});

test("2026-11-27: a profile without a name shows no name, never the sign-in name (a new account's is the email prefix)", async (t) => {
  const page = await harness.open(t, { screen: "home", responses: { ...responses, "/api/profile": { ...profilePayload, profile: { ...profilePayload.profile, displayName: "" } } } });
  await page.getByText(/晚上好|早上好|你好|下午好/u).first().waitFor();
  await page.waitForTimeout(300);
  assert.equal(await page.getByText(/QA One|QA/u).count(), 0);
});

test("NS home: upcoming events show in the strip (registered = 已报名) and open their page", async (t) => {
  const startsAt = new Date(Date.now() + 7 * 86_400_000).toISOString();
  const row = (eventId: string, title: string, extra: Record<string, unknown> = {}) => ({ eventId, title, startsAt, venue: "胜哄", emoji: "🎤", href: `/events/${eventId}`, ...extra });
  const page = await harness.open(t, { screen: "home", responses: { ...responses,
    "/api/events/discover": { community: [], planFit: [], all: [row("e1", "日中创业交流会", { knownAttendees: ["高桥"] }), row("e2", "CFO Night", { registrationCount: 9 })], total: 2, planFitTotal: 0, popularityFallback: true },
    "/api/events/mine?range=upcoming": { items: [{ ...row("e1", "日中创业交流会"), status: "registered", meetCount: 6 }], range: "upcoming", upcomingCount: 1, asOf: new Date().toISOString() },
  } });
  await page.getByText("接下来的活动").waitFor();
  await page.getByText("想见的人 6 · 认识的人 1").waitFor();
  await page.getByText("9 人报名").waitFor();
  assert.equal(await page.getByText("已报名").count(), 1);
  await page.getByRole("button", { name: "CFO Night" }).click();
  assert.ok((await fixtureValue<string[]>(page, "navigation")).includes("/events/e2"));
});

test("NS home: the add tiles open scan / log / QR", async (t) => {
  const page = await harness.open(t, { screen: "home", responses });
  await page.getByText("扩展人脉").waitFor();
  await page.getByTestId("ns-home-add-scan").click();
  await page.getByTestId("ns-home-add-log").click();
  await page.getByTestId("ns-home-add-qr").click();
  const nav = await fixtureValue<string[]>(page, "navigation");
  for (const href of ["/contacts/new/scan", "/contacts/new/manual", "/contacts/new/invite"]) assert.ok(nav.includes(href), href);
});
