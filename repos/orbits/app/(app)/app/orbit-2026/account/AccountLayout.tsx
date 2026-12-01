"use client";

import Link from "next/link";
import { SessionContext } from "next-auth/react";
import { useContext, type ReactNode } from "react";

import { useOrbitLanguage } from "../../orbit-language-context";
import { accountCopy } from "../copy/account";
import { pickCopy } from "../copy/types";
import { signOutAndForget } from "../../orbit-sign-out";
import { returnFromProfile } from "../../orbit-ns/global/memenu-navigation";
import { ShellPage } from "../shell/slots";
import { Avatar, Bone, Icon, Orbit2026Scope, ToastProvider, type IconName } from "../ui";
import s from "./AccountLayout.module.css";

export type AccountSection =
  | "home" | "profile" | "account" | "plan" | "iorbit" | "tasks" | "integrations" | "agentConnections" | "schedule"
  | "notifications" | "appearance" | "permissions" | "export" | "help";

const menu: readonly { section: Exclude<AccountSection, "home">; href: string; icon: IconName }[] = [
  { section: "profile", href: "/app/profile", icon: "user" },
  { section: "account", href: "/app/settings/account", icon: "settings" },
  // 2026-11-27 分档（b12 W-PLAN-entry-390）：プラン; on the phone list its row says the tier under the label.
  { section: "plan", href: "/app/settings/plan", icon: "star" },
  { section: "iorbit", href: "/app/settings/iorbit", icon: "sparkle" },
  // agent-design AG15 (D15-1): scheduled tasks, its list and each task under /app/settings/tasks.
  { section: "tasks", href: "/app/settings/tasks", icon: "clock" },
  { section: "integrations", href: "/app/settings/integrations", icon: "link" },
  // agent-design AG17 (approved draft D3): under 「连接」; the draft's plug is not in the icon set, so the chat bubble.
  { section: "agentConnections", href: "/app/settings/agent-connections", icon: "chat" },
  // contact-reach R41 ⑤: 可約時間, next to the calendar connection.
  { section: "schedule", href: "/app/settings/schedule", icon: "calendar" },
  { section: "notifications", href: "/app/settings/notifications", icon: "bell" },
  { section: "appearance", href: "/app/settings/appearance", icon: "grid" },
  { section: "permissions", href: "/app/settings/permissions", icon: "layers" },
  { section: "export", href: "/app/settings/exports", icon: "share" },
  { section: "help", href: "/app/settings/help", icon: "book" },
];

/** The section a settings path shows (the loading skeleton has only the path). */
export function accountSectionFor(pathname: string): AccountSection {
  const path = pathname.replace(/\/+$/u, "");
  if (path === "/app/settings") return "home";
  // A section's own sub-pages (アカウント › 削除) keep the section selected.
  return menu.find((item) => path === item.href || path.startsWith(`${item.href}/`))?.section ?? "home";
}

/**
 * 2026-10-28 (user: switching sections must not reload or flash): the menu is client navigation (prefetched,
 * like the left rail), the shell draws 「設定」 and the rail column before the section mounts (shellFrameFor),
 * and a section still reading says so — `railPending` keeps the shell's rail placeholder, no `title` draws
 * the heading as bones — so nothing moves when it arrives. `shell={false}`: the route skeleton
 * (loading.tsx), which leaves the shell's frame as it is.
 */
