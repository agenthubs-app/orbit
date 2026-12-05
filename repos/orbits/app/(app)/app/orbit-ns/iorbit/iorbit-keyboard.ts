"use client";

// 手机 iOrbit 全屏层的输入条与软键盘（12-05 用户：照 Claude / ChatGPT App）：
// - 键盘弹出：输入条贴在键盘正上方 8px。iOS Safari 与 Android Chrome（默认 resizes-visual）弹键盘时布局视口不变，
//   只有 visualViewport 变小，所以键盘高 = innerHeight − (visualViewport.offsetTop + visualViewport.height)，写成 --iof-kb；
//   frame.css：bottom = max(24 + 安全区, --iof-kb + 8)。
// - 输入条长高 / 上移：量输入条顶到布局视口底的距离，超出基准（44 高 + 底 24）的部分写成 --iof-extra，
//   消息区底部留白 = 96 + --iof-extra，最后一条不被挡。
// - 首屏（问候 + 建议）：内容块顶端不动 → 键盘弹出时把页面滚回顶（浏览器为露出焦点可能会滚动页面）；
//   对话中：原本在底部的，键盘弹出 / 输入条长高后仍滚到底。
import { useEffect, type RefObject } from "react";

const BASE = 44 + 24;

export function useIofKeyboard(dock: RefObject<HTMLElement | null>, home: boolean): void {
  useEffect(() => {
    const el = dock.current;
    const root = el?.closest<HTMLElement>(".ns-root");
    if (!el || !root || typeof window === "undefined") return;
    let kb = 0, extra = 0, frame = 0;
    const atBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
    const apply = () => {
      frame = 0;
      const vv = window.visualViewport;
      const nextKb = vv ? Math.max(0, Math.round(window.innerHeight - (vv.offsetTop + vv.height))) : 0;
      const wasBottom = atBottom();
      if (nextKb !== kb) { kb = nextKb; root.style.setProperty("--iof-kb", `${kb}px`); }
      const top = el.getBoundingClientRect().top;
      const nextExtra = Math.max(0, Math.round(window.innerHeight - top - BASE));
      if (nextExtra !== extra) { extra = nextExtra; root.style.setProperty("--iof-extra", `${extra}px`); }
      if (home) { if (kb > 0 && window.scrollY !== 0) window.scrollTo({ top: 0 }); }
      else if (wasBottom) window.scrollTo({ top: document.documentElement.scrollHeight });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(apply); };
    const vv = window.visualViewport;
    vv?.addEventListener("resize", schedule);
    vv?.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    ro?.observe(el);
    schedule();
    return () => {
      vv?.removeEventListener("resize", schedule);
      vv?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      ro?.disconnect();
      if (frame) cancelAnimationFrame(frame);
      root.style.removeProperty("--iof-kb");
      root.style.removeProperty("--iof-extra");
    };
  }, [dock, home]);
}
