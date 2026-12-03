"use client";

// 新风格 · 設定 › 権限（settings 稿 #35 permPage / 手机稿 権限 · 準備中）：产品仍是準備中页，原样一张卡。
import { I, useNsText, type NsText } from "../../ns-ui";
import { NsSettingsPage, type NsSettingsMe } from "../NsSettingsFrame";

const PT = {
  title: { ja: "権限", zh: "权限", en: "Permissions" },
  soon: { ja: "準備中", zh: "准备中", en: "Coming soon" },
  body: { ja: "この設定は、もう少しで使えるようになります。", zh: "这项设置还需要一点时间。", en: "This setting will be available soon." },
} satisfies Record<string, NsText>;

export function NsPermissionsScreen({ me }: { me?: NsSettingsMe | null }) {
  const t = useNsText();
  return (
    <NsSettingsPage on="permissions" title={PT.title} me={me}
      body={<div className="card" data-ns-loading-static="permissions-card"><div className="st2-empty"><b>{t(PT.soon)}</b><p>{t(PT.body)}</p></div></div>}
      mobile={<div className="card" data-ns-loading-static="permissions-card"><div className="mw-empty"><span className="mw-ic"><I n="layers" /></span><b>{t(PT.soon)}</b><span>{t(PT.body)}</span></div></div>} />
  );
}
