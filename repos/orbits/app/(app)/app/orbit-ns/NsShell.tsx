"use client";

// 新风格外壳（WEB-1TO1-PLAN §2）。电脑：左 84 图标栏 `.side3`（设计稿 network-new-style-proposal 的 side）；
// 手机：顶部壳层 `.mw-shell`（标志 + 検索 / 受信箱 / 头像）+ 底部胶囊 `.mw-tab`（设计稿 network-mobile 的 SHELL / TAB）。
// 行为沿用旧壳：⌘K 面板、受信箱未读点（useInboxDot）。主区由页面自己出（`.main3` / `.mw-v` 里的内容）。
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { useOrbitLanguage } from "../orbit-language-context";
import { CommandPalette, useCommandPaletteShortcut } from "../orbit-2026/shell/CommandPalette";
import { useInboxDot } from "../orbit-2026/shell/Orbit2026Shell";
import { Orbit2026Scope } from "../orbit-2026/ui";
import { initials } from "../orbit-2026/ui/Basics";
import { NS_LOGO_GLYPH } from "./kit/avatars.generated";
import { Av } from "./ns-avatar";
import { I, NsRoot, useNsText, type NsText } from "./ns-ui";
import { useNsCommandPalette } from "./global/NsCommandPalette";
import { useNsMatchFieldsFixture } from "./global/matchfields-fixture";
import { useNsGlobalFrames } from "./global/ns-global-frames";
import { NsGlobalStateHost } from "./global/NsGlobalStateHost";
import { useNsMeMenu } from "./global/NsMeMenu";
import { nsUsesNewPalette, useNsPages } from "./ns-pages-context";
import { useNsLayers, type NsLayers } from "./overlays/ns-overlay";
import { markNsIOrbitOpen, nsIOrbitOpenHref, useNsIOrbitNav } from "./iorbit/iorbit-open";

type NavKey = "home" | "users" | "sparkle" | "calendar" | "task" | "inbox";
/** settings：設定 下的页面（更新の提案 等）——电脑左栏「設定」高亮，手机胶囊不高亮。 */
/** host：主催 下的页面（主催 一级页 / 作成 / 主催者ページ）——电脑左栏「主催」高亮，手机胶囊「イベント」高亮（主催归イベント页签）。 */
type ActiveKey = NavKey | "settings" | "host";
const NAV: readonly [NavKey, NsText, string][] = [
  ["home", { ja: "ホーム", zh: "首页", en: "Home" }, "/app/home"],
  ["users", { ja: "人脈", zh: "人脉", en: "Network" }, "/app/contacts"],
  ["sparkle", { ja: "iOrbit", zh: "iOrbit", en: "iOrbit" }, "/app/agent"],
  ["calendar", { ja: "イベント", zh: "活动", en: "Events" }, "/app/events"],
  ["task", { ja: "タスク", zh: "任务", en: "Task" }, "/app/tasks"],
  ["inbox", { ja: "受信箱", zh: "收件箱", en: "Inbox" }, "/app/inbox"],
];

/**
 * mobileOverlay：手机画框里压在胶囊之上的底部面板等（设计稿画在 .mw-tab 之后）。
 * mobileBare：手机整页（受信箱 · 対話 等二级整页）——不画顶部壳层与底部胶囊，mobileOverlay 放底部固定操作条 .mw-actbar。
 * mobileTop=false：手机二级列表整页（iOrbit · 会話一覧）——不画顶部壳层，底部胶囊照画。
 * rootClass：页面扩展样式的作用域类（如 ns-x-mwi），加在 .ns-root 上。
 * desktopTop：电脑画框里排在左栏之前的整行（设计稿 auth 稿的邮箱未验证提醒条 .au-vn）；frameClass：电脑 .m3 上的画框类（透传 NsRoot）。不传时 DOM 不变。
 * layers：页面自己的浮层（人物ページ 的 編集 / 共有 / 解除 / 削除）；上层 NsNetworkActions 提供的浮层（連絡 / 招待コード / 交流を記録）自动叠加。
 *   有手机整页（mobilePage）时：手机画框只画那一页（不画壳层与胶囊），底部操作条放在画框里；离开整页时滚回原来的位置。
 */
