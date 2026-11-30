"use client";

// 新设备首次登录：cookie `orbit-appearance` 还没有时，app layout 在服务端读一次账户外观，
// 由这里把 <html data-accent / data-bg> 和 cookie 补上（只这一次；之后首屏由根 layout 直接渲染）。
import { useEffect } from "react";

import type { AccountAppearance } from "../../../features/account-appearance/contract";
import { accountAppearancePreferenceSchema } from "../../../shared/api-schema/account-appearance-preference";
import {
  accountAppearanceCookieString,
  applyAccountAppearanceToElement,
} from "../../../features/account-appearance/cookie";

export function OrbitAppearanceSync({ appearance }: { appearance: AccountAppearance }) {
  useEffect(() => {
    applyAccountAppearanceToElement(document.documentElement, appearance);
    document.cookie = accountAppearanceCookieString(appearance, window.location.protocol === "https:");
  }, [appearance]);
  return null;
}

/**
 * 设置页打开时读一次账户外观（GET 在 cookie 与账户记录不一致时由服务端刷新 cookie），并把 <html> 属性对齐——
 * 同一台设备换账号、或在别的设备改过主色时，这里纠正过来。读失败就保持现状。
 */
export function useAccountAppearanceRefresh(enabled = true): void {
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void fetch("/api/account/appearance-preference", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const body = (await response.json().catch(() => null)) as { data?: unknown } | null;
        const parsed = accountAppearancePreferenceSchema.safeParse(body?.data);
        if (parsed.success) applyAccountAppearanceToElement(document.documentElement, { accent: parsed.data.accent, background: parsed.data.background });
      })
      .catch(() => { /* keep what is shown */ });
    return () => controller.abort();
  }, [enabled]);
}
