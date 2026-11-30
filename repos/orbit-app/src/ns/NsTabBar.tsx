// .mw-tab：底部悬浮胶囊标签栏（5 个主页签）。App：离底 = 安全区 + 8（app-diff-mobile 安全区一行）。
import { useRouter, type Href } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { NavigationIconName } from "../components/OrbitNavigationIcon";
import { openMainTab } from "../components/shell-navigation";
import { UiPressable } from "../components/ui/Pressable";
import { NsText } from "./NsText";
import { useStandardCopy } from "../i18n/standard-copy";
import { useMobileViewport } from "../platform/use-mobile-viewport";
import { MAIN_TAB_PATHS, type MainTab } from "../view-models/app-navigation";
import { Icon } from "../components/ui/Icon";
import { createNsStyles } from "./theme";
import { nsSize } from "./tokens";

const TABS = [
  { id: "home", copyKey: "home", icon: "home" },
  { id: "contacts", copyKey: "network", icon: "users" },
  { id: "iorbit", copyKey: "iorbit", icon: "sparkle" },
  { id: "events", copyKey: "events", icon: "calendar" },
  { id: "task", copyKey: "task", icon: "task" },
] as const satisfies readonly { id: NavigationIconName; copyKey: string; icon: string }[];

export function NsTabBar({ active, onNavigate }: { active: MainTab | "iorbit"; onNavigate?: (tab: NavigationIconName) => void }) {
  const { s, c } = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const copy = useStandardCopy();
  const { keyboardVisible } = useMobileViewport();
  if (keyboardVisible) return null;
  return (
    <View pointerEvents="box-none" style={[s.dock, { bottom: insets.bottom + nsSize.tabAboveSafeArea }]}>
      <View accessibilityRole="tablist" accessibilityLabel={copy.nav.main} style={s.bar}>
        {TABS.map((tab) => {
          const on = active === tab.id;
          const label = copy.nav[tab.copyKey];
          const go = () => onNavigate ? onNavigate(tab.id) : tab.id === "iorbit" ? router.push("/ai" as Href) : on ? undefined : openMainTab(router, MAIN_TAB_PATHS[tab.id]);
          return (
            <UiPressable key={tab.id} testID={`ns-tab-${tab.id}`} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} aria-selected={on} onPress={go} style={[s.item, on && s.itemOn]}>
              <Icon name={tab.icon} size={20} color={on ? c.tabOnInk : c.ink2} />
              <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.label, on && s.labelOn]}>{label}</NsText>
            </UiPressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = createNsStyles((c) => StyleSheet.create({
  dock: { position: "absolute", left: nsSize.tabInset, right: nsSize.tabInset },
  bar: { height: nsSize.tabHeight, padding: 6, gap: 2, borderRadius: 31, flexDirection: "row", backgroundColor: c.tabBg, boxShadow: c.tabShadow },
  item: { flex: 1, borderRadius: 25, alignItems: "center", justifyContent: "center", gap: 2 },
  itemOn: { backgroundColor: c.tabOnBg },
  label: { color: c.ink2, fontSize: 12, lineHeight: 20, textAlign: "center" },
  labelOn: { color: c.tabOnInk, fontWeight: "600" },
}));
