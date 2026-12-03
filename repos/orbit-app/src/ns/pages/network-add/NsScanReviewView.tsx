import { NsAddButton as NsDetailButton } from "../../network-add-components";
import { useEffect, useState, type ReactNode } from "react";
import {
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from "react-native";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsAvatar, NsCard, NsTag } from "../../components";
import { NsText } from "../../NsText";

import { NsAddHeader, useAddNsStyles } from "../../network-add-components";
import { createNsStyles } from "../../theme";
import { NsBusinessCard } from "./NsScanView";
import type { NsBatchRow } from "./NsScanBatchView";
import { addCopy, type AddCopyKey } from "./ns-network-add-model";
export interface NsCompareRow {
  key: string;
  label: string;
  old: string;
  next: string;
  difference?: string;
}
export interface NsScanReviewViewProps {
  id: string;
  name: string;
  sequence: number;
  duplicate: boolean;
  reason: string;
  comparison: readonly NsCompareRow[];
  rows: readonly NsBatchRow[];
  same: boolean;
  twoSided: boolean;
  onSame: (same: boolean) => void;
  onSkip: () => void;
  onOpen: (id: string) => void;
  onNetwork: () => void;
  photoVersion?: string;
  photo?: ImageSourcePropType;
  backPhoto?: ImageSourcePropType;
  fixturePhoto?: boolean;
  editor?: ReactNode;
  failureActions?: ReactNode;
  notice?: ReactNode;
}
export function NsScanReviewView(p: NsScanReviewViewProps) {
  const { language, t } = useOrbitLocale();
  const cp = (key: AddCopyKey, params?: Record<string, string | number>) =>
    addCopy(language, key, params);
  const { s, c, dark } = useAddNsStyles();
  const { s: r } = useStyles();
  const [side, setSide] = useState("front");
  const [compareWidth, setCompareWidth] = useState(334);
  const colWidth = (compareWidth - 60) / 2;
  const [expanded, setExpanded] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoAttempt, setPhotoAttempt] = useState(0);
  useEffect(() => setPhotoFailed(false), [p.photoVersion, side]);
  const photo = side === "front" ? p.photo : p.backPhoto;
  return (
    <>
      <NsCard style={s.card}>
        <NsAddHeader
          textOffset={2 / 3}
          rightOffset={1 / 3}
          title={cp(p.duplicate ? "possibleDup" : "needsLook", {
            name: p.name,
          })}
          right={
            <NsText
              maxFontSizeMultiplier={1}
              style={[
                s.small,
                {
                  color: c.ink,
                  transform: [{ translateX: 1 / 3 }],
                  fontWeight: "600",
                  letterSpacing: -0.24,
                  fontVariant: ["tabular-nums"],
                },
              ]}
            >
              {cp("nth", { n: p.sequence })}
            </NsText>
          }
        />
        <View style={s.stack}>
          <NsText maxFontSizeMultiplier={1} style={s.caption}>
            {cp("compareHint")}
          </NsText>
          {p.fixturePhoto ? (
            <NsBusinessCard
              width={334}
              height={334 / 1.75}
              large
              label={cp(side === "front" ? "front" : "back")}
              back={side === "back"}
            />
          ) : photo && !photoFailed ? (
            <Image
              key={`${side}:${p.photoVersion ?? ""}:${photoAttempt}`}
              source={photo}
              onError={() => setPhotoFailed(true)}
              style={{ width: "100%", aspectRatio: 1.75, borderRadius: 8 }}
              resizeMode="contain"
            />
          ) : (
            <View style={r.noPhoto}>
              <NsText style={s.small}>
                {photoFailed ? cp("photoError") : cp("photoNone")}
              </NsText>
              {photoFailed ? (
                <NsDetailButton
                  label={cp("retry")}
                  small
                  height={24}
                  onPress={() => {
                    setPhotoFailed(false);
                    setPhotoAttempt((n) => n + 1);
                  }}
                />
              ) : null}
            </View>
          )}
          {p.twoSided ? (
            <View style={{ flexDirection: "row" }}>
              <View style={s.segment}>
                {(["front", "back"] as const).map((key) => (
                  <UiPressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityLabel={cp(key)}
                    onPress={() => {
                      setSide(key);
                      setPhotoFailed(false);
                    }}
                    style={[s.option, side === key && s.optionOn]}
                  >
                    <NsText
                      maxFontSizeMultiplier={1}
                      style={[s.optionText, side === key && s.optionTextOn]}
                    >
                      {cp(key)}
                    </NsText>
                  </UiPressable>
                ))}
              </View>
            </View>
          ) : null}
          <View style={r.banner}>
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: c.card,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon
                name="users"
                size={14 as IconSize}
                color={dark ? c.acc : c.accInk}
              />
            </View>
            <View style={[s.grow, { gap: 2 }]}>
              <NsText maxFontSizeMultiplier={1} style={s.bold}>
                {p.duplicate ? cp("maybeInNetwork") : p.reason}
              </NsText>
              {p.duplicate ? (
                <NsText maxFontSizeMultiplier={1} style={s.caption}>
                  {p.reason}
                </NsText>
              ) : null}
            </View>
          </View>
          {p.duplicate ? (
            <>
              <View
                style={r.compare}
                onLayout={(e) => setCompareWidth(e.nativeEvent.layout.width)}
              >
                <View style={r.compareRow}>
                  <View style={{ width: 44 }} />
                  <NsText
                    maxFontSizeMultiplier={1}
                    style={[r.compareText, { width: colWidth, color: c.ink3 }]}
                  >
                    {cp("inNetwork")}
                  </NsText>
                  <NsText
                    maxFontSizeMultiplier={1}
                    style={[r.compareText, { width: colWidth, color: c.ink3 }]}
                  >
                    {cp("thisCard")}
                  </NsText>
                </View>
                {p.comparison.map((row) => (
                  <View key={row.key} style={r.compareRow}>
                    <NsText
                      maxFontSizeMultiplier={1}
                      style={[r.compareText, { width: 44, color: c.ink2 }]}
                    >
                      {row.label}
                    </NsText>
                    <NsText
                      maxFontSizeMultiplier={1}
                      lineBreakStrategyIOS="none"
                      style={[
                        r.compareText,
                        {
                          width: colWidth,
                          ...(!row.old ? { color: c.ink3 } : {}),
                        },
                      ]}
                    >
                      {row.old.replace(/@/gu, "@\u200b") || "—"}
                    </NsText>
                    <View
                      style={[{ width: colWidth }, row.difference && r.diff]}
                    >
                      <NsText
                        maxFontSizeMultiplier={1}
                        lineBreakStrategyIOS="none"
                        style={[r.compareText, !row.next && { color: c.ink3 }]}
                      >
                        {row.next.replace(/@/gu, "@\u200b") || "—"}
                      </NsText>
                      {row.difference ? (
                        <NsText
                          maxFontSizeMultiplier={1}
                          style={[
                            r.compareText,
                            {
                              color: dark ? c.acc : c.accInk,
                              fontWeight: "600",
                            },
                          ]}
                        >
                          {row.difference}
                        </NsText>
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
              <View>
                {([true, false] as const).map((same) => (
                  <UiPressable
                    key={String(same)}
                    accessibilityRole="radio"
                    accessibilityLabel={cp(same ? "same" : "other")}
                    accessibilityState={{ checked: p.same === same }}
                    onPress={() => p.onSame(same)}
                    style={r.pick}
                  >
                    <View style={{ width: 20 }}>
                      <View
                        style={[
                          r.radio,
                          p.same === same && {
                            backgroundColor: c.acc,
                            boxShadow: "none",
                          },
                        ]}
                      >
                        {p.same === same ? <View style={r.radioDot} /> : null}
                      </View>
                    </View>
                    <View style={[s.grow, { gap: 2 }]}>
                      <NsText maxFontSizeMultiplier={1} style={s.bold}>
                        {cp(same ? "same" : "other")}
                      </NsText>
                      <NsText maxFontSizeMultiplier={1} style={s.caption}>
                        {cp(same ? "sameSub" : "otherSub")}
                      </NsText>
                    </View>
                    <View style={{ width: 0 }} />
                  </UiPressable>
                ))}
              </View>
            </>
          ) : (
            p.editor
          )}
          {p.failureActions}
          {p.notice}
        </View>
        {p.duplicate ? (
          <View style={r.actions}>
            <NsDetailButton
              label={cp(expanded ? "hideFix" : "seeFix")}
              small
              height={24}
              icon="pen"
              onPress={() => setExpanded((v) => !v)}
            />
            <NsDetailButton
              label={cp("leaveOut")}
              small
              height={24}
              onPress={p.onSkip}
            />
          </View>
        ) : null}
        {p.duplicate && expanded ? p.editor : null}
      </NsCard>
      <NsCard style={s.card}>
        <View
          style={{
            height: 31,
            marginBottom: 2,
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <NsText
            maxFontSizeMultiplier={1}
            style={[s.bold, s.grow, { transform: [{ translateY: -1 / 3 }] }]}
          >
            {cp("queueTitle")}
          </NsText>
          <NsText
            maxFontSizeMultiplier={1}
            style={[
              s.small,
              { color: c.ink, transform: [{ translateY: -1 / 3 }] },
            ]}
          >
            {cp("topDown")}
          </NsText>
        </View>
        {p.rows.map((row) => (
          <UiPressable
            key={row.id}
            onPress={() => p.onOpen(row.id)}
            style={[r.queueRow, row.id === p.id && r.activeRow]}
          >
            <NsAvatar text={row.initial ?? row.name.trim()[0] ?? "·"} />
            <View style={[s.grow, { gap: 2 }]}>
              <NsText maxFontSizeMultiplier={1} style={s.bold}>
                {row.name}
              </NsText>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
              >
                <NsTag label={row.status} tone={row.tone ?? "plain"} />
                <NsText
                  maxFontSizeMultiplier={1}
                  style={[s.small, s.grow]}
                  numberOfLines={1}
                >
                  {row.sub}
                </NsText>
              </View>
            </View>
          </UiPressable>
        ))}
      </NsCard>
      <NsCard style={s.card}>
        <NsAddHeader
          title={cp("addedAsIs")}
          right={
            <UiPressable
              accessibilityRole="button"
              accessibilityLabel={cp("viewNetwork")}
              onPress={p.onNetwork}
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
            >
              <NsText
                style={[s.small, { transform: [{ translateY: -2 / 3 }] }]}
              >
                {cp("viewNetwork")}
              </NsText>
              <Icon name="right" size={13 as IconSize} color={c.ink2} />
            </UiPressable>
          }
        />
        <NsText maxFontSizeMultiplier={1} style={s.caption}>
          {cp("stopAnytime")}
        </NsText>
      </NsCard>
    </>
  );
}
const useStyles = createNsStyles((c) =>
  StyleSheet.create({
    noPhoto: {
      width: "100%",
      aspectRatio: 1.75,
      borderRadius: 8,
      backgroundColor: c.well,
      alignItems: "center",
      justifyContent: "center",
    },
    banner: {
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: c.well,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    compare: { gap: 8 },
    compareRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
    compareText: { fontSize: 12, lineHeight: 18, color: c.ink },
    diff: {
      paddingVertical: 2,
      paddingHorizontal: 6,
      marginVertical: -2,
      backgroundColor: c.accSoft,
      borderRadius: 6,
    },
    pick: {
      paddingVertical: 6,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      minHeight: 52,
    },
    radio: {
      height: 16,
      width: 16,
      borderRadius: 8,
      boxShadow: `inset 0 0 0 1.5px ${c.line2}`,
      alignItems: "center",
      justifyContent: "center",
    },
    radioDot: {
      height: 6,
      width: 6,
      borderRadius: 3,
      backgroundColor: "#FFFFFF",
    },
    actions: {
      marginTop: 12,
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 8,
    },
    queueRow: {
      height: 60,
      paddingVertical: 9,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    activeRow: {
      marginHorizontal: -8,
      paddingHorizontal: 8,
      borderRadius: 10,
      backgroundColor: c.accSoft,
    },
  }),
);
