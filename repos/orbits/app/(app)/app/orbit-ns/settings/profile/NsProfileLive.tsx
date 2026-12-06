"use client";
// 設定 › プロフィール 真实数据版：读完之前只画外框与页头（同设计稿结构，不画假数据），读失败给一句 + 再読み込み。
import { useOrbitLanguage } from "../../../orbit-language-context";
import { NsSettingsPage, useNsSettingsMe } from "../NsSettingsFrame";
import { NsSettingsIndexMobile } from "../NsSettingsIndex";
import { SettingsButton, SettingsCard } from "../settings-parts";
import { ST } from "../settings-copy";
import { NsProfileScreen, pendingProfile } from "./NsProfileScreen";
import { PL } from "./profile-live-copy";
import { useNsProfileLive } from "./profile-live";

export function NsProfileLive({ index = false }: { index?: boolean }) {
  const me = useNsSettingsMe(null);
  const { language } = useOrbitLanguage();
  const { state, reload } = useNsProfileLive(me, language);
  (require("../../../../../rum/content-ready") as typeof import("../../../../../rum/content-ready")).useContentReady("/app/settings", index && state.kind === "ready" ? state.vm : null);
  if (state.kind === "ready") return <NsProfileScreen vm={state.vm} index={index} avatarEntry />;
  if (state.kind === "loading") return <NsProfileScreen vm={pendingProfile(me)} index={index} loading avatarEntry />;
  const body = state.kind === "error"
    ? <SettingsCard title={PL.loadFail} right={<SettingsButton text={PL.retry} icon="refresh" onClick={reload} />}>{null}</SettingsCard>
    : null;
  return <NsSettingsPage on="profile" title={ST.profile} desc={ST.intro} mobileDesc={null} body={body} mobile={body} mobileRaw={index ? <NsSettingsIndexMobile /> : undefined} />;
}
