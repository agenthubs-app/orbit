import { useRef, type ReactNode } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TextInput, View } from "react-native";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsCard } from "../../components";
import { NsButton, NsButtonRow, NsChip } from "../../controls";
import {
  EvBar,
  EvFrame,
  EvCard,
  EvTitle,
  EvObject,
  useEventDetailStyles,
} from "../../event-detail-components";
import { NsSmallButton } from "../../home-components";
import { NsText } from "../../NsText";
import { eventDetailCopy, type EventCopy } from "./ns-event-detail-model";
import type {
  NsEventRegisterVM,
  NsRegisterRow,
} from "./ns-event-register-model";
export function NsEventRegisterView(p: {
  vm: NsEventRegisterVM;
  onBack: () => void;
  onFree: (v: string) => void;
  onToggle: (v: string) => void;
  onAnswer: () => void;
  onReviewBack: () => void;
  onApply: () => void;
  onIntro: (v: string) => void;
  onEditIntro: () => void;
  onWechat: (v: "joined" | "not_yet") => void;
  onCalendar: () => void;
  onProfile: () => void;
  onDetail: () => void;
  extra?: ReactNode;
  initialOffset?: number;
}) {
  const insets = useSafeAreaInsets();
  const { language } = useOrbitLocale(),
    { s, c, dark } = useEventDetailStyles();
  const cp: EventCopy = (k, v) => eventDetailCopy(language, k, v),
    vm = p.vm;
  const input = useRef<TextInput>(null);
  const event = (
    <EvObject
      cover={vm.event.cover}
      title={vm.event.title}
      sub={vm.event.when}
    />
  );
  const flow = (
    <EvCard title={cp("r.flow")}>
      <View style={{ gap: 8 }}>
        {[
          ["r.fApply", "r.fApplySub"],
          ["r.fConfirmed", "r.fConfirmedSub"],
          [
            "r.fGroup",
            vm.event.publish
              ? cp("r.fGroupSub", { at: vm.event.publish })
              : "r.fGroupSubNone",
          ],
          ["r.fDay", "r.fDaySub"],
        ].map(([label, sub], i) => (
          <View
            key={i}
            style={{ flexDirection: "row", gap: 10, minHeight: 38 }}
          >
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 12,
                boxShadow: `inset 0 0 0 1.5px ${c.acc}`,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {vm.phase === "done" && i < 2 ? (
                <Icon
                  name="check"
                  size={16 as IconSize}
                  color={dark ? c.acc : c.accInk}
                />
              ) : (
                <NsText
                  maxFontSizeMultiplier={1}
                  style={[
                    s.small20,
                    {
                      color: dark ? c.acc : c.accInk,
                      fontWeight: "600",
                      transform: [{ translateY: 1 }],
                    },
                  ]}
                >
                  {i + 1}
                </NsText>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <NsText
                maxFontSizeMultiplier={1}
                style={[s.text, { fontWeight: "600" }]}
              >
                {cp(label as "r.fApply")}
              </NsText>
              <NsText maxFontSizeMultiplier={1} style={s.small}>
                {i === 2 && vm.event.publish ? sub : cp(sub as "r.fApplySub")}
              </NsText>
            </View>
          </View>
        ))}
      </View>
    </EvCard>
  );
  const applyTo = <EvCard title={cp("r.applyTo")}>{event}</EvCard>;
  const row = (r: NsRegisterRow) => (
    <UiPressable
      key={r.key}
      accessibilityRole={r.onEdit ? "button" : undefined}
      accessibilityLabel={`${cp("r.edit")} ${r.label}`}
      onPress={r.onEdit}
      style={{
        paddingVertical: 4,
        flexDirection: "row",
        gap: 10,
        alignItems: "flex-start",
      }}
    >
      <NsText
        maxFontSizeMultiplier={1}
        style={[s.small, { width: 84, paddingTop: 1 }]}
      >
        {r.label}
      </NsText>
      <View style={{ flex: 1, minWidth: 0 }}>
        <NsText maxFontSizeMultiplier={1} style={s.text}>
          {r.value}
        </NsText>
        {r.source ? (
          <NsText maxFontSizeMultiplier={1} style={[s.small, { marginTop: 1 }]}>
            {r.source}
          </NsText>
        ) : null}
      </View>
      <View style={{ width: 16, height: 22 }}>
        {r.onEdit || vm.fixture ? (
          <Icon name="right" size={16 as IconSize} color={c.ink2} />
        ) : null}
      </View>
    </UiPressable>
  );
  const bar =
    vm.phase === "ask" ? (
      <View style={[s.bar, { paddingBottom: Math.max(26, insets.bottom + 8) }]}>
        <View
          style={{
            height: 44,
            borderRadius: 12,
            boxShadow: `inset 0 0 0 1px ${c.line2}`,
            paddingLeft: 12,
            paddingRight: 6,
            paddingVertical: 4,
            backgroundColor: dark ? c.well : c.card,
            flexDirection: "row",
            gap: 4,
            alignItems: "center",
          }}
        >
          {!vm.free ? (
            <View
              pointerEvents="none"
              style={{ position: "absolute", left: 12, top: 12 }}
            >
              <NsText
                maxFontSizeMultiplier={1}
                style={[s.text, { color: dark ? c.ink3 : c.ink2 }]}
              >
                {cp("r.free")}
              </NsText>
            </View>
          ) : null}
          <TextInput
            ref={input}
            value={vm.free}
            onChangeText={p.onFree}
            onSubmitEditing={p.onAnswer}
            accessibilityLabel={cp("r.free")}
            style={[s.inputText, { height: 36 }]}
            editable={!vm.busy}
          />
          <UiPressable
            accessibilityRole="button"
            accessibilityLabel={cp("r.voice")}
            onPress={() => input.current?.focus()}
            style={{
              height: 32,
              width: 32,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="mic" size={16 as IconSize} color={c.ink2} />
          </UiPressable>
        </View>
        <View style={{ marginTop: -16 }}>
          <NsButtonRow>
            <NsButton
              label={cp(vm.selected.length ? "r.nextN" : "r.next", {
                n: vm.selected.length,
              })}
              primary
              onPress={p.onAnswer}
              disabled={vm.busy || (!vm.selected.length && !vm.free.trim())}
              testID="events-join-next"
            />
          </NsButtonRow>
        </View>
      </View>
    ) : vm.phase === "review" ? (
      <EvBar note={cp("r.applyNote")}>
        {vm.canBack ? (
          <NsButton
            label={cp("r.back")}
            onPress={p.onReviewBack}
            disabled={vm.busy}
          />
        ) : null}
        <NsButton
          label={cp(
            vm.intro.drafting
              ? "r.drafting"
              : vm.editing
                ? "r.joinSave"
                : "r.apply",
          )}
          primary
          onPress={p.onApply}
          disabled={vm.busy || vm.intro.drafting || vm.wechat === null}
          testID="events-join-apply"
        />
      </EvBar>
    ) : vm.phase === "done" ? (
      <EvBar>
        <NsButton label={cp("r.editProfile")} onPress={p.onProfile} />
        <NsButton label={cp("r.toDetail")} primary onPress={p.onDetail} />
      </EvBar>
    ) : null;
  const bubble = (text: string, me = false, help?: string | null) => (
    <View
      style={{
        alignSelf: me ? "flex-end" : "flex-start",
        maxWidth: "82%",
        ...(help ? { width: "82%" } : {}),
        marginBottom: me ? 8 : 0,
      }}
    >
      <View
        style={{
          paddingHorizontal: 12,
          paddingVertical: 9,
          borderRadius: 12,
          backgroundColor: me
            ? dark
              ? "rgba(187,168,243,0.16)"
              : c.accSoft
            : c.well,
        }}
      >
        <NsText
          maxFontSizeMultiplier={1}
          lineBreakStrategyIOS="none"
          style={[
            s.text,
            { lineHeight: 22, ...(help ? { textAlign: "right" } : {}) },
          ]}
        >
          {text}
        </NsText>
      </View>
      {help ? (
        <NsText
          maxFontSizeMultiplier={1}
          lineBreakStrategyIOS="none"
          style={[
            s.small20,
            { marginTop: 3, lineHeight: 17, transform: [{ translateY: 1 }] },
          ]}
        >
          {help}
        </NsText>
      ) : null}
    </View>
  );
  return (
    <EvFrame
      backLabel={vm.back}
      onBack={p.onBack}
      initialOffset={p.initialOffset ?? 0}
      bar={bar}
    >
      <EvTitle
        title={cp(vm.phase === "done" ? "r.doneTitle" : "r.title")}
        {...(vm.phase === "review" ? { sub: cp("r.confirmSub") } : {})}
      />
      {vm.phase === "ask" ? (
        <>
          <EvCard style={{ gap: 10 }}>
            {event}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                height: 28,
              }}
            >
              <NsText maxFontSizeMultiplier={1} style={s.small20}>
                {cp("r.question", { i: vm.step.index, n: vm.step.total })}
              </NsText>
              <View
                style={{
                  height: 6,
                  backgroundColor: c.well,
                  borderRadius: 3,
                  flex: 1,
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    height: 6,
                    borderRadius: 3,
                    width: `${Math.min(100, (vm.step.index / vm.step.total) * 100)}%`,
                    backgroundColor: c.acc,
                  }}
                />
              </View>
              <NsText maxFontSizeMultiplier={1} style={s.small20}>
                {cp("r.remain", { m: vm.step.remaining })}
              </NsText>
            </View>
          </EvCard>
          {vm.prefilled ? (
            <NsCard
              style={{
                paddingVertical: 10,
                paddingHorizontal: 12,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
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
                  name="check"
                  size={14 as IconSize}
                  color={dark ? c.acc : c.accInk}
                />
              </View>
              <NsText maxFontSizeMultiplier={1} style={s.text}>
                {vm.prefilled}
              </NsText>
            </NsCard>
          ) : null}
          <EvCard>
            <View style={{ gap: 12, paddingVertical: 4 }}>
              {vm.history.map((h, i) => (
                <View key={i} style={{ gap: 12 }}>
                  {bubble(h.prompt)}
                  {bubble(h.answer, true)}
                </View>
              ))}
              {vm.question
                ? bubble(vm.question.prompt, false, vm.question.help)
                : null}
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {vm.question?.options.map((option) => (
                <NsChip
                  key={option}
                  label={option}
                  selected={vm.selected.includes(option)}
                  onPress={() => p.onToggle(option)}
                  {...(vm.selected.includes(option)
                    ? { icon: "check" as const }
                    : {})}
                />
              ))}
              {vm.question?.allowCustom ? (
                <NsChip
                  label={cp("r.other")}
                  selected={false}
                  onPress={() => input.current?.focus()}
                />
              ) : null}
            </View>
          </EvCard>
          <EvCard
            title={cp("r.profile")}
            right={
              <NsText
                maxFontSizeMultiplier={1}
                style={[
                  s.small20,
                  { color: c.ink, transform: [{ translateY: 2 / 3 }] },
                ]}
              >
                {cp("r.updating")}
              </NsText>
            }
          >
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: "row", gap: 4 }}>
                {vm.items.map((item) => (
                  <View
                    key={item.key}
                    style={{
                      height: 4,
                      borderRadius: 2,
                      flex: 1,
                      backgroundColor: item.done ? c.acc : c.line2,
                    }}
                  />
                ))}
              </View>
              <View style={{ flexDirection: "row", gap: 4 }}>
                {[
                  "r.iCompany",
                  "r.iPurpose",
                  "r.iTarget",
                  "r.sOffer",
                  "r.sTopics",
                ].map((label) => (
                  <NsText
                    key={label}
                    maxFontSizeMultiplier={1}
                    style={[s.small, { flex: 1, lineHeight: 16 }]}
                  >
                    {cp(label as "r.iCompany")}
                  </NsText>
                ))}
              </View>
            </View>
          </EvCard>
          {flow}
        </>
      ) : vm.phase === "review" || vm.phase === "blocked" ? (
        <>
          {vm.blocked ? (
            <EvCard>
              <NsText maxFontSizeMultiplier={1} style={s.text}>
                {vm.blocked}
              </NsText>
              <NsSmallButton label={cp("r.toDetail")} onPress={p.onDetail} />
            </EvCard>
          ) : null}
          <EvCard style={{ gap: 6 }}>
            <View style={{ gap: 4 }}>
              <NsText
                maxFontSizeMultiplier={1}
                style={[
                  s.small,
                  {
                    fontWeight: "600",
                    color: dark ? c.acc : c.accInk,
                    lineHeight: 16,
                  },
                ]}
              >
                {cp("r.shown")}
              </NsText>
              <NsText
                maxFontSizeMultiplier={1}
                style={[s.text, { lineHeight: 22 }]}
              >
                {cp("r.shownLine")}
              </NsText>
            </View>
            <View>
              {vm.rows.map(row)}
              {row({
                key: "intro",
                label: cp("r.intro"),
                value: vm.intro.drafting ? cp("r.drafting") : vm.intro.value,
                source: vm.intro.source,
                ...(vm.phase === "review" && !vm.busy && !vm.intro.drafting
                  ? { onEdit: p.onEditIntro }
                  : {}),
              })}
              {vm.intro.editing ? (
                <TextInput
                  multiline
                  value={vm.intro.value}
                  onChangeText={p.onIntro}
                  maxLength={400}
                  accessibilityLabel={cp("r.intro")}
                  style={[
                    s.inputText,
                    {
                      minHeight: 100,
                      backgroundColor: c.well,
                      padding: 12,
                      borderRadius: 12,
                    },
                  ]}
                />
              ) : null}
              {vm.intro.failed ? (
                <NsText maxFontSizeMultiplier={1} style={s.small}>
                  {cp("r.draftFailed")}
                </NsText>
              ) : null}
            </View>
          </EvCard>
          {vm.phase === "review" && vm.wechat !== undefined ? (
            <EvCard title={cp("r.wechatQ")}>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {(["joined", "not_yet"] as const).map((v) => (
                  <NsChip
                    key={v}
                    label={cp(
                      v === "joined" ? "r.wechatJoined" : "r.wechatNotYet",
                    )}
                    selected={vm.wechat === v}
                    onPress={() => p.onWechat(v)}
                  />
                ))}
              </View>
            </EvCard>
          ) : null}
          {p.extra}
          {flow}
          {applyTo}
        </>
      ) : (
        <>
          <EvCard>
            <View
              style={{
                paddingTop: 18,
                paddingHorizontal: 8,
                paddingBottom: 8,
                gap: 6,
                alignItems: "center",
              }}
            >
              <View
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  backgroundColor: c.acc,
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 4,
                }}
              >
                <Icon
                  name="check"
                  size={24}
                  color="#FFFFFF"
                  strokeWidth={2.6}
                />
              </View>
              <NsText
                maxFontSizeMultiplier={1}
                style={{
                  fontSize: 18,
                  lineHeight: 26,
                  fontWeight: "600",
                  color: c.ink,
                }}
              >
                {cp(
                  vm.editing
                    ? "r.savedTitle"
                    : vm.pending
                      ? "r.doneReview"
                      : "r.doneOk",
                )}
              </NsText>
              <NsText
                maxFontSizeMultiplier={1}
                style={[s.small, { maxWidth: 300, textAlign: "center" }]}
              >
                {cp(vm.pending ? "r.reviewWait" : "r.doneLine")}
              </NsText>
            </View>
          </EvCard>
          {vm.calendar ? (
            <NsCard
              style={{
                paddingVertical: 10,
                paddingHorizontal: 12,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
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
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <NsText
                  maxFontSizeMultiplier={1}
                  style={[s.text, { fontWeight: "600" }]}
                >
                  {cp(
                    vm.calendar.state === "removed"
                      ? "r.calRemoved"
                      : vm.calendar.state === "none"
                        ? "r.calNone"
                        : vm.calendar.final
                          ? "r.calAdded"
                          : "r.calTentative",
                  )}
                </NsText>
                <NsText maxFontSizeMultiplier={1} style={s.small}>
                  {vm.calendar.line}
                </NsText>
              </View>
              <NsSmallButton
                label={cp(
                  vm.calendar.state === "added" ? "r.calRemove" : "r.calAdd",
                )}
                onPress={p.onCalendar}
              />
            </NsCard>
          ) : null}
          {flow}
          {applyTo}
        </>
      )}
    </EvFrame>
  );
}
