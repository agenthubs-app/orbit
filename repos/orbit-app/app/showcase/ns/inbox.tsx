import { Redirect, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { nsInboxDetailFixture, nsInboxFixture, nsInboxMeInitial, nsInboxThreadFixture } from "../../../fixtures/ns-inbox-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsSmallButton } from "../../../src/ns/home-components";
import { NsAppointmentFrame, NsSlotChips } from "../../../src/ns/inbox-components";
import { NsInboxDetailSheet, NsInboxKindSheet } from "../../../src/ns/pages/inbox/NsInboxSheets";
import { NsInboxThreadView } from "../../../src/ns/pages/inbox/NsInboxThreadView";
import { NsInboxView } from "../../../src/ns/pages/inbox/NsInboxView";
import type { NsInboxTab, NsNotifFilter } from "../../../src/ns/pages/inbox/ns-inbox-model";

// NS 受信箱 像素门禁：设计稿 inbox-iorbit-mobile.html 的示例数据（?board=1..6，&y= 初始滚动；2 = 对话整页，4 通知の詳細 / 5 種類 面板开着），
// 开发包 / TestFlight 才有。面板常开不用 useState(param)（第一帧路由参数可能还没到，同 イベント showcase）。
export default function NsInboxShowcaseRoute() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const { t } = useOrbitLocale();
  const n = Number(board ?? 1) || 1;
  const [kind, setKind] = useState<NsNotifFilter>("all");
  const [tab, setTab] = useState<NsInboxTab | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const noop = () => undefined;
  const offset = Number(y ?? 0) || 0;
  if (n === 2) {
    const f = nsInboxThreadFixture;
    return (
      <NsInboxThreadView backLabel={t("inbox.ns.back")} onBack={noop} who={f.who} bell={{ label: t("inbox.ns.bellOn"), muted: false, onPress: noop }}
        tags={f.tags} facts={f.facts} profile={{ label: t("inbox.ns.profile"), onPress: noop }} initialOffset={offset}
        days={f.days.map((d, i) => ({ ...d, items: d.items.map((b, k) => ({ ...b, ...(i === f.days.length - 1 && k === d.items.length - 1 ? {
          after: (
            <NsAppointmentFrame title={t("inbox.ns.aptTitle")} meta={f.apt.meta}
              foot={<><NsSmallButton label={t("inbox.ns.aptCounter")} onPress={noop} /><NsSmallButton primary label={t("inbox.ns.aptPick")} onPress={noop} /></>}>
              <NsSlotChips items={f.apt.slots} value={slot ?? f.apt.on} onPick={setSlot} />
            </NsAppointmentFrame>
          ),
        } : {}) })) }))}
        reply={{ value: "", onChangeText: noop, placeholder: f.placeholder, editable: true, saveLabel: t("inbox.ns.saveDraft"), onSave: noop, saveDisabled: false,
          sendLabel: t("inbox.ns.send"), onSend: noop, sendDisabled: false }} />
    );
  }
  const notif = tab ? tab === "notif" : (n >= 3 && n <= 5) || n === 57;
  return (
    <NsInboxView
      shell={{ searchLabel: t("network.ns.shellSearch"), onSearch: noop, inboxLabel: t("network.ns.shellInbox"), inboxUnread: false, onInbox: noop, meLabel: t("network.ns.shellMe"), meInitial: nsInboxMeInitial, onMe: noop }}
      data={nsInboxFixture(n)} tab={notif ? "notif" : "msg"} onTab={setTab} search="" onSearch={noop}
      kindLabel={t("inbox.ns.kindIs", { v: t("inbox.ns.kindAll") })} onKind={noop} onMarkAll={noop}
      onOpenThread={noop} onOpenNotif={noop} onReview={noop} onSkip={noop} onScan={noop} onNetwork={noop} noMatch={false}
      ownTabBar initialOffset={offset}
      sheet={<>
        <NsInboxKindSheet visible={n === 5} value={kind} onPick={setKind} onClose={noop} />
        <NsInboxDetailSheet detail={n === 4 ? nsInboxDetailFixture : null} onClose={noop} onAct={noop} />
      </>} />
  );
}
