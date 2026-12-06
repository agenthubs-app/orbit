// 新风格开关（WEB-1TO1-PLAN §3）：服务端环境变量 ORBIT_NS = 逗号分隔的页面键（network …）或 all；默认全关。
// 开着的页面由新外壳 NsShell + 新页面渲染，旧壳 Orbit2026Shell 让开（见 Orbit2026Shell 的 nsPages）。
export const NS_PAGES = {
  // G2a: global overlay fixture key; entry belongs to NsShell, no new page route.
  search: /^$/u,
  network: /^\/app\/contacts\/?$/u,
  home: /^\/app\/home\/?$/u,
  events: /^\/app\/events\/?$/u,
  tasks: /^\/app\/tasks\/?$/u,
  // Task 二级（NSW4-E · task-detail 稿）：カレンダー（?tab=calendar）/ メモ（?tab=memo）与 To-do 同一路由（プラン ?tab=plan 本批未做，仍走旧页面），
  // 由 NS_OLD_WHEN 按页签分开；タスクの詳細（?task=<id>，/app/tasks/<id> 也重定向到这里）= To-do 上的右侧抽屉（手机整页）。
  taskCalendar: /^\/app\/tasks\/?$/u,
  taskMemo: /^\/app\/tasks\/?$/u,
  taskDetail: /^\/app\/tasks\/?$/u,
  inbox: /^\/app\/inbox\/?$/u,
  agent: /^\/app\/agent\/?$/u,
  // 人脈分析（NSW4-B）：/app/contacts/dashboard；下钻名簿 /app/contacts/analysis/<维度>/<桶>。
  analysis: /^\/app\/contacts\/dashboard\/?$/u,
  drill: /^\/app\/contacts\/analysis\/[^/]+\/[^/]+\/?$/u,
  // 人物ページ /app/contacts/<id>：排除同层的非人物路由（new / dashboard / analysis，以及旧原型目录名）。
  // 人を追加する（NSW4-C）：名刺をスキャン / 読み取り批次 / 手入力（?add=manual，底页 = 人脈）/ 取り込み / 取り込み批次 / 更新の提案。
  scan: /^\/app\/contacts\/new\/scan\/?$/u,
  scanBatch: /^\/app\/contacts\/new\/scan\/[^/]+\/?$/u,
  add: /^\/app\/contacts\/new\/?$/u,
  import: /^\/app\/contacts\/new\/import\/?$/u,
  importBatch: /^\/app\/contacts\/new\/import\/[^/]+\/?$/u,
  suggestions: /^\/app\/profile\/suggestions\/?$/u,
  // イベント二级（NSW4-D · events-detail 稿）：参加イベント（/app/events?tab=going）/ 評価（?tab=assess）与 探す 同一路由，
  // 由 NS_OLD_WHEN 按页签分开；イベント詳細 /app/events/<id>（排除同层的非活动路由）、参加登録 …/register、会場モード …/live。
  eventGoing: /^\/app\/events\/?$/u,
  eventAssess: /^\/app\/events\/?$/u,
  eventDetail: /^\/app\/events\/(?!(?:center|assessments|events-0918|compose-app-[^/]*)(?:\/|$))[^/]+\/?$/u,
  eventRegister: /^\/app\/events\/(?!(?:center|assessments)(?:\/|$))[^/]+\/register\/?$/u,
  eventLive: /^\/app\/events\/(?!(?:center|assessments)(?:\/|$))[^/]+\/live\/?$/u,
  // 会う準備 …/prep、参加者一覧 …/people、会後ふりかえり …/after。
  eventPrep: /^\/app\/events\/(?!(?:center|assessments)(?:\/|$))[^/]+\/prep\/?$/u,
  eventPeople: /^\/app\/events\/(?!(?:center|assessments)(?:\/|$))[^/]+\/people\/?$/u,
  eventAfter: /^\/app\/events\/(?!(?:center|assessments)(?:\/|$))[^/]+\/after\/?$/u,
  // 主催（NSW4-H · host 稿 + auth-host 手机稿 39–77）：主催 一级页 /app/events/center、イベントを作成 …/center/new、基本情報を編集 /app/events/<id>/edit、
  // 運営 /app/events/<id>/operations（?tab=overview|matching|people|setup|report，&drawer=cohosts）、受付 …/operations/check-in、主催者ページ …/center/profiles(/<id>)。
  hostCenter: /^\/app\/events\/center\/?$/u,
  hostNew: /^\/app\/events\/center\/new\/?$/u,
  hostEdit: /^\/app\/events\/(?!(?:center|assessments)(?:\/|$))[^/]+\/edit\/?$/u,
  hostOps: /^\/app\/events\/(?!(?:center|assessments)(?:\/|$))[^/]+\/operations\/?$/u,
  hostCheckin: /^\/app\/events\/(?!(?:center|assessments)(?:\/|$))[^/]+\/operations\/check-in\/?$/u,
  hostProfiles: /^\/app\/events\/center\/profiles(?:\/[^/]+)?\/?$/u,
  // 主催者の公開ページ（NSW4-H · H6 · auth-onboarding 稿 E / auth-host-mobile 稿 F）：/o/<slug>（在 /app 之外、未登录可看；/app/o/<slug> 只是跳转）。
  organizerPublic: /^\/o\/[^/]+\/?$/u,
  // 認証・オンボーディング（NSW4-auth · auth-onboarding 稿 A–D）：落地页（未登录的 / 与 /app）、认证弹窗四个路由、
  // 邮件确认落地页 /verify-email、新用户引导 /app/profile/onboarding、はじめの 2 ステップ /app/start（在新外壳里）。
  authLanding: /^\/(?:app\/?)?$/u,
  authLogin: /^\/app\/account\/login\/?$/u,
  authSignup: /^\/app\/account\/signup\/?$/u,
  authForgot: /^\/app\/account\/forgot-password\/?$/u,
  authReset: /^\/app\/account\/reset-password\/?$/u,
  verifyEmail: /^\/verify-email\/?$/u,
  onboarding: /^\/app\/profile\/onboarding\/?$/u,
  start: /^\/app\/start\/?$/u,
  contact: /^\/app\/contacts\/(?!(?:new|dashboard|analysis|card-batch-0918|ingest-v2|network-0918|compose-app-[^/]*)(?:\/|$))[^/]+\/?$/u,
  // 設定（NSW4-G · settings 稿 + overlays-settings 手机稿）：/app/settings（电脑 = プロフィール，手机 = 設定一覧）、/app/profile、各分区一键。
  settings: /^\/app\/settings\/?$/u,
  profile: /^\/app\/profile\/?$/u,
  settingsAccount: /^\/app\/settings\/account\/?$/u,
  settingsDelete: /^\/app\/settings\/account\/delete\/?$/u,
  settingsPlan: /^\/app\/settings\/plan\/?$/u,
  settingsIorbit: /^\/app\/settings\/iorbit\/?$/u,
  settingsTasks: /^\/app\/settings\/tasks(?:\/[^/]+)?\/?$/u,
  settingsIntegrations: /^\/app\/settings\/integrations\/?$/u,
  settingsAgent: /^\/app\/settings\/agent-connections\/?$/u,
  settingsSchedule: /^\/app\/settings\/schedule\/?$/u,
  settingsNotifications: /^\/app\/settings\/notifications\/?$/u,
  settingsAppearance: /^\/app\/settings\/appearance\/?$/u,
  settingsExports: /^\/app\/settings\/exports\/?$/u,
  settingsHelp: /^\/app\/settings\/help\/?$/u,
  settingsPermissions: /^\/app\/settings\/permissions\/?$/u,
  // プラン（NSW4-E part 2 · task-detail 稿 #21–#43 / 手机 22–44）：Task › プラン（/app/tasks?tab=plan，与 To-do 同一路由，NS_OLD_WHEN 按页签分开）、
  // タイプ詳細 /app/plans/<planId>/types/<itemId>、達成 → 次の目標 /app/plans/<planId>/done。
  taskPlan: /^\/app\/tasks\/?$/u,
  planType: /^\/app\/plans\/(?!(?:flow|drafts|legacy)(?:\/|$))[^/]+\/types\/[^/]+\/?$/u,
  planDone: /^\/app\/plans\/(?!(?:flow|drafts|legacy)(?:\/|$))[^/]+\/done\/?$/u,
  // プランを作る（PF-WEB · task-detail 稿 #37–#44、#48–#56、#59 / 手机 37–44、49–57、60）：① 目標 = /app/tasks?tab=plan&new=1（NS_OLD_WHEN 分开）、
  // ②–④ 流程 = /app/plans/flow/<intakeId>。&legacy=1 = 旧页面（新稿没画的：目标上限、旧版 v2 草稿）。
  planGoal: /^\/app\/tasks\/?$/u,
  planFlow: /^\/app\/plans\/flow\/[^/]+\/?$/u,
  // 方案を見直す / プランを手動で編集（PF-WEB2 · task-detail 稿 #57 #58 #60、#61 #62 / 手机 58 59 61、62 63）：
  // /app/plans/<planId>/review（?draft=）与 /app/plans/drafts/<draftId>/edit。&legacy=1 = 旧页面（新稿没画的：见直し开始入口）。
  planReview: /^\/app\/plans\/(?!(?:flow|drafts|legacy)(?:\/|$))[^/]+\/review\/?$/u,
  planEdit: /^\/app\/plans\/drafts\/[^/]+\/edit\/?$/u,
  // NSW4-E part 3（task-detail 稿 #7 / 手机 8、#46 / 手机 48）：カレンダー「予定を追加」（?tab=calendar&new=1）与 メモ「メモを追加 / 編集」（?tab=memo&new=1 · &edit=1&memo=<id>）
  // = 新页面 + 浮层打开（由 NS_OLD_WHEN 分开：taskCalendar / taskMemo 只管不带这些参数的页签）。
  taskCalendarAdd: /^\/app\/tasks\/?$/u,
  taskMemoEdit: /^\/app\/tasks\/?$/u,
  // G1b fixture-only editor and standalone account-deletion result pages.
  settingsProfileEditor: /^\/app\/profile\/?$/u,
  settingsPending: /^\/app\/account\/pending\/?$/u,
  settingsDeleted: /^\/app\/account\/deleted\/?$/u,
  // G1d live list/create keep scheduled-task detail on the legacy route.
  settingsTaskList: /^\/app\/settings\/tasks\/?$/u,
  settingsTaskCreate: /^\/app\/settings\/tasks\/new\/?$/u,
  settingsNotificationPrefs: /^\/app\/settings\/notifications\/?$/u,
  settingsMeeting: /^\/app\/settings\/meeting\/[^/]+\/?$/u,
  // H3 keeps the overview's existing fallback rules; each new tab is fixture-only until approved.
  hostMatching: /^\/app\/events\/(?!(?:center|assessments)(?:\/|$))[^/]+\/operations\/?$/u,
  hostPeople: /^\/app\/events\/(?!(?:center|assessments)(?:\/|$))[^/]+\/operations\/?$/u,
  // H5 report and explicit co-host drawer; fixture-only until data gaps are resolved.
  hostReport: /^\/app\/events\/(?!(?:center|assessments)(?:\/|$))[^/]+\/operations\/?$/u,
  hostCohosts: /^\/app\/events\/(?!(?:center|assessments)(?:\/|$))[^/]+\/operations\/?$/u,
  // H4 registration settings remains fixture-only until the live flow is approved.
  hostSetup: /^\/app\/events\/(?!(?:center|assessments)(?:\/|$))[^/]+\/operations\/?$/u,
  inboxSource: /^\/app\/inbox\/sources\/[^/]+\/?$/u,
} as const;
export type NsPageKey = keyof typeof NS_PAGES;

