import { Redirect, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { nsIOrbitChat, nsIOrbitChatCopy as C, nsIOrbitGroups, nsIOrbitMe, nsIOrbitRecent, nsIOrbitSuggestions } from "../../../fixtures/ns-iorbit-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsSmallButton } from "../../../src/ns/home-components";
import { NsAnswer, NsAnswerCard, NsAttachment, NsAttBody, NsAttItem, NsConclusion, NsDraftBody, NsQuestionBubble, NsRefs, NsTinyIcon } from "../../../src/ns/iorbit-components";
import { NsIOrbitHistoryDrawer } from "../../../src/ns/iorbit-fullscreen";
import { fsFill, iorbitFsCopy } from "../../../src/ns/pages/iorbit/iorbit-fs-copy";
import { nsIOrbitSuggestions as fsSuggestions, nsSuggestCards } from "../../../src/ns/pages/iorbit/ns-iorbit-suggest";
import { NsIOrbitChatView, NsIOrbitFsChatView, NsIOrbitFsHomeView, NsIOrbitHomeView, NsIOrbitListView } from "../../../src/ns/pages/iorbit/NsIOrbitViews";

// NS iOrbit 像素门禁：设计稿 inbox-iorbit-mobile.html 的示例数据（?board=19..26 全屏层；旧 7..10，&y= 初始滚动），开发包 / TestFlight 才有。
// 画板 25 = 中文、26 = 英文（文案直接取该语言；字面同设计稿：页面 lang=ja，Noto Sans JP + 简体字回退，所以不切 NsText 语言）。
export default function NsIOrbitShowcaseRoute() {
  const { board, y, left: ringLeft, empty, draft } = useLocalSearchParams<{ board?: string; y?: string; left?: string; empty?: string; draft?: string }>();
  const { t } = useOrbitLocale();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const n = Number(board ?? 8) || 8;
  const offset = Number(y ?? 0) || 0;
  const noop = () => undefined;
  const shell = { searchLabel: t("network.ns.shellSearch"), onSearch: noop, inboxLabel: t("network.ns.shellInbox"), inboxUnread: true, onInbox: noop, meLabel: t("network.ns.shellMe"), meInitial: nsIOrbitMe.initial, onMe: noop };
  const composer = { value: "", onChangeText: noop, onSend: noop, onPlus: noop, onMic: noop };
  if (n >= 19 && n <= 26) return <FsBoard n={n} left={Number(ringLeft ?? NaN)} emptyHistory={empty === "1"} draft={draft ?? ""} />;
  if (n === 9) return <NsIOrbitListView onBack={noop} onNew={noop} query="" onQuery={noop} groups={nsIOrbitGroups} onOpen={noop} more initialOffset={offset} />;
  if (n === 7) {
    const f = nsIOrbitChat;
    return (
      <NsIOrbitChatView shell={shell} title={f.title} sub={f.sub} onList={noop} onNew={noop} composer={composer} initialOffset={offset}>
        <NsAnswerCard>
          <NsQuestionBubble text={f.question} />
          <NsAnswer>
            <NsConclusion parts={f.conclusion} />
            <NsAttachment icon="task" title={C.tasksTitle} count={C.tasksCount} tag={C.waiting} note=""
              buttons={<><NsSmallButton label={C.keep} onPress={noop} /><NsSmallButton primary label={C.confirm} onPress={noop} /></>}>
              <NsAttBody>{f.tasks.map((it, i) => <NsAttItem key={it.title} first={i === 0} initial={it.initial} title={it.title} meta={it.meta}
                right={<><NsSmallButton label={C.add} onPress={noop} /><NsTinyIcon icon="x" label={C.close} onPress={noop} /></>} />)}</NsAttBody>
            </NsAttachment>
            <NsAttachment icon="mail" title={C.draftTitle} tag={C.unsent} note={f.draft.to}
              buttons={<><NsSmallButton label={C.rewrite} onPress={noop} /><NsSmallButton label={C.copy} onPress={noop} /><NsSmallButton primary icon="pen" label={C.open} onPress={noop} /></>}>
              <NsDraftBody subject={f.draft.subject} body={f.draft.body} />
            </NsAttachment>
            <NsRefs text={f.refs} action={<NsTinyIcon icon="layers" label={C.layers} onPress={noop} />} />
          </NsAnswer>
        </NsAnswerCard>
      </NsIOrbitChatView>
    );
  }
  const fresh = n === 10;
  return (
    <NsIOrbitHomeView shell={shell} onList={noop} usage={fresh ? { used: 0, limit: 100 } : { used: 18, limit: 100 }} name={fresh ? null : nsIOrbitMe.name} composer={composer}
      suggestions={nsIOrbitSuggestions.map((s) => ({ ...s, onPress: noop }))} recent={fresh ? null : nsIOrbitRecent} onOpen={noop} onAll={noop} initialOffset={offset} />
  );
}

const FS_NAME = { ja: "佐藤", zh: "佐藤", en: "Sato" } as const;

/** &left= 额度剩余（目检 3 位数用）；&empty=1 历史抽屉空态；&draft= 输入条预填（多行自动增高目检，换行用 %0A）。 */
function FsBoard({ n, left: leftParam, emptyHistory, draft: draftParam }: { n: number; left: number; emptyHistory: boolean; draft: string }) {
  const lang = n === 25 ? "zh" : n === 26 ? "en" : "ja";
  const fs = iorbitFsCopy[lang];
  const noop = () => undefined;
  const { t } = useOrbitLocale();
  const chat = n === 23 || n === 24;
  const head = {
    title: chat ? "今、誰に連絡すべきか、理由と次の一歩を教えて" : fs.newChat,
    historyLabel: fs.history, onHistory: noop, closeLabel: fs.close, onClose: noop,
    ring: (() => { const left = Number.isFinite(leftParam) ? leftParam : n === 22 ? 6 : 82; return { left, total: 100, label: fsFill(fs.leftMonth, { n: left }) }; })(),
  };
  // 输入条可真打字（键盘 / 多行自动增高的手动验证）；画板截图时为空，与画板一致。
  const [draft, setDraft] = useState(draftParam);
  const composer = { value: draft, onChangeText: setDraft, onSend: noop, onPlus: noop, onMic: noop, micLabel: "mic" };
  if (chat) {
    const f = nsIOrbitChat;
    const tasks = f.tasks.map((it, i) => (i === 1 ? { ...it, meta: "期限 今日 · 下書きあり" } : it));
    const drawer = n === 24 ? (
      <NsIOrbitHistoryDrawer visible onClose={noop} title={fs.historyTitle} closeLabel={fs.close} query="" onQuery={noop} searchLabel={fs.search}
        newLabel={fs.newChat} onNew={noop} groups={emptyHistory ? [] : nsIOrbitGroups.map((g) => ({ key: g.key, label: g.label, items: g.items.map((it) => ({ id: it.id, title: it.title, when: it.when, current: Boolean(it.current) })) }))}
        onOpen={noop} onActions={noop} empty={emptyHistory ? t("ai.ns.emptyTitle") : ""} />
    ) : null;
    return (
      <NsIOrbitFsChatView head={head} composer={composer} placeholder={fs.placeholderMore} sendLabel={fs.ask} plusLabel="+" overlay={drawer}>
        <NsAnswerCard>
          <NsQuestionBubble text={f.question} />
          <NsAnswer>
            <NsConclusion parts={f.conclusion} />
            <NsAttachment icon="task" title={C.tasksTitle} count={C.tasksCount} tag={C.waiting} note=""
              buttons={<><NsSmallButton label={C.keep} onPress={noop} /><NsSmallButton primary label={C.confirm} onPress={noop} /></>}>
              <NsAttBody>{tasks.map((it, i) => <NsAttItem key={it.title} first={i === 0} initial={it.initial} title={it.title} meta={it.meta}
                right={<><NsSmallButton label={C.add} onPress={noop} /><NsTinyIcon icon="x" label={C.close} onPress={noop} /></>} />)}</NsAttBody>
            </NsAttachment>
          </NsAnswer>
        </NsAnswerCard>
      </NsIOrbitFsChatView>
    );
  }
  const items = n === 22 ? [] : n === 21 ? fsSuggestions(3, 0, 0, true) : fsSuggestions(3, 5, 2, false);
  return (
    <NsIOrbitFsHomeView head={head} hello={fsFill(fs.helloName, { name: FS_NAME[lang] })} foldLabel={fs.fold}
      suggestions={nsSuggestCards(items, fs, noop)} {...(n === 20 ? { initialOpen: true } : {})}
      composer={composer} placeholder={fs.placeholder} sendLabel={fs.ask} plusLabel="+" />
  );
}
