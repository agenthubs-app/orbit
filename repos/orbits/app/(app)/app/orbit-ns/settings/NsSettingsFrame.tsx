"use client";

// 新风格 · 設定 的外框（NSW4-G）。DOM 照抄设计稿：
//   电脑 settings-new-style.html 的 page() / nav()：side3（設定 选中）+ .main3 > .st2 > [.st2-nav 左 232 分区列表] + .st2-main（back / .st2-hd 页头 / 内容）
//   手机 overlays-settings-mobile.html 的 PG()：.mw-nav ‹ 設定 + .mw-top 页名 + .mw-sub 一句 + 内容（整页，不画顶部壳层与底栏）；设定一覧 setIndex 见 NsSettingsIndex。
// 样式全部来自 orbit-ns/kit（ns-ext-settings.css = ns-x-settings，ns-mobile-ext-mwg.css = ns-x-mwg）。
import "../kit/ns-ext-settings.css";
import "../kit/ns-mobile-ext-mwg.css";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { SessionContext } from "next-auth/react";
import { Fragment, useContext, type CSSProperties, type ReactNode } from "react";

import { signOutAndForget } from "../../orbit-sign-out";
import { usePlanUsage } from "../../orbit-2026/account/PlanSettings";
import { initials } from "../../orbit-2026/ui/Basics";
import { useAccountAppearanceRefresh } from "../../orbit-appearance-sync";
import { NsShell } from "../NsShell";
import { Av } from "../ns-avatar";
import { I, nsCanGoBack, useNsText, type NsMsg, type NsText } from "../ns-ui";
import { go } from "../overlays/ns-overlay";

export type NsSettingsSection =
  | "profile" | "account" | "plan" | "iorbit" | "tasks" | "integrations" | "agent" | "schedule"
  | "notifications" | "appearance" | "permissions" | "export" | "help";

export { NS_SETTINGS_MENU, NS_SETTINGS_TEXT } from "./settings-copy";
import { NS_SETTINGS_MENU, NS_SETTINGS_TEXT } from "./settings-copy";

/** 分区列表顶部的自己一行与 プラン 档位。示例数据（门禁）传设计稿的人；真实 = session。 */
export interface NsSettingsMe { name: string; email: string; seed: string | null; tier: "Free" | "Pro" | "" }

export function useNsSettingsMe(fixture?: NsSettingsMe | null): NsSettingsMe {
  const user = useContext(SessionContext)?.data?.user as { id?: string; name?: string | null; email?: string | null; tier?: string } | undefined;
  const usage = usePlanUsage(fixture ? "free" : null);
  if (fixture) return fixture;
  return { name: user?.name ?? "", email: user?.email ?? "", seed: user?.id ? `user:${user.id}` : null, tier: usage.state === "ready" ? usage.usage.tier === "pro" ? "Pro" : "Free" : "" };
}

/** 电脑左 232 分区列表（设计稿 nav(on)）。 */
export function NsSettingsNav({ on, me }: { on: NsSettingsSection | null; me: NsSettingsMe }) {
  const t = useNsText();
  return (
    <nav className="st2-nav" aria-label={t(NS_SETTINGS_TEXT.settings)}>
      <div className="st2-me"><Av cls="avM self" t={initials(me.name) || "·"} seed={me.seed} /><div className="m"><b>{me.name}</b><span>{me.email}</span></div></div>
      {NS_SETTINGS_MENU.map((group, gi) => (
        <Fragment key={gi}>
          {gi ? <div className="st2-rule" /> : null}
          {group.map(([key, icon, label, href]) => (
            <Link key={key} href={href} prefetch className={`st2-ni ${on === key ? "on" : ""}`} aria-current={on === key ? "page" : undefined}><I n={icon} />{t(label)}{key === "plan" ? <em>{me.tier}</em> : null}</Link>
          ))}
        </Fragment>
      ))}
      <div className="st2-rule" />
      <div className="st2-ni" {...go(() => void signOutAndForget("/app"))}><I n="out" />{t(NS_SETTINGS_TEXT.signOut)}</div>
    </nav>
  );
}

