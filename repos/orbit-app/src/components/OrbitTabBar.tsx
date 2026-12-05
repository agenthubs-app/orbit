import { useGlobalSearchParams, usePathname } from "expo-router";
import { NsTabBar } from "../ns/NsTabBar";
import { mainTabForPath, type MainTab } from "../view-models/app-navigation";
import { useCoveredTab } from "./tab-bar-cover";


export function OrbitTabBar({ active }: { active: MainTab }) {
  // NS（2026-11-30）：底部胶囊换成新风格 .mw-tab（src/ns/NsTabBar：离底见 nsTabBarBottom()（有 Home 指示条时 = 安全区 − 13）、白底细线阴影、选中主色浅底）。
  // 页签、文案、跳转与键盘时隐藏都不变；D07 的覆盖逻辑（ShellTabBar / TabPageBar）照旧用这个组件。
  return <NsTabBar active={active} />;
}

// D07: like iOS hidesBottomBarWhenPushed, the bar belongs to the tab page. The root
// layout draws it while a tab page is on top; while a secondary page covers a tab page
// (pushing in, shown, popping out) that tab page draws its own copy (TabPageBar), so the
// native transition moves and covers the bar together with the page. The page hands
// the bar back to the root only when it is on top again and its transition has ended.
/** The one tab bar: mounted once by the root layout, shown only on the four tab pages. */
export function ShellTabBar() {
  const active = mainTabForPath(usePathname());
  const covered = useCoveredTab();
  const params = useGlobalSearchParams<{ seg?: string | string[]; new?: string | string[] }>();
  // C5 画板 37「プランを作る」（/task?seg=plan&new=1）是整页流程，同 /plans/flow 不带 Tab 栏。
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  if (active === "task" && first(params.seg) === "plan" && first(params.new) === "1") return null;
  return active && covered !== active ? <OrbitTabBar active={active} /> : null;
}
