import { Redirect, useLocalSearchParams } from "expo-router";

import { nsIOrbitChat, nsIOrbitChatCopy as C, nsIOrbitGroups, nsIOrbitMe, nsIOrbitRecent, nsIOrbitSuggestions } from "../../../fixtures/ns-iorbit-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsSmallButton } from "../../../src/ns/home-components";
import { NsAnswer, NsAnswerCard, NsAttachment, NsAttBody, NsAttItem, NsConclusion, NsDraftBody, NsQuestionBubble, NsRefs, NsTinyIcon } from "../../../src/ns/iorbit-components";
import { NsIOrbitChatView, NsIOrbitHomeView, NsIOrbitListView } from "../../../src/ns/pages/iorbit/NsIOrbitViews";

// NS iOrbit 像素门禁：设计稿 inbox-iorbit-mobile.html 的示例数据（?board=7..10，&y= 初始滚动），开发包 / TestFlight 才有。
export default function NsIOrbitShowcaseRoute() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const { t } = useOrbitLocale();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const n = Number(board ?? 8) || 8;
  const offset = Number(y ?? 0) || 0;
  const noop = () => undefined;
  const shell = { searchLabel: t("network.ns.shellSearch"), onSearch: noop, inboxLabel: t("network.ns.shellInbox"), inboxUnread: true, onInbox: noop, meLabel: t("network.ns.shellMe"), meInitial: nsIOrbitMe.initial, onMe: noop };
  const composer = { value: "", onChangeText: noop, onSend: noop, onPlus: noop, onMic: noop };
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
