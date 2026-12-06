import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import test from "node:test";

type RouteKind = "screen" | "alias" | "redirect";

type ExpectedRoute = {
  route: string;
  consumer: string;
  kind: RouteKind;
};

type DocumentedRoute = ExpectedRoute & {
  nativeEvidence: string;
  renderEvidence: string;
};

const repoRoot = new URL("..", import.meta.url).pathname;
const appRoot = join(repoRoot, "app");
const readmePath = join(
  repoRoot,
  "docs",
  "designs",
  "2026-09-08-app-wide-style",
  "README.md"
);

const expectedRoutes: readonly ExpectedRoute[] = [
  { route: "/ai", consumer: "AiScreen", kind: "screen" },
  { route: "/ai/[id]", consumer: "AiConversationScreen", kind: "screen" },
  { route: "/agent", consumer: "LegacyTaskRedirect → /task?seg=todo&section=decisions", kind: "redirect" },
  { route: "/contacts", consumer: "NetworkScreen", kind: "screen" },
  { route: "/contacts/list", consumer: "Redirect", kind: "alias" },
  { route: "/contacts/[id]", consumer: "NsContactScreen", kind: "screen" },
  { route: "/contacts/new", consumer: "AddContactScreen", kind: "screen" },
  // R11b 人脈分析: the page, its drill-down list and the old graph link (→ 構造).
  { route: "/contacts/dashboard", consumer: "NsAnalysisScreen", kind: "screen" },
  { route: "/contacts/graph", consumer: "Redirect → /contacts/dashboard?tab=structure", kind: "redirect" },
  {
    route: "/contacts/analysis/[dimension]/[bucketId]",
    consumer: "NsAnalysisDrillScreen",
    kind: "screen"
  },
  {
    route: "/contacts/all-actions",
    consumer: "LegacyTaskRedirect → /task?seg=todo&section=decisions",
    kind: "redirect"
  },
  { route: "/events", consumer: "NsEventsScreen", kind: "screen" },
  { route: "/events/[id]", consumer: "EventDetailPage", kind: "screen" },
  {
    route: "/events/[id]/register",
    consumer: "RegisterPage",
    kind: "screen"
  },
  {
    route: "/events/[id]/attendees",
    consumer: "EventAttendeesRedirect → /events/[id]/live?tab=people",
    kind: "redirect"
  },
  { route: "/events/center", consumer: "HostCenterScreen", kind: "screen" },
  {
    route: "/events/[id]/operations",
    consumer: "HostConsoleScreen",
    kind: "screen"
  },
  {
    route: "/events/[id]/operations/admission",
    consumer: "LegacyOperationsRedirect → /events/[id]/operations?seg=people",
    kind: "redirect"
  },
  {
    route: "/events/[id]/operations/check-in",
    consumer: "HostCheckInScreen",
    kind: "screen"
  },
  {
    route: "/events/[id]/operations/roles",
    consumer: "LegacyOperationsRedirect → /events/[id]/operations?seg=overview",
    kind: "redirect"
  },
  {
    route: "/events/[id]/analytics",
    consumer: "LegacyOperationsRedirect → /events/[id]/operations?seg=report",
    kind: "redirect"
  },
  { route: "/inbox", consumer: "NsInboxScreen", kind: "screen" },
  {
    route: "/inbox/[id]",
    consumer: "NsInboxThreadScreen",
    kind: "screen"
  },
  { route: "/chat", consumer: "RelationshipChatScreen", kind: "screen" },
  {
    route: "/chat/[id]",
    consumer: "RelationshipChatDetailScreen",
    kind: "screen"
  },
  { route: "/schedule", consumer: "ScheduleScreen", kind: "screen" },
  {
    route: "/schedule/events/[id]",
    consumer: "ScheduleEventPreviewScreen",
    kind: "screen"
  },
  // The native observations are historical; these are the current route consumers.
  { route: "/today", consumer: "LegacyTaskRedirect → /task?seg=todo", kind: "redirect" },
  { route: "/tasks", consumer: "TasksScreen", kind: "screen" },
  { route: "/tasks/[id]", consumer: "TaskDetailScreen", kind: "screen" },
  { route: "/followups", consumer: "LegacyTaskRedirect → /task?seg=todo&scope=relationship", kind: "redirect" },
  { route: "/profile", consumer: "MyPageScreen", kind: "screen" },
  { route: "/account", consumer: "AccountScreen", kind: "screen" },
  {
    route: "/account/login",
    consumer: "AccountAuthScreen (login)",
    kind: "screen"
  },
  {
    route: "/account/signup",
    consumer: "AccountAuthScreen (signup)",
    kind: "screen"
  },
  {
    route: "/account/forgot-password",
    consumer: "AccountAuthScreen (forgot)",
    kind: "screen"
  },
  {
    route: "/account/permissions",
    consumer: "PermissionsRoute → /settings",
    kind: "redirect"
  },
  { route: "/settings", consumer: "AccountSettingsScreen", kind: "screen" },
  { route: "/settings/api", consumer: "ApiSettingsScreen", kind: "screen" },
  { route: "/admin", consumer: "AdminScreen (dashboard)", kind: "screen" },
  { route: "/admin/access", consumer: "AdminLoginScreen", kind: "screen" },
  { route: "/admin/events", consumer: "AdminScreen (events)", kind: "screen" },
  { route: "/login-admin", consumer: "AdminLoginScreen", kind: "screen" },
  { route: "/platform", consumer: "PlatformScreen", kind: "screen" },
  { route: "/o/[slug]", consumer: "OrganizerPublicPage", kind: "screen" },
  { route: "/register", consumer: "RegisterRoute → /events/assess?mode=code", kind: "redirect" },
  { route: "/register/[code]", consumer: "RegisterCodePage", kind: "screen" },
  { route: "/party", consumer: "PartyOverviewRedirect → /events/[id]/live", kind: "redirect" },
  {
    route: "/party/checkin",
    consumer: "PartyCheckinRedirect → /events/[id]/live",
    kind: "redirect"
  },
  { route: "/party/graph", consumer: "PartyGraphRedirect → /events/[id]/live?tab=people&view=map", kind: "redirect" },
  { route: "/home/events", consumer: "HomeScreen (events)", kind: "screen" },
  { route: "/dashboard", consumer: "DashboardRedirect → /home", kind: "redirect" },
  { route: "/", consumer: "IndexRoute → resolveInitialRouteHref", kind: "redirect" },
  { route: "/home", consumer: "NsHomeScreen", kind: "screen" },
  {
    route: "/account/mobile-google",
    consumer: "MobileGoogleRoute → /account/login",
    kind: "redirect"
  },
  {
    route: "/[...legacy]",
    consumer: "LegacyDeepLinkRoute → resolveInitialRouteHref",
    kind: "redirect"
  }
];

