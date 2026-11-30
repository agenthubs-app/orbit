import { join } from "node:path";
import type { Plugin } from "esbuild";

// R04: the component library (src/components/ui) uses native-only motion,
// gesture, haptics and blur modules. Browser harnesses that render a screen
// using the library swap them for the small web stand-ins in tests/helpers/stubs.
// NS（2026-11-30）：新风格页面内置字体（expo-font + assets/fonts/*.ttf）——测试里字体直接就绪、.ttf 换成占位。
export const NATIVE_UI_MODULES = ["react-native-reanimated", "react-native-gesture-handler", "expo-haptics", "expo-blur", "expo-font"] as const;

export const nativeUiStubs: Plugin = {
  name: "native-ui-stubs",
  setup(plugin) {
    for (const name of NATIVE_UI_MODULES) {
      plugin.onResolve({ filter: new RegExp(`^${name}$`) }, () => ({ path: join(process.cwd(), "tests/helpers/stubs", `${name}.js`) }));
    }
    plugin.onResolve({ filter: /\.ttf$/ }, () => ({ path: "ttf", namespace: "native-ui-ttf" }));
    plugin.onLoad({ filter: /.*/, namespace: "native-ui-ttf" }, () => ({ contents: "module.exports = 1;", loader: "js" }));
  },
};
