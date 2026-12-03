import {
  NsAddButton as NsDetailButton,
  NsAddEllipsisText,
} from "../../network-add-components";
import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { presentActionSheet } from "../../../components/ui";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsCard, NsTag, NsSearchToolbar } from "../../components";
import { NsButton } from "../../controls";
import { NsHuman, nsAvatarPick } from "../../human";
import { NsText } from "../../NsText";

import {
  NsAddFrame,
  NsAddNote,
  useAddNsStyles,
} from "../../network-add-components";
import { createNsStyles } from "../../theme";
import {
  addCopy,
  type NsSuggestionCard,
  type NsSuggestionDecision,
} from "./ns-network-add-model";
export interface NsSuggestionsViewProps {
  cards: readonly NsSuggestionCard[];
  sampleRows: readonly { title: string; body: string; initial: string }[];
  onBack: () => void;
  onDecision: (id: string, decision: NsSuggestionDecision) => void;
  onAll: (id: string) => void;
  onSkipAll: () => void;
  onApply: () => void;
  onText: () => void;
  onScan: () => void;
  busy?: boolean;
  notice?: ReactNode;
  initialOffset?: number;
  many?: boolean;
  count?: number;
  fieldCount?: number;
}
export function NsSuggestionsView(p: NsSuggestionsViewProps) {
  const { language, t } = useOrbitLocale();
  const cp = (
    key: Parameters<typeof addCopy>[1],
    params?: Record<string, string | number>,
  ) => addCopy(language, key, params);
  const { s, c, dark } = useAddNsStyles();
  const { s: sg } = useStyles();
  const [query, setQuery] = useState("");
  const [source, setSource] = useState<string | null>(null);
  async function chooseSource() {
    const sources = [...new Set(p.cards.map((card) => card.source))];
    const picked = await presentActionSheet({
      title: cp("sgSources"),
      options: [
        { key: "all", label: t("me.all") },
        ...sources.map((label, index) => ({ key: String(index), label })),
      ],
    });
    if (picked)
      setSource(picked === "all" ? null : (sources[Number(picked)] ?? null));
  }
  const rows = p.cards.flatMap((c) => c.rows),
    yes = rows.filter((r) => r.decision === "yes").length,
    no = rows.filter((r) => r.decision === "no").length;
  return (
    <NsAddFrame
      title={cp("sgTitle")}
      sub={
        p.cards.length
          ? cp("sgHead", {
              c: p.count ?? p.cards.length,
              r: p.fieldCount ?? rows.length,
            })
          : cp("sgIntro")
      }
      back={cp("profile")}
      onBack={p.onBack}
      initialOffset={p.initialOffset ?? 0}
      tabs={!p.cards.length}
      barFit
      note={
        p.many ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {cp("sgManyTally", {
              y: "\u0001",
              n: no,
              p: (p.fieldCount ?? rows.length) - yes - no,
            })
              .split("\u0001")[0]
              ?.trim() ? (
              <NsText style={s.caption}>
                {cp("sgManyTally", {
                  y: "\u0001",
                  n: no,
                  p: (p.fieldCount ?? rows.length) - yes - no,
                })
                  .split("\u0001")[0]
                  ?.trim()}
              </NsText>
            ) : null}
            <NsText
              style={{
                fontSize: 12,
                lineHeight: 18,
                fontWeight: "600",
                fontVariant: ["tabular-nums"],
                letterSpacing: -0.24,
                color: c.ink,
              }}
            >
              {yes}
            </NsText>
            <NsText style={s.caption}>
              {cp("sgManyTally", {
                y: "\u0001",
                n: no,
                p: (p.fieldCount ?? rows.length) - yes - no,
              })
                .split("\u0001")[1]
                ?.trim()}
            </NsText>
          </View>
        ) : undefined
      }
      bar={
        p.cards.length ? (
          <>
            <NsDetailButton
              label={cp("sgSkipAll")}
              onPress={p.onSkipAll}
              disabled={p.busy ?? false}
            />
            <NsDetailButton
              label={cp("sgApply", { n: yes })}
              primary
              grow
              onPress={p.onApply}
              disabled={p.busy ?? false}
            />
          </>
        ) : undefined
      }
    >
      {p.notice}
      {p.cards.length ? (
        <>
          {p.many ? (
            <NsSearchToolbar
              placeholder={cp("sgSearch")}
              value={query}
              onChangeText={setQuery}
              filterLabel={cp("sgFilter")}
              onFilter={() => void chooseSource()}
              filterActive={source !== null}
            />
          ) : (
            <View style={sg.progress}>
              <View style={sg.pips}>
                {rows.map((r) => (
                  <View
                    key={r.id}
                    style={[
                      sg.pip,
                      r.decision !== "pending" && { backgroundColor: c.acc },
                    ]}
                  />
                ))}
              </View>
              <NsText
                maxFontSizeMultiplier={1}
                style={[s.small, { transform: [{ translateY: -4 / 3 }] }]}
              >
                {cp("sgTally", { y: yes, n: no, p: rows.length - yes - no })}
              </NsText>
            </View>
          )}
          {p.cards
            .filter(
              (card) =>
                (!query ||
                  [card.who, card.sub, ...card.rows.map((r) => r.label)]
                    .join(" ")
                    .toLocaleLowerCase()
                    .includes(query.toLocaleLowerCase())) &&
                (source === null || card.source === source),
            )
            .map((card) => {
              const [i, b] = nsAvatarPick(card.initial, card.seed, card.self);
              return (
                <NsCard key={card.id} style={s.card}>
                  <View style={sg.person}>
                    <View
                      style={{
                        borderRadius: 16,
                        overflow: "hidden",
                        transform: [{ translateY: 1 / 3 }],
                      }}
                    >
                      <NsHuman i={i} b={b} size={32} />
                    </View>
                    <View style={[s.grow, { gap: 2 }]}>
                      <NsText
                        maxFontSizeMultiplier={1}
                        style={[s.bold, { lineHeight: 20, marginBottom: 1 }]}
                        numberOfLines={1}
                      >
                        {card.who}{" "}
                        <NsText
                          style={{
                            color: c.ink2,
                            fontSize: 12,
                            fontWeight: "400",
                          }}
                        >
                          {card.sub}
                        </NsText>
                      </NsText>
                      <NsText
                        maxFontSizeMultiplier={1}
                        style={s.small}
                        numberOfLines={1}
                      >
                        {card.source} · {card.when}
                      </NsText>
                    </View>
                    <NsDetailButton
                      label={cp("sgAcceptAll")}
                      textOffsetY={1 / 3}
                      small
                      soft
                      height={24}
                      onPress={() => p.onAll(card.id)}
                      disabled={p.busy ?? false}
                    />
                  </View>
                  {card.rows.map((row) => (
                    <View key={row.id} style={sg.item}>
                      <View style={[s.row, { height: 24, gap: 8 }]}>
                        <NsText maxFontSizeMultiplier={1} style={s.bold}>
                          {row.label}
                        </NsText>
                        <View style={s.grow} />
                        <View style={s.segment}>
                          {(["no", "yes"] as const).map((d) => (
                            <UiPressable
                              key={d}
                              accessibilityRole="button"
                              accessibilityLabel={cp(
                                d === "no" ? "sgSkip" : "sgAccept",
                              )}
                              accessibilityState={{
                                selected: row.decision === d,
                                disabled: p.busy ?? false,
                              }}
                              disabled={p.busy ?? false}
                              onPress={() =>
                                p.onDecision(
                                  row.id,
                                  row.decision === d ? "pending" : d,
                                )
                              }
                              style={[
                                s.option,
                                row.decision === d && s.optionOn,
                              ]}
                            >
                              <NsText
                                maxFontSizeMultiplier={1}
                                style={[
                                  s.optionText,
                                  row.decision === d && s.optionTextOn,
                                ]}
                              >
                                {cp(d === "no" ? "sgSkip" : "sgAccept")}
                              </NsText>
                            </UiPressable>
                          ))}
                        </View>
                      </View>
                      <NsSuggestionValue
                        value={row.next}
                        skipped={row.decision === "no"}
                      />
                      <NsText maxFontSizeMultiplier={1} style={s.caption}>
                        {cp("sgBefore", { v: row.old || cp("sgNone") })}
                      </NsText>
                    </View>
                  ))}
                  {card.why ? (
                    <NsAddNote icon="flag">
                      {cp("sgBasis", { why: card.why })}
                    </NsAddNote>
                  ) : null}
                </NsCard>
              );
            })}
        </>
      ) : (
        <NsCard style={sg.empty}>
          <View style={sg.emptyIcon}>
            <Icon name="refresh" size={20} color={c.ink2} />
          </View>
          <NsText maxFontSizeMultiplier={1} style={s.bold}>
            {cp("sgEmpty")}
          </NsText>
          <View style={sg.samples}>
            {p.sampleRows.map((row, k) => {
              const [i, b] = nsAvatarPick(row.initial, undefined);
              return (
                <View key={k} style={sg.sample}>
                  <NsHuman i={i} b={b} size={32} />
                  <View style={[s.grow, { gap: 2 }]}>
                    <NsText
                      maxFontSizeMultiplier={1}
                      style={s.bold}
                      numberOfLines={1}
                    >
                      {row.title}
                    </NsText>
                    <NsAddEllipsisText style={s.small}>
                      {row.body}
                    </NsAddEllipsisText>
                  </View>
                  <NsTag label={cp("sgSample")} tone="plain" />
                </View>
              );
            })}
          </View>
          <NsText maxFontSizeMultiplier={1} style={[s.caption, sg.emptyNote]}>
            {cp("sgEmptyNote")}
          </NsText>
          <View style={sg.emptyButtons}>
            <UiPressable
              accessibilityRole="button"
              accessibilityLabel={cp("sgFromTextM")}
              accessibilityState={{ disabled: p.busy ?? false }}
              disabled={p.busy ?? false}
              onPress={p.onText}
              hitSlop={4}
              style={{
                height: 24,
                width: 127.64,
                flexDirection: "row",
                gap: 4,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 6,
                paddingHorizontal: 8,
                backgroundColor: dark ? "transparent" : c.card,
                boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,.18)" : c.line}`,
                opacity: p.busy ? 0.4 : 1,
              }}
            >
              <View style={{ transform: [{ translateX: -1 / 3 }] }}>
                <Icon name="note" size={12} color={c.ink} />
              </View>
              <NsText
                style={{
                  fontSize: 12,
                  lineHeight: 20,
                  fontWeight: "600",
                  color: c.ink,
                  transform: [{ translateX: 1 / 3 }],
                }}
              >
                {cp("sgFromTextM")}
              </NsText>
            </UiPressable>
            <NsDetailButton
              label={cp("scanCards")}
              icon="scan"
              primary
              small
              width={116}
              height={24}
              disabled={p.busy ?? false}
              onPress={p.onScan}
            />
          </View>
        </NsCard>
      )}
    </NsAddFrame>
  );
}
/** CoreText's decoration position differs from CSS; keep one continuous line per text line. */
function NsSuggestionValue({
  value,
  skipped,
}: {
  value: string;
  skipped: boolean;
}) {
  const { s, c } = useAddNsStyles();
  const [lines, setLines] = useState<{ x: number; y: number; width: number }[]>(
    [],
  );
  return (
    <View>
      <NsText
        maxFontSizeMultiplier={1}
        lineBreakStrategyIOS="none"
        style={[s.text, skipped && { color: c.ink3 }]}
        onTextLayout={
          skipped
            ? (e) => {
                const next = e.nativeEvent.lines.map((l) => ({
                  x: l.x,
                  y: l.y,
                  width: l.width,
                }));
                setLines((v) =>
                  JSON.stringify(v) === JSON.stringify(next) ? v : next,
                );
              }
            : undefined
        }
      >
        {value}
      </NsText>
      {skipped
        ? lines.map((l, k) => (
            <View
              key={k}
              pointerEvents="none"
              style={{
                position: "absolute",
                left: l.x,
                top: l.y + 10,
                width: l.width,
                height: 1,
                backgroundColor: c.ink3,
              }}
            />
          ))
        : null}
    </View>
  );
}
const useStyles = createNsStyles((c, dark) =>
  StyleSheet.create({
    progress: {
      height: 28,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    pips: { flexDirection: "row", gap: 3 },
    pip: { width: 14, height: 6, borderRadius: 3, backgroundColor: c.well },
    person: {
      paddingVertical: 9,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    item: { paddingVertical: 8, paddingLeft: 42, gap: 2 },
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
    samples: { opacity: 0.45, alignSelf: "stretch" },
    sample: {
      height: 60,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 9,
    },
    emptyNote: { maxWidth: 300, textAlign: "center" },
    emptyButtons: { marginTop: 10, flexDirection: "row", gap: 8 },
    search: {
      height: 32,
      borderRadius: 999,
      backgroundColor: c.card,
      boxShadow: c.liftSm,
      paddingHorizontal: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    filter: {
      height: 40,
      width: 40,
      borderRadius: 12,
      backgroundColor: c.card,
      boxShadow: c.liftSm,
      alignItems: "center",
      justifyContent: "center",
    },
  }),
);