// These functional routes were integrated after the 58-route visual snapshot.
// Inclusion here does not extend that snapshot's native acceptance evidence.
const integratedFeatureRoutes = [
  "/settings/appearance",
  // R18b public help/legal and settings aliases; no authenticated workspace content.
  "/help",
  "/legal/terms",
  "/legal/privacy",
  "/maintenance",
  "/force-update",
  "/settings/help",
  "/settings/terms",
  "/settings/privacy",
  // R11a 連絡先の編集（b5 #42–#44）。
  "/contacts/edit/[id]",
  "/contacts/log",
  // contact-reach R42 ⑦ 連絡する (full-screen message / e-mail draft) and ⑤ 設定 › 日程 (可約時間).
  "/contacts/reach/[id]",
  "/settings/schedule",
  "/settings/[section]",
  "/settings/notifications",
  "/settings/notifications/secretary",
  "/settings/integrations",
  "/settings/iorbit",
  "/settings/plan",
  // agent-design AG15: 我的 › 设置 › 定时任务.
  "/settings/tasks",
  "/settings/tasks/[id]",
  "/settings/tasks/new",
  "/plans/flow/[intakeId]",
  "/plans/drafts/[draftId]/edit",
  "/plans/[planId]/types/[itemId]",
  "/plans/[planId]/review",
  "/plans/[planId]/done",
  "/plans/[planId]/next",
  "/plans/legacy/[planId]",
  "/agent/actions",
  "/inbox/notifications/[id]",
  "/inbox/sources/[id]",
  "/account/reset-password",
  // 首次登录强制改密（Web /app/account/change-password）。
  "/account/change-password",
  // R18c account rights are functional routes; the older visual snapshot predates them.
  "/account/exports",
  "/account/deletion",
  "/account/pending",
  "/account/deleted",
  // R12 人脈を追加: 名刺 (capture, batch), 手入力, 確認待ちの下書き. The v1 / batch2 / import routes are gone.
  "/contacts/new/drafts",
  // R16 取り込み: 連絡先 / LinkedIn, then まとめて確認 → 完成.
  "/contacts/new/import",
  "/contacts/new/import/[importId]",
  // R15 招待コード: 発出方 (private) and 受け取る側 / 手入力 (public). The old /invitations/[token] is gone.
  "/contacts/new/invite",
  "/i/[code]",
  "/i",
  "/contacts/new/manual",
  "/contacts/new/scan",
  "/contacts/new/scan/[batchId]",
  // Web /app/start opens the App guide (redirect to /profile/onboarding).
  "/start",
  // R17 主催: create / edit / host pages open the 「PC が便利です」 card (App does not create or edit events);
  // 共同運営に参加 (code entry and the invite landing); the public sign-up short link /e/<slug> → R27 event detail.
  "/events/center/new",
  "/events/center/profiles",
  "/events/center/profiles/[id]",
  "/events/[id]/edit",
  "/host/join",
  "/host/join/[code]",
  "/e/[slug]",
  // R26 イベント評価: input (URL / poster / 3 items / 参加コード) and the result / failure screens.
  "/events/assess",
  "/events/assessments/[id]",
  "/events/[id]/live",
  // R27 会う準備 / 会後のふりかえり.
  "/events/[id]/prep",
  "/events/[id]/after",
  // 2026-11-21 イベント詳細の参加者 全名单（详情页去 tab 后「全員を見る」）.
  "/events/[id]/people",
  // R30 全局搜索（Task 🔍）.
  "/search",
  "/events/[id]/operations/experience",
  "/events/[id]/participants/[participantId]",
  "/schedule/meetings/[id]",
  "/schedule/personal/[id]",
  "/schedule/personal/[id]/edit",
  "/schedule/personal/new",
  "/tasks/personal",
  "/tasks/relationship/[id]",
  "/notes",
  "/notes/[id]",
  "/notes/[id]/edit",
  "/notes/new",
  "/profile/continue",
  "/profile/edit",
  "/profile/more",
  "/profile/onboarding",
  "/profile/preview",
  "/profile/suggestions",
  "/showcase/components",
  // R31a 逐件对照：一个 01-system 规格格一个小节（开发包和 TestFlight）。
  "/showcase/components/[section]",
  "/showcase/copy",
  "/showcase/icons",
  // NS-app 像素门禁：新风格页面用画板示例数据渲染（开发包和 TestFlight）。
  "/showcase/ns/network",
  "/showcase/ns/network-add",
  "/showcase/ns/network-analysis",
  "/showcase/ns/home",
  "/showcase/ns/home-edit",
  "/showcase/ns/event-detail",
  "/showcase/ns/events",
  "/showcase/ns/app-diff",
  "/showcase/ns/events-after",
  "/showcase/ns/events-secondary",
  "/showcase/ns/events-venue",
  "/showcase/ns/events-venue-record",
  "/showcase/ns/task",
  "/showcase/ns/avatar",
  "/showcase/ns/contact",
  "/showcase/ns/network-detail",
  "/showcase/ns/inbox",
  "/showcase/ns/inbox-notifications",
  "/showcase/ns/iorbit",
  "/showcase/ns/iorbit-states",
  "/showcase/ns/task-calendar",
  "/showcase/ns/task-detail",
  "/showcase/ns/task-memo",
  "/showcase/ns/task-plan",
  "/showcase/ns/task-plan-flow",
  "/showcase/ns/task-plan-review",
  "/showcase/ns/task-plan-edit",
  "/showcase/ns/task-todo",
  "/profile/tags",
  "/task",
  // NS colleague start
  "/showcase/ns/auth",
  "/showcase/ns/host-center",
  "/showcase/ns/host-console",
  "/showcase/ns/host-matching",
  "/showcase/ns/host-checkin",
  "/showcase/ns/host-people",
  "/showcase/ns/host-setup",
  "/events/[id]/operations/cohosts",
  "/showcase/ns/host-report",
  "/showcase/ns/host-cohosts",
  "/showcase/ns/host-profiles",
  "/showcase/ns/host-create",
  "/showcase/ns/global-state",
  "/showcase/ns/global-states",
  "/showcase/ns/offline-scan",
  "/showcase/ns/help",
  "/showcase/ns/match-confirm",
  "/showcase/ns/meeting-detail",
  "/showcase/ns/onboarding",
  "/showcase/ns/search",
  "/showcase/ns/settings",
  "/showcase/ns/settings-profile",
  "/showcase/ns/public",
  "/showcase/ns/start",
  // NS colleague end
] as const;

