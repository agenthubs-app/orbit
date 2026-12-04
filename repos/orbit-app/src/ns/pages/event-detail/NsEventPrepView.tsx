import { useState } from "react";
import { TextInput, View } from "react-native";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsCard } from "../../components";
import { NsButton } from "../../controls";
import { EventPrepTabBar } from "./EventPrepTabBar";
import { NsSmallButton } from "../../home-components";
import {
  EvButton,
  EvSheet,
  EvFrame,
  EvCard,
  EvKv,
  EvPerson,
  EvTitle,
  EvRel,
  EvIcon,
  useEventDetailStyles,
} from "../../event-detail-components";
import { NsText, useNsFontsReady } from "../../NsText";
import { eventDetailCopy, type EventCopy } from "./ns-event-detail-model";
import type { NsEventPrepVM } from "./ns-event-prep-model";
export function NsEventPrepView(p: {
  vm: NsEventPrepVM;
  onBack: () => void;
  onMap: () => void;
  onToggle: (key: NsEventPrepVM["checklist"][number]["key"]) => void;
  onFollow: (add: boolean) => void;
  onCards: (text: string) => void;
  onCopy: (text: string) => void;
  initialOffset?: number;
  sheetPerson?: number | null;
  hideFollow?: boolean;
  busy?: boolean;
}) {
  const { language } = useOrbitLocale(),
    { s, c, dark } = useEventDetailStyles();
  const cp: EventCopy = (k, v) => eventDetailCopy(language, k, v);
  const vm = p.vm;
  const ready = useNsFontsReady();
  const [selected, setSelected] = useState<number | null>(null),
    [editing, setEditing] = useState(false);
  const sheet = p.sheetPerson !== undefined ? p.sheetPerson : selected,
    person = sheet !== null ? vm.people[sheet] : null;
  return (
    <>
      <EvFrame
        backLabel={vm.back}
        onBack={p.onBack}
        initialOffset={p.initialOffset ?? 0}
        right={
          vm.map ? (
            <NsSmallButton label={cp("p.map")} icon="pin" onPress={p.onMap} />
          ) : null
        }
      >
        <EvTitle title={cp("p.title")} sub={vm.sub} />
        <EvCard>
          <View style={{ gap: 4 }}>
            <NsText
              maxFontSizeMultiplier={1}
              style={[
                s.small,
                {
                  lineHeight: 16,
                  fontWeight: "600",
                  color: dark ? c.acc : c.accInk,
                },
              ]}
            >
              {cp("p.status")}
            </NsText>
            <NsText
              maxFontSizeMultiplier={1}
              style={[s.text, { lineHeight: 22 }]}
            >
              {`${cp("p.untilStart")} `}
              <NsText style={{ fontWeight: "600" }}>{vm.until.big}</NsText>
              {cp(
                vm.until.unit === "dh"
                  ? "p.unitDh"
                  : vm.until.unit === "hm"
                    ? "p.unitHm"
                    : "p.unitM",
                { n: vm.until.rest },
              )}
            </NsText>
            {editing ? (
              <TextInput
                accessibilityLabel={cp("p.cardsInput")}
                keyboardType="number-pad"
                defaultValue={String(vm.cards ?? "")}
                onEndEditing={(e) => {
                  p.onCards(e.nativeEvent.text);
                  setEditing(false);
                }}
                style={[s.inputText, { height: 30 }]}
                autoFocus
              />
            ) : (
              <UiPressable
                accessibilityRole="button"
                onPress={() => setEditing(true)}
              >
                <NsText maxFontSizeMultiplier={1} style={s.small}>
                  {vm.cards === null
                    ? cp("p.cardsUnknown")
                    : `${cp("p.cardsLine", { left: vm.cards, rec: vm.recommended })} · ${cp(vm.cards < vm.recommended ? "p.cardsLow" : "p.cardsOk")}`}
                </NsText>
              </UiPressable>
            )}
          </View>
        </EvCard>
        {vm.publish || vm.rounds.length || vm.hint ? (
          <EvCard
            title={cp("p.seat")}
            right={
              <NsText
                maxFontSizeMultiplier={1}
                style={[
                  s.small20,
                  { color: c.ink, transform: [{ translateY: 2 / 3 }] },
                ]}
              >
                {cp("p.byHost")}
              </NsText>
            }
          >
            {vm.publish ? (
              <EvKv
                label={cp("p.publish")}
                value={vm.publish}
                bold
                right={
                  <NsText
                    maxFontSizeMultiplier={1}
                    style={[s.small20, { color: c.ink }]}
                  >
                    {cp("p.hourBefore")}
                  </NsText>
                }
              />
            ) : null}
            {vm.rounds.map((r) => (
              <EvKv key={r.label} {...r} />
            ))}
            {vm.hint ? (
              <NsText maxFontSizeMultiplier={1} style={s.small}>
                {vm.hint}
              </NsText>
            ) : null}
          </EvCard>
        ) : null}
        {vm.people.length ? (
          <EvCard
            title={cp("p.meet", { n: vm.people.length })}
            right={
              <NsText
                maxFontSizeMultiplier={1}
                style={[
                  s.small20,
                  { color: c.ink, transform: [{ translateY: 2 / 3 }] },
                ]}
              >
                {cp("p.easy")}
              </NsText>
            }
          >
            {vm.people.map((person, i) => (
              <EvPerson
                key={person.id}
                person={person}
                onPress={() => setSelected(i)}
                right={
                  <UiPressable
                    accessibilityRole="button"
                    accessibilityLabel={cp("p.topic")}
                    onPress={() => setSelected(i)}
                    style={{
                      height: 24,
                      paddingHorizontal: 8,
                      borderRadius: 6,
                      backgroundColor: dark ? c.well : "#E4E9FB",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <EvIcon
                      name="msg"
                      size={12}
                      color={dark ? c.acc : c.accInk}
                    />
                    <NsText
                      maxFontSizeMultiplier={1}
                      style={[
                        s.small20,
                        { fontWeight: "600", color: dark ? c.acc : c.accInk },
                      ]}
                    >
                      {cp("p.topic")}
                    </NsText>
                  </UiPressable>
                }
              />
            ))}
          </EvCard>
        ) : null}
        {vm.follow && !p.hideFollow ? (
          <NsCard
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              paddingVertical: 10,
              paddingHorizontal: 12,
              borderRadius: 12,
            }}
          >
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: dark ? c.well : c.accSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon
                name="calendar"
                size={14 as IconSize}
                color={dark ? c.acc : c.accInk}
              />
            </View>
            <NsText
              maxFontSizeMultiplier={1}
              lineBreakStrategyIOS="none"
              style={[s.text, { flex: 1 }]}
            >
              {cp("p.follow", { when: vm.follow })}
            </NsText>
            <View />
            <NsSmallButton
              label={cp("p.stop")}
              onPress={() => p.onFollow(false)}
            />
            <NsSmallButton
              label={cp("p.add")}
              primary
              onPress={() => p.onFollow(true)}
            />
          </NsCard>
        ) : null}
        <EvCard title={cp("p.list")}>
          {vm.checklist.map((item) => (
            <UiPressable
              key={item.key}
              accessibilityRole="checkbox"
              accessibilityState={{
                checked: item.done,
                disabled: p.busy ?? false,
              }}
              disabled={p.busy ?? false}
              onPress={() => p.onToggle(item.key)}
              style={{
                height: 32,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
              }}
            >
              <View
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 9,
                  backgroundColor: item.done ? c.acc : "transparent",
                  ...(item.done
                    ? {}
                    : { boxShadow: `inset 0 0 0 1.5px ${c.ink4}` }),
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {item.done ? (
                  <Icon
                    name="check"
                    size={11 as IconSize}
                    color={dark ? "#000000" : "#FFFFFF"}
                    strokeWidth={3}
                  />
                ) : null}
              </View>
              <NsText
                maxFontSizeMultiplier={1}
                style={[
                  s.small,
                  {
                    flex: 1,
                    color: c.ink,
                    ...(item.done ? { color: c.ink2 } : {}),
                  },
                ]}
              >
                {item.label}
              </NsText>
              <View />
            </UiPressable>
          ))}
        </EvCard>
      </EvFrame>
      {ready ? <EventPrepTabBar /> : null}
      {person ? (
        <EvSheet
          visible
          title={vm.fixture ? person.fullName : person.name}
          subtitle={person.sub}
          closeLabel={cp("p.close")}
          onClose={() => setSelected(null)}
          footer={
            <>
              {vm.fixture ? (
                <EvButton
                  icon="refresh"
                  label={cp("p.another")}
                  onPress={() => undefined}
                />
              ) : null}
              <NsButton
                label={cp("p.copy")}
                primary
                disabled={!person.opener}
                onPress={() => person.opener && p.onCopy(person.opener)}
              />
            </>
          }
        >
          <View style={{ paddingHorizontal: 12, gap: 8 }}>
            <EvRel icon="target" main={person.why} basis={cp("p.fromSignup")} />
            {person.opener ? (
              <EvRel
                icon="msg"
                main={person.opener}
                basis={cp(vm.fixture ? "p.openerAi" : "p.opener")}
              />
            ) : null}
          </View>
        </EvSheet>
      ) : null}
    </>
  );
}
