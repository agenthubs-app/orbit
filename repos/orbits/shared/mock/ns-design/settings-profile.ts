import type { NsProfileVM } from "../../../app/(app)/app/orbit-ns/settings/profile/profile-vm";
import { ST } from "../../../app/(app)/app/orbit-ns/settings/settings-copy";
import { NS_SETTINGS_DESIGN_ME } from "./settings";

/** settings desktop #1–2; mobile #86–89. No production module imports this fixture. */
export function nsSettingsProfileFixture(empty: boolean): NsProfileVM {
  return {
    me: NS_SETTINGS_DESIGN_ME,
    organization: empty ? "" : "株式会社ミナトリンク", role: empty ? "" : "代表取締役",
    offering: empty ? [] : ["製造業の知見", "工場への紹介"], seeking: [],
    bio: empty ? "" : "ミナトリンクで製造業向けの SaaS を作っています。シリーズA の資金調達中で、投資家と製造業の方に会いたいです。",
    contacts: { lineId: empty ? "" : "ken_sato", wechatId: "", email: empty ? "" : "k.sato@minatolink.example", phone: "" },
    sources: { name: "self", ...(empty ? {} : { organization: "card", role: "card", offering: "self", seeking: "ai", bio: "self", lineId: "self", email: "card" } as const) },
    suggestions: empty ? [] : ["見込み顧客", "販売代理店・チャネルパートナー", "投資家"],
    score: empty ? 20 : 80, complete: [!empty, !empty, false, !empty], progress: empty ? ST.fourLeft : ST.oneLeft,
    suggestionNotice: empty ? null : ST.suggestionNotice,
    visibility: { companyRole: true, offeringSeeking: true, intro: false },
    attending: empty ? [] : [
      { title: "CFO Night Tokyo vol.19", sub: "12月11日（木）19:00 · 渋谷", href: "/app/events?tab=going", status: ST.going, icon: "ticket" },
      { title: "第5回 中日创业交流会", sub: "12月20日（土）14:00 · 東京", href: "/app/events?tab=going", status: ST.going, icon: "ticket" },
    ],
    hosted: empty ? [] : [{ title: "ミナトリンク 製造業 DX 勉強会", sub: "12月18日（木）19:00 · 申込 24人", href: "/app/events/center", status: ST.running, icon: "brief" }],
    hostedSummary: empty ? null : ST.hostedSummary,
  };
}

/** Error board deliberately shows the design's over-limit sample. */
export const NS_PROFILE_LONG_BIO = "ミナトリンクで製造業向けの SaaS を作っています。シリーズA の資金調達中で、投資家と製造業の方に会いたいです。工場の見学も歓迎です。お気軽にどうぞ。";