function scanAppRouteEntries(directory: string): string[] {
  const routes: string[] = [];

  function walk(currentDirectory: string): void {
    for (const entry of readdirSync(currentDirectory, { withFileTypes: true })) {
      const entryPath = join(currentDirectory, entry.name);

      if (entry.isDirectory()) {
        walk(entryPath);
        continue;
      }

      const rootHtmlDocument = currentDirectory === directory
        && /^\+html\.(j|t)sx?$/u.test(entry.name);
      if (
        !/\.(j|t)sx?$/u.test(entry.name)
        || /^_layout\.(j|t)sx?$/u.test(entry.name)
        || rootHtmlDocument
      ) {
        continue;
      }

      const routePath = relative(directory, entryPath)
        .split(sep)
        .join("/")
        .replace(/\.(j|t)sx?$/u, "")
        .replace(/(^|\/)\([^/]+\)(?=\/|$)/gu, "")
        .replace(/^\/+|\/+$/gu, "")
        .replace(/(^|\/)index$/u, "")
        .replace(/\/{2,}/gu, "/");
      const normalized = routePath ? `/${routePath}` : "/";

      routes.push(normalized);
    }
  }

  walk(directory);
  return routes.sort();
}

function coverageDelta(
  expected: readonly string[],
  actual: readonly string[]
): { missing: string[]; unexpected: string[]; duplicates: string[] } {
  const expectedSet = new Set(expected);
  const actualSet = new Set(actual);
  const duplicates = [...actualSet].filter(
    (route) => actual.filter((actualRoute) => actualRoute === route).length > 1
  );

  return {
    missing: [...expectedSet].filter((route) => !actualSet.has(route)).sort(),
    unexpected: [...actualSet].filter((route) => !expectedSet.has(route)).sort(),
    duplicates: duplicates.sort()
  };
}

