import type { NsText } from "../ns-text";

export const ME_MENU = {
  title: { ja: "アカウントメニュー", zh: "账号菜单", en: "Account menu" },
  profile: { ja: "プロフィール", zh: "个人资料", en: "Profile" },
  editHome: { ja: "ホームを編集", zh: "编辑首页", en: "Edit home" },
  settings: { ja: "設定", zh: "设置", en: "Settings" },
  signOut: { ja: "ログアウト", zh: "退出登录", en: "Log out" },
} satisfies Record<string, NsText>;
