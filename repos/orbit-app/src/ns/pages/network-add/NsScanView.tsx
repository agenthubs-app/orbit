import Svg, { G, Path, Rect } from "../../../components/ui/svg";
import { NsAddButton as NsDetailButton } from "../../network-add-components";
import { useRef, useState, type ReactNode } from "react";
import { View, StyleSheet } from "react-native";
import {
  Icon,
  type IconName,
  type IconSize,
} from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsCard } from "../../components";

import { NsText } from "../../NsText";
import {
  NsAddFrame,
  NsAddHeader,
  useAddNsStyles,
} from "../../network-add-components";
import { createNsStyles } from "../../theme";
import { addCopy, type AddCopyKey } from "./ns-network-add-model";
export interface NsScanTrayCard {
  id: string;
  number: string;
  paired: boolean;
}
export interface NsScanViewProps {
  maxPhotos: number;
  cards: readonly NsScanTrayCard[];
  pairs: readonly boolean[];
  photos: number;
  onBack: () => void;
  onPick: () => void;
  onStart: () => void;
  onPair: (id: string) => void;
  onUnpair: (id: string) => void;
  onOther: (kind: string) => void;
  previous?: { onOpen: () => void; progress?: string };
  busy?: boolean;
  notice?: ReactNode;
  initialOffset?: number;
  showAll?: boolean;
  onShowAll?: () => void;
}
export function NsBusinessCard({
  width = 40,
  height = 24,
  back = false,
  label,
  large = false,
  backgroundPhaseY = 0,
}: {
  width?: number;
  height?: number;
  back?: boolean;
  label?: string;
  large?: boolean;
  backgroundPhaseY?: number;
}) {
  const { s, c, dark } = useCardStyles();
  const cardRef = useRef<View>(null);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const cssY = Math.round(origin.y - backgroundPhaseY) + backgroundPhaseY;
  const bars = back
    ? [
        [0.43, 0.2584, 0.14, 0.24, c.acc],
        [0.3, 0.6768, 0.4, 0.06, "#B4B0BA"],
      ]
    : [
        [0.0744, 0.273, 0.38, 0.09, "#3A3640"],
        [0.0888, 0.4324, 0.26, 0.06, "#9A96A0"],
        [0.0624, 0.7144, 0.48, 0.06, "#B4B0BA"],
        [0.7744, 0.144, 0.12, 0.2, c.acc],
      ];
  return (
    <View
      ref={cardRef}
      onLayout={() => {
        cardRef.current?.measureInWindow((x, y) => {
          if (cardRef.current)
            setOrigin((v) => (v.x === x && v.y === y ? v : { x, y }));
        });
      }}
      style={[s.card, { width, height }, large && s.large]}
    >
      {bars.map(([x, y, w, h, color], i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            // CSS backgrounds snap in page coordinates before the percentage-sized gradient is painted.
            left: Math.round(origin.x + Number(x) * width) - origin.x,
            top: Math.round(cssY + Number(y) * height) - origin.y,
            width: Number(w) * width,
            height: Number(h) * height,
            backgroundColor: String(color),
          }}
        />
      ))}
      {large && !dark ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: 8, borderWidth: 1, borderColor: c.line2 },
          ]}
        />
      ) : null}
      {label ? (
        <View
          style={[
            s.label,
            large && { left: 8, bottom: 8, paddingHorizontal: 6 },
          ]}
        >
          <NsText
            maxFontSizeMultiplier={1}
            style={[s.labelText, large && { lineHeight: 20 }]}
          >
            {label}
          </NsText>
        </View>
      ) : null}
    </View>
  );
}
export function NsCardFan({ large = false }: { large?: boolean }) {
  const { s, c } = useCardStyles();
  const width = large ? 64 : 40,
    height = large ? 38 : 24;
  const left = large ? 14 : 8,
    top = large ? 16 : 12;
  const fanWidth = large ? 96 : 56,
    fanHeight = large ? 72 : 48;
  const cards = [
    { angle: -12, x: -4, y: -2 },
    { angle: -2, x: 0, y: 0 },
    { angle: 9, x: 6, y: 4 },
  ];
  return (
    <View style={{ width: fanWidth, height: fanHeight }}>
      {cards.map((card, i) => {
        const layers =
          i === 1
            ? [
                [0.43, 0.2584, 0.14, 0.24, c.acc],
                [0.3, 0.6768, 0.4, 0.06, "#B4B0BA"],
              ]
            : [
                [0.0744, 0.273, 0.38, 0.09, "#3A3640"],
                [0.0888, 0.4324, 0.26, 0.06, "#9A96A0"],
                [0.0624, 0.7144, 0.48, 0.06, "#B4B0BA"],
                [0.7744, 0.144, 0.12, 0.2, c.acc],
              ];
        return (
          <View key={i} style={StyleSheet.absoluteFill} pointerEvents="none">
            <View
              style={{
                position: "absolute",
                left,
                top,
                transform: [
                  { rotate: `${card.angle}deg` },
                  { translateX: card.x },
                  { translateY: card.y },
                ],
              }}
            >
              <View style={[s.card, { width, height }]} />
            </View>
            <Svg
              width={fanWidth + 16}
              height={fanHeight + 16}
              viewBox={`-8 -8 ${fanWidth + 16} ${fanHeight + 16}`}
              style={{ position: "absolute", left: -8, top: -8 }}
              accessible={false}
            >
              <G
                transform={`translate(${left + width / 2} ${top + height / 2}) rotate(${card.angle}) translate(${card.x} ${card.y}) translate(${-width / 2} ${-height / 2})`}
              >
                <Rect width={width} height={height} rx={3} fill="#FBFBFA" />
                {layers.map(([x, y, w, h, color], k) => (
                  <Rect
                    key={k}
                    x={Math.round(Number(x) * width)}
                    y={Math.round(Number(y) * height)}
                    // CSS background tiles clip the gradient to the rounded paint size before rotation.
                    width={Math.min(Number(w) * width, Math.round(Number(w) * width))}
                    height={Math.min(Number(h) * height, Math.round(Number(h) * height))}
                    fill={String(color)}
                  />
                ))}
                <Rect
                  x={0.5}
                  y={0.5}
                  width={width - 1}
                  height={height - 1}
                  rx={2.5}
                  fill="none"
                  stroke="rgba(0,0,0,.05)"
                  strokeWidth={1}
                />
              </G>
            </Svg>
          </View>
        );
      })}
    </View>
  );
}
export function NsScanView(p: NsScanViewProps) {
  const { language } = useOrbitLocale();
  const cp = (key: AddCopyKey, params?: Record<string, string | number>) =>
    addCopy(language, key, params);
  const { s, c, dark } = useAddNsStyles();
  const { s: m } = useStyles();
  const staged = p.cards.length > 0;
  const steps = (pairs: readonly [AddCopyKey, AddCopyKey][]) => (
    <View style={{ gap: 8 }}>
      {pairs.map(([a, b], i) => (
        <View key={a} style={[s.row, { alignItems: "flex-start" }]}>
          <View style={m.step}>
            <NsText maxFontSizeMultiplier={1} style={m.stepText}>
              {i + 1}
            </NsText>
          </View>
          <View style={s.grow}>
            <NsText maxFontSizeMultiplier={1} style={s.bold}>
              {cp(a)}
            </NsText>
            <NsText maxFontSizeMultiplier={1} style={s.caption}>
              {cp(b)}
            </NsText>
          </View>
        </View>
      ))}
    </View>
  );
  return (
    <NsAddFrame
      title={cp(staged ? "trayTitle" : "scanTitle")}
      sub={cp(staged ? "traySub" : "scanSub", { max: p.maxPhotos })}
      back={cp(staged ? "scanTitle" : "network")}
      onBack={p.onBack}
      initialOffset={p.initialOffset ?? 0}
      bar={
        staged ? (
          <>
            <NsDetailButton label={cp("cancel")} onPress={p.onBack} />
            <NsDetailButton
              label={cp("startRead", { n: p.photos })}
              primary
              grow
              disabled={p.busy ?? false}
              onPress={p.onStart}
            />
          </>
        ) : undefined
      }
      barFit
      note={
        staged ? (
          <NsText maxFontSizeMultiplier={1} style={s.caption}>
            {cp("keepsReading")}
          </NsText>
        ) : undefined
      }
    >
      {p.notice}
      {!staged && p.previous ? (
        <NsCard
          style={[
            s.row,
            { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12 },
          ]}
        >
          <View
            style={{
              width: 28,
              height: 28,
              borderRadius: 14,
              backgroundColor: dark ? c.bar : c.accSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="refresh" size={14 as IconSize} color={c.accInk} />
          </View>
          <View style={[s.grow, { gap: 2 }]}>
            <NsText maxFontSizeMultiplier={1} style={s.bold}>
              {cp("activeBatch")}
            </NsText>
            {p.previous.progress ? (
              <NsText maxFontSizeMultiplier={1} style={s.caption}>
                {p.previous.progress}
              </NsText>
            ) : null}
          </View>
          <NsDetailButton
            small
            raised
            height={24}
            label={cp("open")}
            onPress={p.previous.onOpen}
          />
        </NsCard>
      ) : null}
      {staged ? (
        <>
          <NsCard style={[s.card, { gap: 4 }]}>
            <NsText maxFontSizeMultiplier={1} style={m.kicker}>
              {cp("beforeRead")}
            </NsText>
            <NsText
              maxFontSizeMultiplier={1}
              style={[s.text, { lineHeight: 22 }]}
            >
              {cp("beforeReadSay")}
            </NsText>
            <NsText maxFontSizeMultiplier={1} style={s.caption}>
              {cp("beforeReadWhy")}
            </NsText>
            <View style={{ marginTop: 10 }}>
              <View style={{ flexDirection: "row", gap: 3 }}>
                {p.pairs.map((pair, i) => (
                  <View
                    key={i}
                    style={{
                      height: 14,
                      borderRadius: 3,
                      flex: pair ? 2 : 1,
                      backgroundColor: pair ? c.acc : c.acc2,
                    }}
                  />
                ))}
              </View>
              <View style={[s.row, { marginTop: 8, gap: 14 }]}>
                {[
                  [cp("frontBack"), c.acc],
                  [cp("frontOnly"), c.acc2],
                ].map(([label, color]) => (
                  <View
                    key={label}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                    }}
                  >
                    <View
                      style={{
                        height: 7,
                        width: 7,
                        borderRadius: 4,
                        backgroundColor: color,
                      }}
                    />
                    <NsText style={s.small}>{label}</NsText>
                  </View>
                ))}
                <NsText style={s.small}>{cp("oneCellOne")}</NsText>
              </View>
            </View>
          </NsCard>
          <NsCard style={s.card}>
            <View style={m.tray}>
              {p.cards.slice(0, p.showAll ? p.cards.length : 7).map((card) => (
                <View key={card.id} style={[m.tile, card.paired && m.pair]}>
                  <View style={{ flexDirection: "row", padding: 2, gap: 6 }}>
                    <NsBusinessCard
                      width={64}
                      height={38}
                      label={cp("front")}
                    />
                    {card.paired ? (
                      <NsBusinessCard
                        width={64}
                        height={38}
                        back
                        label={cp("back")}
                      />
                    ) : null}
                  </View>
                  <View
                    style={{
                      gap: 6,
                      alignItems: card.paired ? "flex-end" : "flex-start",
                    }}
                  >
                    <View style={{ flexDirection: "row", gap: 4 }}>
                      <NsText
                        maxFontSizeMultiplier={1}
                        style={[
                          s.small,
                          {
                            color: c.ink,
                            fontWeight: "600",
                            transform: [{ translateX: 1 / 3 }],
                          },
                        ]}
                      >
                        {card.number}
                      </NsText>
                      <NsText maxFontSizeMultiplier={1} style={s.small}>
                        {cp(card.paired ? "frontBack" : "frontOnly")}
                      </NsText>
                    </View>
                    <NsDetailButton
                      label={cp(card.paired ? "unpair" : "pairBack")}
                      small
                      raised
                      height={24}
                      onPress={() =>
                        card.paired ? p.onUnpair(card.id) : p.onPair(card.id)
                      }
                      disabled={p.busy ?? false}
                    />
                  </View>
                </View>
              ))}
              <UiPressable
                accessibilityRole="button"
                accessibilityLabel={cp("addMore")}
                onPress={p.onPick}
                style={m.slot}
              >
                <View style={{ transform: [{ translateX: 1 / 3 }] }}>
                  <Icon name="plus" size={16} color={c.ink2} />
                </View>
                <NsText maxFontSizeMultiplier={1} style={s.small}>
                  {cp("addMore")}
                </NsText>
              </UiPressable>
            </View>
            {p.cards.length > 7 && !p.showAll ? (
              <NsDetailButton
                label={cp("more")}
                onPress={p.onShowAll ?? p.onPick}
              />
            ) : null}
          </NsCard>
          <NsCard style={s.card}>
            <NsAddHeader title={cp("trayTips")} textOffset={2 / 3} />
            {steps([
              ["tipPair", "tipPairSub"],
              ["tipOne", "tipOneLong"],
              ["tipTurn", "tipTurnSub"],
            ])}
          </NsCard>
        </>
      ) : (
        <>
          <NsCard style={[s.card, { gap: 14 }]}>
            <View style={m.drop}>
              <NsCardFan large />
              <NsText maxFontSizeMultiplier={1} style={s.bold}>
                {cp("dropTitleM")}
              </NsText>
              <NsText
                maxFontSizeMultiplier={1}
                style={[s.small, { textAlign: "center" }]}
              >
                {cp("dropHint", { max: p.maxPhotos })}
              </NsText>
              <NsDetailButton
                label={cp("choose")}
                primary
                small
                raised
                height={32}
                onPress={p.onPick}
              />
            </View>
            {steps([
              ["tipLight", "tipLightSub"],
              ["tipOne", "tipOneSub"],
              ["tipBack", "tipBackSub"],
            ])}
          </NsCard>
          <NsCard style={s.card}>
            <NsAddHeader title={cp("after")} textOffset={2 / 3} />
            {steps([
              ["afterRead", "afterReadSub"],
              ["afterCheck", "afterCheckSub"],
              ["afterAdd", "afterAddSub"],
            ])}
          </NsCard>
          <NsCard style={s.card}>
            <View style={{ marginBottom: -8 }}>
              <NsAddHeader title={cp("otherWays")} textOffset={2 / 3} />
            </View>
            {(
              [
                ["manual", "pen", "wayManual", "wayManualSub"],
                ["linkedin", "link", "wayLinkedIn", "wayLinkedInSub"],
                ["contacts", "mobile", "wayVcard", "wayVcardSub"],
                ["csv", "list", "wayCsv", "wayCsvSub"],
                ["events", "ticket", "wayEvent", "wayEventSub"],
              ] as const
            ).map(([kind, icon, title, sub]) => (
              <UiPressable
                key={kind}
                onPress={() => p.onOther(kind)}
                style={m.method}
              >
                <View style={m.methodIcon}>
                  {icon === "mobile" ? (
                    <Svg
                      width={15}
                      height={15}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke={dark ? c.acc : c.accInk}
                      strokeWidth={1.7}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <Rect x={7} y={2.5} width={10} height={19} rx={2.5} />
                      <Path d="M11 18.5h2" />
                    </Svg>
                  ) : (
                    <View
                      style={
                        icon === "pen"
                          ? { transform: [{ translateX: 1 / 3 }] }
                          : undefined
                      }
                    >
                      <Icon
                        name={icon}
                        size={15 as IconSize}
                        color={dark ? c.acc : c.accInk}
                      />
                    </View>
                  )}
                </View>
                <View
                  style={[
                    s.grow,
                    { gap: 1, transform: [{ translateY: 1 / 3 }] },
                  ]}
                >
                  <NsText maxFontSizeMultiplier={1} style={s.bold}>
                    {cp(title)}
                  </NsText>
                  <NsText
                    maxFontSizeMultiplier={1}
                    style={[s.small, { lineHeight: 16 }]}
                  >
                    {cp(sub)}
                  </NsText>
                </View>
                <Icon name="right" size={14 as IconSize} color={c.ink3} />
              </UiPressable>
            ))}
            <NsText maxFontSizeMultiplier={1} style={s.caption}>
              {cp("waysNote")}
            </NsText>
          </NsCard>
        </>
      )}
    </NsAddFrame>
  );
}
const useCardStyles = createNsStyles((c) =>
  StyleSheet.create({
    card: {
      borderRadius: 3,
      backgroundColor: "#FBFBFA",
      boxShadow:
        "0 2px 5px -1px rgba(0,0,0,.28), inset 0 0 0 1px rgba(0,0,0,.05)",
    },
    large: { borderRadius: 8, boxShadow: "none" },
    label: {
      position: "absolute",
      left: 3,
      bottom: 3,
      paddingHorizontal: 4,
      borderRadius: 3,
      backgroundColor: "rgba(19,18,24,.62)",
    },
    labelText: { fontSize: 12, lineHeight: 16, color: "#FFFFFF" },
  }),
);
const useStyles = createNsStyles((c) =>
  StyleSheet.create({
    step: {
      height: 24,
      width: 24,
      borderRadius: 12,
      boxShadow: `inset 0 0 0 1.5px ${c.acc}`,
      alignItems: "center",
      justifyContent: "center",
    },
    stepText: {
      fontSize: 12,
      lineHeight: 20,
      transform: [{ translateY: 1 }],
      color: c.accInk,
      fontWeight: "600",
    },
    drop: {
      borderRadius: 12,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: c.line2,
      paddingVertical: 28,
      paddingHorizontal: 20,
      gap: 8,
      alignItems: "center",
    },
    kicker: {
      color: c.accInk,
      fontSize: 12,
      lineHeight: 16,
      fontWeight: "600",
    },
    tray: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    tile: {
      width: "48.8%",
      padding: 10,
      borderRadius: 12,
      backgroundColor: c.well,
      gap: 8,
      alignItems: "flex-start",
    },
    pair: { width: "100%", flexDirection: "row", alignItems: "center" },
    slot: {
      width: "48.8%",
      height: 68,
      borderRadius: 14,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: c.line2,
      alignItems: "center",
      justifyContent: "center",
      gap: 2,
    },
    method: { height: 48, flexDirection: "row", alignItems: "center", gap: 12 },
    methodIcon: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: c.accSoft,
      alignItems: "center",
      justifyContent: "center",
    },
  }),
);
