// cookie `orbit-appearance`：账户外观在本机的副本，让服务端在首屏就把
// data-accent / data-bg 写到 <html> 上（不闪）。纯函数，无 Node / React 依赖，客户端可用。
//
// 格式：`<accent>.<background>`，如 `teal.neutral`、`indigo.accent`（标准外观也写，
// 表示「已同步过」，app layout 就不会再去读账户记录）。
//
// <html> 属性：
//   data-accent="<accent>"   plum 以外都写（默认 indigo 也写，没有 cookie 时按默认）；plum = 不写，用 kit 初始 --brand
//                            （kit 只有 html[data-accent=indigo|teal|coral|graphite] 的规则）。新风格画框（NsRoot）不再自己写主色。
//   data-bg="neutral"        只在 background = neutral 时出现。

import {
  DEFAULT_ACCOUNT_APPEARANCE,
  DEFAULT_ACCOUNT_BACKGROUND,
  isAccountAccent,
  isAccountBackground,
  type AccountAppearance,
} from "./contract";

export const ACCOUNT_APPEARANCE_COOKIE = "orbit-appearance";
export const ACCOUNT_APPEARANCE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function parseAccountAppearanceCookie(value: string | null | undefined): AccountAppearance | null {
  if (typeof value !== "string") return null;
  const parts = value.trim().split(".");
  if (parts.length !== 2) return null;
  const [accent, background] = parts;
  if (!isAccountAccent(accent) || !isAccountBackground(background)) return null;
  return { accent, background };
}

export function serializeAccountAppearanceCookie(appearance: AccountAppearance): string {
  return `${appearance.accent}.${appearance.background}`;
}

/** document.cookie 用的整串（1 年、path=/、SameSite=Lax；https 时加 Secure）。 */
export function accountAppearanceCookieString(appearance: AccountAppearance, secure = false): string {
  return `${ACCOUNT_APPEARANCE_COOKIE}=${serializeAccountAppearanceCookie(appearance)}; Path=/; Max-Age=${ACCOUNT_APPEARANCE_COOKIE_MAX_AGE}; SameSite=Lax${secure ? "; Secure" : ""}`;
}

export interface AccountAppearanceHtmlAttributes {
  "data-accent"?: string;
  "data-bg"?: string;
}

/** <html> 上要渲染的属性：没有 / 无效 cookie 按默认外观（indigo）；plum 与「跟随主色」背景不写属性。 */
export function accountAppearanceHtmlAttributes(input: AccountAppearance | null): AccountAppearanceHtmlAttributes {
  const appearance = input ?? DEFAULT_ACCOUNT_APPEARANCE;
  const attributes: AccountAppearanceHtmlAttributes = {};
  if (appearance.accent !== "plum") attributes["data-accent"] = appearance.accent;
  if (appearance.background !== DEFAULT_ACCOUNT_BACKGROUND) attributes["data-bg"] = appearance.background;
  return attributes;
}

interface AttributeTarget {
  getAttribute(name: string): string | null;
  removeAttribute(name: string): void;
  setAttribute(name: string, value: string): void;
}

/** 客户端切换后立刻生效：把外观写到 document.documentElement。 */
export function applyAccountAppearanceToElement(element: AttributeTarget, appearance: AccountAppearance): void {
  const attributes = accountAppearanceHtmlAttributes(appearance);
  for (const name of ["data-accent", "data-bg"] as const) {
    const value = attributes[name];
    if (value) element.setAttribute(name, value);
    else element.removeAttribute(name);
  }
}

/** 从 <html> 读回当前外观（UI 初始选中值用）；没有 data-accent = plum（根 layout 对其余主色都会写）。 */
export function readAccountAppearanceFromElement(element: Pick<AttributeTarget, "getAttribute">): AccountAppearance {
  const raw = element.getAttribute("data-accent");
  const accent = raw === null ? "plum" : raw;
  const background = element.getAttribute("data-bg");
  return {
    accent: isAccountAccent(accent) ? accent : DEFAULT_ACCOUNT_APPEARANCE.accent,
    background: isAccountBackground(background) ? background : DEFAULT_ACCOUNT_APPEARANCE.background,
  };
}
