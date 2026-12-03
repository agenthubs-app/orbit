import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";

import type { HostKioskRow } from "../../../api/contract/host-console";
import { addDesignMock } from "../../../screens/add/add-design-mock";
import { QrSheet } from "../../../screens/host/HostQrSheet";
import { clock, consoleHref, type HostT } from "../../../screens/host/host-model";
import { streamRows } from "../../../screens/host/kiosk-queue";
import { useHostCheckIn } from "../../../screens/host/use-host-check-in";
import { useHostT } from "../../../screens/host/useHostT";
import { HostBone, HostSkeletonRow } from "../../host-components";
import { NsStackScreen, type NsNavAction } from "../../NsStackScreen";
import { useNsFontsReady } from "../../NsText";
import { OpsButton, OpsCard, OpsText } from "../host-console/OperationsParts";
import { operationsCopy } from "../host-console/operations-copy";
import { HostActionDock, HostSectionTitle, InlineStrong } from "../host-people/PeopleParts";
import { peopleCopy } from "../host-people/people-copy";
import { operationCheckInLabels } from "./checkin-labels";
import { NsHostCheckInView, type CheckInRow, type CheckInViewModel } from "./NsHostCheckInView";

function CheckInFrame({ nav, scanLabel, onScan, initialOffset, children }: {
  nav: { backLabel: string; onBack: () => void; actions?: readonly NsNavAction[] };
  scanLabel: string;
  onScan?: (() => void) | undefined;
  initialOffset?: number | undefined;
  children: ReactNode;
}) {
  const ready = useNsFontsReady();
  return <View style={{ flex: 1 }}>
    <NsStackScreen nav={nav} initialOffset={initialOffset ?? 0} testID="ns-host-check-in-page">
      {children}
    </NsStackScreen>
    {ready && onScan ? <HostActionDock>
      <OpsButton size={40} primary icon="scan" label={scanLabel} action={onScan} style={{ boxShadow: "none" }} />
    </HostActionDock> : null}
  </View>;
}

function rowStatus(row: HostKioskRow, t: HostT) {
  if (row.status === "waitlisted") return t("kStWait");
  if (row.status === "not_arrived") return t("kStNot");
  if (!row.checkedInAt) return t("kArrived");
  const time = clock(row.checkedInAt);
  return row.table ? t("kStDone", { time, t: row.table }) : t("kStDoneNoTable", { time });
}

function liveModel(kiosk: ReturnType<typeof useHostCheckIn>): CheckInViewModel | null {
  const { data, t, language, rows, queue, busy, closed, online, devices, arrive, undo, walkIn, retry } = kiosk;
  if (!data) return null;

  const queued = new Map(queue.map((item) => [item.participantId, item]));
  const reported = new Set(data.recent.map((row) => row.participantId));
  const pending = queue.filter((item) => !reported.has(item.participantId)).length;
  const results = rows.map((row): CheckInRow => {
    const item = queued.get(row.participantId);
    const status = item ? "" : rowStatus(row, t);
    let action: CheckInRow["action"];
    if (!closed && !item) {
      if (row.status === "not_arrived") action = { label: t("kArrive"), run: () => void arrive(row), primary: true, disabled: Boolean(busy) };
      else if (row.status === "checked_in" && row.undoable) action = { label: t("kUndo"), run: () => void undo(row) };
      else if (row.status === "waitlisted" && data.canWalkIn) action = { label: t("kWalkIn"), run: () => void walkIn(row) };
    }
    return {
      id: row.participantId, initial: row.initial, name: row.name, org: [row.org, row.role].filter(Boolean).join(" · "),
      detail: [status, row.receptionNumber && t("pdReception", { n: row.receptionNumber })].filter(Boolean).join(" · "),
      ...(item ? { pending: item.error ? t("appSendFailed") : t("kStPending") } : {}),
      ...(action ? { action } : {}),
    };
  });
  const recent = streamRows(data.recent, queue).map((row): CheckInRow => {
    const item = queue.find((entry) => entry.idempotencyKey === row.key);
    return {
      id: row.key, initial: row.initial, name: row.name, at: clock(row.at),
      detail: row.table ? t("kTable", { t: row.table }) : row.org ?? "",
      ...(item ? {
        pending: item.error ? t("appSendFailed") : t("kStPending"),
        ...(!closed ? { action: { label: t("kRetry"), accessibilityLabel: t("kResend", { name: row.name }), run: () => void retry(item) } } : {}),
      } : {}),
    };
  });
  return {
    subtitle: data.venue ?? "", online, closed, groups: [{ rows: results }], recent,
    ...(data.staffName ? { staff: t("kStaffNoVenue", { name: data.staffName, role: data.staffRole }) } : {}),
    ...(devices ? { updated: t(online && !closed ? "kAuto" : "appDevices", { n: devices }) } : {}),
    band: {
      label: t("kArrived"),
      title: operationsCopy(language)("hostNs.console.notArrived", { n: Math.max(0, data.total - data.checkedIn - pending) }),
      total: data.total, filled: data.checkedIn, pending,
    },
  };
}