/** 已接好真实数据的页面。没接好的页面只在本机演示数据下（非生产 + ORBIT_REDESIGN_MOCK 含 ns-<键>）开新风格，绝不给真实用户看演示数据。 */
const NS_LIVE_READY: ReadonlySet<NsPageKey> = new Set(["network", "home", "events", "tasks", "inbox", "agent", "contact", "analysis", "drill", "scan", "scanBatch", "add", "import", "importBatch", "suggestions", "eventGoing", "eventAssess", "eventDetail", "eventRegister", "eventLive", "eventPrep", "eventPeople", "eventAfter", "taskCalendar", "taskMemo", "taskDetail", "settingsPermissions", "organizerPublic", "authLanding", "authLogin", "authSignup", "authForgot", "authReset", "verifyEmail", "onboarding", "start", "taskPlan", "planType", "planDone", "planGoal", "planFlow", "planReview", "planEdit", "settingsPlan", "taskCalendarAdd", "taskMemoEdit", "settings", "profile", "settingsTaskList", "settingsTaskCreate", "settingsIntegrations", "settingsAgent", "settingsNotificationPrefs", "settingsAppearance", "settingsSchedule", "settingsIorbit", "settingsAccount", "settingsDelete", "settingsPending", "settingsDeleted", "settingsHelp",
  // 12-01 用户：「没有真实用户，可以先开」——主办方 H1–H4 接真实数据后放开（H5 报告 / 共同运营仍只用示例数据）。
  "hostCenter", "hostNew", "hostEdit", "hostOps", "hostProfiles", "hostMatching", "hostPeople", "hostCheckin", "hostSetup",
  // 12-01：新风格 ⌘K（G2a / G2c）接真实搜索后放开。
  "search",
  // 12-02 用户：开关打开——设定 導出 / 面談（N4 接真实）、主办方报告 / 共同运营（N6 接真实）、受信箱参照元（N7）。
  "settingsExports", "settingsMeeting", "hostReport", "hostCohosts", "inboxSource"]);

