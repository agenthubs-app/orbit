// Month/day UI over the existing availability/busy/seed/medium protocol.
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import type { SchedulingAvailabilitySettings } from "../../../api/contract/scheduling-availability";
import { addLocalDays, availabilityGrid, cellsInRanges, paintedRanges, isCellPaintable, localDateOf, localWeekday, seedMeetingSlots, sliceMeetingCandidates, type MeetingSlot } from "../../../api/compute/meeting-slots";
import { UiPortal } from "../../../components/ui/Portal";
import { useBackHandler } from "../../../components/ui/useBackHandler";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { mediumOf, type MeetingFormat, type MeetingSlotPickerSheetProps } from "../../../screens/calendar/MeetingSlotPickerSheet";
import { effectiveTimeZone, loadMeetingBusy, schedulingRulesFor, type MeetingBusyRead } from "../../../screens/calendar/scheduling-availability-client";
import { dayLabel, rulesSummary, wallClock, weekdayLabel } from "../../../screens/calendar/meeting-slot-text";
import { NsDetailField, NsDetailInput } from "../../network-detail-components";
import { detailCopy, type NsDetailPerson } from "./ns-network-detail-model";
import { NsMeetingSlotsView } from "./NsMeetingSlotsView";
export function NsMeetingSlotsScreen(p: MeetingSlotPickerSheetProps & { person: NsDetailPerson }) { return p.open ? <Session {...p} /> : null; }
function Session({ person, onClose, onInsert, initial, minimum = 3, requirePlace = false, now = Date.now }: MeetingSlotPickerSheetProps & { person: NsDetailPerson }) {
  const { t, language } = useOrbitLocale(); const client = useOrbitApiClient();
  const [rules, setRules] = useState<SchedulingAvailabilitySettings | null>(null); const [zone, setZone] = useState(initial?.timeZone ?? ""); const [busy, setBusy] = useState<MeetingBusyRead | null | undefined>(undefined);
  const [duration, setDuration] = useState(initial?.durationMinutes ?? 60); const [format, setFormat] = useState<MeetingFormat>(initial?.format ?? "video"); const [place, setPlace] = useState(initial?.place ?? "");
  const [slots, setSlots] = useState<MeetingSlot[]>((minimum === 1 ? initial?.ranges ?? initial?.slots : initial?.slots) ?? []); const [seeded, setSeeded] = useState(false); const [date, setDate] = useState(""); const [month, setMonth] = useState(""); const [started] = useState(now);
  useBackHandler(true, onClose);
  useEffect(() => { const controller = new AbortController(); void (async () => {
    const settings = await schedulingRulesFor(client, controller.signal); if (controller.signal.aborted) return;
    const resolved = initial?.timeZone ?? effectiveTimeZone(settings); const today = localDateOf(started, resolved) ?? "";
    setRules(settings); setZone(resolved); setDate(today); setMonth(today.slice(0, 7)); if (!initial) setDuration(settings.durationMinutes);
    const read = await loadMeetingBusy(client, resolved, started, language, controller.signal).catch(() => null); if (controller.signal.aborted) return; setBusy(read);
    const horizon = today ? addLocalDays(today, 14) ?? today : "";
    const dates: string[] = [];
    for (let day: string | null = today; day && day <= horizon; day = addLocalDays(day, 1)) dates.push(day);
    if (initial) {
      const grid = availabilityGrid(settings, { timeZone: resolved, now: now(), days: dates, availability: read, durationMinutes: 30 });
      const ranges = paintedRanges(grid.days, cellsInRanges(grid.days, initial.ranges ?? initial.slots));
      setSlots(minimum === 1 ? ranges : sliceMeetingCandidates(ranges, initial.durationMinutes, 5).sent);
    } else {
      const seed = read ? seedMeetingSlots(settings, { timeZone: resolved, now: started, availability: read, durationMinutes: settings.durationMinutes }) : [];
      setSlots(seed); setSeeded(seed.length > 0);
      if (seed[0]) { const next = wallClock(seed[0].startsAt, resolved)?.date; if (next) { setDate(next); setMonth(next.slice(0, 7)); } }
    }
  })(); return () => controller.abort(); }, [client]); // eslint-disable-line react-hooks/exhaustive-deps -- one read per opening
  const today = zone ? localDateOf(started, zone) ?? "" : ""; const last = today ? addLocalDays(today, 14) ?? today : "";
  const dates = useMemo(() => { if (!month) return []; const [y, m] = month.split("-").map(Number); return Array.from({ length: new Date(Date.UTC(y!, m!, 0)).getUTCDate() }, (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`); }, [month]);
  const grid = useMemo(() => rules && zone && busy !== undefined ? availabilityGrid(rules, { timeZone: zone, now: now(), days: dates.filter(day => day >= today && day <= last), availability: busy, durationMinutes: duration }) : null, [rules, zone, busy, dates, today, last, duration]); // eslint-disable-line react-hooks/exhaustive-deps
  const selected = slots.map(slot => { const at = wallClock(slot.startsAt, zone); return { id: slot.startsAt, label: at ? `${dayLabel(at.date, t)} ${at.time}` : "" }; });
  const medium = mediumOf(format, place); const valid = Boolean(rules && zone && busy !== undefined) && slots.filter(slot => Date.parse(slot.endsAt) - Date.parse(slot.startsAt) >= duration * 60_000).length >= minimum && slots.length <= 5 && Boolean(medium) && !(requirePlace && format === "in_person" && !place.trim());
  const toggle = (id: string) => {
    setSeeded(false); const cell = grid?.days.find(day => day.date === date)?.cells.find(cell => cell.startsAt === id);
    if (!cell || !isCellPaintable(cell) || !cell.startsAt || !cell.endsAt) return;
    setSlots(current => current.some(slot => slot.startsAt === id) ? current.filter(slot => slot.startsAt !== id) : current.length < 5 ? [...current, { startsAt: cell.startsAt!, endsAt: cell.endsAt! }].sort((a,b) => a.startsAt.localeCompare(b.startsAt)) : current);
  };
  const info = rules ? rulesSummary(rules, t) : null;
  const monthLabel = month ? new Intl.DateTimeFormat(language === "ja" ? "ja-JP" : language === "zh" ? "zh-CN" : "en-US", { year: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00Z`)) : "";
  const placeLabel = t(format === "video" ? "calendar.pick.videoUrl" : format === "phone" ? "calendar.pick.phoneHint" : "calendar.pick.place");
  return <UiPortal><View style={[StyleSheet.absoluteFill, { backgroundColor: "transparent" }]}><NsMeetingSlotsView person={person} summary={info ? t("calendar.pick.rules", info) : ""} duration={duration} durations={[30,60,90]} format={format} month={monthLabel}
    weekdays={["sun", "mon", "tue", "wed", "thu", "fri", "sat"].map(day => weekdayLabel(day as "mon", t))} leading={month ? new Date(`${month}-01T12:00:00Z`).getUTCDay() : 0}
    days={dates.map(day => ({ date: day, day: Number(day.slice(-2)), available: Boolean(grid?.days.find(value => value.date === day)?.cells.some(isCellPaintable)), picked: slots.some(slot => wallClock(slot.startsAt, zone)?.date === day) }))}
    selectedDate={date} selectedDateLabel={date ? dayLabel(date, t) : ""} times={(grid?.days.find(day => day.date === date)?.cells ?? []).filter(cell => isCellPaintable(cell)).map(cell => ({ id: cell.startsAt!, label: cell.time, disabled: !isCellPaintable(cell), selected: slots.some(slot => slot.startsAt === cell.startsAt) }))}
    selected={selected} seeded={seeded} onDuration={value => { setDuration(value); setSlots(current => minimum === 1 ? current : sliceMeetingCandidates(current, value, 5).sent); setSeeded(false); }} onFormat={value => setFormat(value as MeetingFormat)} onDay={setDate} onTime={toggle}
    onRemove={id => { setSlots(current => current.filter(slot => slot.startsAt !== id)); setSeeded(false); }} onMonth={step => { if (!month) return; const [y,m] = month.split("-").map(Number); const next = new Date(Date.UTC(y!, m! - 1 + step, 1)).toISOString().slice(0,7); if (next >= today.slice(0,7) && next <= last.slice(0,7)) setMonth(next); }}
    onBack={onClose} onInsert={() => { if (valid && medium) onInsert({ slots: sliceMeetingCandidates(slots, duration, 5).sent, ranges: slots, durationMinutes: duration, format, place: place.trim(), medium, timeZone: zone }); }} disabled={!valid}
    extra={<NsDetailField label={placeLabel}><NsDetailInput label={placeLabel} value={place} onChangeText={setPlace} /></NsDetailField>} /></View></UiPortal>;
}