export interface NsSettingsPageProps {
  on: NsSettingsSection | null;
  title: NsMsg;
  desc?: NsMsg;
  /** Preserve the description line while its data is still being read. */
  pendingDesc?: ReactNode;
  /** 电脑页头右侧（.st2-hr）。 */
  right?: ReactNode;
  /** 电脑页头上的返回（设计稿 back）。 */
  back?: { label: NsMsg; href: string };
  /** 电脑内容（页头之下）。 */
  body: ReactNode;
  /** 电脑浮层（设计稿画在 section.main3 之后的 .ovl）。 */
  over?: ReactNode;
  /** 手机内容（页头之下）；不传 = 不渲染手机版（不该发生）。 */
  mobile: ReactNode;
  /** 手机：‹ 返回的文字与地址（默认 ‹ 設定 → /app/settings）。 */
  mobileBack?: { label: NsMsg; href: string };
  /** 手机 .mw-nav 右侧、.mw-top 右侧。 */
  navRight?: ReactNode;
  topRight?: ReactNode;
  /** 手机底部固定操作条（.mw-actbar）与浮层（底部面板等）。 */
  bar?: ReactNode;
  mobileOver?: ReactNode;
  /** 手机：用另一个标题（默认同电脑页名）。 */
  mobileTitle?: NsMsg;
  mobileDesc?: NsMsg | null;
  me?: NsSettingsMe | null;
  mainStyle?: CSSProperties;
  /** 设计稿某些画板在 .st2 外直接画内容（例如 削除完了 的单页），由页面自己出整个主区。 */
  rawMain?: ReactNode;
  /** 手机整页换成别的内容（/app/settings 在手机上是 設定一覧 NsSettingsIndexMobile，电脑是 プロフィール）。 */
  mobileRaw?: ReactNode;
}

/** 設定分区页：电脑 page()，手机 PG()。 */
export function NsSettingsPage(p: NsSettingsPageProps) {
  const t = useNsText();
  // 12-01：打开设置时读一次账户外观，纠正同一设备换账号 / 别处改过主色的情况（示例数据门禁不读）。
  useAccountAppearanceRefresh(!p.me);
  const router = useRouter();
  const me = useNsSettingsMe(p.me);
  const back = p.mobileBack ?? { label: NS_SETTINGS_TEXT.settings, href: "/app/settings" };
  const description = p.desc ? t(p.desc) : p.pendingDesc;
  const main = p.rawMain ?? (
    <div className="st2">
      <NsSettingsNav on={p.on} me={me} />
      <div className="st2-main">
        {p.back ? <Link className="back" href={p.back.href}><I n="left" />{t(p.back.label)}</Link> : null}
        <div className="st2-hd"><div className="t"><h2>{t(p.title)}</h2>{description ? <p>{description}</p> : null}</div>{p.right ? <div className="st2-hr">{p.right}</div> : null}</div>
        {p.body}
      </div>
    </div>
  );
  const mobileDesc = p.mobileDesc === undefined ? p.desc : p.mobileDesc;
  const mobileDescription = mobileDesc ? t(mobileDesc) : p.mobileDesc === undefined ? p.pendingDesc : null;
  const mobile = p.mobileRaw ?? (
    <>
      <div className="mw-nav"><span className="bk" {...go(() => (nsCanGoBack() ? router.back() : router.push(back.href)))}><I n="left" />{t(back.label)}</span><span className="sp" />{p.navRight}</div>
      <div className="mw-top"><h2>{t(p.mobileTitle ?? p.title)}</h2><span className="sp" />{p.topRight}</div>
      {mobileDescription ? <div className="mw-sub">{mobileDescription}</div> : null}
      {p.mobile}
    </>
  );
  return (
    <NsShell active="settings" rootClass="ns-x-settings ns-x-mwg" mainStyle={p.mainStyle} main={main} mobile={mobile} mobileBare
      mobileOverlay={<>{p.bar}{p.mobileOver}</>} layers={p.over ? { desktop: p.over } : undefined} />
  );
}