/**
 * 同一路由里还没有新风格设计的部分（查询参数决定）→ 仍走旧页面 + 旧壳。
 * events：这个键只管「探す」；参加イベント（?tab=going）/ 評価（?tab=assess）是二级页，由 eventGoing / eventAssess 两个键接手
 *   （键没开时仍走旧页面）；私人活动面板（?privateEvent=）还在旧页面。
 * tasks：新风格只有 To-do 一级页；カレンダー / プラン / メモ（?tab=calendar|plan|memo）是二级页（task-detail 稿，NSW4），
 *   旧「タスク一覧」（?view=all|completed）与选中某条（?task=）也还在旧页面。
 * taskCalendar / taskMemo（NSW4-E）：各管自己的页签；「追加」入口（?new=1：予定を追加 / メモを追加）与メモ的「編集」（?edit=1&memo=<id>，旧页选中那条）还没换新，仍走旧页面。
 * taskDetail（NSW4-E）：带 ?task=<id> 的 To-do（旧「タスク一覧」带选中）；已完了一覧（?view=completed）没有新设计、編集（?edit=1，新編集抽屉不在本批）仍走旧页面。
 *   不带 ?task= 的 ?view=all（旧「タスク一覧」）也没有新设计（新 To-do 名单就是全部未完了），仍走旧页面。
 * inbox：新风格只有 メッセージ / 通知 一级页；别的页面带来的「新会话草稿」（?compose=1，发起新对话的表单）还没有新设计，仍走旧页面。
 * contact：活动线的两个入口（面談メモ ?capture=、日程协商 ?appointmentId=）挂在旧详情页上，仍走旧页面。
 * import：イベントから（?method=event）还没有新设计，仍走旧页面。
 */
