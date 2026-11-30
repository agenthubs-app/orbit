import { Redirect } from "expo-router";
import { View } from "react-native";

import { nsAvatarFixtureChoice, nsAvatarFixtureName } from "../../../fixtures/ns-avatar-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { NsAvatarPickerSheet } from "../../../src/ns/avatar-picker";
import { useNsTheme } from "../../../src/ns/theme";

// NS プロフィール画像 抽屉像素门禁：设计稿 shell-polish_2026-11-30/avatar-picker.html 右侧手机抽屉的示例数据（人像 m2 · 底色 2 · 佐藤 健一），
// 开发包 / TestFlight 才有。背后 = 页面底色（同设计稿 .phone 底下的米色），抽屉常开（不用 useState(param)，同其他 NS showcase）。
export default function NsAvatarShowcaseRoute() {
  const { c } = useNsTheme();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const noop = () => undefined;
  return (
    <View testID="ns-avatar-showcase" style={{ flex: 1, backgroundColor: c.pg }}>
      <NsAvatarPickerSheet visible name={nsAvatarFixtureName} current={nsAvatarFixtureChoice} onClose={noop} onSave={noop} />
    </View>
  );
}
