import { Stack } from "expo-router";
import { appGroupScreenOptions } from "../../src/components/shell-navigation";
import { useNsTheme } from "../../src/ns/theme";

// 主屏所在的这一段单独兜底：某个屏幕渲染失败时只重置它，
// 抽屉、历史面板和导航栈都不受影响。
export { NsRouteErrorBoundary as ErrorBoundary } from "../../src/ns/pages/global-states/NsRouteErrorBoundary";

export default function AppLayout() {
  // 12-05 纸白：栈底色 = 新风格页面底色（页面切换 / iOrbit 全屏层推上来时会露出来）。
  const { c } = useNsTheme();
  // 人脈 / イベント (this stack's bottom page) switch at once; iOrbit pushed from /contacts or /events lands in this
  // stack: the same full-screen layer as from the root stack.
  return <Stack screenOptions={({ route }) => ({ headerShown: false, contentStyle: { backgroundColor: c.pg }, ...appGroupScreenOptions(route) })} />;
}
