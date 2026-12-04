import { View } from "react-native";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsCard } from "../../components";
import { NsChip } from "../../controls";
import {
  EvCard,
  EvField,
  EvPerson,
  EvSearch,
  useEventDetailStyles,
} from "../../event-detail-components";
import { NsSmallButton } from "../../home-components";
import { NsStackScreen } from "../../NsStackScreen";
import { NsText } from "../../NsText";
import {
  eventDetailCopy,
  type EventPersonDetail,
  type EventPersonRow,
} from "./ns-event-detail-model";

export function NsEventPeopleView(p: {
  back: string;
  onBack: () => void;
  detail: EventPersonDetail | null;
  people?: EventPersonRow[];
  total?: number;
  filter?: "all" | "known" | "planFit";
  onFilter?: (f: "all" | "known" | "planFit") => void;
  query?: string;
  onQuery?: (q: string) => void;
  onPerson?: (id: string) => void;
  onContact?: () => void;
  initialOffset?: number;
}) {
  const { language } = useOrbitLocale();
  const cp = (key: Parameters<typeof eventDetailCopy>[1]) =>
    eventDetailCopy(language, key);
  const { s, c, dark } = useEventDetailStyles();
  const d = p.detail;
  return (
    <NsStackScreen
      testID="ns-event-people"
      nav={{ backLabel: p.back, onBack: p.onBack }}
      initialOffset={p.initialOffset ?? 0}
    >
      {d ? (
        <>
          <NsCard
            style={{
              paddingTop: 16,
              paddingHorizontal: 14,
              paddingBottom: 14,
              gap: 2,
              alignItems: "center",
            }}
          >
            <NsText maxFontSizeMultiplier={1} style={s.topTitle}>
              {d.name}
            </NsText>
            <NsText
              maxFontSizeMultiplier={1}
              style={[s.text, { color: c.ink2 }]}
            >
              {d.sub}
            </NsText>
          </NsCard>
          {d.fit ? (
            <NsCard style={s.fit}>
              <View style={s.fieldIcon}>
                <Icon
                  name="target"
                  size={14 as IconSize}
                  color={dark ? c.acc : c.accInk}
                />
              </View>
              <View style={s.fitMain}>
                <NsText
                  maxFontSizeMultiplier={1}
                  style={[s.title, { color: c.ink }]}
                >
                  {d.fit.main}
                </NsText>
                <NsText maxFontSizeMultiplier={1} style={s.small}>
                  {d.fit.basis}
                </NsText>
              </View>
            </NsCard>
          ) : null}
          {d.rows.length ? (
            <EvCard>
              {d.rows.map((r, i) => (
                <EvField key={i} {...r} />
              ))}
            </EvCard>
          ) : null}
          {d.fixtureTopic ? (
            <NsCard style={s.fit}>
              <View style={s.fieldIcon}>
                <Icon
                  name="sparkle"
                  size={14 as IconSize}
                  color={dark ? c.acc : c.accInk}
                />
              </View>
              <View style={s.fitMain}>
                <NsText
                  maxFontSizeMultiplier={1}
                  style={[s.title, { color: c.ink }]}
                >
                  {cp("u.topicMake")}
                </NsText>
                <NsText maxFontSizeMultiplier={1} style={s.small}>
                  {cp("u.topicMakeSub")}
                </NsText>
              </View>
              <View style={{ alignSelf: "center" }}>
                <NsSmallButton
                  label={cp("u.topicBtn")}
                  primary
                  onPress={() => undefined}
                />
              </View>
            </NsCard>
          ) : null}
          {d.contact ? (
            <EvCard>
              <EvField
                icon="mail"
                label={cp("u.contact")}
                value={d.contact.text}
              />
              {d.contact.contactId ? (
                <NsSmallButton
                  label={cp("u.openContact")}
                  onPress={p.onContact ?? (() => undefined)}
                />
              ) : null}
            </EvCard>
          ) : null}
        </>
      ) : (
        <EvCard
          title={cp("u.title")}
          right={
            p.total !== undefined ? (
              <NsText maxFontSizeMultiplier={1} style={s.small20}>
                {eventDetailCopy(language, "d.peopleN", { n: p.total })}
              </NsText>
            ) : null
          }
        >
          <View style={{ flexDirection: "row", gap: 6, marginBottom: 8 }}>
            {(["all", "planFit", "known"] as const).map((f) => (
              <NsChip
                key={f}
                selected={p.filter === f}
                label={cp(
                  f === "all"
                    ? "u.all"
                    : f === "planFit"
                      ? "u.goal"
                      : "u.known",
                )}
                onPress={() => p.onFilter?.(f)}
              />
            ))}
          </View>
          <EvSearch
            value={p.query ?? ""}
            onChangeText={p.onQuery ?? (() => undefined)}
            label={cp("u.search")}
          />
          {(p.people ?? []).map((person) => (
            <EvPerson
              key={person.id}
              person={person}
              onPress={() => p.onPerson?.(person.id)}
            />
          ))}
          {!p.people?.length ? (
            <NsText
              maxFontSizeMultiplier={1}
              style={[s.small, { paddingVertical: 12 }]}
            >
              {cp("u.noMatch")}
            </NsText>
          ) : null}
        </EvCard>
      )}
    </NsStackScreen>
  );
}
