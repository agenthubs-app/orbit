import { Redirect, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { nsTaskAddDraft, nsTaskFilterCount, nsTaskFixture } from "../../../fixtures/ns-task-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsTaskAddSheet, NsTaskFilterSheet } from "../../../src/ns/pages/task/NsTaskSheets";
import { NsTaskView } from "../../../src/ns/pages/task/NsTaskView";
import type { NsTaskAddDue, NsTaskScope } from "../../../src/ns/pages/task/ns-task-model";

// NS Task 像素门禁：设计稿 task-mobile.html 的示例数据（?board=1..5，&y= 初始滚动；board=3 絞り込み / 4 タスクを追加 面板开着，5 = 勾了一行 + Toast），
// 开发包 / TestFlight 才有。面板常开不用 useState(param)（第一帧路由参数可能还没到，同 イベント showcase）。
export default function NsTaskShowcaseRoute() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const { t } = useOrbitLocale();
  const n = Number(board ?? 1) || 1;
  const f = nsTaskFixture(n);
  const [scope, setScope] = useState<NsTaskScope>("all");
  const [title, setTitle] = useState(nsTaskAddDraft.title);
  const [due, setDue] = useState<NsTaskAddDue>(nsTaskAddDraft.due);
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const noop = () => undefined;
  return (
    <NsTaskView
      shell={{ searchLabel: t("network.ns.shellSearch"), onSearch: noop, inboxLabel: t("network.ns.shellInbox"), inboxUnread: true, onInbox: noop, meLabel: t("network.ns.shellMe"), meInitial: f.meInitial, onMe: noop }}
      sub={f.sub} onTile={noop} move={f.move} moveDots={f.moveDots} decisions={f.decisions}
      search="" onSearch={noop} filterCount={0} filterOpen={f.filterOpen} onFilter={noop} onAdd={noop}
      rows={f.rows} onCheck={noop} onOpen={noop} few={f.few} more={f.more} noMatch={false} toast={f.toast}
      ownTabBar initialOffset={Number(y ?? 0) || 0}
      sheet={<>
        <NsTaskFilterSheet visible={f.filterOpen} onClose={noop} scope={scope} onScope={setScope} count={nsTaskFilterCount} onClear={() => setScope("all")} onApply={noop} designOnly />
        <NsTaskAddSheet visible={f.addOpen} onClose={noop} title={title} onTitle={setTitle} due={due} onDue={setDue} pickedLabel={null} onSubmit={noop} busy={false} designOnly />
      </>}
    />
  );
}
