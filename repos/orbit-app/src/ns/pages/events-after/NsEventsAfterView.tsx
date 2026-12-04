import { useState } from "react";
import Svg, { Defs, Rect, Stop } from "../../../components/ui/svg";
import { LinearGradient } from "../../../screens/plan/plan-svg";
import { ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsAvatar, NsCard, NsTag } from "../../components";
import { NsText, useNsFontsReady } from "../../NsText";
import { NsButton, NsButtonRow } from "../../controls";
import { NsAddEllipsisText } from "../../network-add-components";
import {
  EvCard,
  EvTitle,
  EvIcon,
  EvObject,
  useEventDetailStyles,
} from "../../event-detail-components";
import {
  VenueFrame,
  VenuePersonHeading,
  VenueText,
  VenueStatus,
  VenueSmallButton,
  VenuePerson,
  VenueSearch,
} from "../../events-venue-components";
import { EventPrepTabBar } from "../event-detail/EventPrepTabBar";
import { afterCopy } from "./after-copy";
import { filterAfterSteps } from "./ns-events-after-model";
import type {
  NsAfterVM,
  NsAfterStep,
  NsAfterDraft,
} from "./events-after-types";
export function NsEventsAfterView(p: {
  vm: NsAfterVM;
  onBack: () => void;
  onPick: () => void;
  onScan: () => void;
  onPerson: (id: string) => void;
  onConfirm: (excluded: ReadonlySet<string>) => void;
  onCopy: (draft: NsAfterDraft) => void;
  onMail: (draft: NsAfterDraft) => void;
  busy?: boolean;
  fixture?: boolean;
  initialOffset?: number;
}) {
  const { language } = useOrbitLocale(),
    { s, c, dark } = useEventDetailStyles(),
    ready = useNsFontsReady();
  const cp = (
    k: Parameters<typeof afterCopy>[1],
    v?: Record<string, string | number>,
  ) => afterCopy(language, k, v);
  const vm = p.vm;
  const insets = useSafeAreaInsets();
  const [excluded, setExcluded] = useState(
      new Set(vm.steps.filter((s) => !s.checked).map((s) => s.id)),
    ),
    [q, setQ] = useState(""),
    [tab, setTab] = useState<"all" | "checked" | "notDrafted">("all"),
    [limit, setLimit] = useState(8),
    [draftId, setDraftId] = useState(vm.draftOpen?.stepId ?? null),
    [editing, setEditing] = useState(false),
    [summary, setSummary] = useState(vm.summary?.text ?? "");
  const draft = vm.drafts.find((d) => d.stepId === draftId) ?? null;
  const [draftBody, setDraftBody] = useState<string | null>(null),
    [draftSubject, setDraftSubject] = useState<string | null>(null);
  const openDraft = (id: string) => {
    if (vm.drafts.some((d) => d.stepId === id)) {
      setDraftId(id);
      setDraftBody(null);
      setDraftSubject(null);
    }
  };
  const row = (r: NsAfterStep) => {
    const on = !excluded.has(r.id);
    return (
      <View
        key={r.id}
        style={{
          height: 61,
          paddingVertical: 9,
          flexDirection: "row",
          alignItems: "flex-start",
          gap: 10,
        }}
      >
        <UiPressable
          accessibilityRole="checkbox"
          accessibilityLabel={r.name}
          aria-checked={on}
          accessibilityState={{
            checked: on,
            disabled: !!p.busy || vm.confirmed,
          }}
          disabled={p.busy || vm.confirmed}
          onPress={() =>
            setExcluded((v) => {
              const n = new Set(v);
              if (n.has(r.id)) n.delete(r.id);
              else n.add(r.id);
              return n;
            })
          }
          hitSlop={{ top: 8, bottom: 20, left: 3, right: 3 }}
          style={{
            width: 18,
            height: 18,
            borderRadius: 9,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: on ? c.acc : "transparent",
            ...(!on ? { boxShadow: `inset 0 0 0 1.5px ${c.ink4}` } : {}),
          }}
        >
          {on ? (
            <View
              style={{
                transform: [{ translateX: 1 / 3 }, { translateY: 1 / 3 }],
              }}
            >
              <Icon
                name="check"
                size={11 as IconSize}
                color={dark ? "#000000" : "#FFFFFF"}
                strokeWidth={3}
              />
            </View>
          ) : null}
        </UiPressable>
        <UiPressable
          accessibilityRole="button"
          accessibilityLabel={r.name}
          onPress={() => p.onPerson(r.id)}
        >
          <NsAvatar text={r.a} seed={r.seed} />
        </UiPressable>
        <UiPressable
          accessibilityRole="button"
          accessibilityLabel={r.name}
          onPress={() => openDraft(r.id)}
          style={{ flex: 1, minWidth: 0, gap: 2 }}
        >
          <VenuePersonHeading name={r.name} sub={r.subM} />
          <NsAddEllipsisText style={s.small20}>
            {[r.draft ? cp("drafted", { v: r.draft }) : cp("notYet"), r.plan]
              .filter(Boolean)
              .join(" · ")}
          </NsAddEllipsisText>
        </UiPressable>
        {r.draft ? (
          <UiPressable
            accessibilityRole="button"
            accessibilityLabel={cp("colThanks")}
            onPress={() => openDraft(r.id)}
            style={{ alignItems: "flex-end", gap: 1 }}
          >
            <VenueText bold>{r.date}</VenueText>
            <VenueText small>{cp("colDate")}</VenueText>
          </UiPressable>
        ) : vm.makeDraft ? (
          <VenueSmallButton
            label={cp("draftShort")}
            tinted
            onPress={() => undefined}
          />
        ) : (
          <View style={{ alignItems: "flex-end", gap: 1 }}>
            <VenueText bold>{r.date}</VenueText>
            <VenueText small>{cp("colDate")}</VenueText>
          </View>
        )}
      </View>
    );
  };
  const summaryCard = vm.summary ? (
    <NsCard style={{ borderRadius: 12 }}>
      <View
        style={{
          height: 40,
          paddingHorizontal: 12,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          borderBottomWidth: 1,
          borderBottomColor: c.line,
        }}
      >
        <EvIcon name="sparkle" size={15} color={c.ink2} />
        <VenueText bold style={{ transform: [{ translateY: 2 / 3 }] }}>
          {cp("summary")}
        </VenueText>
        <VenueText small style={{ transform: [{ translateY: 2 / 3 }] }}>
          {vm.summary.label}
        </VenueText>
        <View style={{ flex: 1 }} />
        {vm.summary.editable ? (
          <VenueSmallButton
            label={cp("edit")}
            icon="pen"
            iconSize={15}
            iconColor={c.ink2}
            onPress={() => setEditing((v) => !v)}
          />
        ) : null}
      </View>
      <View style={{ paddingHorizontal: 12, paddingVertical: 10 }}>
        {editing ? (
          <TextInput
            accessibilityLabel={cp("summary")}
            multiline
            value={summary}
            onChangeText={setSummary}
            style={[
              s.inputText,
              { lineHeight: 21, minHeight: 84, transform: [] },
            ]}
          />
        ) : (
          <VenueText style={{ lineHeight: 21, color: c.ink2 }}>
            {summary}
          </VenueText>
        )}
      </View>
      {vm.summary.basis ? (
        <View
          style={{
            height: 44,
            paddingHorizontal: 12,
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            borderTopWidth: 1,
            borderTopColor: c.line,
            backgroundColor: c.well,
          }}
        >
          <EvIcon name="note" size={12} color={c.ink2} />
          <VenueText small style={{ transform: [{ translateY: 2 / 3 }] }}>
            {vm.summary.basis}
          </VenueText>
        </View>
      ) : null}
    </NsCard>
  ) : null;
  const stepsCard = vm.steps.length ? (
    <EvCard
      title={cp("next")}
      right={
        <VenueText
          small
          style={{ color: c.ink, transform: [{ translateY: 2 / 3 }] }}
        >
          {cp("onlyChecked")}
        </VenueText>
      }
    >
      {vm.tabs ? (
        <>
          <View style={{ marginTop: 2, marginBottom: 6 }}>
            <VenueSearch
              label={cp("search")}
              value={q}
              onChange={(v) => {
                setQ(v);
                setLimit(8);
              }}
            />
          </View>
          <View style={{ height: 32, flexDirection: "row", gap: 6 }}>
            {(["all", "checked", "notDrafted"] as const).map((k, i) => (
              <UiPressable
                key={k}
                accessibilityRole="tab"
                accessibilityState={{ selected: k === tab }}
                onPress={() => {
                  setTab(k);
                  setLimit(8);
                }}
                style={{
                  height: 32,
                  paddingHorizontal: 10,
                  borderRadius: 8,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: k === tab ? c.tabOnBg : c.card,
                  boxShadow: `inset 0 0 0 1px ${k === tab ? c.acc : c.chipRing}`,
                }}
              >
                <VenueText
                  small
                  bold={k === tab}
                  style={{
                    color: k === tab ? (dark ? c.acc : c.accInk) : c.ink,
                  }}
                >
                  {cp(k === "checked" ? "checkedN" : k, {
                    n: p.fixture
                      ? i === 0
                        ? vm.tabs!.all
                        : i === 1
                          ? vm.tabs!.checked
                          : vm.tabs!.notDrafted
                      : i === 0
                        ? vm.steps.length
                        : i === 1
                          ? vm.steps.length - excluded.size
                          : vm.steps.filter((s) => !s.draft).length,
                  })}
                </VenueText>
              </UiPressable>
            ))}
          </View>
        </>
      ) : null}
      {vm.tabs && p.fixture ? (
        <View style={{ height: 300 }}>
          <ScrollView
            style={{ flex: 1 }}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            {filterAfterSteps(vm.steps, q, tab, excluded).map(row)}
          </ScrollView>
          <Svg
            pointerEvents="none"
            width="100%"
            height={45}
            style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}
          >
            <Defs>
              <LinearGradient id="ea-step-fade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={c.card} stopOpacity={0} />
                <Stop offset="1" stopColor={c.card} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height={45} fill="url(#ea-step-fade)" />
          </Svg>
        </View>
      ) : (
        <View>
          {filterAfterSteps(vm.steps, q, tab, excluded)
            .slice(0, vm.tabs ? limit : undefined)
            .map(row)}
        </View>
      )}
      {vm.tabs &&
      !p.fixture &&
      filterAfterSteps(vm.steps, q, tab, excluded).length > limit ? (
        <VenueSmallButton
          label={cp("more")}
          onPress={() => setLimit((v) => v + 8)}
        />
      ) : null}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "flex-end",
          gap: 8,
          marginTop: 12,
        }}
      >
        <VenueSmallButton
          label={cp("later")}
          labelStyle={{ transform: [{ translateX: 1 / 3 }] }}
          outline
          onPress={p.onBack}
        />
        <UiPressable
          accessibilityRole="button"
          accessibilityLabel={cp(vm.confirmed ? "confirmed" : "confirmN", {
            n: vm.steps.length - excluded.size,
          })}
          disabled={p.busy || vm.confirmed || vm.steps.length === excluded.size}
          onPress={() => p.onConfirm(excluded)}
          style={{
            height: 24,
            paddingHorizontal: 8,
            borderRadius: 6,
            backgroundColor: c.acc,
            justifyContent: "center",
            opacity: p.busy ? 0.5 : 1,
          }}
        >
          <VenueText small bold style={{ color: "#FFFFFF" }}>
            {cp(vm.confirmed ? "confirmed" : "confirmN", {
              n:
                p.fixture && vm.tabs
                  ? vm.tabs.checked
                  : vm.steps.length - excluded.size,
            })}
          </VenueText>
        </UiPressable>
      </View>
    </EvCard>
  ) : null;
  const actionRow = (
    icon: Parameters<typeof EvIcon>[0]["name"],
    title: string,
    sub: string,
    right?: React.ReactNode,
  ) => (
    <UiPressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={p.onScan}
      style={{
        height: 48,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
      }}
    >
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: 16,
          backgroundColor: c.tabOnBg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <EvIcon name={icon} size={15} color={dark ? c.acc : c.accInk} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <VenueText bold>{title}</VenueText>
        <VenueText small style={{ lineHeight: 16 }}>
          {sub}
        </VenueText>
      </View>
      {right ?? <Icon name="right" size={14 as IconSize} color={c.ink2} />}
    </UiPressable>
  );
  const cardsCard =
    vm.layout !== "many" ? (
      <EvCard title={cp("fromCards")}>
        <View>
          {vm.layout === "empty" ? (
            <>
              {actionRow("scan", cp("scan"), cp("scanSub"))}
              {actionRow("image", cp("dropM"), cp("dropSub"))}
              {vm.voice ? actionRow("mic", cp("voice"), cp("voiceSub")) : null}
            </>
          ) : (
            <>
              {actionRow(
                "scan",
                cp("scan"),
                cp("scanSub"),
                <VenueSmallButton label={cp("scanBtn")} onPress={p.onScan} />,
              )}
              {vm.voice
                ? actionRow(
                    "mic",
                    cp("voice"),
                    cp("voiceSub"),
                    <VenueSmallButton
                      label={cp("recBtn")}
                      onPress={() => undefined}
                    />,
                  )
                : null}
            </>
          )}
        </View>
      </EvCard>
    ) : null;
  if (draft) {
    const current = {
      ...draft,
      subject: draftSubject ?? draft.subject,
      body: draftBody ?? draft.body,
    };
    return (
      <VenueFrame
        back={cp("title")}
        onBack={() => setDraftId(null)}
        initialOffset={p.initialOffset ?? 0}
        bar={
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              paddingHorizontal: 14,
              paddingTop: 18,
              paddingBottom: Math.max(26, insets.bottom + 8),
              backgroundColor: c.card,
              boxShadow: `0 -1px 0 0 ${c.line}`,
            }}
          >
            <NsButtonRow>
              <NsButton label={cp("copy")} onPress={() => p.onCopy(current)} />
              <NsButton
                primary
                label={cp("openMail")}
                onPress={() => p.onMail(current)}
              />
            </NsButtonRow>
          </View>
        }
      >
        <EvTitle
          title={cp("colThanks")}
          {...(draft.ai === false ? {} : { sub: cp("aiEdit") })}
        />
        <EvCard>
          <View style={{ gap: 14 }}>
            <View
              style={{
                height: 57,
                paddingHorizontal: 12,
                paddingVertical: 10,
                backgroundColor: c.well,
                borderRadius: 12,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
              }}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <View style={{ transform: [{ scale: 1.125 }] }}>
                  <NsAvatar text={draft.a} seed={draft.seed} />
                </View>
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <VenueText bold>{draft.name}</VenueText>
                <VenueText small style={{ lineHeight: 16 }}>
                  {draft.sub}
                </VenueText>
              </View>
            </View>
            {draft.to ? (
              <View style={{ gap: 6 }}>
                <VenueText small>{cp("to")}</VenueText>
                <View
                  style={{
                    height: 44,
                    backgroundColor: c.well,
                    borderRadius: 12,
                    paddingHorizontal: 14,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <EvIcon name="mail" size={14} color={c.ink2} />
                  <VenueText>{draft.to}</VenueText>
                </View>
              </View>
            ) : null}
            <View style={{ gap: 6 }}>
              <VenueText small>{cp("subject")}</VenueText>
              <UiPressable
                accessibilityRole="button"
                accessibilityLabel={cp("edit")}
                onPress={() => setEditing(true)}
                style={{
                  minHeight: 72,
                  paddingVertical: 12,
                  paddingHorizontal: 14,
                  borderRadius: 12,
                  backgroundColor: c.well,
                }}
              >
                {editing ? (
                  <TextInput
                    accessibilityLabel={cp("subject")}
                    multiline
                    value={current.subject}
                    onChangeText={setDraftSubject}
                    style={[s.inputText, { lineHeight: 22, transform: [] }]}
                  />
                ) : (
                  <VenueText style={{ lineHeight: 22, letterSpacing: -0.14 }}>
                    {current.subject}
                  </VenueText>
                )}
              </UiPressable>
            </View>
            <View style={{ gap: 6 }}>
              <VenueText small>{cp("body")}</VenueText>
              <UiPressable
                accessibilityRole="button"
                accessibilityLabel={cp("edit")}
                onPress={() => setEditing(true)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderRadius: 10,
                  backgroundColor: c.well,
                }}
              >
                {editing ? (
                  <TextInput
                    accessibilityLabel={cp("body")}
                    value={current.body}
                    onChangeText={setDraftBody}
                    multiline
                    style={[
                      s.inputText,
                      { lineHeight: 22, minHeight: 264, transform: [] },
                    ]}
                  />
                ) : (
                  <VenueText style={{ lineHeight: 22 }}>
                    {current.body}
                  </VenueText>
                )}
              </UiPressable>
            </View>
            {draft.basis ? (
              <View style={{ flexDirection: "row", gap: 6 }}>
                <View style={{ paddingTop: 2 }}>
                  <EvIcon name="info" size={13} color={c.ink2} />
                </View>
                <VenueText small style={{ flex: 1, lineHeight: 18 }}>
                  {draft.basis}
                </VenueText>
              </View>
            ) : null}
          </View>
        </EvCard>
      </VenueFrame>
    );
  }
  return (
    <>
      <VenueFrame
        back={vm.backLabel}
        onBack={p.onBack}
        initialOffset={p.initialOffset ?? 0}
      >
        <EvTitle title={cp("title")} sub={vm.sub} />
        {vm.layout === "empty" ? (
          <EvCard>
            <View
              style={{
                alignItems: "center",
                paddingTop: 16,
                paddingBottom: 12,
                paddingHorizontal: 8,
                gap: 4,
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: c.well,
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 6,
                }}
              >
                <EvIcon name="users" size={20} color={c.ink2} />
              </View>
              <VenueText
                bold
                lineBreakStrategyIOS="none"
                style={{ textAlign: "center" }}
              >
                {cp("emptyTitle")}
              </VenueText>
              <VenueText
                small
                style={{ textAlign: "center", lineHeight: 18, maxWidth: 300 }}
              >
                {cp("emptySub")}
              </VenueText>
              <View style={{ marginTop: 10 }}>
                <UiPressable
                  accessibilityRole="button"
                  onPress={p.onPick}
                  style={{
                    height: 36,
                    paddingHorizontal: 14,
                    borderRadius: 10,
                    backgroundColor: c.acc,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <VenueText bold style={{ color: "#FFFFFF" }}>
                    {cp("pick")}
                  </VenueText>
                </UiPressable>
              </View>
            </View>
            {p.fixture ? (
              <>
                <View
                  style={{
                    height: 24,
                    flexDirection: "row",
                    gap: 8,
                    alignItems: "center",
                  }}
                >
                  <NsTag label={cp("sample")} />
                  <VenueText small>{cp("sampleSub")}</VenueText>
                </View>
                <View style={{ opacity: 0.45 }}>{vm.steps.map(row)}</View>
              </>
            ) : null}
          </EvCard>
        ) : (
          <>
            {vm.kpis.length ? (
              <View style={{ flexDirection: "row", gap: 8 }}>
                {vm.kpis.map((k, i) => (
                  <NsCard
                    key={i}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      height: 101,
                      paddingTop: 10,
                      paddingHorizontal: 10,
                      paddingBottom: 9,
                      borderRadius: 14,
                      gap: 2,
                    }}
                  >
                    <VenueText small>{k.l}</VenueText>
                    <NsText
                      maxFontSizeMultiplier={1}
                      style={{
                        height: 30,
                        fontSize: 22,
                        lineHeight: 26,
                        fontWeight: "600",
                        letterSpacing: -0.44,
                        color: c.ink,
                      }}
                    >
                      {k.n}
                      <NsText
                        style={{
                          fontSize: 12,
                          fontWeight: "400",
                          letterSpacing: -0.44,
                          color: c.ink2,
                        }}
                      >{` ${k.u}`}</NsText>
                    </NsText>
                    <View style={{ height: 28, justifyContent: "center" }}>
                      {k.avs ? (
                        <View style={{ flexDirection: "row" }}>
                          {k.avs.map((a, i) => (
                            <View
                              key={i}
                              style={{ width: 24, marginLeft: i ? -6 : 0 }}
                            >
                              <View
                                style={{
                                  width: 24,
                                  height: 24,
                                  transform: [{ scale: 0.75 }],
                                  transformOrigin: "top left",
                                }}
                              >
                                <NsAvatar
                                  text={a.a}
                                  seed={a.seed}
                                  outline={c.card}
                                />
                              </View>
                            </View>
                          ))}
                        </View>
                      ) : k.pb !== undefined ? (
                        <View
                          style={{
                            height: 6,
                            borderRadius: 3,
                            backgroundColor: c.well,
                          }}
                        >
                          <View
                            style={{
                              height: 6,
                              borderRadius: 3,
                              backgroundColor: c.acc,
                              width: `${k.pb}%`,
                            }}
                          />
                        </View>
                      ) : k.pips ? (
                        <View style={{ flexDirection: "row", gap: 3 }}>
                          {Array.from({ length: k.pips.n }, (_, i) => (
                            <View
                              key={i}
                              style={{
                                height: 6,
                                width: 14,
                                borderRadius: 3,
                                backgroundColor:
                                  i < k.pips!.on ? c.acc : c.well,
                              }}
                            />
                          ))}
                        </View>
                      ) : null}
                    </View>
                  </NsCard>
                ))}
              </View>
            ) : null}
            {vm.met.length ? (
              <EvCard
                title={cp("met")}
                right={
                  p.fixture ? (
                    <VenueText
                      small
                      style={{
                        color: c.ink,
                        transform: [{ translateY: 2 / 3 }],
                      }}
                    >
                      {cp("sameTable")}
                    </VenueText>
                  ) : null
                }
              >
                {vm.met.map((g, i) => (
                  <View key={i}>
                    {g.title ? (
                      <View
                        style={{
                          height: 48,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 12,
                        }}
                      >
                        <View
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 10,
                            backgroundColor: c.tabOnBg,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <VenueText style={{ color: dark ? c.acc : c.accInk }}>
                            {g.no}
                          </VenueText>
                        </View>
                        <View style={{ flex: 1, gap: 1 }}>
                          <VenueText bold>{g.title}</VenueText>
                          <VenueText small style={{ lineHeight: 16 }}>
                            {g.sub}
                          </VenueText>
                        </View>
                      </View>
                    ) : null}
                    {g.people.map((r) => (
                      <VenuePerson
                        key={r.name}
                        person={{
                          id: r.name,
                          a: r.a,
                          seed: r.seed,
                          name: r.name,
                          sub: r.sub,
                          tag: null,
                          act: null,
                        }}
                        simple
                        onPress={() =>
                          p.onPerson(
                            r.id ??
                              vm.steps.find((s) => s.name === r.name)?.id ??
                              r.name,
                          )
                        }
                        right={
                          r.st === "add" ? (
                            <VenueSmallButton
                              label={cp("added")}
                              tinted
                              onPress={() => undefined}
                            />
                          ) : r.st ? (
                            <VenueStatus
                              label={cp(
                                r.st === "in" ? "inNetwork" : "addedDone",
                              )}
                            />
                          ) : (
                            <View />
                          )
                        }
                      />
                    ))}
                  </View>
                ))}
              </EvCard>
            ) : null}
            {vm.layout === "few" ? summaryCard : null}
            {stepsCard}
            {vm.layout === "many" ? summaryCard : null}
          </>
        )}
        {vm.layout === "empty" ? cardsCard : null}
        {vm.bulk !== null ? (
          <EvCard>
            <View style={{ gap: 6 }}>
              <View style={{ gap: 4 }}>
                <VenueText
                  small
                  bold
                  style={{ color: dark ? c.acc : c.accInk, lineHeight: 16 }}
                >
                  {cp("bulkK")}
                </VenueText>
                <VenueText style={{ lineHeight: 22 }}>
                  {cp("bulkSay")}
                </VenueText>
              </View>
              <View style={{ height: 0 }} />
            </View>
            <View
              style={{
                marginTop: 12,
                flexDirection: "row",
                justifyContent: "flex-end",
              }}
            >
              <VenueSmallButton
                label={cp("bulkBtn", { n: vm.bulk })}
                outline
                onPress={p.onPick}
              />
            </View>
          </EvCard>
        ) : null}
        {vm.layout !== "empty" ? cardsCard : null}
        <EvCard
          title={cp("event")}
          right={
            <UiPressable
              accessibilityRole="button"
              accessibilityLabel={cp("detail")}
              onPress={p.onBack}
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
            >
              <VenueText small>{cp("detail")}</VenueText>
              <EvIcon name="right" size={13} color={c.ink2} />
            </UiPressable>
          }
        >
          <EvObject
            cover={vm.event.cover?.replace("w=800", "w=200") ?? null}
            title={vm.event.title}
            sub={vm.event.sub}
          />
        </EvCard>
      </VenueFrame>
      {ready ? <EventPrepTabBar /> : null}
    </>
  );
}
