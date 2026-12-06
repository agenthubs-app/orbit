import { iorbitFs as ja } from "../../../i18n/ja/iorbitFs";
import { iorbitFs as zh } from "../../../i18n/zh/iorbitFs";
import { iorbitFs as en } from "../../../i18n/en/iorbitFs";

export type IorbitFsCopy = { readonly [K in keyof typeof ja]: string };
export const iorbitFsCopy: Record<"ja" | "zh" | "en", IorbitFsCopy> = { ja, zh, en };

/** 「{n}」「{name}」替换。 */
export const fsFill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/gu, (m, k: string) => (k in vars ? String(vars[k]) : m));