export function AccountLayout({ active, title, subtitle, phoneSubtitle, children, rightRail, railPending = false, largeTitle = false, shell = true, back }: {
  active: AccountSection;
  title?: string;
  /** AG15: a page under a section (one scheduled task): 「‹ 定时任务」 above its title, and the phone's back button. */
  back?: { href: string; label: string };
  subtitle?: string;
  /** b12 W-PLAN-*-390: the phone shell draws this under its title, and the heading's own line is not repeated below. */
  phoneSubtitle?: string;
  children: ReactNode;
  rightRail?: ReactNode | false;
  railPending?: boolean;
  largeTitle?: boolean;
  shell?: boolean;
}) {
  const { language } = useOrbitLanguage();
  const t = (key: keyof typeof accountCopy) => pickCopy(accountCopy[key], language);
  const home = active === "home";
  const profileBack = active === "profile" && !back
    ? () => returnFromProfile({ back: () => window.history.back(), replace: href => window.location.replace(href) }, window.history.length)
    : undefined;
  // Read the context directly: outside a SessionProvider (tests, static renders) there is simply no account card.
  const account = useContext(SessionContext)?.data?.user;
  const tierLabel = account?.tier === "pro" ? "Pro" : "Free";
  return (
    <Orbit2026Scope language={language} className={`${s.page} ${home ? s.home : s.detail}`}>
      <ToastProvider>
        {/* 2026-11-23 手机顶栏：外壳画「‹ · 分区标题」（设置首页是「设置」，返回首页）；页面自己的手机顶栏和正文里的同名大标题不再画。 */}
        {shell ? <ShellPage title={t("settings")} rightRail={railPending ? undefined : rightRail ?? false} phoneFold phoneBare
          phoneTitle={home ? t("settings") : back ? back.label : title ?? ""} phoneBack={home ? "/app/home" : profileBack ?? back?.href ?? "/app/settings"}
          {...(phoneSubtitle ? { phoneSubtitle } : {})} /> : null}
        <div className={s.grid} data-account-section={active}>
          {/* b12 W-R18a-20 (390): kit .topbar「‹ 設定」, the account card, then one .sgroup card of rows. */}
          <div className={s.phoneTopbar}><a className={`btn ${s.phoneBack}`} href="/app/home" aria-label={t("backToHome")}><Icon name="left" size={20} /></a><b>{t("settings")}</b><span /></div>
          {account?.name || account?.email ? <div className={s.phoneAccount}><Avatar name={account.name || account.email || ""} tone="lav" /><div><b>{account.name || account.email}</b>{account.name && account.email ? <span>{account.email}</span> : null}</div></div> : null}
          <nav className={s.menu} aria-label={t("settings")}>
            {menu.map(({ section, href, icon }) => (
              <Link key={section} prefetch className={`${s.menuItem} ${section === active || (home && section === "profile") ? s.selected : ""}`} href={href} aria-current={section === active ? "page" : undefined}>
                <span className={s.menuIcon}><Icon name={icon} size={16} /></span>
                {section === "plan" && account ? <span className={s.menuText}><span>{t(section)}</span><span className={s.menuSub}>{tierLabel}</span></span> : <span>{t(section)}</span>}
                <span className={s.menuChevron}><Icon name="right" size={16} /></span>
              </Link>
            ))}
            <div className={s.rule} />
            <button className={`${s.menuItem} ${s.signOut}`} type="button" onClick={() => void signOutAndForget("/app")}>
              <span className={s.menuIcon}><Icon name="out" size={16} /></span><span>{t("signOut")}</span>
            </button>
          </nav>
          <main className={s.content}>
            {/* b12 W-R18a-2x (390): a detail page is full screen with the kit .topbar — back + centred title. */}
            <div className={s.phoneTopbar}><Link className={`btn ${s.phoneBack}`} href={profileBack ? "/app/home" : back?.href ?? "/app/settings"} aria-label={back?.label ?? t("backToSettings")} onClick={profileBack ? event => { event.preventDefault(); profileBack(); } : undefined}><Icon name="left" size={20} /></Link><b>{back ? back.label : title}</b><span /></div>
            {back ? <Link prefetch className={s.sectionBack} href={back.href}><Icon name="left" size={16} />{back.label}</Link> : null}
            {title ? <div className={`${s.heading} ${largeTitle ? s.largeTitle : ""} ${phoneSubtitle ? s.headingPhoneShell : ""}`}><h1>{title}</h1>{subtitle ? <p>{subtitle}</p> : null}</div>
              : <div className={s.heading} aria-hidden><span className={s.headingBone}><Bone width={96} height={20} /></span><span className={s.subheadingBone}><Bone width={260} height={13} /></span></div>}
            {children}
          </main>
        </div>
      </ToastProvider>
    </Orbit2026Scope>
  );
}
