import Svg, { Path } from "../../../components/ui/svg";
import { NsAddButton as NsDetailButton } from "../../network-add-components";
import { useState, type ReactNode } from "react";
import {
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from "react-native";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { presentActionSheet } from "../../../components/ui";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import {
  NsAvatar,
  NsCard,
  NsSearchToolbar,
  NsTag,
  type NsTagTone,
} from "../../components";
import { NsText } from "../../NsText";

import {
  NsAddFrame,
  NsAddHeader,
  useAddNsStyles,
} from "../../network-add-components";
import { createNsStyles } from "../../theme";
import { NsBusinessCard, NsCardFan } from "./NsScanView";
import { addCopy, type AddCopyKey } from "./ns-network-add-model";
export interface NsBatchStat {
  label: string;
  value: string;
  unit: string;
  progress?: number;
  pips?: number;
}
export interface NsBatchRow {
  id: string;
  name: string;
  sub: string;
  status: string;
  tone?: NsTagTone;
  kind: string;
  twoSided?: boolean;
  action?: string;
  initial?: string;
  onPress?: () => void;
}
export interface NsBatchHeaderProps {
  title: string;
  date: string;
  tag: string;
  tone?: NsTagTone;
  sub?: string;
  stats: readonly NsBatchStat[];
}
export function NsBatchHeader(p: NsBatchHeaderProps) {
  const { s, c, dark } = useAddNsStyles();
  const { s: b } = useStyles();
  return (
    <NsCard style={s.card}>
      <View style={[s.row, { gap: 12 }]}>
        <NsCardFan />
        <View style={[s.grow, { gap: 2 }]}>
          <NsText maxFontSizeMultiplier={1} style={b.heroTitle}>
            {p.title}
          </NsText>
          <NsText maxFontSizeMultiplier={1} style={[s.text, { color: c.ink2 }]}>
            {p.date}
          </NsText>
          <View style={{ marginTop: 4, flexDirection: "row" }}>
            <NsTag label={p.tag} tone={p.tone ?? "plain"} />
          </View>
        </View>
      </View>
      {p.sub ? (
        <NsText
          maxFontSizeMultiplier={1}
          style={[s.caption, { marginTop: 10 }]}
        >
          {p.sub}
        </NsText>
      ) : null}
      <View style={b.stats}>
        {p.stats.map((stat, i) => (
          <View key={i} style={[s.grow, { gap: 1 }]}>
            <NsText
              maxFontSizeMultiplier={1}
              style={[
                s.small,
                { lineHeight: 16 },
              ]}
            >
              {stat.label}
            </NsText>
            <NsText
              maxFontSizeMultiplier={1}
              style={[b.statValue, { lineHeight: 24, marginBottom: 2 }]}
            >
              {stat.value}
              <NsText style={[b.unit, { lineHeight: undefined }]}>
                <NsText style={{ letterSpacing: -1.375 }}> </NsText>
                {stat.unit}
              </NsText>
            </NsText>
            {stat.progress !== undefined ? (
              <View style={b.track}>
                <View
                  style={[b.progress, { width: `${stat.progress * 100}%` }]}
                />
              </View>
            ) : null}
            {stat.pips ? (
              <View style={{ flexDirection: "row", gap: 3, marginTop: 4 }}>
                {Array.from({ length: stat.pips }, (_, i) => (
                  <View
                    key={i}
                    style={{
                      flex: 1,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: dark ? c.bar : c.well,
                    }}
                  />
                ))}
              </View>
            ) : null}
          </View>
        ))}
      </View>
    </NsCard>
  );
}
export interface NsScanBatchViewProps {
  phase:
    | "reading"
    | "review"
    | "done"
    | "expired"
    | "missing"
    | "cancelled"
    | "loading"
    | "uploading";
  header: NsBatchHeaderProps;
  rows: readonly NsBatchRow[];
  seats: readonly string[];
  onBack: () => void;
  onScan: () => void;
  onNetwork: () => void;
  onPlan: () => void;
  onFailed: () => void;
  onOpen: (id: string) => void;
  unreadable?: number;
  density?: readonly number[] | null;
  eventNote?: string | undefined;
  planLabel?: string;
  notice?: ReactNode;
  review?: ReactNode;
  bar?: ReactNode;
  initialOffset?: number;
  loadingRows?: number;
}
export function NsScanBatchView(p: NsScanBatchViewProps) {
  const { language, t } = useOrbitLocale();
  const cp = (key: AddCopyKey, params?: Record<string, string | number>) =>
    addCopy(language, key, params);
  const { s, c, dark } = useAddNsStyles();
  const { s: b } = useStyles();
  const [seatWidth, setSeatWidth] = useState(334);
  // CSS grid uses 1/64px tracks; its tallest square sets each row's height.
  const seatRows = Math.ceil(p.seats.length / 12);
  const cssSeatHeight = seatRows
    ? (Math.ceil(((seatWidth - 33) / 12) * 64) / 64) * seatRows +
      3 * (seatRows - 1)
    : 0;
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  async function chooseStatus() {
    const states = [...new Set(p.rows.map((row) => row.status))];
    const picked = await presentActionSheet({
      title: cp("status"),
      options: [
        { key: "all", label: t("me.all") },
        ...states.map((label, index) => ({ key: String(index), label })),
      ],
    });
    if (picked)
      setStatus(picked === "all" ? null : (states[Number(picked)] ?? null));
  }
  const stopped = ["expired", "missing", "cancelled"].includes(p.phase);
  const done = p.phase === "done";
  return (
    <NsAddFrame
      title={stopped ? cp("readTitle") : ""}
      back={cp(p.phase === "review" ? "readTitle" : "network")}
      onBack={p.onBack}
      initialOffset={p.initialOffset ?? 0}
      barFit={!done}
      bar={
        p.bar ??
        (done ? (
          <>
            <NsDetailButton
              label={cp("scanMore")}
              icon="scan"
              onPress={p.onScan}
            />
            <NsDetailButton
              label={cp("viewNetwork")}
              primary
              onPress={p.onNetwork}
            />
          </>
        ) : undefined)
      }
    >
      {p.notice}
      {stopped ? (
        <NsCard style={b.empty}>
          <View style={b.emptyIcon}>
            <Icon name="clock" size={20} color={c.ink2} />
          </View>
          <NsText
            maxFontSizeMultiplier={1}
            style={[s.bold, { transform: [{ translateX: 1 / 3 }] }]}
          >
            {cp(
              p.phase === "expired"
                ? "expiredTitle"
                : p.phase === "missing"
                  ? "missingTitle"
                  : "cancelledTitle",
            )}
          </NsText>
          <NsText maxFontSizeMultiplier={1} style={[s.caption, b.emptyBody]}>
            {cp(
              p.phase === "expired"
                ? "expiredBody"
                : p.phase === "missing"
                  ? "missingBody"
                  : "cancelledBody",
            )}
          </NsText>
          <View style={{ marginTop: 10 }}>
            <NsDetailButton
              label={cp("scanCards")}
              primary
              icon="scan"
              height={36}
              onPress={p.onScan}
            />
          </View>
        </NsCard>
      ) : (
        <>
          <NsBatchHeader {...p.header} />
          {p.phase === "review" ? (
            p.review
          ) : done ? (
            <>
              <NsCard style={s.card}>
                <NsAddHeader title={cp("density")} textOffset={2 / 3} />
                {p.density ? (
                  <View style={{ gap: 2 }}>
                    {(["d3", "d2", "d1"] as const).map((key, i) => (
                      <View key={key} style={b.densityRow}>
                        <NsText style={[s.small, { color: c.ink, width: 84 }]}>
                          {cp(key)}
                        </NsText>
                        <View style={[b.densityTrack, s.grow]}>
                          <View
                            style={{
                              height: 8,
                              borderRadius: 4,
                              backgroundColor: c.acc2,
                              width: `${((p.density![i] ?? 0) / Math.max(1, ...p.density!)) * 100}%`,
                            }}
                          />
                        </View>
                        <NsText
                          style={[
                            s.bold,
                            {
                              width: 32,
                              textAlign: "right",
                              transform: [{ translateY: 1 }],
                            },
                          ]}
                        >
                          {p.density![i]}
                        </NsText>
                      </View>
                    ))}
                  </View>
                ) : null}
                {p.eventNote ? (
                  <NsText
                    maxFontSizeMultiplier={1}
                    style={[s.caption, { marginTop: 10 }]}
                  >
                    {p.eventNote}
                  </NsText>
                ) : null}
              </NsCard>
              <NsCard style={s.card}>
                <View
                  style={{
                    height: 31,
                    marginBottom: 2,
                    justifyContent: "center",
                  }}
                >
                  <NsText
                    maxFontSizeMultiplier={1}
                    style={[
                      s.bold,
                      {
                        color: dark ? "#FFFFFF" : c.ink,
                        transform: [{ translateY: 2 / 3 }],
                      },
                    ]}
                  >
                    {cp("nextTitle")}
                  </NsText>
                </View>
                <UiPressable onPress={p.onPlan} style={b.nextRow}>
                  <View style={b.nextIcon}>
                    <Icon
                      name="flag"
                      size={15 as IconSize}
                      color={dark ? c.acc : c.accInk}
                    />
                  </View>
                  <View style={[s.grow, { gap: 1 }]}>
                    <NsText maxFontSizeMultiplier={1} style={s.bold}>
                      {p.planLabel ?? cp("nextPlan")}
                    </NsText>
                    <NsText
                      maxFontSizeMultiplier={1}
                      style={[
                        s.small,
                        { lineHeight: 16, transform: [{ translateY: 1 / 3 }] },
                      ]}
                    >
                      {cp("nextPlanSub")}
                    </NsText>
                  </View>
                  <View style={{ width: 26, alignItems: "flex-end" }}>
                    <Icon name="right" size={14 as IconSize} color={c.ink3} />
                  </View>
                </UiPressable>
                {(p.unreadable ?? 0) > 0 ? (
                  <View style={b.nextRow}>
                    <View style={b.nextIcon}>
                      <Icon
                        name="scan"
                        size={15 as IconSize}
                        color={dark ? c.acc : c.accInk}
                      />
                    </View>
                    <View style={[s.grow, { gap: 1 }]}>
                      <NsText maxFontSizeMultiplier={1} style={s.bold}>
                        {cp("nextFailed")}
                      </NsText>
                      <NsText
                        maxFontSizeMultiplier={1}
                        style={[
                          s.small,
                          {
                            lineHeight: 16,
                            transform: [{ translateY: 1 / 3 }],
                          },
                        ]}
                      >
                        {cp("nextFailedSub")}
                      </NsText>
                    </View>
                    <NsDetailButton
                      small
                      raised
                      height={24}
                      label={cp("retake")}
                      onPress={p.onFailed}
                    />
                  </View>
                ) : null}
              </NsCard>
            </>
          ) : (
            <>
              <NsCard style={s.card}>
                <NsAddHeader
                  title={cp("cellsTitle")}
                  textOffset={2 / 3}
                  rightOffset={1 / 3}
                  right={
                    <NsText
                      maxFontSizeMultiplier={1}
                      style={[s.small, { color: c.ink }]}
                    >
                      {cp("cellsNote")}
                    </NsText>
                  }
                />
                <View
                  style={b.seats}
                  onLayout={(e) => setSeatWidth(e.nativeEvent.layout.width)}
                >
                  {p.seats.map((status, i) => (
                    <View
                      key={i}
                      style={[
                        b.seat,
                        {
                          width: (seatWidth - 33) / 12,
                          height: (seatWidth - 33) / 12,
                        },
                        status
                          ? {
                              backgroundColor:
                                status === "added"
                                  ? c.acc
                                  : status === "review"
                                    ? c.ink
                                    : c.acc2,
                              boxShadow: "none",
                            }
                          : null,
                      ]}
                    />
                  ))}
                </View>
                <View style={b.legend}>
                  {(
                    [
                      ["stAdded", c.acc],
                      ["needCheck", c.ink],
                      ["stReading", c.acc2],
                      ["stQueued", "transparent"],
                    ] as const
                  ).map(([key, color]) => (
                    <View
                      key={key}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 5,
                      }}
                    >
                      <View
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: 4,
                          backgroundColor: color,
                          ...(color === "transparent"
                            ? { boxShadow: `inset 0 0 0 1px ${c.ink4}` }
                            : {}),
                        }}
                      />
                      <NsText maxFontSizeMultiplier={1} style={s.small}>
                        {cp(key)}
                      </NsText>
                    </View>
                  ))}
                </View>
              </NsCard>
              <View style={{ transform: [{ translateY: -1 / 3 }] }}>
                <NsSearchToolbar
                  value={query}
                  onChangeText={setQuery}
                  placeholder={cp("search")}
                  filterLabel={cp("status")}
                  onFilter={() => void chooseStatus()}
                  filterActive={status !== null}
                />
              </View>
              <NsCard
                style={{
                  paddingTop: 6,
                  paddingHorizontal: 14,
                  paddingBottom: 10,
                }}
              >
                {p.rows
                  .filter(
                    (row) =>
                      (!query || `${row.name} ${row.sub}`.includes(query)) &&
                      (status === null || row.status === status),
                  )
                  .map((row) => (
                    <UiPressable
                      key={row.id}
                      onPress={() => p.onOpen(row.id)}
                      disabled={!row.action}
                      style={[b.listRow, { height: row.action ? 63 : 60 }]}
                    >
                      {row.kind === "queued" ||
                      row.kind === "uploading" ||
                      row.kind === "reading" ? (
                        <View
                          style={{
                            width: 40,
                            height: 24,
                            borderRadius: 3,
                            backgroundColor: c.well,
                            boxShadow: `inset 0 0 0 ${row.kind === "reading" ? 1.5 : 1}px ${row.kind === "reading" ? c.acc : c.line2}`,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          {row.kind !== "reading" ? (
                            <Svg
                              width={12}
                              height={12}
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke={c.ink3}
                              strokeWidth={1.7}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <Path d="M6.5 3.5h7l4 4v13h-11Z" />
                              <Path d="M13.5 3.5v4h4M9 13h6M9 16.5h6" />
                            </Svg>
                          ) : null}
                        </View>
                      ) : (
                        <NsBusinessCard
                          backgroundPhaseY={
                            (cssSeatHeight + (row.action ? 0.5 : 0)) % 1
                          }
                        />
                      )}
                      <View style={[s.grow, { gap: 2 }]}>
                        <NsText
                          maxFontSizeMultiplier={1}
                          style={s.bold}
                          numberOfLines={1}
                        >
                          {row.name}
                        </NsText>
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <NsTag
                            label={row.status}
                            tone={row.tone ?? "plain"}
                          />
                          <NsText
                            maxFontSizeMultiplier={1}
                            style={[
                              s.small,
                              s.grow,
                              { transform: [{ translateY: -1 / 3 }] },
                            ]}
                            numberOfLines={1}
                          >
                            {row.sub}
                          </NsText>
                        </View>
                      </View>
                      <View style={{ alignItems: "flex-end", gap: 1 }}>
                        <NsText style={s.small}>
                          {cp(row.twoSided ? "frontBack" : "front")}
                        </NsText>
                        {row.action ? (
                          <NsDetailButton
                            label={row.action}
                            small
                            soft
                            height={24}
                            onPress={() => p.onOpen(row.id)}
                          />
                        ) : null}
                      </View>
                    </UiPressable>
                  ))}
                {Array.from({ length: p.loadingRows ?? 0 }, (_, i) => (
                  <View
                    key={`loading-${i}`}
                    style={{
                      height: 52,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 16,
                        backgroundColor: c.well,
                      }}
                    />
                    <View style={{ flex: 1, gap: 6 }}>
                      <View
                        style={{
                          height: 12,
                          borderRadius: 6,
                          backgroundColor: c.well,
                        }}
                      />
                      <View
                        style={{
                          width: "60%",
                          height: 12,
                          borderRadius: 6,
                          backgroundColor: c.well,
                        }}
                      />
                    </View>
                    <View
                      style={{
                        width: 48,
                        height: 12,
                        borderRadius: 6,
                        backgroundColor: c.well,
                      }}
                    />
                  </View>
                ))}
              </NsCard>
              <View
                style={{
                  flexDirection: "row",
                  gap: 6,
                  paddingHorizontal: 14,
                  alignItems: "flex-start",
                }}
              >
                <View style={{ marginTop: 5 / 3 }}>
                  <Icon name="clock" size={13 as IconSize} color={c.ink2} />
                </View>
                <NsText
                  style={[s.caption, { transform: [{ translateY: -1 / 3 }] }]}
                >
                  {cp("inboxNote")}
                </NsText>
              </View>
            </>
          )}
        </>
      )}
    </NsAddFrame>
  );
}
const useStyles = createNsStyles((c, dark) =>
  StyleSheet.create({
    heroTitle: {
      fontSize: 22,
      lineHeight: 28,
      color: c.ink,
      fontWeight: "600",
    },
    stats: { flexDirection: "row", gap: 12, marginTop: 16 },
    statValue: {
      fontSize: 18,
      lineHeight: 26,
      fontWeight: "600",
      color: c.ink,
    },
    unit: { fontSize: 12, lineHeight: 20, fontWeight: "400", color: c.ink2 },
    track: {
      height: 4,
      borderRadius: 2,
      backgroundColor: dark ? c.bar : c.well,
      marginTop: 4,
    },
    progress: { height: 4, borderRadius: 2, backgroundColor: c.acc },
    seats: { flexDirection: "row", flexWrap: "wrap", gap: 3 },
    seat: {
      borderRadius: 3,
      boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,.14)" : c.line2}`,
    },
    legend: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      marginTop: 8,
    },
    listRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 9,
    },
    empty: {
      paddingTop: 16,
      paddingHorizontal: 8,
      paddingBottom: 12,
      alignItems: "center",
      gap: 4,
    },
    emptyIcon: {
      height: 44,
      width: 44,
      borderRadius: 22,
      backgroundColor: c.well,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 6,
    },
    emptyBody: { maxWidth: 300, textAlign: "center" },
    densityRow: {
      height: 32,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    densityTrack: { height: 8, borderRadius: 4, backgroundColor: c.well },
    nextRow: {
      height: 48,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    nextIcon: {
      height: 32,
      width: 32,
      borderRadius: 16,
      backgroundColor: c.accSoft,
      alignItems: "center",
      justifyContent: "center",
    },
  }),
);