export function NsShell({ active, noActiveNav = false, main, mobile, mainStyle, mobileOverlay, mobileBare = false, mobileTop = true, mobileClass, mobileStyle, rootClass, layers, desktopTop, frameClass }: { active: ActiveKey; /** 手机整页 .mw-v 上追加的类 / 行内样式（iOrbit 全屏 = iof）。 */ mobileClass?: string; mobileStyle?: React.CSSProperties; /** Unknown app routes can leave every navigation destination unselected. */ noActiveNav?: boolean; main: ReactNode; mobile: ReactNode; mainStyle?: React.CSSProperties; mobileOverlay?: ReactNode; mobileBare?: boolean; mobileTop?: boolean; rootClass?: string; layers?: NsLayers; desktopTop?: ReactNode; frameClass?: string }) {
  useNsGlobalFrames();
  const [palette, setPalette] = useState(false);
  const [searchPressed, setSearchPressed] = useState(false);
  const searchOn = palette || searchPressed;
  const navActive = searchOn || noActiveNav ? null : active;
  const searchTrigger = {
    "aria-expanded": palette,
    "aria-haspopup": "dialog" as const,
    "aria-pressed": palette,
    onClick: () => { setSearchPressed(false); setPalette(true); },
    onPointerDown: () => setSearchPressed(true),
    onPointerUp: () => setSearchPressed(false),
    onPointerLeave: () => setSearchPressed(false),
    onPointerCancel: () => setSearchPressed(false),
    onBlur: () => setSearchPressed(false),
    onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setPalette(true); }
    },
  };
  // ⌘K：search 键开着才用新面板（G2a）；没开时与生产一致，仍是旧 CommandPalette。
  const newPalette = nsUsesNewPalette(useNsPages());
  const global = useNsCommandPalette(newPalette && palette, () => setPalette(false), newPalette);
  const meMenu = useNsMeMenu(newPalette);
  const matchFixture = useNsMatchFieldsFixture(newPalette);
  const shared = useNsLayers();
  const page = global.mobilePage ?? meMenu.mobilePage ?? layers?.mobilePage ?? shared?.mobilePage ?? null;
  const scrollBack = useRef<number | null>(null);
  const hasPage = Boolean(page);
  useEffect(() => {
    if (hasPage) { scrollBack.current = window.scrollY; window.scrollTo(0, 0); return; }
    if (scrollBack.current !== null) { const y = scrollBack.current; scrollBack.current = null; window.scrollTo(0, y); }
  }, [hasPage]);
  const { language } = useOrbitLanguage();
  const router = useNsIOrbitNav();
  const pathname = usePathname() ?? "";
  const t = useNsText();
  const dot = useInboxDot(language, pathname);
  useCommandPaletteShortcut(() => setPalette(true));
  const user = useSession().data?.user;
  const me = user?.name ?? "";

  const side = (
    <aside className="side3">
      <div className="lg g" dangerouslySetInnerHTML={{ __html: NS_LOGO_GLYPH }} />
      <a className={`ns-sch${searchOn ? " on" : ""}`} title={`${t({ ja: "検索", zh: "搜索", en: "Search" })}（⌘K）`} role="button" tabIndex={0} {...searchTrigger}><I n="search" />{t({ ja: "検索", zh: "搜索", en: "Search" })}</a>
      {NAV.map(([icon, label, href]) => (
        <Link key={icon} href={href} className={navActive === icon ? "on" : ""} aria-current={navActive === icon ? "page" : undefined}><I n={icon} />{t(label)}</Link>
      ))}
      <span className="sp" />
      <Link href="/app/events/center" className={navActive === "host" ? "on" : ""} aria-current={navActive === "host" ? "page" : undefined}><I n="brief" />{t({ ja: "主催", zh: "主办", en: "Host" })}</Link>
      <a role="button" tabIndex={0} data-ns-me-trigger aria-label={`${meMenu.me.name} · ${meMenu.title}`} title={meMenu.me.name} aria-haspopup="menu" aria-expanded={meMenu.open}
        onClick={event => meMenu.show(event.currentTarget)} onKeyDown={event => { if (["Enter", " ", "ArrowDown", "ArrowUp"].includes(event.key)) { event.preventDefault(); meMenu.show(event.currentTarget, event.key === "ArrowUp"); } }}>
        <Av cls="avM xs self" t={initials(meMenu.me.name) || "·"} seed={meMenu.me.seed} /><span>{meMenu.me.name}</span>
      </a>
      <Link href="/app/settings" className={navActive === "settings" ? "on" : ""} aria-current={navActive === "settings" ? "page" : undefined}><I n="settings" />{t({ ja: "設定", zh: "设置", en: "Settings" })}</Link>
    </aside>
  );
  const shellTop = (
    <div className="mw-shell">
      <span className="lg g" dangerouslySetInnerHTML={{ __html: NS_LOGO_GLYPH }} />
      <span className="sp" />
      <a className={`ib3${searchOn ? " on" : ""}`} role="button" tabIndex={0} aria-label={t({ ja: "検索", zh: "搜索", en: "Search" })} {...searchTrigger}><I n="search" /></a>
      <Link className={`ib3${navActive === "inbox" ? " on" : ""}`} href="/app/inbox" aria-current={navActive === "inbox" ? "page" : undefined} aria-label={t({ ja: "受信箱", zh: "收件箱", en: "Inbox" })}><I n="inbox" />{dot ? <span className="dot" /> : null}</Link>
      <span role="button" tabIndex={0} data-ns-me-trigger aria-label={meMenu.title} aria-haspopup="dialog" aria-expanded={meMenu.open} onClick={event => meMenu.show(event.currentTarget)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); meMenu.show(event.currentTarget); } }}><Av cls="avM xs self" t={initials(me) || "·"} seed={user?.id ? `user:${user.id}` : null} /></span>
    </div>
  );
  const tab = (
    <nav className="mw-tab">
      {NAV.slice(0, 5).map(([icon, label, href]) => icon === "sparkle"
        // 12-05 晚：手机底栏「iOrbit」= 打开全屏临时界面的按钮，永不高亮（inbox-iorbit-mobile.html 画板 19）。
        ? <Link key={icon} href={href} onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return; event.preventDefault(); markNsIOrbitOpen(`${window.location.pathname}${window.location.search}`); router.push(nsIOrbitOpenHref()); }}><I n={icon} />{t(label)}</Link>
        : <Link key={icon} href={href} className={navActive === icon || (navActive === "host" && icon === "calendar") ? "on" : ""} aria-current={navActive === icon || (navActive === "host" && icon === "calendar") ? "page" : undefined}><I n={icon} />{t(label)}</Link>
      )}
    </nav>
  );
  return (
    <NsGlobalStateHost enableToasts={newPalette} enableStatus={newPalette} accountId={user?.id ?? null}>
      <NsRoot
        desktop={<>{desktopTop}{side}<section className="main3" style={{ position: "relative", ...mainStyle }}>{matchFixture.desktop ?? global.fixtureDesktop ?? main}{layers?.desktop}{shared?.desktop}{global.desktop}</section>{meMenu.desktopOverlay}{meMenu.desktopEditor}</>}
        mobile={matchFixture.mobile ?? (meMenu.fixtureMobile ? <>{meMenu.fixtureMobile}{meMenu.overlay}</> : page ? <><div className="mw-v">{page.body}</div>{page.bar}{layers?.mobileOverlay}{shared?.mobileOverlay}</>
          : mobileBare ? <><div className={mobileClass ? `mw-v ${mobileClass}` : "mw-v"} style={mobileStyle}>{mobile}</div>{mobileOverlay}{layers?.mobileOverlay}{shared?.mobileOverlay}</> : <><div className="mw-v">{mobileTop ? shellTop : null}{mobile}</div>{tab}{mobileOverlay}{layers?.mobileOverlay}{shared?.mobileOverlay}{meMenu.overlay}</>)}
        frameClass={frameClass}
        rootClass={[page ? [rootClass, "ns-x-network ns-x-mwn2"].filter(Boolean).join(" ") : rootClass, global.rootClass, matchFixture.desktop ? "ns-x-global ns-x-mwg" : "", meMenu.open || meMenu.mobilePage ? "ns-x-mwg" : ""].filter(Boolean).join(" ")}
      />
      {newPalette ? null : <Orbit2026Scope language={language}><CommandPalette open={palette} onClose={() => setPalette(false)} /></Orbit2026Scope>}
    </NsGlobalStateHost>
  );
}
