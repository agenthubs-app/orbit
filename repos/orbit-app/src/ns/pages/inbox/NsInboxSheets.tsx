// 受信箱的两个底部面板：種類（画板 5，单选、点选即关闭、不放底部按钮）· 通知の詳細（画板 4，对象 + 三行 + 按钮两排）。
import { NsSheet } from "../../controls";
import { NsNotifDetailBody, NsRadioList } from "../../inbox-components";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NS_NOTIF_FILTERS, type NsNotifDetailView, type NsNotifFilter } from "./ns-inbox-model";

const FILTER_KEY = {
  all: "inbox.ns.kindAll", secretary: "inbox.ns.kindSecretary", reminder: "inbox.ns.kindReminder",
  suggestion: "inbox.ns.kindSuggestion", update: "inbox.ns.kindUpdate", history: "inbox.ns.kindHistory",
} as const satisfies Record<NsNotifFilter, string>;
export const nsFilterLabelKey = (f: NsNotifFilter) => FILTER_KEY[f];

export function NsInboxKindSheet({ visible, value, onPick, onClose }: { visible: boolean; value: NsNotifFilter; onPick: (f: NsNotifFilter) => void; onClose: () => void }) {
  const { t } = useOrbitLocale();
  return (
    <NsSheet testID="ns-inbox-kind-sheet" visible={visible} onClose={onClose} title={t("inbox.ns.kind")} closeLabel={t("inbox.ns.close")}>
      <NsRadioList value={value} onPick={(f) => { onPick(f); onClose(); }} items={NS_NOTIF_FILTERS.map((key) => ({ key, label: t(FILTER_KEY[key]) }))} />
    </NsSheet>
  );
}

export function NsInboxDetailSheet({ detail, onClose, onAct }: { detail: NsNotifDetailView | null; onClose: () => void; onAct: (key: NsNotifDetailView["buttons"][number]["key"]) => void }) {
  const { t } = useOrbitLocale();
  return (
    <NsSheet testID="ns-inbox-detail-sheet" visible={Boolean(detail)} onClose={onClose} title={t("inbox.ns.detail")} closeLabel={t("inbox.ns.close")}>
      {detail ? (
        <NsNotifDetailBody icon={detail.icon} title={detail.title} kindLabel={t("inbox.ns.kind")} kind={detail.kind} tone={detail.tone}
          whyLabel={t("inbox.ns.why")} why={detail.why} sourceLabel={t("inbox.ns.source")} source={detail.source}
          secondary={detail.buttons.filter((b) => !b.primary).map((b) => ({ key: b.key, label: b.label, onPress: () => onAct(b.key) }))}
          primary={detail.buttons.filter((b) => b.primary).map((b) => ({ key: b.key, label: b.label, onPress: () => onAct(b.key) }))} />
      ) : null}
    </NsSheet>
  );
}
