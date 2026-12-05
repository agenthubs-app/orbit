import { NsAddEllipsisText } from "../../network-add-components";
import { useEffect, useState } from "react";
import { Image, View } from "react-native";
import Svg, { Path, Rect } from "../../../components/ui/svg";
import { weekday } from "../../../screens/events/v2/journey-model";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { UiPressable } from "../../../components/ui/Pressable";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { NsButton, NsButtonRow } from "../../controls";
import { NsAvatar, NsSkeletonRow, NsTag } from "../../components";
import { NsText, useNsFontsReady } from "../../NsText";
import {
  EvCard,
  EvTitle,
  EvKv,
  EvSheet,
  EvIcon,
  useEventDetailStyles,
} from "../../event-detail-components";
import {
  VenueFrame,
  VenueText,
  VenueSmallButton,
  VenueStatus,
  VenuePerson,
  VenueQr,
  VenueTable,
  VenueSearch,
} from "../../events-venue-components";
import type {
  NsVenueVM,
  NsVenuePerson,
  NsVenueTable,
} from "./events-venue-types";
import { venueCopy } from "./venue-copy";
import { NsVenueAgenda } from "./NsVenueAgenda";
import { NsVenueMap, VenueViewToggle } from "./NsVenueMap";
import { filterVenuePeople, type VenueTab } from "./ns-events-venue-model";
export function NsEventsVenueView(p: {
  vm: NsVenueVM;
  onBack: () => void;
  onExit: () => void;
  onPerson: (id: string) => void;
  initialOffset?: number;
  initialTab?: VenueTab;
  initialMap?: boolean;
  initialAgenda?: boolean;
  agendaOpen?: boolean;
  fixture?: boolean;
  offline?: React.ReactNode;
  meeting?: {
    person: NsVenuePerson;
    slots: readonly string[];
  };
  onMeetingClose?: () => void;
  onMeetingDraft?: (slots: string[]) => void;
  onMeeting?: (id: string) => void;
}) {
  const { language } = useOrbitLocale(),
    { s, c, dark } = useEventDetailStyles(),
    ready = useNsFontsReady();
  const cp = (
    k: Parameters<typeof venueCopy>[1],
    v?: Record<string, string | number>,
  ) => venueCopy(language, k, v);
  const vm = p.vm;
  const [tab, setTab] = useState<VenueTab>(
      p.initialTab ?? vm.table?.round ?? 1,
    ),
    [q, setQ] = useState(""),
    [limit, setLimit] = useState(20);
  const [mapChoice, setMapChoice] = useState<boolean | null>(null);
  const [agendaChoice, setAgendaChoice] = useState<boolean | null>(null);
  const mapView = mapChoice ?? p.initialMap ?? false;
  const agendaOpen = p.agendaOpen ?? agendaChoice ?? p.initialAgenda ?? false;
  const filtered = q ? filterVenuePeople(vm.all, q) : vm.all;
  const matches = mapView && q.trim() ? new Set(filtered.map(person => person.id)) : null;
  const live = vm.mode !== "before";
  useEffect(() => {
    setTab(p.initialTab ?? vm.table?.round ?? 1);
  }, [p.initialTab, vm.table?.round]);
  const chosen =
    typeof tab === "number"
      ? (vm.rounds.find((r) => r.round === tab) ?? vm.table)
      : null;
  const [toast, setToast] = useState(vm.toast),
    [toastPerson, setToastPerson] = useState(vm.recs[0]?.id ?? null),
    [added, setAdded] = useState(new Set<string>());
  const act = (r: NsVenuePerson) =>
    r.act === "add" ? (
      <VenueSmallButton
        label={cp("add")}
        tinted
        onPress={() => {
          setAdded((v) => new Set(v).add(r.id));
          setToast(cp("addedToast", { name: r.name }));
          setToastPerson(r.id);
        }}
      />
    ) : r.act === "topic" ? (
      <VenueSmallButton
        label={cp("topic")}
        tinted
        icon="msg"
        onPress={() => p.onPerson(r.id)}
      />
    ) : r.act === "newAdded" ? (
      <View style={{ alignItems: "flex-end", gap: 1 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 3,
            minWidth: 52,
          }}
        >
          <Icon
            name="plus"
            size={12 as IconSize}
            strokeWidth={2.4}
            color={dark ? c.acc : c.accInk}
          />
          <VenueText
            small
            bold
            style={{ lineHeight: 20, color: dark ? c.acc : c.accInk }}
          >
            {cp("isNew")}
          </VenueText>
        </View>
        <VenueStatus label={cp("added")} />
      </View>
    ) : r.act === "in" || r.act === "added" || added.has(r.id) ? (
      <VenueStatus label={cp(r.act === "in" ? "inNetwork" : "added")} />
    ) : null;
  const person = (r: NsVenuePerson, note?: string | null, simple = false) => (
    <VenuePerson
      key={r.id}
      person={r}
      simple={simple}
      onPress={() => p.onPerson(r.id)}
      {...(note !== undefined ? { note } : {})}
      right={act(r)}
    />
  );
  const strip = (before = false) =>
    vm.flow ? (
      <>
        <View
          style={{
            height: 10,
            borderRadius: 5,
            overflow: "hidden",
            flexDirection: "row",
            gap: 2,
          }}
        >
          {vm.flow.items.flatMap((item, i) => {
            const color = before
              ? item.round
                ? dark
                  ? "#424C7F"
                  : "#97A7EC"
                : c.well
              : i < (vm.live?.now ?? -1)
                ? dark
                  ? c.acc2
                  : "#AFBCF2"
                : i > (vm.live?.now ?? -1)
                  ? item.round
                    ? dark
                      ? "#424C7F"
                      : "#97A7EC"
                    : c.well
                  : c.acc;
            return !before &&
              i === vm.live?.now &&
              vm.live.pct > 0 &&
              vm.live.pct < 100
              ? [
                  <View
                    key={`${i}-a`}
                    style={{
                      flex: (item.flex * vm.live.pct) / 100,
                      backgroundColor: c.acc,
                    }}
                  />,
                  <View
                    key={`${i}-b`}
                    style={{
                      flex: item.flex * (1 - vm.live.pct / 100),
                      backgroundColor: c.well,
                    }}
                  />,
                ]
              : [
                  <View
                    key={i}
                    style={{ flex: item.flex, backgroundColor: color }}
                  />,
                ];
          })}
        </View>
        <View
          style={{
            marginTop: 4,
            height: 15,
            flexDirection: "row",
            justifyContent: "space-between",
          }}
        >
          <VenueText small style={{ lineHeight: 15, color: c.ink3 }}>
            {vm.flow.start}
          </VenueText>
          <VenueText small style={{ lineHeight: 15, color: c.ink3 }}>
            {vm.flow.end}
          </VenueText>
        </View>
      </>
    ) : null;
  const table = (r: NsVenueTable) => (
    <EvCard
      title={cp("yourSeatRound", { round: r.roundLabel })}
      right={
        <VenueText
          small
          style={{
            color: c.ink,
            transform: [
              { translateY: 2 / 3 },
              { translateX: r.round === 1 ? 1 / 3 : 0 },
            ],
          }}
        >
          {r.range}
        </VenueText>
      }
    >
      {r.banner ? (
        <View style={{ gap: 6 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              paddingVertical: 10,
              paddingHorizontal: 12,
              borderRadius: 12,
              backgroundColor: c.well,
            }}
          >
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: c.card,
              }}
            >
              <EvIcon
                name={r.banner.icon}
                size={14}
                color={dark ? c.acc : c.accInk}
              />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <VenueText bold={r.banner.icon === "refresh"}>
                {r.banner.title}
              </VenueText>
              {r.banner.sub && !r.banner.subDesktopOnly ? (
                <VenueText small style={{ lineHeight: 18 }}>
                  {r.banner.sub}
                </VenueText>
              ) : null}
            </View>
          </View>
          <VenueTable table={r} label={cp("table")} onPerson={p.onPerson} />
        </View>
      ) : (
        <VenueTable table={r} label={cp("table")} onPerson={p.onPerson} />
      )}{" "}
      {r.mates.map((r) => person(r, r.hook ?? null))}
    </EvCard>
  );
  const search = (
    <VenueSearch compact controlSurface={!!vm.map} label={cp("search")} value={q}
      onChange={value => { setQ(value); setLimit(20); }} />
  );
  const liveCard = vm.live ? (
    <EvCard testID="ns-venue-progress">
      {p.fixture || vm.live.cover || vm.live.place ? (
        <View
          style={{
            height: 60,
            paddingVertical: 9,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
          }}
        >
          {vm.live.cover ? (
            <Image
              source={{ uri: vm.live.coverM ?? vm.live.cover }}
              style={{ width: 44, height: 44, borderRadius: 10 }}
            />
          ) : null}
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <VenueText bold lines={1}>
              {vm.title}
            </VenueText>
            {vm.live.place ? (
              <NsAddEllipsisText style={s.small20}>
                {vm.live.place}
              </NsAddEllipsisText>
            ) : null}
          </View>
          {vm.live.added !== null ? (
            <View style={{ alignItems: "flex-end", gap: 1 }}>
              <VenueText small style={{ transform: [{ translateY: -2 / 3 }] }}>
                {cp("add")}
              </VenueText>
              <VenueText bold style={{ transform: [{ translateY: -1 }] }}>
                {vm.live.added}
                <VenueText small bold style={{ color: c.ink }}>
                  {cp("people")}
                </VenueText>
              </VenueText>
            </View>
          ) : null}
        </View>
      ) : null}
      <View
        style={{
          height: 28,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
        }}
      >
        <VenueText bold>
          {vm.table?.roundLabel ?? vm.flow?.items[vm.live.now]?.label}
        </VenueText>
        {vm.live.remain !== null ? (
          <VenueText small bold style={{ color: c.acc }}>
            {cp("remain", { m: vm.live.remain })}
          </VenueText>
        ) : null}
      </View>
      {strip()}
    </EvCard>
  ) : null;
  return (
    <>
      <VenueFrame
        back={vm.short}
        onBack={p.onBack}
        initialOffset={p.initialOffset ?? 0}
        onNearEnd={() => setLimit((n) => Math.min(vm.all.length, n + 20))}
        right={
          live ? (
            <VenueSmallButton label={cp("exit")} icon="x" onPress={p.onExit} />
          ) : null
        }
      >
        <EvTitle title={cp("title")} sub={vm.sub} />
        {p.offline}
        {vm.msg ? (
          <EvCard>
            <VenueText>{vm.msg.text}</VenueText>
          </EvCard>
        ) : null}
        {!live ? (
          <>
            {vm.qr ? (
              <EvCard title={cp("qr")}>
                <View style={{ gap: 6 }}>
                  <View
                    style={{
                      alignItems: "center",
                      paddingTop: 6,
                      paddingBottom: 2,
                      gap: 10,
                    }}
                  >
                    <VenueQr qr={vm.qr} />
                    <VenueText bold>{cp("showScreen")}</VenueText>
                    {vm.qr.number ? (
                      <View
                        style={{
                          height: 21,
                          flexDirection: "row",
                          alignItems: "baseline",
                          gap: 4,
                        }}
                      >
                        <VenueText small>{cp("reception")}</VenueText>
                        <VenueText bold style={{ letterSpacing: -0.42 }}>
                          {vm.qr.number}
                        </VenueText>
                      </View>
                    ) : null}
                  </View>
                  <VenueText small style={{ lineHeight: 18 }}>
                    {cp(vm.qr.name ? "qrNote" : "qrNoteNoName", {
                      name: vm.qr.name ?? "",
                    })}
                  </VenueText>
                </View>
              </EvCard>
            ) : null}
            {vm.flow ? (
              <EvCard
                title={cp("tonight")}
                right={
                  <VenueText
                    small
                    style={{ color: c.ink, transform: [{ translateY: 2 / 3 }] }}
                  >
                    {vm.flow.range}
                  </VenueText>
                }
              >
                <View style={{ gap: 6 }}>
                  <View>{strip(true)}</View>
                  <View>
                    {vm.flow.items.map((item, i) => (
                      <View
                        key={i}
                        style={{
                          height: 30,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <VenueText small style={{ width: 42 }}>
                          {item.at}
                        </VenueText>
                        <View style={{ width: 14, height: 20 }}>
                          {i < vm.flow!.items.length - 1 ? (
                            <View
                              style={{
                                position: "absolute",
                                left: 6,
                                top: 15,
                                width: 1,
                                height: 16,
                                backgroundColor: c.line,
                              }}
                            />
                          ) : null}
                          <View
                            style={{
                              width: 9,
                              height: 9,
                              borderRadius: 4.5,
                              marginLeft: 2,
                              marginTop: 6,
                              backgroundColor: item.round ? c.acc : c.card,
                              ...(!item.round
                                ? { boxShadow: `inset 0 0 0 1.5px ${c.ink4}` }
                                : {}),
                            }}
                          />
                        </View>
                        <VenueText style={{ flex: 1 }}>{item.label}</VenueText>
                        <View />
                      </View>
                    ))}
                  </View>
                </View>
              </EvCard>
            ) : null}
            {vm.seats.length ? (
              <EvCard title={cp("yourSeat")}>
                {vm.seats.map((r) => (
                  <EvKv
                    key={r.round}
                    label={r.round}
                    value={r.table}
                    bold
                    right={<VenueText small>{r.small}</VenueText>}
                  />
                ))}
              </EvCard>
            ) : null}
            {vm.recBrief ? (
              <EvCard
                title={cp("recs")}
                right={
                  <VenueText
                    small
                    style={{ color: c.ink, transform: [{ translateY: 2 / 3 }] }}
                  >
                    {vm.recBrief.count}
                  </VenueText>
                }
              >
                {vm.recBrief.people.map((r) => (
                  <VenuePerson
                    key={r.id}
                    person={{ ...r, tag: null }}
                    simple
                    onPress={() => p.onPerson(r.id)}
                    right={
                      r.tag ? (
                        <NsTag
                          label={r.tag.l}
                          tone={r.tag.k === "goal" ? "goal" : "plain"}
                        />
                      ) : (
                        <View />
                      )
                    }
                  />
                ))}
              </EvCard>
            ) : null}
          </>
        ) : (
          <>
            {vm.agenda && liveCard ? (
              <UiPressable accessibilityRole="button" accessibilityLabel={cp("agenda")} accessibilityState={{ expanded: agendaOpen }}
                onPress={() => setAgendaChoice(true)}>{liveCard}</UiPressable>
            ) : liveCard}
            <View style={{ height: 36, alignItems: "flex-start" }}>
              <View
                style={{
                  height: 36,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 2,
                  padding: 3,
                  borderRadius: 10,
                  backgroundColor: dark ? "#000000" : "#E9E5DD",
                  boxShadow: dark
                    ? "inset 0 0 0 1px rgba(255,255,255,.08)"
                    : "inset 0 1px 2px rgba(59,39,20,.10)",
                }}
              >
                {[
                  ...vm.rounds.map((r) => ({
                    key: r.round as VenueTab,
                    label: r.roundLabel,
                    count: null,
                  })),
                  {
                    key: "recs" as VenueTab,
                    label: cp("tabRecs"),
                    count: vm.counts.recs,
                  },
                  {
                    key: "people" as VenueTab,
                    label: cp("tabAll"),
                    count: vm.counts.all,
                  },
                ].map((t) => (
                  <UiPressable
                    key={t.key}
                    accessibilityRole="tab"
                    accessibilityLabel={t.label}
                    accessibilityState={{ selected: tab === t.key }}
                    onPress={() => setTab(t.key)}
                    style={{
                      height: 28,
                      paddingHorizontal: 12,
                      borderRadius: 8,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      ...(tab === t.key
                        ? {
                            backgroundColor: dark ? "#2A2A2F" : c.card,
                            boxShadow: c.liftSm,
                          }
                        : {}),
                    }}
                  >
                    <VenueText
                      small
                      bold={tab === t.key}
                      style={{
                        transform:
                          t.key === 1 && tab !== 1
                            ? [{ translateX: 1 / 3 }]
                            : [],
                        color: dark
                          ? tab === t.key
                            ? "#F2F2F4"
                            : "#9A9AA2"
                          : tab === t.key
                            ? c.ink
                            : c.ink2,
                      }}
                    >
                      {t.label}
                    </VenueText>
                    {t.count !== null ? (
                      <View
                        style={{
                          height: 18,
                          minWidth: 18,
                          paddingHorizontal: 4 + 2 / 3,
                          borderRadius: 4,
                          backgroundColor:
                            tab === t.key
                              ? c.acc
                              : dark
                                ? "rgba(255,255,255,.10)"
                                : "rgba(28,14,57,.07)",
                        }}
                      >
                        <VenueText
                          small
                          bold
                          style={{
                            lineHeight: 18,
                            transform:
                              t.count >= 10 ? [{ translateX: 1 / 3 }] : [],
                            color:
                              tab === t.key
                                ? "#FFFFFF"
                                : dark
                                  ? "#C9C9CF"
                                  : c.ink2,
                          }}
                        >
                          {t.count}
                        </VenueText>
                      </View>
                    ) : null}
                  </UiPressable>
                ))}
              </View>
            </View>
            {typeof tab === "number" ? (
              <>
                {chosen ? table(chosen) : null}
                {vm.mobileCards.includes("want") && vm.wanted ? (
                  <EvCard
                    title={cp("wanted")}
                    right={
                      <VenueText
                        small
                        bold
                        style={{
                          letterSpacing: -0.24,
                          color: c.ink,
                          transform: [{ translateY: 2 / 3 }],
                        }}
                      >{`${vm.wanted.met} / ${vm.wanted.total}`}</VenueText>
                    }
                  >
                    <View style={{ gap: 6 }}>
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
                            width: `${(vm.wanted.met / Math.max(1, vm.wanted.total)) * 100}%`,
                            backgroundColor: c.acc,
                          }}
                        />
                      </View>
                      <View>
                        {vm.wanted.rows.map((r) => (
                          <View
                            key={r.id}
                            style={{
                              height: 50,
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
                            <UiPressable
                              accessibilityRole="button"
                              accessibilityLabel={r.name}
                              onPress={() => p.onPerson(r.id)}
                              style={{
                                flex: 1,
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 10,
                              }}
                            >
                              <NsAvatar text={r.a} seed={r.seed} />
                              <VenueText bold style={{ flex: 1 }}>
                                {r.name}
                              </VenueText>
                            </UiPressable>
                            <View style={{ alignItems: "flex-end", gap: 1 }}>
                              {r.ok && p.onMeeting ? (
                                <VenueSmallButton
                                  label={cp("proposeMeet")}
                                  onPress={() => p.onMeeting?.(r.id)}
                                />
                              ) : null}
                              <VenueStatus label={r.status} accent={r.ok} />
                            </View>
                          </View>
                        ))}
                      </View>
                      {p.fixture ? (
                        <VenueText small style={{ lineHeight: 18 }}>
                          {cp("wantedNote")}
                        </VenueText>
                      ) : null}
                    </View>
                  </EvCard>
                ) : null}
                {vm.mobileCards.includes("next") && vm.next ? (
                  <EvCard title={vm.next.title}>
                    <View style={{ gap: 6 }}>
                      {vm.next.people.map((r) => (
                        <View key={r.id}>
                          {person(r, r.why)}
                          {r.where ? (
                            <VenueText
                              small
                              style={{ marginLeft: 42, lineHeight: 18 }}
                            >
                              {r.where}
                            </VenueText>
                          ) : null}
                        </View>
                      ))}
                      <View
                        style={{
                          height: 28,
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "flex-end",
                        }}
                      >
                        <VenueSmallButton
                          label={vm.next.see}
                          onPress={() => setTab("recs")}
                        />
                      </View>
                    </View>
                  </EvCard>
                ) : null}
                {vm.mobileCards.includes("qr") && vm.qr ? (
                  <EvCard title={cp("qr")}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 14,
                        paddingTop: 6,
                        paddingBottom: 2,
                      }}
                    >
                      <VenueQr qr={vm.qr} small />
                      <View style={{ flex: 1, gap: 4 }}>
                        <View
                          style={{
                            height: 21,
                            flexDirection: "row",
                            alignItems: "baseline",
                            gap: 4,
                          }}
                        >
                          <VenueText small>{cp("reception")}</VenueText>
                          <VenueText bold style={{ letterSpacing: -0.42 }}>
                            {vm.qr.number}
                          </VenueText>
                        </View>
                        <VenueText small style={{ lineHeight: 18 }}>
                          {cp("showShort")}
                        </VenueText>
                      </View>
                    </View>
                  </EvCard>
                ) : null}
                {vm.mobileCards.includes("later") && vm.later ? (
                  <EvCard title={cp("later")}>
                    <View style={{ gap: 6 }}>
                      <EvKv
                        label={vm.later.at}
                        value={vm.later.label}
                        bold
                        right={<VenueText small>{vm.later.small}</VenueText>}
                      />
                      {vm.later.note ? (
                        <View
                          style={{
                            flexDirection: "row",
                            gap: 6,
                            alignItems: "center",
                          }}
                        >
                          <EvIcon name="refresh" size={13} color={c.ink2} />
                          <VenueText small style={{ lineHeight: 18 }}>
                            {vm.later.note}
                          </VenueText>
                        </View>
                      ) : null}
                    </View>
                  </EvCard>
                ) : null}
              </>
            ) : tab === "recs" ? (
              <EvCard
                title={cp("recs")}
                right={
                  <VenueText
                    small
                    style={{ color: c.ink, transform: [{ translateY: 2 / 3 }] }}
                  >
                    {cp("fitOrder")}
                  </VenueText>
                }
              >
                {vm.recs.map((r) => person(r, r.why))}
              </EvCard>
            ) : (
              <>
                {vm.map ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 40 }}>
                    <View style={{ flex: 1, minWidth: 0 }}>{search}</View>
                    <VenueViewToggle map={mapView} onChange={setMapChoice} />
                  </View>
                ) : search}
                {mapView && vm.map ? (
                  <NsVenueMap map={vm.map} matches={matches} onPerson={p.onPerson} />
                ) : (
                  <EvCard>
                    {filtered
                      .slice(0, p.fixture ? undefined : limit)
                      .map((r) => (
                        <VenuePerson
                          key={r.id}
                          person={r}
                          onPress={() => p.onPerson(r.id)}
                          note={r.table}
                        />
                      ))}
                    {!q && vm.allSkeleton
                      ? Array.from({ length: vm.allSkeleton }, (_, i) => (
                          <NsSkeletonRow key={i} />
                        ))
                      : null}
                    {q && !filtered.length ? (
                      <VenueText small>{cp("noOne")}</VenueText>
                    ) : null}
                  </EvCard>
                )}
              </>
            )}
          </>
        )}
      </VenueFrame>
      {ready && toast ? (
        <View
          style={{
            position: "absolute",
            left: 14,
            right: 14,
            bottom: 24,
            height: 44,
            paddingLeft: 14,
            paddingRight: 8,
            borderRadius: 10,
            backgroundColor: "#1F1F22",
            boxShadow: "0 12px 30px -10px rgba(0,0,0,.4)",
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
          }}
        >
          <View style={{ transform: [{ translateY: 1 / 3 }] }}>
            <Icon name="check" size={15 as IconSize} color="#A9B7F0" />
          </View>
          <VenueText style={{ flex: 1, color: "#FFFFFF" }}>{toast}</VenueText>
          <UiPressable
            accessibilityRole="button"
            onPress={() => toastPerson && p.onPerson(toastPerson)}
          >
            <VenueText bold style={{ color: "#A9B7F0", paddingHorizontal: 8 }}>
              {cp("view")}
            </VenueText>
          </UiPressable>
        </View>
      ) : null}
      {agendaOpen && vm.agenda ? <NsVenueAgenda agenda={vm.agenda} onClose={() => setAgendaChoice(false)} /> : null}
      {p.meeting ? (
        <VenueMeetingSheet
          meeting={p.meeting}
          fixture={!!p.fixture}
          onClose={p.onMeetingClose ?? (() => undefined)}
          onDraft={p.onMeetingDraft ?? (() => undefined)}
        />
      ) : null}
    </>
  );
}
function VenueMeetingSheet(p: {
  meeting: NonNullable<Parameters<typeof NsEventsVenueView>[0]["meeting"]>;
  fixture: boolean;
  onClose: () => void;
  onDraft: (slots: string[]) => void;
}) {
  const { language } = useOrbitLocale(),
    { c, dark } = useEventDetailStyles();
  const cp = (k: Parameters<typeof venueCopy>[1]) => venueCopy(language, k);
  const [shift, setShift] = useState(0),
    [selected, setSelected] = useState(
      () => new Set(p.meeting.slots.slice(0, 3).map((_, index) => index)),
    );
  const slots = p.meeting.slots.map((s) =>
    new Date(Date.parse(s) + shift * 86400000).toISOString(),
  );
  const label = (slot: string) => {
    const d = new Date(Date.parse(slot) + 9 * 3600000);
    const wd = weekday(language, d.getUTCDay());
    return `${d.getUTCMonth() + 1}/${d.getUTCDate()}（${wd}）${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  };
  return (
    <EvSheet
      visible
      title={cp("meet")}
      subtitle={cp("meetSub")}
      closeLabel={cp("close")}
      onClose={p.onClose}
      footer={
        <>
          <NsButton label={cp("cancel")} onPress={p.onClose} />
          <NsButton
            primary
            label={cp("makeMeeting")}
            disabled={!selected.size}
            onPress={() => p.onDraft(slots.filter((_, i) => selected.has(i)))}
          />
        </>
      }
    >
      <View
        style={{
          height: 57,
          paddingVertical: 10,
          paddingHorizontal: 12,
          borderRadius: 12,
          backgroundColor: c.well,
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
            <NsAvatar text={p.meeting.person.a} seed={p.meeting.person.seed} />
          </View>
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <VenueText bold>{p.meeting.person.name}</VenueText>
          <VenueText small style={{ lineHeight: 16 }}>
            {p.meeting.person.sub}
            {p.fixture ? ` · ${cp("todayAdded")}` : ""}
          </VenueText>
        </View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {slots.map((slot, i) => (
          <UiPressable
            key={i}
            accessibilityRole="checkbox"
            accessibilityLabel={label(slot)}
            accessibilityState={{ checked: selected.has(i) }}
            aria-checked={selected.has(i)}
            onPress={() =>
              setSelected((v) => {
                const n = new Set(v);
                if (n.has(i)) n.delete(i);
                else if (n.size < 3) n.add(i);
                return n;
              })
            }
            style={{
              width: "48.83%",
              height: 56,
              padding: 10,
              borderRadius: 12,
              backgroundColor: c.well,
              ...(selected.has(i)
                ? { boxShadow: `inset 0 0 0 1.5px ${c.acc}` }
                : {}),
            }}
          >
            <VenueText small bold style={{ lineHeight: 16, color: c.ink }}>
              {label(slot)}
            </VenueText>
            <VenueText small style={{ lineHeight: 16, marginTop: 4 }}>
              {cp("slotSub")}
            </VenueText>
          </UiPressable>
        ))}
      </View>
      <View style={{ height: 28, flexDirection: "row", alignItems: "center" }}>
        <VenueSmallButton
          label={cp("prevDay")}
          icon="left"
          onPress={() => setShift((s) => s - 1)}
        />
        <View style={{ flex: 1 }} />
        <VenueSmallButton
          label={cp("nextDay")}
          icon="right"
          iconTrailing
          onPress={() => setShift((s) => s + 1)}
        />
      </View>
      <View
        style={{
          paddingHorizontal: 12,
          flexDirection: "row",
          gap: 6,
          alignItems: "flex-start",
        }}
      >
        <View style={{ paddingTop: 2 }}>
          <Svg
            width={13}
            height={13}
            viewBox="0 0 24 24"
            fill="none"
            stroke={c.ink2}
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <Rect x={5} y={10.5} width={14} height={10} rx={2.5} />
            <Path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
          </Svg>
        </View>
        <VenueText small style={{ lineHeight: 18 }}>
          {cp("draftNote")}
        </VenueText>
      </View>
    </EvSheet>
  );
}