function readDocumentedRouteRows(readme: string): DocumentedRoute[] {
  const section = readme.match(
    /<!-- route-coverage:start -->([\s\S]*?)<!-- route-coverage:end -->/u
  )?.[1];

  if (!section) {
    return [];
  }

  return section
    .split("\n")
    .map((line) =>
      line.match(
        /^\|\s*`(\/[^`]*)`\s*\|\s*`([^`]*)`\s*\|\s*(screen|alias|redirect)\s*\|\s*(\S.*?)\s*\|\s*(\S.*?)\s*\|$/u
      )
    )
    .filter((match): match is RegExpMatchArray => Boolean(match))
    .map((match) => ({
      route: match[1]!,
      consumer: match[2]!,
      kind: match[3]! as RouteKind,
      nativeEvidence: match[4]!,
      renderEvidence: match[5]!
    }));
}

test("the 58-route visual snapshot (56 since R25 removed the intros screen and R11a the pipeline) plus subsequent feature routes matches every real app entry", () => {
  assert.equal(expectedRoutes.length, 56);
  assert.deepEqual(
    coverageDelta(
      [...expectedRoutes.map(({ route }) => route), ...integratedFeatureRoutes],
      scanAppRouteEntries(appRoot)
    ),
    { missing: [], unexpected: [], duplicates: [] }
  );
});

