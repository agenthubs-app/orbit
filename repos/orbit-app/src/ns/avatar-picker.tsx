// プロフィール画像を選ぶ（第一期：8 人像 × 8 底色），App 底部抽屉。
// 设计稿 new-style/shell-polish_2026-11-30/avatar-picker.html 右侧「手机 · 底部抽屉」（.sheet），逐项照抄；
// 「写真をアップロード」一行不做（照片是之后的阶段，2026-11-30 用户定，不算偏离）。手机稿没有关闭 ×（下拉 / 点遮罩 / キャンセル 关闭）。
// 行为同 Web NsAvatarPicker：打开时从现在的头像开始；点人像 / 底色只改上面的预览；キャンセル = 不存直接关；保存 = 先关、交给 onSave（乐观换上，失败撤回 + 提示）。
// 设计稿没有深色：深色按 App 新风格深色 token 推（卡片 / 文字 / 细线；同 Web avatar-picker.css 的推法）。
// 字重：稿里标题 / 名字是 700，App 内置字体只有 400 / 600（同 Web 端），用 600。
import { useEffect, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";

import { UiPressable } from "../components/ui/Pressable";
import { useOrbitLocale } from "../i18n/OrbitLocaleContext";
import { NsSheetFrame } from "./controls";
import { NS_AV_BG, NS_AVATAR_STYLES, NsHuman, type NsAvatarChoice } from "./human";
import { NsText } from "./NsText";
import { createNsStyles } from "./theme";

const PAD_X = 18;
const GRID_GAP = 10;

export function NsAvatarPickerSheet({ visible, name, current, onClose, onSave, testID }: {
  visible: boolean;
  /** 预览行的名字（资料上的名字）。 */
  name: string;
  /** 现在显示的那张（选过的；没选过 = 按账号 ID 挑的那张）。 */
  current: NsAvatarChoice;
  onClose: () => void;
  onSave: (choice: NsAvatarChoice) => void;
  testID?: string;
}) {
  const { s, dark } = useStyles();
  const { t } = useOrbitLocale();
  const { width } = useWindowDimensions();
  const startAt = (): [number, number] => [Math.max(0, NS_AVATAR_STYLES.indexOf(current.style)), current.bg];
  const [[a, b], setPick] = useState<[number, number]>(startAt);
  // 每次打开从现在的头像开始。
  useEffect(() => { if (visible) setPick(startAt()); }, [visible, current.style, current.bg]); // eslint-disable-line react-hooks/exhaustive-deps
  const opt = (width - PAD_X * 2 - GRID_GAP * 3) / 4;
  const title = t("profile.avatar.title");
  return (
    <NsSheetFrame visible={visible} onClose={onClose} title={title} closeLabel={t("profile.avatar.close")} {...(testID ? { testID } : {})}
      sheetStyle={s.sheet} grabStyle={s.grab} grabGap={12} overlayColor={dark ? "rgba(0, 0, 0, 0.6)" : "rgba(30, 24, 18, 0.28)"} bottomInset>
      <View style={s.hd}><NsText accessibilityRole="header" maxFontSizeMultiplier={1} style={s.h2}>{title}</NsText></View>
      <View style={s.pv}>
        <View style={s.big}><NsHuman i={a} b={b} size={84} /></View>
        <View style={s.pvText}>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.name}>{name.trim() || "·"}</NsText>
          <NsText maxFontSizeMultiplier={1} style={s.where}>{t("profile.avatar.where")}</NsText>
        </View>
      </View>
      <NsText maxFontSizeMultiplier={1} style={s.sec}>{t("profile.avatar.art")}</NsText>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("profile.avatar.art")} style={s.grid}>
        {NS_AVATAR_STYLES.map((style, i) => (
          <UiPressable key={style} testID={`ns-avatar-style-${i}`} accessibilityRole="radio" accessibilityState={{ checked: i === a }} accessibilityLabel={t("profile.avatar.pick", { n: i + 1 })}
            onPress={() => setPick([i, b])} style={[s.opt, { width: opt, height: opt, borderRadius: opt / 2 }, i === a && s.optOn]}>
            <NsHuman i={i} b={b} size={opt} />
          </UiPressable>
        ))}
      </View>
      <NsText maxFontSizeMultiplier={1} style={s.sec}>{t("profile.avatar.bg")}</NsText>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("profile.avatar.bg")} style={s.sw}>
        {NS_AV_BG.map((color, i) => (
          <UiPressable key={color} testID={`ns-avatar-bg-${i}`} accessibilityRole="radio" accessibilityState={{ checked: i === b }} accessibilityLabel={t("profile.avatar.color", { n: i + 1 })}
            onPress={() => setPick([a, i])} style={[s.swatch, { backgroundColor: color }, i === b && s.swatchOn]} />
        ))}
      </View>
      <View style={s.ft}>
        <UiPressable testID="ns-avatar-cancel" accessibilityRole="button" accessibilityLabel={t("profile.avatar.cancel")} onPress={onClose} style={[s.btn, s.btnS]}>
          <NsText maxFontSizeMultiplier={1} style={s.btnText}>{t("profile.avatar.cancel")}</NsText>
        </UiPressable>
        <UiPressable testID="ns-avatar-save" accessibilityRole="button" accessibilityLabel={t("profile.avatar.save")}
          onPress={() => { onClose(); onSave({ style: NS_AVATAR_STYLES[a] ?? "m1", bg: b }); }} style={[s.btn, s.btnP]}>
          <NsText maxFontSizeMultiplier={1} style={[s.btnText, s.btnTextP]}>{t("profile.avatar.save")}</NsText>
        </UiPressable>
      </View>
    </NsSheetFrame>
  );
}

