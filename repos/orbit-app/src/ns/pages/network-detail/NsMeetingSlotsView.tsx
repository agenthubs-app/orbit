import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsButton } from "../../controls";
import { NsText } from "../../NsText";
import { NsDetailFrame, NsDetailNote, NsDetailObject, NsDetailSection, NsDetailSegments, NsDetailSystemText, useDetailStyles } from "../../network-detail-components";
import { createNsStyles } from "../../theme";
import { detailCopy, type NsDetailPerson } from "./ns-network-detail-model";
export interface NsSlotDay { date: string; day: number; available: boolean; picked: boolean }
export interface NsMeetingSlotsViewProps {
  person: NsDetailPerson; summary: string; duration: number; durations: readonly number[]; format: string; month: string; weekdays: string[]; leading: number; days: NsSlotDay[]; selectedDate: string; selectedDateLabel: string;
  times: { id: string; label: string; selected: boolean; disabled: boolean }[]; selected: { id: string; label: string }[]; seeded: boolean;
  onDuration: (value: number) => void; onFormat: (value: string) => void; onDay: (date: string) => void; onTime: (id: string) => void; onRemove: (id: string) => void; onMonth: (step: number) => void;
  onBack: () => void; onInsert: () => void; disabled: boolean; extra?: ReactNode; initialOffset?: number;
}
export function NsMeetingSlotsView(p: NsMeetingSlotsViewProps) {
  const { t, language } = useOrbitLocale(); const { s, c } = useStyles(); const { s: common } = useDetailStyles();
  const cp = (key: Parameters<typeof detailCopy>[1], params?: Record<string, string | number>) => detailCopy(language, key, params);
  return <NsDetailFrame testID="ns-meeting-slots" title={cp("slotsTitle")} sub={p.summary} onBack={p.onBack} initialOffset={p.initialOffset ?? 0}
    note={p.seeded ? <NsDetailNote flush icon="check">{cp("seededSlots")}</NsDetailNote> : undefined}
    bar={<><NsButton label={cp("cancel")} onPress={p.onBack} /><NsButton label={cp("insertSlots", { n: p.selected.length })} primary onPress={p.onInsert} disabled={p.disabled} testID="ns-meeting-slots-insert" /></>}>
    <NsDetailObject person={p.person} />
    <NsDetailSection><View style={s.kv}><NsText maxFontSizeMultiplier={1} style={s.kvLabel}>{cp("duration")}</NsText><View style={common.grow}><NsDetailSegments label={cp("duration")} items={p.durations.map(value => ({ key: String(value), label: cp("minutes", { n: value }) }))} value={String(p.duration)} onChange={value => p.onDuration(Number(value))} /></View></View>
      <View style={s.kv}><NsText maxFontSizeMultiplier={1} style={s.kvLabel}>{cp("format")}</NsText><View style={common.grow}><NsDetailSegments label={cp("format")} items={[{ key: "video", label: t("calendar.slot.video") }, { key: "in_person", label: t("calendar.slot.inPerson") }, { key: "phone", label: t("calendar.slot.phone") }]} value={p.format} onChange={p.onFormat} /></View></View>
    </NsDetailSection>
    <NsDetailSection><View style={s.picker}>
      <View style={s.monthHead}><NsText maxFontSizeMultiplier={1} style={s.bold}>{p.month}</NsText><View />{[-1, 1].map(step => <UiPressable key={step} accessibilityRole="button" accessibilityLabel={cp(step < 0 ? "prevMonth" : "nextMonth")} onPress={() => p.onMonth(step)} style={s.arrow}><Icon name={step < 0 ? "left" : "right"} size={13 as IconSize} color={c.ink2} /></UiPressable>)}</View>
      <View style={s.calendar}>
        <View style={s.calendarRow}>{p.weekdays.map((day, i) => <View key={`w${i}`} style={s.weekday}><NsText maxFontSizeMultiplier={1} style={s.weekText}>{day}</NsText></View>)}</View>
        {Array.from({ length: Math.ceil((p.leading + p.days.length) / 7) }, (_, row) => <View key={row} style={s.calendarRow}>{Array.from({ length: 7 }, (_, column) => {
          const day = p.days[row * 7 + column - p.leading];
          return day ? <UiPressable key={column} accessibilityRole="button" accessibilityLabel={day.date} accessibilityState={{ selected: p.selectedDate === day.date, disabled: !day.available }} disabled={!day.available} onPress={() => p.onDay(day.date)} style={s.day}><View style={[s.dayCircle, day.date === p.selectedDate && s.dayOn]}><NsText maxFontSizeMultiplier={1} style={[s.dayText, !day.available && s.off, day.date === p.selectedDate && s.white]}>{day.day}</NsText>{day.picked ? <View style={[s.dot, day.date === p.selectedDate && s.dotOn]} /> : null}</View></UiPressable> : <View key={column} style={s.day} />;
        })}</View>)}
      </View>
      <NsDetailSystemText style={s.group}>{cp("freeOn", { date: p.selectedDateLabel })}</NsDetailSystemText><View style={s.times}>{p.times.map(time => <UiPressable key={time.id} accessibilityRole="checkbox" accessibilityLabel={time.label} aria-checked={time.selected} accessibilityState={{ checked: time.selected, disabled: time.disabled }} disabled={time.disabled} onPress={() => p.onTime(time.id)} style={[s.time, time.selected && s.timeOn]}><NsText maxFontSizeMultiplier={1} style={[s.timeText, time.selected && s.white]}>{time.label}</NsText></UiPressable>)}</View>
      <NsDetailSystemText style={s.group}>{cp("selectedSlots", { n: p.selected.length })}</NsDetailSystemText><View style={common.chips}>{p.selected.map(time => <UiPressable key={time.id} accessibilityRole="button" accessibilityLabel={`${t("calendar.card.remove")} ${time.label}`} onPress={() => p.onRemove(time.id)} style={s.selected}><NsText maxFontSizeMultiplier={1} style={s.selectedText}>{time.label}</NsText><View style={{ marginLeft: 2 }}><Icon name="x" size={12 as IconSize} color={c.accInk} /></View></UiPressable>)}</View>
    </View></NsDetailSection>{p.extra}
  </NsDetailFrame>;
}
const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  kv: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 }, kvLabel: { width: 84, color: c.ink2, fontSize: 12, lineHeight: 18 }, picker: { gap: 10 },
  monthHead: { height: 24, gap: 6, flexDirection: "row", alignItems: "center" }, bold: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  arrow: { width: 24, height: 24, borderRadius: 6, backgroundColor: c.ctlBg, boxShadow: c.liftSm, alignItems: "center", justifyContent: "center" },
  calendar: { gap: 4 }, calendarRow: { flexDirection: "row" }, weekday: { flex: 1, height: 20, alignItems: "center", justifyContent: "center" }, weekText: { transform: [{ translateY: 2 }], color: c.ink2, fontSize: 12, lineHeight: 20 },
  day: { flex: 1, height: 36, alignItems: "center", justifyContent: "center" }, dayCircle: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" }, dayOn: { backgroundColor: c.acc }, dayText: { transform: [{ translateY: 1 }], color: c.ink, fontSize: 14, lineHeight: 20 }, off: { color: c.ink3 }, white: { color: dark ? "#000000" : "#FFFFFF", fontWeight: "600" }, dot: { position: "absolute", bottom: 3, width: 4, height: 4, borderRadius: 2, backgroundColor: c.acc }, dotOn: { backgroundColor: "#FFFFFF" },
  group: { height: 32, paddingTop: 10, paddingBottom: 2, marginBottom: 4, color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", fontVariant: ["tabular-nums"] }, times: { flexDirection: "row", flexWrap: "wrap", gap: 6 }, time: { width: "23.65%", height: 36, borderRadius: 10, backgroundColor: c.well, alignItems: "center", justifyContent: "center" }, timeOn: { backgroundColor: c.acc }, timeText: { transform: [{ translateY: 1 }], color: c.ink, fontSize: 14, lineHeight: 20 },
  selected: { height: 32, borderRadius: 8, backgroundColor: c.accSoft, boxShadow: `inset 0 0 0 1px ${c.acc}`, flexDirection: "row", gap: 4, paddingHorizontal: 10, alignItems: "center" }, selectedText: { color: dark ? c.acc : c.accInk, fontSize: 12, lineHeight: 20, fontWeight: "600" },
}));
