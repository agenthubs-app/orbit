import { useOrbitTheme } from "../design/theme";
import { nsFont, nsPalettes, type NsPalette } from "./tokens";

/** NS 页面的主题：跟随系统浅 / 深（与旧组件同一个开关）。 */
export function useNsTheme(): { c: NsPalette; dark: boolean } {
  const { scheme } = useOrbitTheme();
  return { c: nsPalettes[scheme], dark: scheme === "dark" };
}

/** 有字号的样式自动配上 Inter 的对应字重（600 → SemiBold，其余 → Regular）；fontWeight 保留给 UiText 选中日文字面。 */
function withNsFont<S>(styles: S): S {
  return Object.fromEntries(Object.entries(styles as Record<string, Record<string, unknown>>).map(([key, value]) => [key,
    value && typeof value === "object" && "fontSize" in value && !("fontFamily" in value)
      ? { ...value, fontFamily: String(value.fontWeight ?? "400") === "600" ? nsFont.semibold : nsFont.regular }
      : value])) as S;
}

/** 每套色板只建一次样式表（同 createThemedStyles 的做法）。 */
export function createNsStyles<S>(build: (c: NsPalette, dark: boolean) => S) {
  const variants = { light: withNsFont(build(nsPalettes.light, false)), dark: withNsFont(build(nsPalettes.dark, true)) };
  return function useNsStyles() {
    const { scheme } = useOrbitTheme();
    return { s: variants[scheme], c: nsPalettes[scheme], dark: scheme === "dark" };
  };
}
