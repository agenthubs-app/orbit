// 新风格 · 設定（NSW4-G）设计稿示例数据的共用部分：分区列表顶部的自己一行（settings-new-style.html nav() / overlays-settings-mobile.html setIndex）。
// 只在本机门禁 / 预览（nsDesignFixtureOn 为真）时由 page.tsx 动态 import，生产不静态引入（WEB-1TO1-PLAN §1.6）。
import type { NsSettingsMe } from "../../../app/(app)/app/orbit-ns/settings/NsSettingsFrame";

export const NS_SETTINGS_DESIGN_ME: NsSettingsMe = { name: "佐藤 健", email: "k.sato@minatolink.example", seed: null, tier: "Free" };
