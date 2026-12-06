import { useState, type ReactNode } from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import Svg, { Defs, Rect, Stop, Path } from "../../../components/ui/svg";
import { LinearGradient } from "../../../screens/plan/plan-svg";
import { Icon, type IconName, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsCard, NsTag, NsStackLegend } from "../../components";
import { NsHuman, nsAvatarPick } from "../../human";
import { NsButton, NsSheetFrame } from "../../controls";
import { NsSmallButton } from "../../home-components";
import { NsText } from "../../NsText";
import {
  EvSheet,
  EvBar,
  EvCard,
  EvKv,
  EvObject,
  EvPerson,
  EvRel,
  EvSearch,
  EvFrame,
  useEventDetailStyles,
} from "../../event-detail-components";
import {
  eventDetailCopy,
  type EventCopy,
  type EventPersonRow,
} from "./ns-event-detail-model";
import type { NsEvDetailVM, NsEvKpi, NsEvPerson } from "./ns-event-detail-data";

/** 主催者の行き先（「あなたが主催」/「あなたの参加」各行 + 底部 運営ページを開く）。 */
export type NsEvHostGo = "ops" | "report" | "people" | "checkin" | "profile" | "review" | "recap" | "record";
type HostRowData = { key: string; icon: IconName; b: string; sub: string; btn: string; go: NsEvHostGo };
/** 「あなたが主催」/「あなたの参加」两卡的行（同 Web hostRows）。 */
function hostRows(vm: NsEvDetailVM, cp: EventCopy): { me: HostRowData[]; mine: HostRowData[] } | null {
  const h = vm.hosting;
  if (!h) return null;
  const ended = vm.state === "ended";
  const me: HostRowData[] = [];
  if (ended) {
    const sub =
      [
        h.report?.rate != null ? cp("d.hostRate", { n: h.report.rate }) : null,
        h.report?.exchanges != null ? cp("d.hostExch", { n: h.report.exchanges }) : null,
      ]
        .filter(Boolean)
        .join(" · ") || "—";
    me.push({ key: "report", icon: "chart", b: cp("d.hostReport"), sub, btn: cp("d.hostOpen"), go: "report" });
  } else if (h.todo?.kind === "checkin") {
    me.push({
      key: "checkin",
      icon: "check",
      b: cp("d.hostCheckin"),
      sub: [cp("d.hostPplGoing", { n: h.applied }), h.checkedIn != null ? cp("d.hostPplChecked", { n: h.checkedIn }) : null]
        .filter(Boolean)
        .join(" · "),
      btn: cp("d.hostOpen"),
      go: "checkin",
    });
  } else if (h.todo) {
    const profile = h.todo.kind === "profile_incomplete";
    me.push({
      key: "todo",
      icon: "flag",
      b: cp(profile ? "d.hostTodoProfile" : "d.hostTodoReview", { n: h.todo.n }),
      sub: cp(profile ? "d.hostTodoProfileSub" : "d.hostTodoReviewSub"),
      btn: cp("d.hostCheck"),
      go: profile ? "profile" : "review",
    });
  }
  const ppl = ended
    ? [cp("d.hostPplEnded", { n: h.applied }), h.checkedIn ? cp("d.hostPplChecked", { n: h.checkedIn }) : null]
    : [cp("d.hostPplGoing", { n: h.applied }), h.cap ? cp("d.hostPplCap", { n: h.cap }) : null];
  me.push({ key: "people", icon: "users", b: cp("d.hostPeople"), sub: ppl.filter(Boolean).join(" · "), btn: cp("d.hostOpen"), go: "people" });
  const mine: HostRowData[] = [];
  if (ended && h.mine) {
    const r = h.mine.recap;
    const sub =
      r.k === "recs"
        ? cp("d.mineRecapRecs", { n: r.n })
        : r.k === "same"
          ? cp("d.mineRecapSame", { n: r.n })
          : r.k === "pick"
            ? cp("d.mineRecapPick")
            : cp("d.mineRecapPlain");
    mine.push({ key: "recap", icon: "users", b: cp("d.mineRecap"), sub, btn: cp("d.hostOpen"), go: "recap" });
    if (h.mine.record) mine.push({ key: "record", icon: "pin", b: cp("d.venueRecord"), sub: h.mine.record, btn: cp("d.hostOpen"), go: "record" });
  }
  return { me, mine };
}
/** .mw-li.nr：32 圆主色图标 · 标题 14/20 + 一行 12/16 · 右 .btn3.xs（最小 48 高，上下 4）。 */
function HostRow({ r, onGo }: { r: HostRowData; onGo: (go: NsEvHostGo) => void }) {
  const { s, c, dark } = useEventDetailStyles();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingVertical: 4 }}>
      <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.accSoft }}>
        <Icon name={r.icon} size={15 as IconSize} color={dark ? c.acc : c.accInk} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.title}>
          {r.b}
        </NsText>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.small, { lineHeight: 16 }]}>
          {r.sub}
        </NsText>
      </View>
      <NsSmallButton testID={`ns-event-host-${r.key}`} label={r.btn} onPress={() => onGo(r.go)} />
    </View>
  );
}

