import {
  NsAddButton as NsDetailButton,
  NsAddEllipsisText,
} from "../../network-add-components";
import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "../../../components/ui/svg";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsAvatar, NsCard, NsTag } from "../../components";
import { NsText } from "../../NsText";
import {
  NsAddUploadIcon,
  NsAddFrame,
  NsAddHeader,
  useAddNsStyles,
} from "../../network-add-components";
import { createNsStyles } from "../../theme";
import { nsTagDark } from "../../tokens";
import { addCopy, type AddCopyKey } from "./ns-network-add-model";
export interface NsImportMappingRow {
  header: string;
  target: string;
  example?: string;
  sparse?: string;
  onPress?: () => void;
}
export interface NsImportPreview {
  name: string;
  organization: string;
  date: string;
}
export interface NsImportReviewRow {
  id: string;
  name: string;
  organization: string;
  tag: string;
  old: string;
  next: string;
  reason: string;
  selected: boolean;
  locked?: boolean;
  onToggle: () => void;
}
export interface NsImportViewProps {
  stage: 1 | 2 | 3;
  title: string;
  source: string;
  fileName: string;
  count: number;
  exceptions: number;
  onBack: () => void;
  onPick: () => void;
  onOpenLinkedIn: () => void;
  onContinue: () => void;
  onDevice?: () => void;
  mapping: readonly NsImportMappingRow[];
  preview: readonly NsImportPreview[];
  tab: "duplicate" | "review" | "asIs";
  onTab: (value: "duplicate" | "review" | "asIs") => void;
  totals: readonly number[];
  totalHints: readonly string[];
  rows: readonly NsImportReviewRow[];
  autoMerged: number;
  onSeparate: () => void;
  onMerge: () => void;
  selected: number;
  add: number;
  merge: number;
  density?: readonly number[];
  densityNote?: string;
  busy?: boolean;
  notice?: ReactNode;
  sheet?: ReactNode;
  initialOffset?: number;
}
export function NsImportView(p: NsImportViewProps) {
  const { language, t } = useOrbitLocale();
  const cp = (key: AddCopyKey, params?: Record<string, string | number>) =>
    addCopy(language, key, params);
  const { s, c, dark } = useAddNsStyles();
  const { s: i } = useStyles();
  const stepTitle =
    p.stage === 1
      ? cp("chooseStep")
      : p.stage === 2
        ? cp("mapTitle")
        : cp("reviewTitle");
  const step =
    p.stage === 1
      ? cp("chooseStep")
      : p.stage === 2
        ? cp("mapTitle")
        : cp("reviewTitle");
  const meet = cp("meetLevel", { dots: "{dots}" }).split("{dots}");
  const steps =
    p.source === "LinkedIn"
      ? ([
          ["imLinkedinStep1", "imLinkedinStep1Ill"],
          ["imLinkedinStep2", "imLinkedinStep2Ill"],
          ["imLinkedinStep3", "imLinkedinStep3Note"],
        ] as const)
      : p.source === "CSV"
        ? ([
            ["imCsvStep1", "imCsvStep1Ill"],
            ["imCsvStep2", "imCsvStep2Ill"],
            ["imCsvStep3", "imCsvStep3Note"],
          ] as const)
        : ([
            ["imVcardStep1", "imVcardStep1Ill"],
            ["imVcardStep2", "imVcardStep2Ill"],
            ["imVcardStep3", "imVcardStep3Note"],
          ] as const);
  return (
    <>
      <NsAddFrame
        title={p.stage === 1 ? p.title : stepTitle}
        sub={
          p.stage === 1
            ? undefined
            : p.stage === 2
              ? cp("mapSub", { source: p.source, file: p.fileName, n: p.count })
              : cp("reviewSub", { source: p.source, n: p.count })
        }
        back={p.stage === 1 ? cp("network") : p.title}
        onBack={p.onBack}
        initialOffset={p.initialOffset ?? 0}
        barFit
        bar={
          p.stage === 2 ? (
            <>
              <NsDetailButton label={cp("backBtn")} onPress={p.onBack} />
              <NsDetailButton
                label={cp("toReviewN", { n: p.exceptions })}
                textOffsetX={1 / 3}
                primary
                grow
                disabled={p.busy ?? false}
                onPress={p.onContinue}
              />
            </>
          ) : p.stage === 3 ? (
            <>
              <NsDetailButton label={cp("later")} onPress={p.onBack} />
              <NsDetailButton
                label={cp(p.merge ? "commit" : "commitAdd", {
                  a: p.add,
                  m: p.merge,
                })}
                textOffsetX={1 / 3}
                primary
                grow
                disabled={p.busy ?? false}
                onPress={p.onContinue}
              />
            </>
          ) : undefined
        }
      >
        {p.notice}
        <View style={i.step}>
          <View style={[s.row, { gap: 6 }]}>
            <NsText maxFontSizeMultiplier={1} style={[s.bold, s.grow]}>
              {step}
            </NsText>
            <NsText
              maxFontSizeMultiplier={1}
              style={[
                s.small,
                { transform: [{ translateX: 1 / 3 }, { translateY: 1 }] },
              ]}
            >
              {cp("stepNext", {
                s: cp(
                  p.stage === 1
                    ? "mapTitle"
                    : p.stage === 2
                      ? "reviewTitle"
                      : "addToNetwork",
                ),
                n: p.stage,
              })}
            </NsText>
          </View>
          <View style={{ flexDirection: "row", gap: 4 }}>
            {[1, 2, 3, 4].map((n) => (
              <View
                key={n}
                style={{
                  flex: 1,
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: n <= p.stage ? c.acc : c.line2,
                }}
              />
            ))}
          </View>
        </View>
        {p.stage === 1 ? (
          <>
            <NsCard style={s.card}>
              <NsAddHeader
                textOffset={2 / 3}
                title={cp("exportSteps")}
                right={
                  p.source === "LinkedIn" ? (
                    <NsDetailButton
                      small
                      raised
                      icon="open"
                      height={24}
                      label={cp("openLinkedIn")}
                      textOffsetX={1 / 3}
                      textOffsetY={1 / 3}
                      onPress={p.onOpenLinkedIn}
                    />
                  ) : undefined
                }
              />
              <View style={{ gap: 8 }}>
                {steps.map(([title, sub], k) => (
                  <View
                    key={title}
                    style={[s.row, { alignItems: "flex-start" }]}
                  >
                    <View style={i.number}>
                      <NsText maxFontSizeMultiplier={1} style={i.numberText}>
                        {k + 1}
                      </NsText>
                    </View>
                    <View style={s.grow}>
                      <NsText maxFontSizeMultiplier={1} style={s.bold}>
                        {cp(title)}
                      </NsText>
                      <NsText maxFontSizeMultiplier={1} style={s.caption}>
                        {cp(sub)}
                      </NsText>
                    </View>
                  </View>
                ))}
              </View>
            </NsCard>
            <NsCard style={s.card}>
              <View style={i.drop}>
                <NsAddUploadIcon color={c.ink2} />
                <NsText
                  maxFontSizeMultiplier={1}
                  style={[s.bold, { transform: [{ translateX: 1 / 3 }] }]}
                >
                  {cp(
                    p.source === "LinkedIn"
                      ? "dropLinkedInM"
                      : p.source === "CSV"
                        ? "imCsvDrop"
                        : "imVcardDrop",
                  )}
                </NsText>
                <NsText
                  maxFontSizeMultiplier={1}
                  style={[s.small, { transform: [{ translateX: 1 / 3 }] }]}
                >
                  {cp(
                    p.source === "LinkedIn"
                      ? "orClick"
                      : p.source === "CSV"
                        ? "imCsvDropHint"
                        : "imVcardDropHint",
                  )}
                </NsText>
                <NsDetailButton
                  label={cp("choose")}
                  primary
                  small
                  raised
                  height={32}
                  onPress={p.onPick}
                  disabled={p.busy ?? false}
                />
              </View>
              {p.onDevice ? (
                <NsDetailButton
                  label={t("add.import.permTitle")}
                  onPress={p.onDevice}
                />
              ) : null}
            </NsCard>
            <NsCard style={s.card}>
              <NsAddHeader
                textOffset={2 / 3}
                title={cp(
                  p.source === "LinkedIn"
                    ? "aboutLinkedIn"
                    : p.source === "CSV"
                      ? "imCsvRailTitle"
                      : "imVcardRailTitle",
                )}
              />
              <NsText maxFontSizeMultiplier={1} style={s.caption}>
                {cp(
                  p.source === "LinkedIn"
                    ? "imLinkedinRailBody"
                    : p.source === "CSV"
                      ? "imCsvRailBody"
                      : "imVcardRailBody",
                )}
              </NsText>
              <View style={i.fill}>
                <View style={{ marginTop: 2 }}>
                  <Svg
                    width={14}
                    height={14}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={c.ink2}
                    strokeWidth={1.7}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <Path d="M9 17.5h6M10 20.5h4M12 3.5a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V17h5v-.6c0-.8.4-1.5 1-2A6 6 0 0 0 12 3.5Z" />
                  </Svg>
                </View>
                <View
                  accessible
                  accessibilityLabel={cp("meetLevel", { dots: cp("d2") })}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    flexDirection: "row",
                    flexWrap: "wrap",
                    alignItems: "center",
                  }}
                >
                  <NsText maxFontSizeMultiplier={1} style={s.caption}>
                    {meet[0]}
                  </NsText>
                  <View style={{ flexDirection: "row", gap: 3, marginTop: 2 }}>
                    {[0, 1, 2].map((j) => (
                      <View
                        key={j}
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: 3,
                          backgroundColor: j < 2 ? c.acc : c.line2,
                        }}
                      />
                    ))}
                  </View>
                  <NsText maxFontSizeMultiplier={1} style={s.caption}>
                    {meet[1]}
                  </NsText>
                </View>
              </View>
            </NsCard>
          </>
        ) : p.stage === 2 ? (
          <>
            <NsCard style={[s.card, { gap: 14 }]}>
              <View style={{ gap: 2 }}>
                <NsText maxFontSizeMultiplier={1} style={s.bold}>
                  {cp("mapCard")}
                </NsText>
                <NsText maxFontSizeMultiplier={1} style={s.caption}>
                  {cp("mapAuto")}
                </NsText>
              </View>
              <View style={{ gap: 12 }}>
                {p.mapping.map((row, k) => (
                  <View key={k} style={{ gap: 4 }}>
                    <View style={[s.row, { gap: 8 }]}>
                      <NsText
                        maxFontSizeMultiplier={1}
                        style={[
                          s.text,
                          s.grow,
                          { transform: [{ translateY: 1 }] },
                        ]}
                      >
                        {row.header}
                      </NsText>
                      <Icon name="right" size={14 as IconSize} color={c.ink3} />
                      <View style={s.grow}>
                        <UiPressable
                          testID={`ns-detail-select-${row.header}`}
                          accessibilityRole="button"
                          accessibilityLabel={row.header}
                          disabled={p.busy ?? false}
                          onPress={row.onPress}
                          style={{
                            height: 44,
                            borderRadius: 12,
                            backgroundColor: c.well,
                            flexDirection: "row",
                            alignItems: "center",
                            paddingHorizontal: 14,
                            gap: 8,
                          }}
                        >
                          <NsText
                            style={[
                              s.text,
                              s.grow,
                              row.target === cp("unused")
                                ? { color: c.ink2 }
                                : undefined,
                            ]}
                          >
                            {row.target}
                          </NsText>
                          {row.onPress ? (
                            <Icon
                              name="down"
                              size={14 as IconSize}
                              color={c.ink2}
                            />
                          ) : null}
                        </UiPressable>
                      </View>
                    </View>
                    {row.example !== undefined ? (
                      <NsText
                        maxFontSizeMultiplier={1}
                        style={[
                          s.small,
                          row.sparse
                            ? { transform: [{ translateX: 1 / 3 }] }
                            : undefined,
                        ]}
                        numberOfLines={1}
                      >
                        {row.sparse ? (
                          <>
                            <NsText style={{ fontSize: 12, lineHeight: 20 }}>
                              {cp("exM", { dots: "" })}
                            </NsText>
                            <NsText
                              style={{
                                fontSize: 12,
                                fontWeight: "600",
                              }}
                            >
                              {row.sparse}
                            </NsText>
                            <NsText style={{ fontSize: 12, lineHeight: 20 }}>
                              {row.example.replace(row.sparse, "").trim()}
                            </NsText>
                          </>
                        ) : /^[（(]/u.test(row.example) ? (
                          <>
                            <NsText style={{ fontSize: 12 }}>
                              {cp("exM", { dots: "" })}
                            </NsText>
                            <NsText style={{ fontSize: 12 }}>
                              {row.example}
                            </NsText>
                          </>
                        ) : (
                          cp("exM", { dots: row.example })
                        )}
                      </NsText>
                    ) : null}
                  </View>
                ))}
              </View>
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
                  style={[s.bold, { transform: [{ translateY: 2 / 3 }] }]}
                >
                  {cp("preview")}
                </NsText>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10 / 3,
                }}
              >
                <NsText style={s.caption}>
                  {cp("previewLead", { dots: "\u0001" })
                    .split("\u0001")[0]
                    ?.trimEnd()}
                </NsText>
                <View style={{ flexDirection: "row", gap: 3 }}>
                  {[0, 1, 2].map((k) => (
                    <View
                      key={k}
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: 3,
                        backgroundColor: k === 0 ? c.acc : c.line2,
                      }}
                    />
                  ))}
                </View>
                <NsText style={s.caption}>
                  {cp("previewLead", { dots: "\u0001" })
                    .split("\u0001")[1]
                    ?.trimStart()}
                </NsText>
              </View>
              {p.preview.map((row, k) => (
                <View key={k} style={i.previewRow}>
                  <NsAvatar text={row.name[0] ?? "·"} />
                  <View style={[s.grow, { gap: 2 }]}>
                    <NsText maxFontSizeMultiplier={1} style={s.bold}>
                      {row.name}
                    </NsText>
                    <NsText maxFontSizeMultiplier={1} style={s.small}>
                      {row.organization}
                    </NsText>
                  </View>
                  <View
                    style={{
                      gap: 1,
                      alignItems: "flex-end",
                      transform: [{ translateX: 1 / 3 }, { translateY: 1 / 3 }],
                    }}
                  >
                    <NsText style={s.bold}>{row.date}</NsText>
                    <NsText style={s.small}>{p.source}</NsText>
                  </View>
                </View>
              ))}
              <NsText maxFontSizeMultiplier={1} style={s.caption}>
                {cp("previewNote")}
              </NsText>
            </NsCard>
          </>
        ) : (
          <>
            <View style={[s.row, { gap: 8, alignItems: "stretch" }]}>
              {(["duplicate", "review", "asIs"] as const).map((key, k) => (
                <UiPressable
                  key={key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: p.tab === key }}
                  onPress={() => p.onTab(key)}
                  style={[
                    i.tile,
                    p.tab === key && {
                      boxShadow: `${c.lift}, inset 0 0 0 1.5px ${c.acc}`,
                    },
                  ]}
                >
                  <View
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
                        backgroundColor: key === "asIs" ? c.acc : c.ink,
                      }}
                    />
                    <NsText maxFontSizeMultiplier={1} style={s.small}>
                      {cp(
                        key === "duplicate"
                          ? "tDup"
                          : key === "review"
                            ? "tCheck"
                            : "tAsIs",
                      )}
                    </NsText>
                  </View>
                  <NsText
                    maxFontSizeMultiplier={1}
                    style={[i.tileValue, { lineHeight: 26, marginBottom: 4 }]}
                  >
                    {p.totals[k]}
                    <NsText
                      style={{ color: c.ink2, fontSize: 12, fontWeight: "400" }}
                    >
                      <NsText style={{ letterSpacing: -1.375 }}> </NsText>
                      {cp("itemsUnit")}
                    </NsText>
                  </NsText>
                  <NsAddEllipsisText style={s.small}>
                    {p.totalHints[k] ?? ""}
                  </NsAddEllipsisText>
                </UiPressable>
              ))}
            </View>
            <NsCard style={s.card}>
              <View
                style={{
                  height: 31,
                  marginBottom: 2,
                  justifyContent: "center",
                }}
              >
                <NsText
                  style={[s.bold, { transform: [{ translateY: 2 / 3 }] }]}
                >
                  {cp(
                    p.tab === "duplicate"
                      ? "dupCard"
                      : p.tab === "review"
                        ? "checkCard"
                        : "asIsCard",
                    {
                      n:
                        p.totals[
                          p.tab === "duplicate" ? 0 : p.tab === "review" ? 1 : 2
                        ] ?? 0,
                    },
                  )}
                </NsText>
              </View>
              {p.tab === "duplicate" && p.autoMerged ? (
                <NsText maxFontSizeMultiplier={1} style={s.caption}>
                  {cp("dupAutoNote", { n: p.autoMerged })}
                </NsText>
              ) : null}
              {p.rows.map((row) => (
                <View key={row.id} style={i.reviewRow}>
                  <NsAvatar text={row.name[0] ?? "·"} />
                  <View style={[s.grow, { gap: 2 }]}>
                    <NsText
                      maxFontSizeMultiplier={1}
                      style={[s.bold, { lineHeight: 20, marginBottom: 1 }]}
                    >
                      {row.name}{" "}
                      <NsText
                        style={{
                          color: c.ink2,
                          fontSize: 12,
                          fontWeight: "400",
                        }}
                      >
                        {p.tab === "duplicate"
                          ? cp("existing", { org: row.organization })
                          : ""}
                      </NsText>
                    </NsText>
                    {p.tab === "duplicate" ? (
                      <NsImportDifference row={row} />
                    ) : (
                      <NsText maxFontSizeMultiplier={1} style={s.small}>
                        {p.tab === "review" ? row.reason : row.next}
                      </NsText>
                    )}
                  </View>
                  {p.tab !== "asIs" ? (
                    <UiPressable
                      accessibilityRole="checkbox"
                      accessibilityLabel={row.name}
                      accessibilityState={{
                        checked: row.selected,
                        disabled: (row.locked || p.busy) ?? false,
                      }}
                      onPress={row.onToggle}
                      disabled={(row.locked || p.busy) ?? false}
                      style={[
                        i.check,
                        row.selected && {
                          backgroundColor: c.acc,
                          boxShadow: "none",
                        },
                      ]}
                    >
                      {row.selected ? (
                        <Icon
                          name="check"
                          size={11 as IconSize}
                          strokeWidth={3}
                          color={dark ? "#000000" : "#FFFFFF"}
                        />
                      ) : null}
                    </UiPressable>
                  ) : null}
                </View>
              ))}
              {p.tab === "duplicate" ? (
                <View style={i.actions}>
                  <NsDetailButton
                    small
                    height={24}
                    label={cp("addSeparate")}
                    textOffsetX={-1 / 3}
                    disabled={p.busy ?? false}
                    onPress={p.onSeparate}
                  />
                  <UiPressable
                    accessibilityRole="button"
                    accessibilityLabel={cp("mergeSelected", { n: p.selected })}
                    accessibilityState={{ disabled: p.busy ?? false }}
                    disabled={p.busy ?? false}
                    onPress={p.onMerge}
                    hitSlop={4}
                    style={{
                      height: 24,
                      flexDirection: "row",
                      gap: 4,
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: 6,
                      // Match the CSS auto-width after native text advances snap to the device grid.
                      paddingHorizontal: 23 / 3,
                      backgroundColor: dark ? "transparent" : c.card,
                      boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,.18)" : c.line}`,
                      opacity: p.busy ? 0.4 : 1,
                    }}
                  >
                    <Svg
                      width={12}
                      height={12}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke={c.ink}
                      strokeWidth={1.7}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <Path d="M6.5 4.5v4a4 4 0 0 0 4 4h3a4 4 0 0 1 4 4v3M17.5 4.5v4a4 4 0 0 1-2 3.5M14.5 17l3 3 3-3" />
                    </Svg>
                    <NsText
                      style={{
                        fontSize: 12,
                        lineHeight: 20,
                        fontWeight: "600",
                        color: c.ink,
                      }}
                    >
                      {cp("mergeSelected", { n: p.selected })}
                    </NsText>
                  </UiPressable>
                </View>
              ) : null}
            </NsCard>
            {p.density ? (
              <NsCard style={s.card}>
                <NsAddHeader title={cp("density")} textOffset={2 / 3} />
                <View style={{ gap: 10 }}>
                  <View style={{ gap: 2 }}>
                    {(["d3", "d2", "d1"] as const).map((key, k) => (
                      <View
                        key={key}
                        style={{
                          height: 32,
                          flexDirection: "row",
                          gap: 8,
                          alignItems: "center",
                        }}
                      >
                        <NsText style={[s.small, { color: c.ink, width: 84 }]}>
                          {cp(key)}
                        </NsText>
                        <View
                          style={{
                            height: 8,
                            borderRadius: 4,
                            backgroundColor: c.well,
                            flex: 1,
                          }}
                        >
                          <View
                            style={{
                              height: 8,
                              borderRadius: 4,
                              backgroundColor: c.acc2,
                              width: `${((p.density![k] ?? 0) / Math.max(1, ...p.density!)) * 100}%`,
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
                          {p.density![k]}
                        </NsText>
                      </View>
                    ))}
                  </View>
                  {p.densityNote ? (
                    <View style={[i.fill, { marginTop: 0 }]}>
                      <View style={{ marginTop: 2 }}>
                        <Icon
                          name="mail"
                          size={14 as IconSize}
                          color={c.ink2}
                        />
                      </View>
                      <NsText style={[s.caption, s.grow]}>
                        {p.densityNote}
                      </NsText>
                    </View>
                  ) : null}
                </View>
              </NsCard>
            ) : null}
          </>
        )}
      </NsAddFrame>
      {p.sheet}
    </>
  );
}
/** CSS inline boxes use an explicit baseline; an inline native View instead reports its bottom. */
function NsImportDifference({ row }: { row: NsImportReviewRow }) {
  const { c, dark } = useAddNsStyles();
  const [widths, setWidths] = useState<Record<string, number>>({});
  const words = (text: string) =>
    text.match(/· +|[A-Za-z0-9@_./-]+(?: +)?|[^A-Za-z0-9@_./-]/gu) ?? [];
  const regular = (text: string, strike = false) => {
    let prefix = "";
    return words(text).map((word, k) => {
      const previous = prefix;
      prefix += word;
      const current = prefix,
        id = (strike ? "old:" : "why:") + current,
        prevId = (strike ? "old:" : "why:") + previous;
      const width =
        widths[id] === undefined || (previous && widths[prevId] === undefined)
          ? undefined
          : widths[id]! - (previous ? widths[prevId]! : 0);
      return (
        <NsImportInlineSpan
          key={k}
          baseline={13}
          strike={strike}
          width={width}
          style={{
            fontSize: 12,
            lineHeight: 18,
            color: strike ? c.ink3 : c.ink2,
          }}
          measure={current.replace(/ /gu, "\u00a0")}
          onMeasure={(w) =>
            setWidths((v) => (v[id] === w ? v : { ...v, [id]: w }))
          }
        >
          {word.replace(/ /gu, "\u00a0")}
        </NsImportInlineSpan>
      );
    });
  };
  return (
    <View
      accessible
      accessibilityLabel={`${row.tag} · ${row.old} → ${row.next} · ${row.reason}`}
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "baseline",
        alignContent: "flex-start",
      }}
    >
      <View style={{ height: 20, marginRight: 6 }}>
        <View style={{ width: 0, height: 14.5 }} />
        <View
          accessible={false}
          aria-hidden
          style={{
            height: 0,
            opacity: 0,
            paddingHorizontal: 13,
            alignSelf: "flex-start",
          }}
        >
          <NsText style={{ fontSize: 12, lineHeight: 20 }}>{row.tag}</NsText>
        </View>
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            height: 20,
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            paddingHorizontal: 7,
            borderRadius: 6,
            backgroundColor: dark ? nsTagDark.bg : c.chipBg,
            boxShadow: `inset 0 0 0 1px ${dark ? nsTagDark.ring : c.chipRing}`,
          }}
        >
          <View
            style={{
              width: 7,
              height: 7,
              borderRadius: 4,
              backgroundColor: c.ink3,
            }}
          />
          <NsText
            style={{
              fontSize: 12,
              lineHeight: 20,
              color: dark ? nsTagDark.ink : c.ink,
            }}
          >
            {row.tag}
          </NsText>
        </View>
      </View>
      {regular(row.old, true)}
      <View style={{ width: 16, height: 16 }}>
        <Icon name="right" size={16} color={c.ink2} />
      </View>
      <NsImportInlineSpan
        baseline={14}
        style={{
          fontSize: 14,
          lineHeight: 18,
          fontWeight: "600",
          color: c.ink,
        }}
      >
        {row.next.replace(/ /gu, "\u00a0")}
      </NsImportInlineSpan>
      {regular("· " + row.reason)}
    </View>
  );
}
function NsImportInlineSpan({
  children,
  baseline,
  style,
  width,
  measure,
  onMeasure,
  strike = false,
}: {
  children: string;
  baseline: number;
  strike?: boolean;
  style: import("react-native").TextStyle;
  width?: number | undefined;
  measure?: string;
  onMeasure?: (width: number) => void;
}) {
  return (
    <View style={{ height: 18, ...(width === undefined ? {} : { width }) }}>
      <View style={{ width: 0, height: baseline }} />
      <View
        accessible={false}
        aria-hidden
        style={{ height: 0, opacity: 0, alignSelf: "flex-start" }}
      >
        <NsText maxFontSizeMultiplier={1} style={style}>
          {children}
        </NsText>
      </View>
      {measure ? (
        <NsText
          accessible={false}
          aria-hidden
          maxFontSizeMultiplier={1}
          style={[
            style,
            { position: "absolute", left: 0, top: 0, width: 10000, opacity: 0 },
          ]}
          onTextLayout={(e) => {
            const w = e.nativeEvent.lines[0]?.width;
            if (w !== undefined) onMeasure?.(w);
          }}
        >
          {measure}
        </NsText>
      ) : null}
      <NsText
        maxFontSizeMultiplier={1}
        style={[style, { position: "absolute", left: 0, right: 0, top: 0 }]}
      >
        {children}
      </NsText>
      {strike ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 8,
            height: 1,
            backgroundColor: style.color,
          }}
        />
      ) : null}
    </View>
  );
}
const useStyles = createNsStyles((c) =>
  StyleSheet.create({
    step: { gap: 6, height: 30 },
    number: {
      width: 24,
      height: 24,
      borderRadius: 12,
      boxShadow: `inset 0 0 0 1.5px ${c.acc}`,
      alignItems: "center",
      justifyContent: "center",
    },
    numberText: {
      transform: [{ translateY: 1 }],
      fontSize: 12,
      lineHeight: 20,
      fontWeight: "600",
      color: c.accInk,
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
    fill: {
      marginTop: 10,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 10,
      backgroundColor: c.well,
      flexDirection: "row",
      gap: 8,
    },
    previewRow: {
      height: 60,
      paddingVertical: 9,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    tile: {
      flex: 1,
      minWidth: 0,
      paddingTop: 10,
      paddingHorizontal: 10,
      paddingBottom: 9,
      borderRadius: 14,
      backgroundColor: c.card,
      boxShadow: c.lift,
      gap: 2,
    },
    tileValue: {
      fontSize: 22,
      lineHeight: 30,
      letterSpacing: -0.44,
      fontWeight: "600",
      color: c.ink,
    },
    reviewRow: { paddingVertical: 9, flexDirection: "row", gap: 10 },
    check: {
      height: 18,
      width: 18,
      borderRadius: 9,
      boxShadow: `inset 0 0 0 1.5px ${c.ink4}`,
      alignItems: "center",
      justifyContent: "center",
    },
    actions: {
      marginTop: 12,
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 8,
    },
  }),
);
