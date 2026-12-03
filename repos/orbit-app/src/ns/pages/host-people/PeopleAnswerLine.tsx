import { useState } from "react";
import { Platform, View, type StyleProp, type TextLayoutEvent, type TextStyle } from "react-native";

import { NsText } from "../../NsText";
import { peopleAnswerBoundaries } from "./people-model";

const LINE_HEIGHT = 20;

/** iOS chooses a different ellipsis font. Measure the longest prefix with an explicit ellipsis. */
export function PeopleAnswerLine({ answer, style }: { answer: string; style: StyleProp<TextStyle> }) {
  const [width, setWidth] = useState(0);
  if (Platform.OS !== "ios") return <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={style}>{answer}</NsText>;
  return <View style={{ height: LINE_HEIGHT, overflow: "hidden" }}
    onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
    <MeasuredPeopleAnswer key={`${width}:${answer}`} answer={answer} style={style} />
  </View>;
}

function MeasuredPeopleAnswer({ answer, style }: { answer: string; style: StyleProp<TextStyle> }) {
  const [search, setSearch] = useState<{ ends: readonly number[]; low: number; high: number } | null>(null);
  const trial = search ? Math.ceil((search.low + search.high) / 2) : 0;
  const text = search ? answer.slice(0, search.ends[trial] ?? 0) + "…" : answer;
  const onTextLayout = (event: TextLayoutEvent) => {
    const fits = event.nativeEvent.lines.length <= 1;
    if (!search) {
      if (!fits) {
        const ends = peopleAnswerBoundaries(answer);
        setSearch({ ends, low: 0, high: ends.length - 1 });
      }
    } else if (search.low !== search.high) {
      // The interval halves after each measurement, including words CoreText wraps together.
      setSearch(fits ? { ...search, low: trial } : { ...search, high: trial - 1 });
    }
  };
  return <NsText maxFontSizeMultiplier={1} lineBreakStrategyIOS="none" onTextLayout={onTextLayout}
    accessibilityLabel={answer} style={[style, { position: "absolute", left: 0, right: 0 }]}>{text}</NsText>;
}