const NS_OLD_WHEN: Partial<Record<NsPageKey, (search: URLSearchParams) => boolean>> = {
  // H1 only migrates the overview; other host tabs and co-hosts keep their existing page and shell.
  hostOps: (search) => (search.has("tab") && search.get("tab") !== "overview") || search.has("drawer") || search.has("legacy"),
  events: (search) => ["going", "assess"].includes(search.get("tab") ?? "") || search.has("privateEvent"),
  eventGoing: (search) => search.get("tab") !== "going" || search.has("privateEvent"),
  eventAssess: (search) => search.get("tab") !== "assess" || search.has("privateEvent"),
  tasks: (search) => (search.has("tab") && search.get("tab") !== "todo") || search.has("view") || search.has("task"),
  taskCalendar: (search) => search.get("tab") !== "calendar" || search.has("new"),
  taskMemo: (search) => search.get("tab") !== "memo" || search.has("new") || search.has("edit"),
  taskDetail: (search) => !search.get("task") || search.has("edit") || (search.has("tab") && search.get("tab") !== "todo") || search.get("view") === "completed",
  inbox: (search) => search.has("compose"),
  contact: (search) => search.has("capture") || search.has("appointmentId"),
  import: (search) => search.get("method") === "event",
  // taskPlan（NSW4-E part 2）：只管 プラン 页签；目標入力（?new=1，プランを作る ① 本批未换新）仍走旧页面。
  taskPlan: (search) => search.get("tab") !== "plan" || search.has("new"),
  // planGoal（PF-WEB）：只管 ?tab=plan&new=1；&legacy=1（目标上限等新稿没画的）仍旧页面。
  planGoal: (search) => search.get("tab") !== "plan" || search.get("new") !== "1" || search.has("legacy"),
  planFlow: (search) => search.has("legacy"),
  planReview: (search) => search.has("legacy"),
  planEdit: (search) => search.has("legacy"),
  settingsProfileEditor: (search) => !search.has("edit") || !["edit", "error", "discard"].includes(search.get("nsfx") ?? "") || search.has("design"),
  // G1a: the settings-specific shared editor is pending; explicit edit links retain the legacy page and shell.
  profile: (search) => search.has("edit") || search.has("design"),
  // G1c: normal notifications await the daily-cap contract; keep their legacy page and shell together.
  settingsNotifications: (search) => search.get("nsfx") !== "fail",
  settingsPlan: (search) => search.has("design"),
  // NSW4-E part 3：「予定を追加」「メモを追加 / 編集」入口（只在这些参数时接手；无参数的页签仍由 taskCalendar / taskMemo 管）。
  // 人脈から（?contactId=，关联联系人）新抽屉没画，仍走旧页面。
  taskCalendarAdd: (search) => search.get("tab") !== "calendar" || search.get("new") !== "1" || search.has("contactId"),
  taskMemoEdit: (search) => search.get("tab") !== "memo" || !(search.get("new") === "1" || (search.get("edit") === "1" && Boolean(search.get("memo")))),
  settingsTasks: (search) => !["used", "empty", "create"].includes(search.get("nsfx") ?? ""),
  hostMatching: (search) => search.get("tab") !== "matching" || search.has("drawer") || search.has("legacy"),
  hostPeople: (search) => search.get("tab") !== "people" || search.has("drawer") || search.has("legacy"),
  hostReport: (search) => search.get("tab") !== "report" || search.has("drawer") || search.has("legacy"),
  hostCohosts: (search) => search.get("drawer") !== "cohosts" || search.has("legacy") || (search.has("tab") && !["overview", "report"].includes(search.get("tab") ?? "")),
  hostSetup: (search) => search.get("tab") !== "setup" || search.has("drawer") || search.has("legacy"),
  hostCheckin: (search) => search.has("legacy"),
};

