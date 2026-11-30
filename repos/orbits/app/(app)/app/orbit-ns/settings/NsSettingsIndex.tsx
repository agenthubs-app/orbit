"use client";

// 新风格 · 設定 · 一覧（手机新增，overlays-settings-mobile.html 的 setIndex）：‹ ホーム + 設定 + 自己一行（objCard）+ 4 组分区（.mw-li）+ ログアウト。
// 电脑没有这一页：/app/settings 在电脑上就是 プロフィール（NsSettingsPage mobileRaw，同一路由两种画面，同旧 AccountLayout）。
import "../kit/ns-ext-settings.css";
import "../kit/ns-mobile-ext-mwg.css";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOutAndForget } from "../../orbit-sign-out";
import { initials } from "../../orbit-2026/ui/Basics";
import { Av } from "../ns-avatar";
import { I, useNsText } from "../ns-ui";
import { go } from "../overlays/ns-overlay";
import { NS_SETTINGS_MENU, NS_SETTINGS_TEXT, useNsSettingsMe, type NsSettingsMe } from "./NsSettingsFrame";

/** 手机设定一覧（/app/settings 用 NsSettingsPage 的 mobileRaw 放进来；电脑同一地址 = プロフィール）。 */
export function NsSettingsIndexMobile({ me: fixtureMe }: { me?: NsSettingsMe | null }) {
  const t = useNsText();
  const router = useRouter();
  const me = useNsSettingsMe(fixtureMe);
  return (
    <>
      <div className="mw-nav"><span className="bk" {...go(() => router.push("/app/home"))}><I n="left" />{t(NS_SETTINGS_TEXT.home)}</span><span className="sp" /></div>
      <div className="mw-top"><h2>{t(NS_SETTINGS_TEXT.settings)}</h2><span className="sp" /></div>
      <div className="card mw-list"><Link className="mw-row" href="/app/profile"><Av cls="avM self" t={initials(me.name) || "·"} seed={me.seed} /><div className="m"><b>{me.name}</b>{me.email ? <div className="s"><span>{me.email}</span></div> : null}</div><span className="r"><I n="right" /></span></Link></div>
      {NS_SETTINGS_MENU.map((group, gi) => (
        <div key={gi} className="card">
          {group.map(([key, icon, label, href]) => (
            <Link key={key} className="mw-li" href={href}><span className="mw-ic sq"><I n={icon} /></span><div className="m t">{t(label)}</div><em>{key === "plan" ? me.tier : ""}</em><I n="right" /></Link>
          ))}
        </div>
      ))}
      <div className="card"><div className="mw-li nr" {...go(() => void signOutAndForget("/app"))}><span className="mw-ic sq"><I n="out" /></span><div className="m t">{t(NS_SETTINGS_TEXT.signOut)}</div><em /></div></div>
    </>
  );
}
