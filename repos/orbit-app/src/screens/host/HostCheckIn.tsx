// R17 受付（App；b6 #24 含一行送信失败，b12 #428 QR 読み取り中）。`/events/[id]/operations/check-in`。
// 名前検索（在线 = GET /kiosk?q=，离线 = 本机名单）· 到着 · 取り消す（30 分钟内）· 当日枠（`check_in.walk_in`，满员先确认）·
// QR（expo-camera，QR v2 → POST …/check-ins/scan）。网络失败的「到着」进本机队列（expo-sqlite），联网后按幂等键补发；
// 本机名单只在 GET /kiosk/roster 成功后存，TTL = cacheUntil（按 kiosk 时钟），没有权限立即清；每 30 秒心跳（N台で受付中）。
// 受付終了（回答 closed: true，開催終了から 12 時間後 / 中止 / アーカイブ）：横幅「受付は終了しました」、搜索仍可查记录，
// 不出 QR 与每行的到着 / 取り消し / 当日枠，停 10 秒轮询与心跳、不补发队列；写操作被拒时读一次 kiosk 再提示。
// 门禁开发开关 open-path 下可带 `?q=もり&failed=<participantId>`：把这个人放进本机队列（显示「送信できませんでした」），且不自动补发。
import { IconButton } from "../../components/ui";
import { JourneyPage } from "../events/v2/JourneyPage";
import { QrSheet } from "./HostQrSheet";
import { CheckInBody } from "./check-in-view";
import { consoleHref } from "./host-model";
import { PcCard } from "./host-ui";
import { useHostCheckIn } from "./use-host-check-in";

export function HostCheckInScreen() {
  const { t, eventId, data, failed, q, setQ, rows, queue, devices, busy, focusSearch, closed,
    arrive, undo, walkIn, retry, openQr, qrSheet } = useHostCheckIn();

  return (
    <JourneyPage title={t("kNarrowTop")} subtitle={data?.title || undefined} leftLabel={t("appBack")} fallback={consoleHref(eventId)}
      right={closed ? undefined : <IconButton icon="scan" accessibilityLabel={t("kScan")} onPress={openQr} />} testID="host-check-in-page">
      {data ? <CheckInBody data={data} t={t} q={q} rows={rows} queue={queue} devices={devices} busy={busy} focusSearch={focusSearch} onQ={setQ} onArrive={(row) => void arrive(row)} onUndo={(row) => void undo(row)} onWalkIn={(row) => void walkIn(row)} onRetry={(item) => void retry(item)} />
        : failed ? <PcCard text={t("appNoCheckIn")} emoji="🔒" tone="apricot" /> : null}
      <QrSheet {...qrSheet} />
    </JourneyPage>
  );
}