function LiveCheckIn() {
  const router = useRouter();
  const kiosk = useHostCheckIn();
  const { t, language, data, q, setQ, eventId, online, closed, failed, focusSearch, queue, retry, reload, qrSheet } = kiosk;
  const copy = operationCheckInLabels(peopleCopy(language), t);
  const vm = failed ? null : liveModel(kiosk);
  const firstPending = queue[0];
  const onBack = () => router.canGoBack() ? router.back() : router.replace(consoleHref(eventId) as Href);
  const onRetry = () => void (firstPending ? retry(firstPending) : reload());
  const showScan = !closed && !failed;
  return <CheckInFrame nav={{ backLabel: data?.title || t("appBack"), onBack }} scanLabel={copy.scan} onScan={showScan ? kiosk.openQr : undefined}>
    {vm ? <>
      {closed ? <OpsCard><OpsText kind="strong">{t("kClosedTitle")}</OpsText><OpsText>{t("kClosedBody")}</OpsText></OpsCard> : null}
      <NsHostCheckInView vm={vm} copy={q.trim() ? { ...copy, noResults: t("kNoResult", { q: q.trim() }) } : copy}
        q={q} onSearch={setQ} onRetry={onRetry} focusSearch={focusSearch} />
    </> : <>
      <HostSectionTitle title={copy.title} subtitle={failed || !online ? "" : undefined} />
      <OpsCard>
        {failed || !online ? <OpsText>{t(failed ? "appNoCheckIn" : "kOfflineTitle")}</OpsText> : <>
          <HostBone width="44%" height={22} />
          <HostSkeletonRow first="100%" second="60%" trailing />
        </>}
      </OpsCard>
    </>}
    <QrSheet {...qrSheet} visible={showScan && qrSheet.visible} />
  </CheckInFrame>;
}

const noop = () => undefined;

// The approved E4b board data includes states the live contract cannot express.
// Open-path renders those same fixtures through the real route and scanner frame.
function VisualCheckIn({ board, offset, dock }: { board: 65 | 66 | 67; offset: number; dock: boolean }) {
  const { t } = useHostT();
  const { checkInFixture, hostCheckInFixtureTitle, checkInFixtureHeadline } =
    require("../../../../fixtures/ns-host-checkin-mobile") as typeof import("../../../../fixtures/ns-host-checkin-mobile");
  const labels = operationCheckInLabels(peopleCopy("ja"), t);
  const ops = operationsCopy("ja");
  const vm = checkInFixture(board);
  const [front, count, end] = checkInFixtureHeadline;
  const nav = { backLabel: hostCheckInFixtureTitle, onBack: noop, actions: [
    { key: "cohosts", icon: "users" as const, label: ops("hostNs.console.cohosts"), onPress: noop },
    { key: "more", icon: "more" as const, label: ops("hostNs.console.more"), onPress: noop },
  ] };
  return <CheckInFrame nav={nav} scanLabel={labels.scan} onScan={dock ? noop : undefined} initialOffset={offset}>
    <NsHostCheckInView vm={board === 65 ? vm : { ...vm, band: { ...vm.band, title: <>{front} <InlineStrong>{count}</InlineStrong>{end}</> } }}
      copy={labels} q="" onSearch={noop} onRetry={noop} onQr={noop} />
  </CheckInFrame>;
}

export function NsHostCheckInScreen() {
  const { id, board, y, dock } = useLocalSearchParams<{ id?: string; board?: string; y?: string; dock?: string }>();
  if (addDesignMock("open-path") && id === "ns-host-checkin-visual" && (board === "65" || board === "66" || board === "67")) {
    return <VisualCheckIn board={board === "65" ? 65 : board === "66" ? 66 : 67} offset={Number(y ?? 0)} dock={dock === "1"} />;
  }
  return <LiveCheckIn />;
}
