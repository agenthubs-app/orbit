import { useSafeAreaInsets } from "react-native-safe-area-context";
import { View } from "react-native";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsCard } from "../../components";
import { useEventDetailStyles, EvCard } from "../../event-detail-components";
import { NsStackScreen } from "../../NsStackScreen";
import { NsText, useNsFontsReady } from "../../NsText";
import { eventDetailCopy } from "./ns-event-detail-model";

export function NsEventStateView({
  state,
  onBack,
  onRetry,
  onUpcoming,
  message,
  description,
  action,
}: {
  state: "loading" | "missing" | "error";
  onBack: () => void;
  onRetry?: () => void;
  onUpcoming?: () => void;
  message?: string;
  description?: string;
  action?: { label: string; onPress: () => void };
}) {
  const insets = useSafeAreaInsets();
  const { s, c } = useEventDetailStyles();
  const { language } = useOrbitLocale();
  const cp = (key: Parameters<typeof eventDetailCopy>[1]) =>
    eventDetailCopy(language, key);
  const ready = useNsFontsReady();
  const button =
    action ??
    (state === "missing" && onUpcoming
      ? { label: cp("d.upcoming"), onPress: onUpcoming }
      : onRetry
        ? { label: cp("d.retry"), onPress: onRetry }
        : null);
  const bone = (width: number | string, height = 12) => (
    <View
      style={[
        s.bone,
        {
          width: width as `${number}%`,
          height,
          borderRadius: height === 40 ? 10 : 6,
        },
      ]}
    />
  );
  const bones = (widths: number[]) => (
    <View style={{ gap: 8 }}>
      {widths.map((w, i) => (
        <View key={i}>{bone(`${w}%`, i === 0 ? 18 : 12)}</View>
      ))}
    </View>
  );
  return (
    <>
      <NsStackScreen
        testID={`ns-event-${state}`}
        nav={{ backLabel: cp("d.back"), onBack }}
      >
        {state === "loading" ? (
          <>
            <NsCard style={{ overflow: "hidden" }}>
              <View style={{ height: 140, backgroundColor: c.well }} />
              <View
                style={{
                  paddingTop: 12,
                  paddingHorizontal: 14,
                  paddingBottom: 14,
                  gap: 6,
                }}
              >
                {bones([52, 40, 80, 60])}
                <View style={{ marginTop: 12, gap: 8 }}>
                  {[0, 1].map((i) => (
                    <View key={i} style={{ flexDirection: "row", gap: 8 }}>
                      <View style={{ flex: 1 }}>{bone("100%", 40)}</View>
                      <View style={{ flex: 1 }}>{bone("100%", 40)}</View>
                    </View>
                  ))}
                </View>
              </View>
            </NsCard>
            <EvCard>{bones([52, 100, 80, 60])}</EvCard>
            <EvCard>{bones([52, 80, 80, 40])}</EvCard>
          </>
        ) : (
          <EvCard>
            <View
              style={{
                paddingTop: 16,
                paddingHorizontal: 8,
                paddingBottom: 12,
                gap: 4,
                alignItems: "center",
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: c.well,
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 6,
                }}
              >
                <Icon name="calendar" size={20 as IconSize} color={c.ink2} />
              </View>
              <NsText maxFontSizeMultiplier={1} style={s.title}>
                {message ??
                  cp(state === "missing" ? "d.missTitle" : "d.failTitle")}
              </NsText>
              {description || !message ? (
                <NsText
                  maxFontSizeMultiplier={1}
                  style={[s.small, { textAlign: "center", maxWidth: 300 }]}
                >
                  {description ??
                    cp(state === "missing" ? "d.missBody" : "d.failBody")}
                </NsText>
              ) : null}
              {button ? (
                <UiPressable
                  accessibilityRole="button"
                  onPress={button.onPress}
                  style={{
                    marginTop: 10,
                    height: 36,
                    paddingHorizontal: 14,
                    borderRadius: 10,
                    backgroundColor: c.acc,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <NsText
                    maxFontSizeMultiplier={1}
                    style={[s.title, { color: "#FFFFFF" }]}
                  >
                    {button.label}
                  </NsText>
                </UiPressable>
              ) : null}
            </View>
          </EvCard>
        )}
      </NsStackScreen>
      {state === "loading" && ready ? (
        <View
          style={[s.bar, { paddingBottom: Math.max(26, insets.bottom + 8) }]}
        >
          {bone("100%", 40)}
        </View>
      ) : null}
    </>
  );
}