const person = (p: NsEvPerson): EventPersonRow => ({
  id: p.id,
  initial: p.a,
  name: p.name,
  sub: p.sub,
  note: p.note ?? "",
  known: p.tag?.k === "offer",
  goal: p.tag?.k === "goal",
  ...(typeof p.tag?.l === "string" ? { tag: p.tag.l } : {}),
  ...(p.seed ? { seed: p.seed } : {}),
});
function Avatar({
  p,
  size,
}: {
  p: { a: string; seed?: string | null };
  size: number;
}) {
  const [i, b] = nsAvatarPick(p.a, p.seed, false);
  return <NsHuman i={i} b={b} size={size} />;
}
function Meter({
  n,
  total,
  height,
}: {
  n: number;
  total: number;
  height: number;
}) {
  const { c } = useEventDetailStyles();
  return (
    <View
      style={{
        height,
        borderRadius: 4,
        backgroundColor: c.well,
        marginTop: 4,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          width: `${Math.max(0, Math.min(100, total ? (n / total) * 100 : 0))}%`,
          height,
          backgroundColor: c.acc,
          borderRadius: 4,
        }}
      />
    </View>
  );
}
function Kpis({ items, cp }: { items: NsEvKpi[]; cp: EventCopy }) {
  const { s, c } = useEventDetailStyles();
  const cell = (k: NsEvKpi) => {
    let label = "",
      value = "",
      unit = "";
    switch (k.k) {
      case "until":
        label = cp("d.kUntil");
        value = String(k.days);
        unit = cp("d.uDay");
        break;
      case "starts":
        label = cp("d.kStarts");
        value = k.hm;
        unit = cp("d.kToday");
        break;
      case "deadline":
        label = cp("d.kDeadline");
        value = k.date;
        unit = k.tail;
        break;
      case "going":
      case "applied":
        label = cp(k.k === "going" ? "d.kGoing" : "d.kApplied");
        value = String(k.n);
        unit = cp("d.uOfPeople", { n: k.cap });
        break;
      case "met":
      case "known":
      case "wanted":
        label = cp(
          k.k === "met" ? "d.kMet" : k.k === "known" ? "d.kKnown" : "d.kWanted",
        );
        value = String(k.n);
        unit = cp("d.uPeople");
        break;
      case "meetings":
        label = cp("d.kMeetings");
        value = String(k.n);
        unit = cp("d.uCase");
        break;
      case "next":
        label = cp("d.kNext");
        value = String(k.done);
        unit = cp("d.uOfDone", { n: k.total });
        break;
      case "groups":
        label = cp("d.kGroups");
        value = k.date;
        unit = k.hm;
        break;
      case "hostCount":
        label = cp(k.l === "attend" ? "d.kAttend" : k.l === "checkin" ? "d.kCheckin" : "d.kExch");
        value = k.n === null ? "—" : String(k.n);
        unit = k.n === null ? "" : cp(k.l === "exchanges" ? "d.uCase" : "d.uPeople");
    }
    return (
      <View key={k.k === "hostCount" ? `${k.k}-${k.l}` : k.k} style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <NsText maxFontSizeMultiplier={1} style={[s.small, { lineHeight: 16 }]}>
          {label}
        </NsText>
        <View
          style={{ height: 26, flexDirection: "row", alignItems: "flex-start" }}
        >
          <NsText
            maxFontSizeMultiplier={1}
            style={{
              fontSize: 18,
              lineHeight: 24,
              color: c.ink,
              fontWeight: "600",
            }}
          >
            {value}
          </NsText>
          {unit ? (
            <NsText
              maxFontSizeMultiplier={1}
              style={{
                fontSize: 12,
                lineHeight: 15,
                color: c.ink2,
                marginLeft: 2,
                marginTop: 6,
              }}
            >
              {unit}
            </NsText>
          ) : null}
        </View>
        {k.k === "applied" || k.k === "going" ? (
          <Meter n={k.n} total={k.cap} height={k.k === "applied" ? 6 : 8} />
        ) : k.k === "met" ? (
          <View style={{ flexDirection: "row", height: 24 }}>
            {k.avs.map((p, i) => (
              <View
                key={i}
                style={{
                  marginLeft: i ? -6 : 0,
                  borderRadius: 12,
                  boxShadow: `0 0 0 2px ${c.card}`,
                }}
              >
                <Avatar p={p} size={24} />
              </View>
            ))}
          </View>
        ) : k.k === "next" ? (
          <View
            style={{ flexDirection: "row", gap: 3, height: 6, marginTop: 4 }}
          >
            {Array.from({ length: k.total }, (_, i) => (
              <View
                key={i}
                style={{
                  width: 14,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: i < k.done ? c.acc : c.well,
                }}
              />
            ))}
          </View>
        ) : null}
      </View>
    );
  };
  return items.length ? (
    <View style={{ flexDirection: "row", gap: 12, marginTop: 12 }}>
      {items.map(cell)}
    </View>
  ) : null;
}
function Cover({ vm, cp }: { vm: NsEvDetailVM; cp: EventCopy }) {
  const { s, c, dark } = useEventDetailStyles();
  // The native bundled-font strut does not cover every system fallback. Use the
  // actual TextKit baseline, rather than an offset tied to a sample title.
  const [titleBaseline, setTitleBaseline] = useState({
    text: vm.title,
    offset: 0,
  });
  const titleOffset =
    titleBaseline.text === vm.title ? titleBaseline.offset : 0;
  const labels = {
    open: "d.bOpen",
    going: "d.bGoing",
    pending: "d.bPending",
    waitlisted: "d.bWaitlisted",
    ended: "d.bEnded",
    live: "d.bLive",
    closed: "d.bClosed",
    soon: "d.bSoon",
    cancelled: "d.bCancelled",
    rejected: "d.bRejected",
    host: "d.bHost",
  } as const;
  return (
    <NsCard>
      <View style={{ borderRadius: 16, overflow: "hidden" }}>
        <View style={{ height: 140, backgroundColor: c.well }}>
          {vm.cover ? (
            <Image
              source={{ uri: vm.cover }}
              resizeMode="cover"
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <View
            style={{
              position: "absolute",
              left: 12,
              top: 12,
              minWidth: 40,
              paddingTop: 3,
              paddingHorizontal: 6,
              paddingBottom: 4,
              borderRadius: 8,
              backgroundColor: c.card,
              alignItems: "center",
            }}
          >
            <NsText
              maxFontSizeMultiplier={1}
              style={{
                fontSize: 12,
                lineHeight: 14,
                fontWeight: "600",
                color: dark ? c.acc : c.accInk,
              }}
            >{`${vm.month}${cp("aMonth")}`}</NsText>
            <NsText
              maxFontSizeMultiplier={1}
              style={{
                fontSize: 18,
                lineHeight: 22,
                fontWeight: "600",
                color: c.ink,
              }}
            >
              {vm.day}
            </NsText>
          </View>
          <View
            style={{
              position: "absolute",
              right: 12,
              top: 12,
              height: 22,
              paddingHorizontal: 8,
              borderRadius: 6,
              backgroundColor: "rgba(20,18,24,0.66)",
              justifyContent: "center",
            }}
          >
            <NsText
              maxFontSizeMultiplier={1}
              style={{
                fontSize: 12,
                lineHeight: 20,
                color: "#FFFFFF",
                fontWeight: "600",
              }}
            >
              {cp(labels[vm.badge])}
            </NsText>
          </View>
        </View>
        <View
          style={{
            paddingTop: 12,
            paddingHorizontal: 14,
            paddingBottom: 14,
            gap: 6,
          }}
        >
          <NsText
            maxFontSizeMultiplier={1}
            style={[s.topTitle, { transform: [{ translateY: titleOffset }] }]}
            onTextLayout={(event) => {
              const lines = event.nativeEvent.lines;
              const offsets = lines.map(
                (line) => Math.round((22 - line.ascender) * 3) / 3,
              );
              const offset =
                offsets.length && offsets.every((value) => value === offsets[0])
                  ? offsets[0]!
                  : 0;
              setTitleBaseline((current) =>
                current.text === vm.title && current.offset === offset
                  ? current
                  : { text: vm.title, offset },
              );
            }}
          >
            {vm.title}
          </NsText>
          <View
            style={{
              flexDirection: "row",
              height: 28,
              gap: 8,
              alignItems: "center",
            }}
          >
            <Avatar p={{ a: vm.host.a, seed: vm.host.seed }} size={24} />
            <NsText
              maxFontSizeMultiplier={1}
              style={[s.small20, { transform: [{ translateY: -1 / 3 }] }]}
            >
              {[
                vm.host.name ?? cp("d.hostUnnamed"),
                vm.host.editions
                  ? cp("d.hostRan", { n: vm.host.editions })
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </NsText>
          </View>
          <NsText maxFontSizeMultiplier={1} style={s.small}>
            {[vm.when, vm.venue ?? cp("d.venueTbd")].join(" · ")}
          </NsText>
          <NsText maxFontSizeMultiplier={1} style={s.small}>
            {[
              vm.fee.yen === null
                ? cp("d.feeTbd")
                : vm.fee.yen === 0
                  ? cp("d.free")
                  : `¥${vm.fee.yen.toLocaleString("en-US")}`,
              vm.capacity
                ? cp(
                    vm.capacity.kind === "cap" ? "d.capacity" : "d.attendedN",
                    { n: vm.capacity.n },
                  )
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </NsText>
          <Kpis items={vm.kpisM} cp={cp} />
        </View>
      </View>
    </NsCard>
  );
}
function Seats({ n, cap, cp }: { n: number; cap: number; cp: EventCopy }) {
  const { s, c } = useEventDetailStyles();
  const per = cap > 40 ? Math.ceil(cap / 40) : 1,
    total = Math.ceil(cap / per),
    on = Math.round(n / per);
  const rows = Array.from({ length: Math.ceil(total / 20) }, (_, r) =>
    Array.from({ length: Math.min(20, total - r * 20) }, (_, i) => r * 20 + i),
  );
  return (
    <>
      <View style={{ gap: 3 }}>
        {rows.map((row, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 3 }}>
            {row.map((j) => (
              <View
                key={j}
                style={{
                  flex: 1,
                  aspectRatio: 1,
                  borderRadius: 3,
                  backgroundColor: j < on ? c.acc : "transparent",
                  ...(j < on
                    ? {}
                    : { boxShadow: `inset 0 0 0 1px ${c.line2}` }),
                }}
              />
            ))}
            {Array.from({ length: 20 - row.length }, (_, j) => (
              <View key={`blank${j}`} style={{ flex: 1 }} />
            ))}
          </View>
        ))}
      </View>
      {per > 1 ? (
        <NsText maxFontSizeMultiplier={1} style={s.small}>
          {cp("d.perCell", { n: per })}
        </NsText>
      ) : null}
      <View style={{ flexDirection: "row", gap: 14, marginTop: 8, height: 20 }}>
        {[
          [cp("d.applied"), n, true],
          [cp("d.left"), Math.max(0, cap - n), false],
        ].map(([label, count, filled], i) => (
          <View
            key={i}
            style={{ flexDirection: "row", gap: 5, alignItems: "center" }}
          >
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                ...(filled
                  ? { backgroundColor: c.acc }
                  : { boxShadow: `inset 0 0 0 1px ${c.ink4}` }),
              }}
            />
            <NsText maxFontSizeMultiplier={1} style={s.small20}>
              {label as string}
            </NsText>
            <NsText maxFontSizeMultiplier={1} style={s.title}>
              {count as number}
            </NsText>
          </View>
        ))}
      </View>
    </>
  );
}
function Intro({
  text,
  fold,
  cp,
}: {
  text: string;
  fold: boolean;
  cp: EventCopy;
}) {
  const { s, c } = useEventDetailStyles();
  const [open, setOpen] = useState(false);
  const long = fold && text.length > 140;
  const paragraphs = text.split(/\n\s*\n/u);
  return (
    <EvCard title={cp("d.intro")}>
      <View
        style={long && !open ? { height: 132, overflow: "hidden" } : undefined}
      >
        {paragraphs.map((p, i) => {
          const heading = /^#{1,6}\s/u.test(p),
            list = /^[-*•]\s/u.test(p);
          return (
            <NsText
              key={i}
              maxFontSizeMultiplier={1}
              lineBreakStrategyIOS="none"
              style={[
                s.text,
                {
                  lineHeight: 22,
                  marginBottom:
                    i === paragraphs.length - 1 ? 0 : heading ? 4 : 8,
                  fontWeight: heading ? "600" : "400",
                  ...(list ? { paddingLeft: 18 } : {}),
                },
              ]}
            >
              {p.replace(/^#{1,6}\s/u, "").replace(/^[-*•]\s/gmu, "• ")}
            </NsText>
          );
        })}
        {long && !open ? (
          <Svg
            width="100%"
            height={52.8}
            style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}
          >
            <Defs>
              <LinearGradient id="ed-fold" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={c.card} stopOpacity={0} />
                <Stop offset="1" stopColor={c.card} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height={52.8} fill="url(#ed-fold)" />
          </Svg>
        ) : null}
      </View>
      {long && !open ? (
        <View
          style={{ height: 28, alignItems: "center", justifyContent: "center" }}
        >
          <UiPressable
            accessibilityRole="button"
            onPress={() => setOpen(true)}
            style={{
              height: 24,
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              paddingHorizontal: 8,
              borderRadius: 6,
              backgroundColor: c.ctlBg,
              boxShadow: c.liftSm,
            }}
          >
            <NsText
              maxFontSizeMultiplier={1}
              style={[s.small20, { color: c.ink, fontWeight: "600" }]}
            >
              {cp("d.readMore")}
            </NsText>
            <Icon name="down" size={12 as IconSize} color={c.ink} />
          </UiPressable>
        </View>
      ) : null}
    </EvCard>
  );
}
function Timeline({
  rows,
}: {
  rows: {
    at: string;
    label: string;
    detail?: string | null | undefined;
    round?: boolean | undefined;
    seat?: string | null | undefined;
    done?: boolean | undefined;
  }[];
}) {
  const { s, c, dark } = useEventDetailStyles();
  return (
    <View>
      {rows.map((a, i) => (
        <View
          key={i}
          style={{
            flexDirection: "row",
            gap: 8,
            paddingVertical: 5,
            minHeight: a.seat ? 32 : 30,
          }}
        >
          {i < rows.length - 1 ? (
            <View
              style={{
                position: "absolute",
                left: 56,
                top: 20,
                bottom: -6,
                width: 1,
                backgroundColor: c.line,
              }}
            />
          ) : null}
          <NsText maxFontSizeMultiplier={1} style={[s.small20, { width: 42 }]}>
            {a.at}
          </NsText>
          <View style={{ width: 14, paddingTop: 6, paddingLeft: 2 }}>
            <View
              style={{
                width: 9,
                height: 9,
                borderRadius: 5,
                backgroundColor: a.done ? c.ink4 : a.round ? c.acc : c.card,
                ...(!a.round && !a.done
                  ? { boxShadow: `inset 0 0 0 1.5px ${c.ink4}` }
                  : {}),
              }}
            />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <NsText maxFontSizeMultiplier={1} style={s.text}>
              {a.label}
            </NsText>
            {a.detail ? (
              <NsText
                maxFontSizeMultiplier={1}
                style={[s.small, { lineHeight: 16 }]}
              >
                {a.detail}
              </NsText>
            ) : null}
          </View>
          {a.seat ? (
            <View
              style={{
                height: 22,
                flexDirection: "row",
                alignItems: "flex-start",
                gap: 0,
              }}
            >
              <Icon
                name="users"
                size={16 as IconSize}
                color={dark ? c.acc : c.accInk}
              />
              <NsText
                maxFontSizeMultiplier={1}
                style={[
                  s.small20,
                  {
                    color: dark ? c.acc : c.accInk,
                    fontWeight: "600",
                    marginTop: 2,
                    transform: [{ translateX: 1 / 3 }],
                  },
                ]}
              >
                {a.seat}
              </NsText>
            </View>
          ) : (
            <View />
          )}
        </View>
      ))}
    </View>
  );
}
function Mine({ vm, cp }: { vm: NsEvDetailVM; cp: EventCopy }) {
  const { s, c, dark } = useEventDetailStyles();
  const m = vm.mine;
  if (!m) return null;
  const tl = m.timeline;
  const items = tl?.items ?? [];
  const selected = items.some((i) => i.round || i.em)
    ? items.filter((i) => i.round || i.em)
    : items;
  const say = cp(
    m.say === "pending"
      ? "d.sayPending"
      : m.say === "waitlisted"
        ? "d.sayWaitlisted"
        : m.say === "published"
          ? "d.sayPublished"
          : "d.sayConfirmedM",
  );
  const note =
    typeof m.note === "object" && m.note
      ? m.note.data
      : m.note === "publish"
        ? cp("d.pubNote", { at: m.publishAt ?? "" })
        : m.note === "host"
          ? cp("d.hostDecides")
          : null;
  return (
    <EvCard style={{ gap: 10 }}>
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
          {cp("d.mine")}
        </NsText>
        <NsText
          maxFontSizeMultiplier={1}
          lineBreakStrategyIOS="none"
          style={[s.text, { lineHeight: 22 }]}
        >
          {say}
        </NsText>
        {items.length ? (
          <View style={{ marginTop: 10 }}>
            <View
              style={{
                flexDirection: "row",
                gap: 2,
                height: 10,
                borderRadius: 5,
                overflow: "hidden",
              }}
            >
              {items.map((x, i) => (
                <View
                  key={i}
                  style={{
                    flex: x.flex,
                    backgroundColor: x.round
                      ? dark
                        ? "#424C7F"
                        : "#97A7EC"
                      : c.well,
                  }}
                />
              ))}
            </View>
            <View
              style={{
                marginTop: 4,
                height: 15,
                flexDirection: "row",
                justifyContent: "space-between",
              }}
            >
              <NsText
                maxFontSizeMultiplier={1}
                style={[s.small, { lineHeight: 15, color: c.ink3 }]}
              >
                {items[0]?.at}
              </NsText>
              <NsText
                maxFontSizeMultiplier={1}
                style={[s.small, { lineHeight: 15, color: c.ink3 }]}
              >
                {tl?.end}
              </NsText>
            </View>
          </View>
        ) : null}
      </View>
      {tl ? (
        <View style={{ gap: 6 }}>
          <Timeline
            rows={[
              ...(tl.pub
                ? [
                    {
                      at: tl.pub.at,
                      label: cp(tl.pub.done ? "d.pubDone" : "d.pub"),
                      detail: cp("d.seatsPicks"),
                      round: true,
                    },
                  ]
                : []),
              ...selected.map((x) => ({
                at: x.at,
                label: x.label,
                detail: x.em,
                round: x.round,
                seat: x.round ? (x.seat ?? cp("d.seatLater")) : null,
              })),
            ]}
          />
          {note ? (
            <NsText maxFontSizeMultiplier={1} style={s.small}>
              {note}
            </NsText>
          ) : null}
        </View>
      ) : null}
    </EvCard>
  );
}
function Picks({
  vm,
  cp,
  onPerson,
}: {
  vm: NsEvDetailVM;
  cp: EventCopy;
  onPerson: (id: string) => void;
}) {
  const { s, c } = useEventDetailStyles();
  const p = vm.ppl;
  if (!p || (!p.mix && !p.picks.length)) return null;
  return (
    <EvCard title={cp(p.mix ? "d.mixTitle" : "d.kWanted")}>
      {p.mix ? (
        <>
          <NsText
            maxFontSizeMultiplier={1}
            style={[s.text, { lineHeight: 22 }]}
          >
            {p.say}
          </NsText>
          <View style={{ marginTop: 14 }}>
            <NsStackLegend
              parts={p.mix.map((m, i) => ({
                color: [c.acc, c.accMid, c.acc2, c.ink4][i % 4]!,
                label: m.label,
                value: m.n,
              }))}
            />
            <NsText
              maxFontSizeMultiplier={1}
              style={[s.small, { marginTop: 6 }]}
            >
              {cp("d.mixSrc")}
            </NsText>
          </View>
        </>
      ) : null}
      {p.picks.length ? (
        <>
          {p.mix ? (
            <NsText
              maxFontSizeMultiplier={1}
              style={[
                s.small,
                { fontWeight: "600", paddingTop: 10, paddingBottom: 2 },
              ]}
            >
              {cp("d.wantedOrder")}
            </NsText>
          ) : null}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -14 }}
            contentContainerStyle={{
              paddingHorizontal: 14,
              paddingBottom: 2,
              gap: 10,
            }}
          >
            {(p.picksM ?? p.picks).map((a) => (
              <UiPressable
                key={a.id}
                accessibilityRole="button"
                accessibilityLabel={a.name}
                onPress={() => onPerson(a.id)}
                style={{
                  width: 168,
                  padding: 12,
                  borderRadius: 12,
                  backgroundColor: c.well,
                  gap: 4,
                }}
              >
                <View style={{ marginBottom: 4 }}>
                  <Avatar p={a} size={36} />
                </View>
                <NsText maxFontSizeMultiplier={1} style={s.title}>
                  {a.name}
                </NsText>
                <NsText
                  maxFontSizeMultiplier={1}
                  style={[s.small, { lineHeight: 16 }]}
                >
                  {a.sub}
                </NsText>
                {a.tag ? (
                  <View style={{ alignSelf: "flex-start" }}>
                    <NsTag
                      label={a.tag.l}
                      tone={a.tag.k === "goal" ? "goal" : "plain"}
                    />
                  </View>
                ) : null}
                <NsText maxFontSizeMultiplier={1} style={s.small}>
                  {a.note}
                </NsText>
              </UiPressable>
            ))}
          </ScrollView>
        </>
      ) : null}
    </EvCard>
  );
}
export function NsEventDetailView(p: {
  vm: NsEvDetailVM;
  onBack: () => void;
  onShare: () => void;
  onRegister: () => void;
  onPrep: () => void;
  onVenue: () => void;
  onAfter: () => void;
  onPerson: (id: string) => void;
  onHost: () => void;
  onFollow: () => void;
  onMenu: (k: string) => void;
  onCancel: () => void;
  overlay: "menu" | "cancel" | null;
  onOverlay: (v: "menu" | "cancel" | null) => void;
  busy?: boolean;
  notice?: ReactNode;
  initialOffset?: number;
  jumpTo?: "people" | "agenda" | null;
  /** 12-06 主催者：各行与底部「運営ページを開く」的跳转（不传 = 不可点）。 */
  onHostGo?: (go: NsEvHostGo) => void;
}) {
  const { language } = useOrbitLocale();
  const cp: EventCopy = (k, v) => eventDetailCopy(language, k, v);
  const { s, c, dark } = useEventDetailStyles();
  const vm = p.vm;
  const [query, setQuery] = useState("");
  const people = vm.peopleM ?? vm.people;
  const hr = hostRows(vm, cp);
  const hostGo = (go: NsEvHostGo) => p.onHostGo?.(go);
  const host = vm.host.name ? (
    <EvCard
      title={cp("d.host")}
      right={
        vm.host.page ? (
          <UiPressable
            onPress={p.onHost}
            style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
          >
            <NsText maxFontSizeMultiplier={1} style={s.small20}>
              {cp("d.hostPage")}
            </NsText>
            <Icon name="right" size={13 as IconSize} color={c.ink2} />
          </UiPressable>
        ) : null
      }
    >
      <View style={s.listRow}>
        <Avatar p={{ a: vm.host.a, seed: vm.host.seed }} size={32} />
        <View style={s.personMain}>
          <NsText maxFontSizeMultiplier={1} style={s.title}>
            {vm.host.name}
          </NsText>
          <NsText maxFontSizeMultiplier={1} style={s.small20}>
            {[
              vm.host.editions
                ? cp("d.hostRan", { n: vm.host.editions })
                : null,
              vm.host.mine ? cp("d.hostYou", { n: vm.host.mine }) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </NsText>
        </View>
        <View>
          {vm.host.following !== null ? (
            <UiPressable
              accessibilityRole="button"
              accessibilityLabel={cp(
                vm.host.following ? "d.following" : "d.follow",
              )}
              onPress={p.onFollow}
              style={{
                height: 24,
                paddingHorizontal: 8,
                borderRadius: 6,
                backgroundColor: dark
                  ? c.well
                  : vm.host.following
                    ? "#E4E9FB"
                    : c.card,
                ...(dark
                  ? { boxShadow: `0 0 0 1px rgba(255,255,255,0.12)` }
                  : {}),
                justifyContent: "center",
              }}
            >
              <NsText
                maxFontSizeMultiplier={1}
                style={[
                  s.small20,
                  {
                    fontWeight: "600",
                    color: vm.host.following
                      ? dark
                        ? c.acc
                        : c.accInk
                      : c.ink,
                  },
                ]}
              >
                {cp(vm.host.following ? "d.following" : "d.follow")}
              </NsText>
            </UiPressable>
          ) : null}
        </View>
      </View>
      {vm.host.next ? (
        <EvKv
          label={cp("d.nextEdition")}
          value={vm.host.next.date + vm.host.next.title}
          bold
          right={
            <NsText
              maxFontSizeMultiplier={1}
              style={[s.small20, { color: c.ink }]}
            >
              {cp("d.bOpen")}
            </NsText>
          }
        />
      ) : null}
      {vm.host.past.length ? (
        <>
          <NsText
            maxFontSizeMultiplier={1}
            style={[
              s.small,
              {
                fontWeight: "600",
                paddingTop: 10,
                paddingBottom: 2,
                lineHeight: 18,
                height: 30,
              },
            ]}
          >
            {cp("d.pastEvents")}
          </NsText>
          {vm.host.past.map((a, i) => (
            <EvKv
              key={i}
              label={a.date}
              value={a.title}
              right={
                a.n !== null ? (
                  <NsText maxFontSizeMultiplier={1} style={s.small20}>
                    {cp("d.peopleN", { n: a.n })}
                  </NsText>
                ) : null
              }
            />
          ))}
        </>
      ) : null}
    </EvCard>
  ) : null;
  const all = people ? (
    <EvCard
      title={people.kind === "sample" ? undefined : cp("d.people")}
      right={
        people.kind !== "sample" ? (
          <NsText
            maxFontSizeMultiplier={1}
            style={[
              s.small20,
              { color: c.ink, transform: [{ translateY: 1 / 3 }] },
            ]}
          >
            {cp("d.peopleN", { n: people.total })}
          </NsText>
        ) : null
      }
    >
      {people.kind === "gate" ? (
        <NsText maxFontSizeMultiplier={1} style={s.small}>
          {cp(
            vm.badge === "pending"
              ? "u.gatePending"
              : vm.badge === "waitlisted"
                ? "d.sayWaitlisted"
                : "d.peopleGate",
          )}
        </NsText>
      ) : people.kind === "sample" ? (
        <View style={{ gap: 10 }}>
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
              {cp("d.people")}
            </NsText>
            <NsText
              maxFontSizeMultiplier={1}
              style={[s.text, { lineHeight: 22 }]}
            >
              {cp("d.noRegs")}
            </NsText>
          </View>
          <View>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                marginVertical: 2,
              }}
            >
              <NsTag label={cp("d.sample")} />
              <NsText
                maxFontSizeMultiplier={1}
                style={[s.small20, { flex: 1 }]}
              >
                {cp("d.sampleLine")}
              </NsText>
            </View>
            <View style={{ opacity: 0.45 }}>
              {["A", "B", "C"].map((a, i) => (
                <EvPerson
                  compact
                  key={a}
                  person={{
                    id: a,
                    initial: a,
                    name: cp(
                      i === 0
                        ? "d.sampleA"
                        : i === 1
                          ? "d.sampleB"
                          : "d.sampleC",
                    ),
                    sub: "",
                    note: cp(i === 2 ? "d.sampleSubC" : "d.sampleSub"),
                    goal: false,
                    known: false,
                  }}
                  right={
                    <NsTag
                      label={cp(
                        i === 0
                          ? "d.tFounder"
                          : i === 1
                            ? "d.tInvestor"
                            : "d.tKnown",
                      )}
                      tone={i < 2 ? "goal" : "plain"}
                    />
                  }
                />
              ))}
            </View>
          </View>
        </View>
      ) : (
        <>
          <View style={{ marginTop: 2, marginBottom: 6 }}>
            <EvSearch
              value={query}
              onChangeText={setQuery}
              label={cp("d.search")}
            />
          </View>
          <View style={{ height: 300, marginHorizontal: -2 }}>
            <ScrollView
              nestedScrollEnabled
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingHorizontal: 2 }}
            >
              {people.rows
                .filter(
                  (a) =>
                    !query ||
                    `${a.name} ${a.sub} ${a.note}`
                      .toLowerCase()
                      .includes(query.toLowerCase()),
                )
                .map((a) => (
                  <EvPerson
                    key={a.id}
                    person={person(a)}
                    onPress={() => p.onPerson(a.id)}
                  />
                ))}
            </ScrollView>
            <Svg
              pointerEvents="none"
              width="100%"
              height={45}
              style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}
            >
              <Defs>
                <LinearGradient id="ed-roster" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={c.card} stopOpacity={0} />
                  <Stop offset="1" stopColor={c.card} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height={45} fill="url(#ed-roster)" />
            </Svg>
          </View>
          {vm.lockNote ? (
            <View style={[s.note, { marginTop: 0 }]}>
              <View
                style={{ marginTop: 2, transform: [{ translateY: 1 / 3 }] }}
              >
                <Svg
                  width={13}
                  height={13}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke={c.ink2}
                  strokeWidth={1.7}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                >
                  <Rect x={5} y={10.5} width={14} height={10} rx={2.5} />
                  <Path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
                </Svg>
              </View>
              <NsText maxFontSizeMultiplier={1} style={[s.small, s.grow]}>
                {cp("d.lockNote")}
              </NsText>
            </View>
          ) : null}
        </>
      )}
    </EvCard>
  ) : null;
  const intro = vm.intro ? (
    <Intro text={vm.intro} fold={vm.state !== "ended"} cp={cp} />
  ) : null;
  const known = vm.known.length ? (
    <EvCard title={cp("d.kKnown")}>
      {vm.known.map((a) => (
        <View key={a.id} style={s.listRow}>
          <Avatar p={a} size={32} />
          <View style={s.personMain}>
            <NsText maxFontSizeMultiplier={1} style={s.title}>
              {a.name}
            </NsText>
            <NsText maxFontSizeMultiplier={1} style={s.small20}>
              {a.sub}
            </NsText>
          </View>
          <View />
        </View>
      ))}
    </EvCard>
  ) : null;
  const agenda = (
    <EvCard
      title={cp("d.agenda")}
      right={
        vm.agendaRange ? (
          <NsText
            maxFontSizeMultiplier={1}
            style={[
              s.small20,
              // iOS 把文字宽向上取整到设备像素：右对齐时整段左移 1 个设备像素，补回 1/3。
              { color: c.ink, transform: [{ translateX: 1 / 3 }, { translateY: 1 / 3 }] },
            ]}
          >
            {vm.agendaRange}
          </NsText>
        ) : null
      }
    >
      {vm.agenda.length ? (
        <Timeline
          rows={vm.agenda.map((a) => ({
            at: a.at,
            label: a.title,
            detail: a.detail,
            round: /Round/iu.test(a.title) && vm.state !== "ended",
            done: a.cls === "done",
          }))}
        />
      ) : (
        <NsText maxFontSizeMultiplier={1} style={s.small}>
          {cp("d.agendaNone")}
        </NsText>
      )}
    </EvCard>
  );
  const ended = vm.ended ? (
    <EvCard title={cp("d.joined")}>
      <View
        style={{
          height: 28,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
        }}
      >
        <NsTag
          label={cp(vm.ended.attended ? "d.attended" : "d.notCheckedIn")}
          tone="plain"
        />
        <NsText maxFontSizeMultiplier={1} style={s.small20}>
          {vm.ended.date +
            (vm.ended.checkInNo
              ? `· ${cp("d.checkInNo", { n: vm.ended.checkInNo })}`
              : "")}
        </NsText>
      </View>
    </EvCard>
  ) : null;
  const met = vm.ended?.met.length ? (
    <EvCard
      title={cp("d.metCard")}
      right={
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <NsText maxFontSizeMultiplier={1} style={s.small20}>
            {cp("d.seeAttendees")}
          </NsText>
          <Icon name="right" size={13 as IconSize} color={c.ink2} />
        </View>
      }
    >
      {vm.ended.met.map((a) => (
        <View key={a.id} style={s.listRow}>
          <Avatar p={a} size={32} />
          <View style={s.personMain}>
            <NsText maxFontSizeMultiplier={1} style={s.title}>
              {a.name}
            </NsText>
            <NsText
              maxFontSizeMultiplier={1}
              numberOfLines={1}
              style={s.small20}
            >
              {a.sub}
            </NsText>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <View
              style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: c.acc,
              }}
            />
            <NsText
              maxFontSizeMultiplier={1}
              style={[s.small20, { color: c.accInk, fontWeight: "600" }]}
            >
              {cp("d.inNetwork")}
            </NsText>
          </View>
        </View>
      ))}
    </EvCard>
  ) : null;
  const body = (anchor: (key: "people" | "agenda", y: number) => void) => (
    <>
      {p.notice}
      <Cover vm={vm} cp={cp} />
      {hr ? (
        <>
          <EvCard title={cp("d.hostMe")} testID="ns-event-host-me">
            {hr.me.map((r) => (
              <HostRow key={r.key} r={r} onGo={hostGo} />
            ))}
          </EvCard>
          {vm.state === "ended" ? (
            hr.mine.length ? (
              <EvCard title={cp("d.mine")} testID="ns-event-host-mine">
                {hr.mine.map((r) => (
                  <HostRow key={r.key} r={r} onGo={hostGo} />
                ))}
              </EvCard>
            ) : null
          ) : vm.state !== "open" ? (
            <>
              <Mine vm={vm} cp={cp} />
              <Picks vm={vm} cp={cp} onPerson={p.onPerson} />
              {known}
            </>
          ) : null}
          {intro}
          <View onLayout={(e) => anchor("agenda", e.nativeEvent.layout.y)}>
            {agenda}
          </View>
        </>
      ) : vm.state === "open" ? (
        <>
          {vm.join ? (
            <EvCard title={cp("d.join")}>
              {vm.join.seats ? <Seats {...vm.join.seats} cp={cp} /> : null}
              <EvKv
                label={cp("d.joinKv")}
                value={cp(vm.join.review ? "d.joinReview" : "d.joinInstant")}
              />
            </EvCard>
          ) : null}
          {vm.rel.length ? (
            <EvCard title={cp("d.rel")}>
              <View style={s.ul}>
                {vm.rel.map((a, i) => (
                  <EvRel
                    key={i}
                    icon={a.icon as "target"}
                    main={
                      a.bold && a.main.includes(a.bold) ? (
                        <>
                          <NsText>{a.main.split(a.bold)[0]}</NsText>
                          <NsText style={{ fontWeight: "600" }}>
                            {a.bold}
                          </NsText>
                          <NsText>
                            {a.main.slice(
                              a.main.indexOf(a.bold) + a.bold.length,
                            )}
                          </NsText>
                        </>
                      ) : (
                        a.main
                      )
                    }
                    {...(a.basis ? { basis: a.basis } : {})}
                  />
                ))}
              </View>
            </EvCard>
          ) : null}
          {intro}
          <View onLayout={(e) => anchor("agenda", e.nativeEvent.layout.y)}>
            {agenda}
          </View>
          {people?.kind === "sample" ? all : null}
          {host}
          <View onLayout={(e) => anchor("people", e.nativeEvent.layout.y)}>
            {people?.kind !== "sample" ? all : null}
          </View>
        </>
      ) : vm.state === "ended" ? (
        <>
          {ended}
          {met}
          {intro}
          <View onLayout={(e) => anchor("agenda", e.nativeEvent.layout.y)}>
            {agenda}
          </View>
          {host}
        </>
      ) : (
        <>
          <Mine vm={vm} cp={cp} />
          <Picks vm={vm} cp={cp} onPerson={p.onPerson} />
          {known}
          {intro}
          {p.jumpTo === "agenda" ? (
            <View onLayout={(e) => anchor("agenda", e.nativeEvent.layout.y)}>
              {agenda}
            </View>
          ) : null}
          {host}
          {vm.state === "going" ? (
            <View onLayout={(e) => anchor("people", e.nativeEvent.layout.y)}>
              {all}
            </View>
          ) : null}
        </>
      )}
    </>
  );
  const bar = p.overlay ? null : hr ? (
    <EvBar>
      <NsButton label={cp("d.hostOps")} primary onPress={() => hostGo("ops")} />
    </EvBar>
  ) : vm.join ? (
    <EvBar>
      <NsButton
        label={cp(
          vm.join.action === "waitlist"
            ? "d.waitlist"
            : vm.join.action === "full"
              ? "d.full"
              : "d.join",
        )}
        primary
        disabled={vm.join.action === "full"}
        onPress={p.onRegister}
      />
    </EvBar>
  ) : vm.mine?.venueMode ? (
    <EvBar>
      {vm.mine.report ? (
        <NsButton label={cp("d.report")} onPress={() => undefined} />
      ) : null}
      <NsButton label={cp("d.venueMode")} primary onPress={p.onVenue} />
    </EvBar>
  ) : vm.mine?.goPrep ? (
    <EvBar>
      <NsButton label={cp("d.goPrep")} primary onPress={p.onPrep} />
    </EvBar>
  ) : vm.ended?.record || vm.ended?.recap ? (
    <EvBar>
      {vm.ended.record ? (
        <NsButton
          label={cp("d.venueRecord")}
          primary={!vm.ended.recap}
          onPress={p.onVenue}
        />
      ) : null}
      {vm.ended.recap ? (
        <NsButton label={cp("d.recap")} primary onPress={p.onAfter} />
      ) : null}
    </EvBar>
  ) : null;
  return (
    <>
      <EvFrame
        backLabel={cp("d.back")}
        onBack={p.onBack}
        actions={[
          {
            key: "share",
            icon: "share",
            label: cp("d.share"),
            onPress: p.onShare,
          },
          ...(vm.menu
            ? [
                {
                  key: "more",
                  icon: "more" as const,
                  label: cp("d.more"),
                  onPress: () => p.onOverlay("menu"),
                  on: p.overlay === "menu",
                },
              ]
            : []),
        ]}
        initialOffset={p.initialOffset ?? 0}
        jumpTo={p.jumpTo ?? null}
        bar={bar}
      >
        {body}
      </EvFrame>
      <NsSheetFrame
        visible={p.overlay === "menu"}
        title={cp("d.more")}
        closeLabel={cp("aClose")}
        onClose={() => p.onOverlay(null)}
      >
        <View style={{ gap: 12 }}>
          {[
            [
              ["calendar", "d.mCalendar", "calendar"],
              ["user", "d.mProfile", "profile"],
              ["pen", "d.mEntry", "entry"],
            ],
            [["x", "d.mCancel", "cancel"]],
          ].map((group, i) => (
            <View key={i} style={{ marginTop: -4 }}>
              {group.map(([icon, label, key]) => (
                <UiPressable
                  key={key}
                  accessibilityRole="button"
                  onPress={() =>
                    key === "cancel" ? p.onOverlay("cancel") : p.onMenu(key!)
                  }
                  style={{
                    flexDirection: "row",
                    gap: 10,
                    alignItems: "center",
                    paddingHorizontal: 12,
                    height: 48,
                  }}
                >
                  <View
                    style={{
                      width: 36,
                      height: 18,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon
                      name={icon as "calendar"}
                      size={18 as IconSize}
                      color={c.ink2}
                    />
                  </View>
                  <NsText maxFontSizeMultiplier={1} style={s.text}>
                    {cp(label as "d.mCalendar")}
                  </NsText>
                </UiPressable>
              ))}
            </View>
          ))}
        </View>
      </NsSheetFrame>
      <EvSheet
        visible={p.overlay === "cancel"}
        title={cp("d.cTitle")}
        subtitle={cp("d.cSub")}
        closeLabel={cp("aClose")}
        onClose={() => {
          if (!p.busy) p.onOverlay(null);
        }}
        footer={
          <>
            <NsButton
              label={cp("d.cKeepGoing")}
              onPress={() => p.onOverlay(null)}
              disabled={p.busy ?? false}
            />
            <NsButton
              label={cp("d.cDo")}
              primary
              onPress={p.onCancel}
              disabled={p.busy ?? false}
            />
          </>
        }
      >
        <EvObject cover={vm.cover} title={vm.title} sub={vm.cancel.sub} />
        <View style={[s.ul, { paddingHorizontal: 12 }]}>
          {vm.cancel.fee ? (
            <EvRel
              icon="wallet"
              main={cp("d.cFee", {
                fee: vm.cancel.fee.toLocaleString("en-US"),
              })}
            />
          ) : null}
          <EvRel icon="check" main={cp("d.cKeep", { n: vm.cancel.wanted })} />
        </View>
      </EvSheet>
    </>
  );
}