const bold700 = (color: string) => ({ textShadowColor: color, textShadowOffset: { width: 0.5, height: 0 }, textShadowRadius: 0 });

// 浅色 = 稿内 <style> 的值；深色 = 新风格深色 token（卡片 / 文字 / 细线）。
const useStyles = createNsStyles((c, dark) => {
  const ink = dark ? c.ink : "#1D1D20";
  const sub = "#8A8A91";
  const gap = c.card;
  const edge = dark ? "rgba(255, 255, 255, 0.10)" : "rgba(24, 24, 28, 0.08)";
  const swEdge = dark ? "rgba(255, 255, 255, 0.14)" : "rgba(24, 24, 28, 0.12)";
  return StyleSheet.create({
    sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10, paddingHorizontal: PAD_X, paddingBottom: 22, backgroundColor: c.card, boxShadow: c.lift },
    grab: { backgroundColor: dark ? "#3A3A3F" : "#D8D8D3" },
    hd: { height: 27.2, marginBottom: 16, flexDirection: "row", alignItems: "center" },
    // 稿里标题 / 名字 700：内置只有 600，叠一层右移 1/3pt 的同色字影（无模糊）补到 700 的笔画宽度（3x 原图墨迹量对齐，2026-11-30）。
    h2: { color: ink, fontSize: 17, lineHeight: 27.2, fontWeight: "600", ...bold700(ink) },
    pv: { height: 84, flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 18 },
    // 预览大头像：稿里整圆（外圈细边与人像）比 App 低 2 个设备像素（3x 原图逐行量过），下移对齐。
    big: { width: 84, height: 84, borderRadius: 42, boxShadow: `0 0 0 1px ${edge}, 0 6px 16px -6px rgba(24, 24, 28, 0.3)`, transform: [{ translateY: 2 / 3 }] },
    pvText: { flex: 1 },
    // 小数行高（16/25.6、12/19.2、14/22.4）的行：Chrome 的基线比 App 低 2 个设备像素（按钮字 1 个），3x 原图量过（2026-11-30），整行下移对齐。
    name: { color: ink, fontSize: 16, lineHeight: 25.6, fontWeight: "600", transform: [{ translateY: 2 / 3 }], ...bold700(ink) },
    where: { color: sub, fontSize: 13, lineHeight: 22.4 },
    sec: { color: sub, fontSize: 12, lineHeight: 19.2, fontWeight: "600", marginBottom: 8, transform: [{ translateY: 2 / 3 }] },
    // 人像格：稿里在 y 199.38（小数），Chrome 画在 1 个设备像素下面；Yoga 取整到上面，下移 1/3pt 对齐（3x 原图量过）。
    grid: { flexDirection: "row", flexWrap: "wrap", gap: GRID_GAP, marginBottom: 18, transform: [{ translateY: 1 / 3 }] },
    opt: { boxShadow: `0 0 0 1px ${edge}` },
    optOn: { boxShadow: `0 0 0 2.5px ${gap}, 0 0 0 4.5px ${ink}` },
    sw: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 20 },
    swatch: { width: 30, height: 30, borderRadius: 15, boxShadow: `inset 0 0 0 1px ${swEdge}` },
    swatchOn: { boxShadow: `inset 0 0 0 1px ${swEdge}, 0 0 0 2px ${gap}, 0 0 0 4px ${ink}` },
    ft: { flexDirection: "row", gap: 10 },
    btn: { flex: 1, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    btnS: { backgroundColor: c.card, boxShadow: c.liftSm },
    btnP: { backgroundColor: c.acc, ...(c.primaryShadow ? { boxShadow: c.primaryShadow } : {}) },
    btnText: { color: ink, fontSize: 14, lineHeight: 22.4, fontWeight: "600", transform: [{ translateY: 1 / 3 }] },
    btnTextP: { color: "#FFFFFF" },
  });
});
