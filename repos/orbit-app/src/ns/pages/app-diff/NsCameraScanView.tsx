// 画板 1「名刺スキャン · カメラ」（app-diff-mobile.html，.ad-cam）：全屏 #111（浅深相同）；顶部 × 36 圆（白 14%）+「名刺スキャン」14 +
// 张数胶囊（12，内边距 4 10，白 14%）；中间名片取景框（宽 = 屏宽 − 44，91:55，外扩 10 的 2px 主色框，圆角 14）+ 框下 120 一行提示 12 白 80%；
// 底部三栏（内边距 22 26 40）：左 = 已拍缩略叠 44×30（后一张错开 4,-4）+ 主色张数徽标 / 没拍时「写真から選ぶ」，中 = 快门 68（4 白边 + 54 白芯），右 = 完了 14/600。
// 顶部内边距 = 安全区 + 10（画板 54 = 状态栏 44 + 10）。不做自动拍（ScanCaptureScreen §9 #6）：取景框只是对位参考。
// 只负责画：相机画面由 Screen 传 preview（真实 = expo-camera；showcase = 纯色占位 + sample 名片）。
import type { ReactNode } from "react";
import { Image, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { NsText, useNsFontsReady } from "../../NsText";
import { createNsStyles } from "../../theme";

export interface NsCameraScanViewProps {
  title: string;
  /** 张数胶囊（「連続 · 3 枚」）；没拍时不画。 */
  countLabel: string | null;
  /** 提示行（错误 / 上传进度时换成那一句）。 */
  hint: string;
  photos: number;
  /** 最后一张的缩略图；没有（showcase）= 纸色占位。 */
  thumbUri: string | null;
  doneLabel: string;
  closeLabel: string;
  shutterLabel: string;
  pickLabel: string;
  trayLabel: string;
  shutterDisabled: boolean;
  doneDisabled: boolean;
  onClose: () => void;
  onShutter: () => void;
  onDone: () => void;
  onPick: () => void;
  onTray: () => void;
  /** 相机画面（铺满取景区，左右到屏边）。 */
  preview?: ReactNode;
  /** showcase：取景框里画画板上的示例名片（代替相机画面里的那张名片）。 */
  sample?: boolean;
  children?: ReactNode;
}

export function NsCameraScanView(p: NsCameraScanViewProps) {
  const { s, c } = useStyles();
  const insets = useSafeAreaInsets();
  const ready = useNsFontsReady();
  return (
    <View testID="ns-camera-scan" style={s.root}>
      {ready ? (
        <>
          <View style={[s.top, { paddingTop: insets.top + 10 }]}>
            <UiPressable testID="ns-camera-close" accessibilityRole="button" accessibilityLabel={p.closeLabel} onPress={p.onClose} hitSlop={6} style={s.x}>
              <Icon name="x" size={18 as IconSize} color="#FFFFFF" />
            </UiPressable>
            <NsText accessibilityRole="header" maxFontSizeMultiplier={1} style={s.title}>{p.title}</NsText>
            <View style={s.grow} />
            {p.countLabel ? <View style={s.pill}><NsText maxFontSizeMultiplier={1} style={s.pillText}>{p.countLabel}</NsText></View> : null}
          </View>
          <View style={s.vf}>
            {p.preview ? <View pointerEvents="none" style={s.preview}>{p.preview}</View> : null}
            <View style={s.cw}>
              {p.sample ? <SampleCard /> : null}
              <View pointerEvents="none" style={[s.fr, { borderColor: c.acc }]} />
            </View>
            <View pointerEvents="none" style={s.hintWrap}><NsText accessibilityLiveRegion="polite" maxFontSizeMultiplier={1} style={s.hint}>{p.hint}</NsText></View>
          </View>
          <View style={s.bottom}>
            <View style={s.side}>
              {p.photos > 0 ? (
                <UiPressable testID="ns-camera-tray" accessibilityRole="button" accessibilityLabel={p.trayLabel} onPress={p.onTray} hitSlop={8} style={s.th}>
                  {p.photos > 1 ? <View style={s.thBack} /> : null}
                  <View style={s.thFront}>{p.thumbUri ? <Image source={{ uri: p.thumbUri }} style={StyleSheet.absoluteFill} /> : null}</View>
                  <View style={[s.badge, { backgroundColor: c.acc }]}><NsText maxFontSizeMultiplier={1} style={s.badgeText}>{p.photos}</NsText></View>
                </UiPressable>
              ) : (
                <UiPressable testID="ns-camera-pick" accessibilityRole="button" accessibilityLabel={p.pickLabel} onPress={p.onPick} hitSlop={6} style={s.pick}>
                  <Icon name="images" size={20 as IconSize} color="#FFFFFF" />
                </UiPressable>
              )}
            </View>
            <UiPressable testID="ns-camera-shutter" accessibilityRole="button" accessibilityLabel={p.shutterLabel} accessibilityState={{ disabled: p.shutterDisabled }} disabled={p.shutterDisabled}
              onPress={p.onShutter} style={({ pressed }) => [s.shutter, (pressed || p.shutterDisabled) && { opacity: 0.6 }]}>
              <View style={s.shutterIn} />
            </UiPressable>
            <View style={[s.side, s.sideEnd]}>
              <UiPressable testID="ns-camera-done" accessibilityRole="button" accessibilityLabel={p.doneLabel} accessibilityState={{ disabled: p.doneDisabled }} disabled={p.doneDisabled} onPress={p.onDone} hitSlop={10}>
                <NsText maxFontSizeMultiplier={1} style={[s.done, p.doneDisabled && { opacity: 0.4 }]}>{p.doneLabel}</NsText>
              </UiPressable>
            </View>
          </View>
        </>
      ) : null}
      {p.children}
    </View>
  );
}

/** .card2：画板里取景框中那张名片（135° 渐变 #F4F1EC → #E6E1D9，圆角 10，影 0 10 30 黑 50%；::before 一条 10 高灰杠，
 *  box-shadow 0 22 / 0 40、spread −2 = 下面两条 6 高的浅杠）。百分比按名片宽高：left 10% · top 22% · 宽 42%。 */
function SampleCard() {
  const { s } = useStyles();
  return (
    <View style={s.card}>
      <View style={s.bars}>
        <View style={[s.bar2, { top: 24 }]} />
        <View style={[s.bar2, { top: 42 }]} />
        <View style={s.bar} />
      </View>
    </View>
  );
}

// 相机画面上的控件：浅深两套都是同一组颜色（画板 .ad-cam 写死 #111 / 白），只有主色（框、徽标）跟主题。
const useStyles = createNsStyles(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: "#111111" },
  grow: { flex: 1 },
  top: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 10 },
  x: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255, 255, 255, 0.14)", alignItems: "center", justifyContent: "center" },
  title: { color: "#FFFFFF", fontSize: 14, lineHeight: 20 },
  pill: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, backgroundColor: "rgba(255, 255, 255, 0.14)" },
  pillText: { color: "#FFFFFF", fontSize: 12, lineHeight: 20 },
  vf: { flex: 1, marginHorizontal: 22, justifyContent: "center" },
  preview: { position: "absolute", top: 0, bottom: 0, left: -22, right: -22, overflow: "hidden" },
  // 名刺 91:55；画板在 3x 下实际画成 346×210（209.1 取整到 210），按画出来的比例取，框线上下才逐像素对齐。
  cw: { width: "100%", aspectRatio: 346 / 210 },
  card: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 10, experimental_backgroundImage: "linear-gradient(135deg, #F4F1EC, #E6E1D9)", boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)" },
  bars: { position: "absolute", left: "10%", top: "22%", width: "42%", height: 48 },
  bar: { position: "absolute", left: 0, right: 0, top: 0, height: 10, borderRadius: 3, backgroundColor: "#C9C3BA" },
  bar2: { position: "absolute", left: 2, right: 2, height: 6, borderRadius: 1, backgroundColor: "#D6D0C7" },
  fr: { position: "absolute", top: -10, left: -10, right: -10, bottom: -10, borderWidth: 2, borderRadius: 14 },
  hintWrap: { position: "absolute", left: 0, right: 0, top: "50%", marginTop: 120 },
  hint: { color: "rgba(255, 255, 255, 0.8)", fontSize: 12, lineHeight: 20, textAlign: "center" },
  bottom: { flexDirection: "row", alignItems: "center", paddingTop: 22, paddingHorizontal: 26, paddingBottom: 40 },
  side: { flex: 1, alignItems: "flex-start" },
  sideEnd: { alignItems: "flex-end" },
  th: { width: 44, height: 30 },
  thBack: { position: "absolute", left: 5, top: -3, width: 42, height: 28, borderRadius: 4, backgroundColor: "#BDB7AE" },
  thFront: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 5, backgroundColor: "#E6E1D9", overflow: "hidden" },
  badge: { position: "absolute", right: -8, top: -10, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: "center", justifyContent: "center" },
  badgeText: { color: "#FFFFFF", fontSize: 12, lineHeight: 20, fontWeight: "600" },
  pick: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255, 255, 255, 0.14)", alignItems: "center", justifyContent: "center" },
  shutter: { width: 68, height: 68, borderRadius: 34, borderWidth: 4, borderColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  shutterIn: { width: 54, height: 54, borderRadius: 27, backgroundColor: "#FFFFFF" },
  done: { color: "#FFFFFF", fontSize: 14, lineHeight: 20, fontWeight: "600" },
}));
