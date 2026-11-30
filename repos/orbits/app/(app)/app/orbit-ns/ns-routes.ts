// 新风格开关（WEB-1TO1-PLAN §3）：服务端环境变量 ORBIT_NS = 逗号分隔的页面键（network …）或 all；默认全关。
// 开着的页面由新外壳 NsShell + 新页面渲染，旧壳 Orbit2026Shell 让开（见 Orbit2026Shell 的 nsPages）。
export const NS_PAGES = {
  network: /^\/app\/contacts\/?$/u,
  home: /^\/app\/home\/?$/u,
} as const;
export type NsPageKey = keyof typeof NS_PAGES;

/** 已接好真实数据的页面。没接好的页面只在本机演示数据下（非生产 + ORBIT_REDESIGN_MOCK 含 ns-<键>）开新风格，绝不给真实用户看演示数据。 */
const NS_LIVE_READY: ReadonlySet<NsPageKey> = new Set(["network", "home"]);

const list = (value: string | undefined) => (value ?? "").split(",").map((entry) => entry.trim()).filter(Boolean);

/** 本机门禁 / 预览：非生产且 ORBIT_REDESIGN_MOCK 含 `ns-<键>`（或 all）时，该页用设计稿示例数据。 */
export function nsDesignFixtureOn(key: NsPageKey, env: Record<string, string | undefined> = process.env): boolean {
  if (env.NODE_ENV === "production") return false;
  const mock = list(env.ORBIT_REDESIGN_MOCK);
  return mock.includes(`ns-${key}`) || mock.includes("all");
}

export function nsEnabledPages(env: Record<string, string | undefined> = process.env): NsPageKey[] {
  const raw = list(env.ORBIT_NS);
  const keys = Object.keys(NS_PAGES) as NsPageKey[];
  return keys.filter((key) => (raw.includes("all") || raw.includes(key)) && (NS_LIVE_READY.has(key) || nsDesignFixtureOn(key, env)));
}

export function nsPageFor(pathname: string, enabled: readonly string[]): NsPageKey | null {
  for (const key of enabled) {
    const re = NS_PAGES[key as NsPageKey];
    if (re?.test(pathname)) return key as NsPageKey;
  }
  return null;
}
