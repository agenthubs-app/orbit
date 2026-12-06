import { useRef, useState } from "react";
import { Platform, TextInput, View } from "react-native";
import type { EventVenueMemoResult } from "../../../api/contract/event-venue";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import type { EventsResult } from "../../../screens/events/v2/events-api";
import { hm } from "../../../screens/events/v2/journey-model";
import { EvCard, useEventDetailStyles } from "../../event-detail-components";
import { VenueText } from "../../events-venue-components";
import { nsFont } from "../../tokens";
import { venueCopy } from "./venue-copy";

const maxLength = 200;
export type VenueMemoWrite = (text: string) => Promise<EventsResult<EventVenueMemoResult>>;

export function NsVenueMemo({ initial, initialTime, layout, write, offline, readOnly = false }: {
  initial: string | null;
  initialTime?: string | null;
  layout: "card" | "group";
  write?: VenueMemoWrite;
  offline?: boolean;
  readOnly?: boolean;
}) {
  const { language, t } = useOrbitLocale();
  const { c } = useEventDetailStyles();
  const [draft, setDraft] = useState(initial ?? "");
  const [focused, setFocused] = useState(false);
  const [time, setTime] = useState(initialTime ?? null);
  const [error, setError] = useState<"network" | "failed" | null>(null);
  const saved = useRef(initial ?? "");
  const inFlight = useRef(false);
  const pending = useRef<string | null>(null);
  const title = venueCopy(language, "memo");
  const placeholder = venueCopy(language, "memoPlaceholder");

  async function flush() {
    if (!write || inFlight.current) return;
    inFlight.current = true;
    try {
      while (pending.current !== null) {
        const text = pending.current;
        pending.current = null;
        if (text.trim() === saved.current) {
          setError(null);
          continue;
        }
        try {
          const result = await write(text);
          if (!result.ok) {
            setError(result.reason === "network" ? "network" : "failed");
            continue;
          }
          const stored = result.data.memo ?? "";
          saved.current = stored;
          setDraft(current => current === text ? stored : current);
          setTime(stored ? hm(new Date().toISOString()).padStart(5, "0") : null);
          setError(null);
        } catch {
          setError("failed");
        }
      }
    } finally {
      inFlight.current = false;
    }
  }

  const field = (
    <View style={{ gap: 6 }}>
      <View style={{ height: 96, borderRadius: 12, backgroundColor: c.well, overflow: "hidden" }}>
        {(!focused || !draft) ? (
          <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
            style={{ position: "absolute", top: 12, left: 14, right: 14, bottom: 12, overflow: "hidden" }}>
            <VenueText lineBreakStrategyIOS="none" style={{ lineHeight: 22, color: draft ? c.ink : c.ink3 }}>{draft || placeholder}</VenueText>
          </View>
        ) : null}
        <TextInput
          accessibilityLabel={title}
          editable={!readOnly}
          multiline
          maxLength={maxLength}
          value={draft}
          onChangeText={text => setDraft(text.slice(0, maxLength))}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            if (readOnly || !write) return;
            if (offline && draft.trim() !== saved.current) {
              setError("network");
              return;
            }
            pending.current = draft;
            void flush();
          }}
          style={{
            flex: 1, paddingHorizontal: 14, paddingTop: Platform.OS === "ios" ? 12 - 4 / 3 : 12,
            paddingBottom: 12, fontSize: 14, lineHeight: 22, fontFamily: nsFont.regular,
            color: focused ? c.ink : "transparent", textAlignVertical: "top",
          }}
        />
      </View>
      <VenueText small>
        {venueCopy(language, "memoCount", { n: draft.length })}
      </VenueText>
      {error ? (
        <View accessibilityRole="alert">
          <VenueText small>{error === "network" ? t("sync.needsNetwork") : venueCopy(language, "memoFailed")}</VenueText>
        </View>
      ) : null}
    </View>
  );

  return layout === "card" ? (
    <EvCard title={title} right={time ? <VenueText small style={{ color: c.ink, transform: [{ translateY: 2 / 3 }] }}>{venueCopy(language, "memoSavedAt", { time })}</VenueText> : null}>
      {field}
    </EvCard>
  ) : (
    <View>
      <VenueText small bold style={{ lineHeight: 18, marginBottom: 2 }}>{title}</VenueText>
      {field}
    </View>
  );
}
