import { Platform, type StyleProp, type TextStyle } from "react-native";

import { NsText } from "../../NsText";

export function PeopleAnswerLine({ answer, style }: { answer: string; style: StyleProp<TextStyle> }) {
  // Chromium retains the Noto え–て kerning when it hides て behind the
  // overflow marker. Keep that advance on え when NsText takes the prefix.
  const runs = Platform.OS === "ios" ? answer.split(/(え)(?=て)/u) : [answer];
  return <NsText maxFontSizeMultiplier={1} numberOfLines={1} lineBreakStrategyIOS="none"
    accessibilityLabel={answer} style={style}>
    {runs.map((run, index) => index % 2 === 1
      ? <NsText key={index} style={{ letterSpacing: -0.6 }}>{run}</NsText>
      : run)}
  </NsText>;
}
