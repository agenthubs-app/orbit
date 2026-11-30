// 資料編集（/profile/edit = 設定 › プロフィール）顶部的「プロフィール画像 · 変更」一行：本人现在的人像 + 点开选头像抽屉（src/ns/avatar-picker.tsx）。
// 设计稿 shell-polish_2026-11-30/avatar-picker.html 写的入口是 設定 › プロフィール › 画像 与引导「基本情報」；引导一步还在别的改动里，第一期先接这里（同 Web NsAvatarEntry）。
// 保存：乐观换上（壳层头像立刻变），PUT /api/profile 成功后写回 self-profile 副本；失败撤回并提示。离线（资料编辑页本身是在线页）不让打开。
import { useState } from "react";
import { View } from "react-native";

import { useOrbitAuthSession } from "../../api/AuthSessionProvider";
import { Card, Icon, ListRow, useToast } from "../../components/ui";
import { useOrbitTheme } from "../../design/theme";
import { useOrbitLocale } from "../../i18n/OrbitLocaleContext";
import { nsSelfAvatarShown } from "../../ns/avatar-model";
import { NsAvatarPickerSheet } from "../../ns/avatar-picker";
import { NsHuman, nsAvatarPick } from "../../ns/human";
import { useNsSaveSelfAvatar, useNsSelfAvatar } from "../../ns/self-avatar";

export function AccountAvatarEntry({ name, disabled = false }: { name: string; disabled?: boolean }) {
  const { t } = useOrbitLocale();
  const { colors } = useOrbitTheme();
  const auth = useOrbitAuthSession();
  const toast = useToast();
  const chosen = useNsSelfAvatar();
  const save = useNsSaveSelfAvatar();
  const [open, setOpen] = useState(false);
  const current = nsSelfAvatarShown(chosen, auth.actorId, name);
  const [i, b] = nsAvatarPick("", null, false, current);
  return (
    <>
      <Card>
        <ListRow title={t("profile.avatar.title")} subtitle={t("profile.avatar.change")} accessibilityLabel={`${t("profile.avatar.title")} ${t("profile.avatar.change")}`}
          leading={<View style={{ width: 40, height: 40, borderRadius: 20, boxShadow: "0 0 0 1px rgba(60, 40, 20, 0.08)" }}><NsHuman i={i} b={b} size={40} /></View>}
          trailing={<Icon color={colors.ink3Text} name="right" size={16} />}
          {...(disabled ? {} : { onPress: () => setOpen(true) })} />
      </Card>
      <NsAvatarPickerSheet visible={open} name={name} current={current} onClose={() => setOpen(false)}
        onSave={(choice) => { void save(choice).then((ok) => { if (ok) toast.success(t("profile.avatar.saved")); else toast.error(t("profile.avatar.failed")); }); }} />
    </>
  );
}
