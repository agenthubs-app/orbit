// 内置字体（Inter 4.001 + Noto Sans JP / SC 2.004，400 / 600；来源与许可见 assets/fonts/*/README.md）。
// 原生包：expo-font 运行时加载（打正式包前改成 config plugin 内嵌，见 sprints/NS-app/README.md §4-1）。
// 网页与测试打包走同名的 fonts.ts（不加载、直接就绪），避免几十个 esbuild 测试为 .ttf 与 expo-font 打桩。
import { useFonts } from "expo-font";

const ASSETS = {
  "Inter-Regular": require("../../assets/fonts/inter/Inter-Regular.ttf"),
  "Inter-SemiBold": require("../../assets/fonts/inter/Inter-SemiBold.ttf"),
  "NotoSansJP-Regular": require("../../assets/fonts/noto/NotoSansJP-Regular.ttf"),
  "NotoSansJP-SemiBold": require("../../assets/fonts/noto/NotoSansJP-SemiBold.ttf"),
  "NotoSansSC-Regular": require("../../assets/fonts/noto/NotoSansSC-Regular.ttf"),
  "NotoSansSC-SemiBold": require("../../assets/fonts/noto/NotoSansSC-SemiBold.ttf"),
} as const;

/** 内置字体是否已加载。NS 的每个顶层容器（页面骨架、底部面板）没加载完不画，
 *  否则 iOS 先用系统字排版、加载完也不会重排（面板曾因此整块是系统字）。 */
export function useNsFontsReady(): boolean {
  const [ready] = useFonts(ASSETS);
  return ready;
}
