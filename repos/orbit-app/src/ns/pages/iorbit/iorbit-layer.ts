// iOrbit 全屏临时界面的打开 / 层内切换 / 关闭（12-05 晚定稿，inbox-iorbit-mobile.html 画板 19；同 Web iorbit-open.ts）。
// - 底栏「iOrbit」= 打开按钮：在根栈上推一层（(app) 组 + ai，参数 layer=open → 从下推上 300ms，见 shell-navigation rootStackScreenOptions）。
//   推在根栈上（不进 (app) 栈）是为了层内「新会话 ↔ 会话」可以原地替换（layer=swap，不动画），× / 系统返回只需 back 一次，
//   回到打开前那一页、同一滚动位置（那一页一直在栈里没被卸载）。
// - 每次打开 = 新会话；例外：上次的回答还在生成、或输入框里有未发送的文字 → 回到那个会话（带回未发送的文字）。
// - 系统「减少动态效果」开着时：打开也用 swap（不动画）。
import * as ExpoRouter from "expo-router";
import { useEffect } from "react";
import { AccessibilityInfo } from "react-native";

import { peekIOrbitResume } from "./iorbit-resume";

export { iorbitResumeForTest, rememberIOrbitResume, takeIOrbitResumeDraft } from "./iorbit-resume";

let reduceMotion = false;
try {
  void AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { reduceMotion = v; }).catch(() => undefined);
  AccessibilityInfo.addEventListener?.("reduceMotionChanged", (v: boolean) => { reduceMotion = v; });
} catch { /* 测试环境没有 AccessibilityInfo：按不减少动态 */ }

type Dispatcher = { dispatch: (action: { type: string; payload: { name: string; params?: object } }) => void; isReady?: () => boolean } | null | undefined;
type Router = { push: (href: never) => void; replace: (href: never) => void; back: () => void; canGoBack: () => boolean };

/** 根栈上的「(app) 组 + ai」路由（与 expo-router 从 /home 推 /ai 时生成的同形）。 */
const layerRoute = (layer: "open" | "swap") => ({ name: "(app)", params: { screen: "ai", params: { layer } } });

function useContainer(): Dispatcher {
  // 测试里的 expo-router 替身可能没有这个 hook：退回 router.push。
  const hook = (ExpoRouter as { useNavigationContainerRef?: () => Dispatcher }).useNavigationContainerRef;
  return hook ? hook() : null;
}

/** 底栏「iOrbit」：打开全屏层。 */
export function useOpenIOrbitLayer(): () => void {
  const router = ExpoRouter.useRouter() as unknown as Router;
  const container = useContainer();
  return () => {
    const layer = reduceMotion ? "swap" : "open";
    const r = peekIOrbitResume();
    if (r?.kind === "session") { router.push({ pathname: "/ai/[id]", params: { id: r.id, source: "session", layer } } as never); return; }
    if (container && (container.isReady?.() ?? true)) { container.dispatch({ type: "PUSH", payload: layerRoute(layer) }); return; }
    router.push({ pathname: "/ai", params: { layer } } as never);
  };
}

/** 层内切换（新会话 ↔ 会话 ↔ 历史里的另一条）：原地替换、不动画。 */
export function useIOrbitLayerSwap(): { toConversation: (params: Record<string, string>, canReplace: boolean) => void; toNewChat: () => void } {
  const router = ExpoRouter.useRouter() as unknown as Router;
  const container = useContainer();
  return {
    toConversation: (params, canReplace) => {
      const href = { pathname: "/ai/[id]", params: { ...params, layer: "swap" } } as never;
      // 层在 (app) 栈里（从别的入口推进来、下面还有页）时不能替换（会把下面那页一起换掉）：退回推入。
      if (!canReplace) { router.push(href); return; }
      if (container && (container.isReady?.() ?? true)) container.dispatch({ type: "REPLACE", payload: { name: "ai/[id]", params: { ...params, layer: "swap" } } });
      else router.replace(href);
    },
    toNewChat: () => {
      if (container && (container.isReady?.() ?? true)) container.dispatch({ type: "REPLACE", payload: layerRoute("swap") });
      else router.replace({ pathname: "/ai", params: { layer: "swap" } } as never);
    },
  };
}

/** × / 下滑顶栏：回到打开前那一页（同一滚动位置）。 */
export function closeIOrbitLayer(router: Router): void {
  if (router.canGoBack()) router.back();
  else router.replace("/home" as never);
}

type Nav = { setOptions?: (o: object) => void; getParent?: () => Nav | undefined; getState?: () => { routes?: readonly unknown[] } | undefined };

/** 测试里的 expo-router 替身可能没有 useNavigation：当作没有导航（不设动画、按「单独一层」）。 */
function useNav(): Nav {
  const hook = (ExpoRouter as { useNavigation?: () => Nav }).useNavigation;
  return hook ? hook() : {};
}

/** 原地换进来的一层（layer=swap）：出现时不动画，关掉时照样往下滑走。
 *  新会话页在根栈的「(app) 组」里：动画属于根栈上那条路由 → 设在父导航上。 */
export function useIOrbitLayerExitAnimation(layer: string | string[] | undefined, inGroup = false): void {
  const navigation = useNav();
  const value = Array.isArray(layer) ? layer[0] : layer;
  useEffect(() => {
    if (value !== "swap" || reduceMotion) return;
    const target = inGroup ? navigation.getParent?.() : navigation;
    target?.setOptions?.({ animation: "slide_from_bottom", animationDuration: 300 });
  }, [navigation, value, inGroup]);
}

/** 新会话页所在的 (app) 栈只有它自己（= 从底栏推在根栈上的那一层）：层内切换可以原地替换。 */
export function useIOrbitLayerIsAlone(): boolean {
  const navigation = useNav();
  return (navigation.getState?.()?.routes?.length ?? 0) === 1;
}