/** 页面（page.tsx）用：这个地址的查询参数是否仍要旧页面。 */
export function nsKeepsOld(key: NsPageKey, search: URLSearchParams | Record<string, string | string[] | undefined> | null | undefined): boolean {
  const rule = NS_OLD_WHEN[key];
  if (!rule || !search) return false;
  if (search instanceof URLSearchParams) return rule(search);
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(search)) { if (typeof v === "string") params.set(k, v); else if (Array.isArray(v) && v[0] !== undefined) params.set(k, v[0]); }
  return rule(params);
}

const list = (value: string | undefined) => (value ?? "").split(",").map((entry) => entry.trim()).filter(Boolean);

/** 本机门禁 / 预览：非生产且 ORBIT_REDESIGN_MOCK 含 `ns-<键>`（或 all）时，该页用设计稿示例数据。 */
export function nsDesignFixtureOn(key: NsPageKey, env: Record<string, string | undefined> = process.env): boolean {
  if (env.NODE_ENV === "production") return false;
  const mock = list(env.ORBIT_REDESIGN_MOCK);
  return mock.includes(`ns-${key}`) || mock.includes("all");
}

/** 本机门禁 / 预览开着任何一页的设计稿示例数据时，头像按设计稿规则挑人像（ns-avatar.tsx），与设计稿逐像素一致。生产永远 false。 */
export function nsDesignAvatarsOn(env: Record<string, string | undefined> = process.env): boolean {
  if (env.NODE_ENV === "production") return false;
  return list(env.ORBIT_REDESIGN_MOCK).some((entry) => entry === "all" || entry.startsWith("ns-"));
}

export function nsEnabledPages(env: Record<string, string | undefined> = process.env): NsPageKey[] {
  const raw = list(env.ORBIT_NS);
  const keys = Object.keys(NS_PAGES) as NsPageKey[];
  return keys.filter((key) => (raw.includes("all") || raw.includes(key)) && (NS_LIVE_READY.has(key) || nsDesignFixtureOn(key, env)));
}

export function nsPageFor(pathname: string, enabled: readonly string[], search?: URLSearchParams | null): NsPageKey | null {
  for (const key of enabled) {
    const re = NS_PAGES[key as NsPageKey];
    if (re?.test(pathname) && !nsKeepsOld(key as NsPageKey, search)) return key as NsPageKey;
  }
  return null;
}
