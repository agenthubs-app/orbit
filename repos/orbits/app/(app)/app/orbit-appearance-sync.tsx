"use client";

// 新设备首次登录：cookie `orbit-appearance` 还没有时，app layout 在服务端读一次账户外观，
// 由这里把 <html data-accent / data-bg> 和 cookie 补上（只这一次；之后首屏由根 layout 直接渲染）。
import { useEffect } from "react";

import type { AccountAppearance } from "../../../features/account-appearance/contract";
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
