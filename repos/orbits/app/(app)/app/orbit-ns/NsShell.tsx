"use client";

// 新风格外壳（WEB-1TO1-PLAN §2）。电脑：左 84 图标栏 `.side3`（设计稿 network-new-style-proposal 的 side）；
// 手机：顶部壳层 `.mw-shell`（标志 + 検索 / 受信箱 / 头像）+ 底部胶囊 `.mw-tab`（设计稿 network-mobile 的 SHELL / TAB）。
// 行为沿用旧壳：⌘K 面板、受信箱未读点（useInboxDot）。主区由页面自己出（`.main3` / `.mw-v` 里的内容）。
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState, type ReactNode } from "react";

import { useOrbitLanguage } from "../orbit-language-context";
import { CommandPalette, useCommandPaletteShortcut } from "../orbit-2026/shell/CommandPalette";
import { useInboxDot } from "../orbit-2026/shell/Orbit2026Shell";
import { Orbit2026Scope } from "../orbit-2026/ui";
import { initials } from "../orbit-2026/ui/Basics";
import { I, NsRoot, useNsText, type NsText } from "./ns-ui";

type NavKey = "home" | "users" | "sparkle" | "calendar" | "task" | "inbox";
const NAV: readonly [NavKey, NsText, string][] = [
  ["home", { ja: "ホーム", zh: "首页", en: "Home" }, "/app/home"],
  ["users", { ja: "人脈", zh: "人脉", en: "Network" }, "/app/contacts"],
  ["sparkle", { ja: "iOrbit", zh: "iOrbit", en: "iOrbit" }, "/app/agent"],
  ["calendar", { ja: "イベント", zh: "活动", en: "Events" }, "/app/events"],
  ["task", { ja: "Task", zh: "Task", en: "Task" }, "/app/tasks"],
  ["inbox", { ja: "受信箱", zh: "收件箱", en: "Inbox" }, "/app/inbox"],
];

/**
 * mobileOverlay：手机画框里压在胶囊之上的底部面板等（设计稿画在 .mw-tab 之后）。
 * mobileBare：手机整页（受信箱 · 対話 等二级整页）——不画顶部壳层与底部胶囊，mobileOverlay 放底部固定操作条 .mw-actbar。
 * mobileTop=false：手机二级列表整页（iOrbit · 会話一覧）——不画顶部壳层，底部胶囊照画。
 * rootClass：页面扩展样式的作用域类（如 ns-x-mwi），加在 .ns-root 上。
 */
export function NsShell({ active, main, mobile, mainStyle, mobileOverlay, mobileBare = false, mobileTop = true, rootClass }: { active: NavKey; main: ReactNode; mobile: ReactNode; mainStyle?: React.CSSProperties; mobileOverlay?: ReactNode; mobileBare?: boolean; mobileTop?: boolean; rootClass?: string }) {
  const { language } = useOrbitLanguage();
  const pathname = usePathname() ?? "";
  const t = useNsText();
  const dot = useInboxDot(language, pathname);
  const [palette, setPalette] = useState(false);
  useCommandPaletteShortcut(() => setPalette(true));
  const me = useSession().data?.user?.name ?? "";

  const side = (
    <aside className="side3">
      <div className="lg">O</div>
      <a className="ns-sch" title={`${t({ ja: "検索", zh: "搜索", en: "Search" })}（⌘K）`} role="button" tabIndex={0} onClick={() => setPalette(true)}><I n="search" />{t({ ja: "検索", zh: "搜索", en: "Search" })}</a>
      {NAV.map(([icon, label, href]) => (
        <Link key={icon} href={href} className={active === icon ? "on" : ""} aria-current={active === icon ? "page" : undefined}><I n={icon} />{t(label)}</Link>
      ))}
      <span className="sp" />
      <Link href="/app/events/center"><I n="brief" />{t({ ja: "主催", zh: "主办", en: "Host" })}</Link>
      <Link href="/app/settings"><I n="settings" />{t({ ja: "設定", zh: "设置", en: "Settings" })}</Link>
    </aside>
  );
  const shellTop = (
    <div className="mw-shell">
      <span className="lg">O</span>
      <span className="sp" />
      <a className="ib3" role="button" tabIndex={0} aria-label={t({ ja: "検索", zh: "搜索", en: "Search" })} onClick={() => setPalette(true)}><I n="search" /></a>
      <Link className={`ib3${active === "inbox" ? " on" : ""}`} href="/app/inbox" aria-current={active === "inbox" ? "page" : undefined} aria-label={t({ ja: "受信箱", zh: "收件箱", en: "Inbox" })}><I n="inbox" />{dot ? <span className="dot" /> : null}</Link>
      <Link className="avM xs self" href="/app/profile">{initials(me) || "·"}</Link>
    </div>
  );
  const tab = (
    <nav className="mw-tab">
      {NAV.slice(0, 5).map(([icon, label, href]) => (
        <Link key={icon} href={href} className={active === icon ? "on" : ""} aria-current={active === icon ? "page" : undefined}><I n={icon} />{t(label)}</Link>
      ))}
    </nav>
  );
  return (
    <>
      <NsRoot
        desktop={<>{side}<section className="main3" style={{ position: "relative", ...mainStyle }}>{main}</section></>}
        mobile={mobileBare ? <><div className="mw-v">{mobile}</div>{mobileOverlay}</> : <><div className="mw-v">{mobileTop ? shellTop : null}{mobile}</div>{tab}{mobileOverlay}</>}
        rootClass={rootClass}
      />
      <Orbit2026Scope language={language}><CommandPalette open={palette} onClose={() => setPalette(false)} /></Orbit2026Scope>
    </>
  );
}