test("route coverage rejects both a missing approved entry and a new unaccepted entry", () => {
  const expected = expectedRoutes.map(({ route }) => route);
  const changedActual = expected.filter((route) => route !== "/ai").concat("/future");

  assert.deepEqual(coverageDelta(expected, changedActual), {
    missing: ["/ai"],
    unexpected: ["/future"],
    duplicates: []
  });
});

test("route coverage rejects a duplicate normalized app entry", () => {
  const expected = expectedRoutes.map(({ route }) => route);

  assert.deepEqual(coverageDelta(expected, expected.concat("/ai")), {
    missing: [],
    unexpected: [],
    duplicates: ["/ai"]
  });
});

test("route scanning excludes only Expo's root HTML document", t => {
  const temporaryApp = mkdtempSync(join(tmpdir(), "orbit-route-scan-"));
  t.after(() => rmSync(temporaryApp, { force: true, recursive: true }));
  mkdirSync(join(temporaryApp, "nested"));
  writeFileSync(join(temporaryApp, "+html.tsx"), "export default function Html() {};");
  writeFileSync(join(temporaryApp, "future.tsx"), "export default function Future() {};");
  writeFileSync(join(temporaryApp, "nested", "+html.tsx"), "export default function NestedHtml() {};");

  assert.deepEqual(scanAppRouteEntries(temporaryApp), ["/future", "/nested/+html"]);
});

test("the final README records canonical status and concrete evidence for all 56 remaining snapshot routes", () => {
  const readme = readFileSync(readmePath, "utf8");
  const documented = readDocumentedRouteRows(readme);
  const expectedByRoute = new Map(expectedRoutes.map((entry) => [entry.route, entry]));

  assert.deepEqual(
    coverageDelta(
      expectedRoutes.map(({ route }) => route),
      documented.map(({ route }) => route)
    ),
    { missing: [], unexpected: [], duplicates: [] }
  );
  assert.equal(documented.length, 56);

  for (const row of documented) {
    const expected = expectedByRoute.get(row.route);

    assert.ok(expected, `unexpected documented route ${row.route}`);
    assert.equal(row.consumer, expected.consumer, `${row.route} snapshot consumer`);
    assert.equal(row.kind, expected.kind, `${row.route} snapshot route kind`);
    assert.match(
      row.nativeEvidence,
      /(?:native-route-observations|native-detail-observation|final-native-route-observations)\.json/u,
      `${row.route} concrete native observation`
    );
    assert.match(
      row.renderEvidence,
      /tests\/[a-z0-9-]+\.test\.tsx?/u,
      `${row.route} concrete render or route-contract test`
    );
    assert.doesNotMatch(
      `${row.nativeEvidence} ${row.renderEvidence}`,
      /(?:TBD|待补|仅文件存在)/u,
      `${row.route} evidence must not be a placeholder`
    );
  }

  assert.match(readme, /Acceptance status:\s*\*\*INCOMPLETE\*\*/u);
  assert.match(readme, /Runtime Dynamic Type:\s*\*\*OPEN\*\*/u);
  assert.match(readme, /Auth\/profile software keyboard:\s*\*\*UNPROVEN\*\*/u);
});

test("the public admin access route renders the login screen without mounting private admin reads", () => {
  const source = readFileSync(join(appRoot, "admin/access.tsx"), "utf8");
  assert.match(source, /AdminLoginScreen/u);
  assert.doesNotMatch(source, /AdminScreen|ORBIT_API_ENDPOINTS|useApiResource/u);
});
