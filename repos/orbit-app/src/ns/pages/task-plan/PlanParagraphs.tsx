import { useMemo, useState } from "react";
import { Platform, StyleSheet, View, type TextLayoutLine } from "react-native";

import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { markedPieces, type MarkedPiece } from "../../../screens/plan/plan-home-v3-model";
import { NsText } from "../../NsText";
import { usePlanStyles } from "../../task-plan-components";
import type { NsPlanPrep } from "./ns-task-plan-model";

type Draft = NsPlanPrep["draft"];
type Line = Pick<TextLayoutLine, "text" | "x" | "y">;

function DraftRuns({ pieces, nativeUnderline = false }: { pieces: MarkedPiece[]; nativeUnderline?: boolean }) {
  const { s } = usePlanStyles();
  return pieces.map((piece, index) => (
    <NsText key={index} style={[s.p14, nativeUnderline && piece.marked && s.under]}>
      {piece.text}
    </NsText>
  ));
}

/** The 14/22 Inter strut puts the browser's 1pt underline at 17pt. */
export function PlanDraftText({ draft }: { draft: Draft }) {
  const { language } = useOrbitLocale();
  return <MeasuredPlanDraft key={JSON.stringify([language, draft.text, draft.marks])} draft={draft} />;
}

function MeasuredPlanDraft({ draft }: { draft: Draft }) {
  const { s, c } = usePlanStyles();
  const [lines, setLines] = useState<Line[]>([]);
  const [widths, setWidths] = useState<Record<string, number>>({});
  const pieces = useMemo(() => markedPieces(draft.text, draft.marks), [draft]);
  const ranges: { start: number; end: number }[] = [];
  let offset = 0;
  for (const piece of pieces) {
    const end = offset + piece.text.length;
    if (piece.marked) ranges.push({ start: offset, end });
    offset = end;
  }

  offset = 0;
  const spans = lines.flatMap((line) => {
    const lineStart = offset;
    offset += line.text.length;
    return ranges.flatMap((range) => {
      const start = Math.max(lineStart, range.start);
      const end = Math.min(offset, range.end);
      return start < end ? [{ lineStart, start, end, x: line.x, y: line.y }] : [];
    });
  });
  const probes = new Map<string, { from: number; to: number }>();
  for (const { lineStart, start, end } of spans) {
    for (const to of [start, end]) {
      if (to > lineStart) probes.set(`${lineStart}:${to}`, { from: lineStart, to });
    }
  }
  const showMeasured = probes.size > 0 && [...probes.keys()].every((key) => (widths[key] ?? 0) > 0);
  return (
    <View>
      {showMeasured ? spans.map(({ lineStart, start, end, x, y }) => {
        const left = start === lineStart ? 0 : widths[`${lineStart}:${start}`]!;
        const right = widths[`${lineStart}:${end}`]!;
        if (right <= left) return null;
        return (
          <View key={`${start}:${end}`} pointerEvents="none"
            style={[styles.underline, { left: x + left, top: y + 17, width: right - left, backgroundColor: c.ink }]} />
        );
      }) : null}
      <NsText maxFontSizeMultiplier={1} lineBreakStrategyIOS="none" style={s.p14}
        onTextLayout={Platform.OS === "ios" && ranges.length > 0 ? (event) => {
          const next = event.nativeEvent.lines.map(({ text, x, y }) => ({ text, x, y }));
          setLines((previous) => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
        } : undefined}>
        <DraftRuns pieces={pieces} nativeUnderline={!showMeasured} />
      </NsText>
      {probes.size > 0 ? <View pointerEvents="none" accessibilityElementsHidden aria-hidden style={styles.probe}>
        {[...probes].map(([key, { from, to }]) => (
          <NsText key={key} maxFontSizeMultiplier={1} lineBreakStrategyIOS="none" style={s.p14}
            onTextLayout={(event) => {
              const width = event.nativeEvent.lines[0]?.width;
              if (width !== undefined) setWidths((previous) => previous[key] === width ? previous : { ...previous, [key]: width });
            }}>
            <DraftRuns pieces={markedPieces(draft.text.slice(from, to),
              ranges.map(({ start, end }) => ({ start: start - from, end: end - from })))} />
          </NsText>
        ))}
      </View> : null}
    </View>
  );
}

const CLOSE_PAREN = "\uff09";
const PROBE_TAIL = /^.{0,2}\uff09/u;

/** Browser layout can fit a full-width closing parenthesis on the preceding line
 * by dropping its trailing half-em. Ask TextKit to measure that candidate before
 * applying the kern, so wider layouts keep the full advance inside a line. */
export function PlanSkipText({ text }: { text: string }) {
  const { language } = useOrbitLocale();
  const { s } = usePlanStyles();
  const [width, setWidth] = useState(0);
  const measure = Platform.OS === "ios" && language !== "en" && text.includes(CLOSE_PAREN);
  if (!measure) return <NsText lineBreakStrategyIOS="none" maxFontSizeMultiplier={1} style={s.p14}>{text}</NsText>;
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <MeasuredPlanSkipText key={`${width}:${text}`} width={width} text={text} />
    </View>
  );
}

function MeasuredPlanSkipText({ width, text }: { width: number; text: string }) {
  const { s } = usePlanStyles();
  const [candidate, setCandidate] = useState<{ from: number; to: number } | null>(null);
  const [trim, setTrim] = useState<number | null>(null);

  return (
    <>
      <NsText lineBreakStrategyIOS="none" maxFontSizeMultiplier={1} style={s.p14}
        onTextLayout={width > 0 && !candidate ? (event) => {
          const lines = event.nativeEvent.lines;
          let from = 0;
          for (let i = 1; i < lines.length; i += 1) {
            const end = from + lines[i - 1]!.text.length;
            const tail = PROBE_TAIL.exec(lines[i]!.text)?.[0];
            if (tail && text[end + tail.length - 1] === CLOSE_PAREN) {
              setCandidate({ from, to: end + tail.length });
              break;
            }
            from = end;
          }
        } : undefined}>
        {trim === null ? text : [
          text.slice(0, trim),
          <NsText key="close" style={styles.compactClose}>{text[trim]}</NsText>,
          text.slice(trim + 1),
        ]}
      </NsText>
      {candidate && trim === null ? (
        <NsText maxFontSizeMultiplier={1} lineBreakStrategyIOS="none" aria-hidden
          style={[s.p14, styles.probe]}
          onTextLayout={(event) => {
            const advance = event.nativeEvent.lines[0]?.width;
            if (advance !== undefined && advance > width && advance - 7 <= width) setTrim(candidate.to - 1);
          }}>
          {text.slice(candidate.from, candidate.to)}
        </NsText>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  underline: { position: "absolute", height: 1 },
  probe: { position: "absolute", left: 0, top: 0, width: 4000, opacity: 0 },
  compactClose: { fontSize: 14, letterSpacing: -7 },
});
