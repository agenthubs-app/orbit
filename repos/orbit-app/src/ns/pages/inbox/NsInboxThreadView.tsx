// 受信箱 · 対話（整页，inbox-iorbit-mobile 画板 2 ibxThread）。只画：顶部 ‹ 受信箱 + 对方 + 铃铛；对象小卡；日期分隔 + 气泡 + 日程提案卡；
// 底部固定回复条（一行输入 + 下書きを保存 / 送信）。不画底部标签栏。
import type { ReactElement, ReactNode } from "react";
import type { RefreshControlProps } from "react-native";

import type { NsTagTone } from "../../components";
import { NsBubble, NsDayDivider, NsMessages, NsReplyBar, NsThreadFrame, NsThreadObjectCard } from "../../inbox-components";

export interface NsThreadBubble { id: string; me: boolean; text: string; time: string; label?: string; tail?: ReactNode; after?: ReactNode }
export interface NsThreadDay { key: string; label: string; items: readonly NsThreadBubble[] }

export interface NsInboxThreadViewProps {
  backLabel: string; onBack: () => void;
  who: { initial: string; seed?: string | undefined; name: string; sub?: string | null | undefined } | null;
  bell: { label: string; muted: boolean; onPress: () => void } | null;
  tags: readonly { label: string; tone: NsTagTone }[];
  facts: readonly { label: string; value: string }[];
  profile: { label: string; onPress: () => void } | null;
  /** 消息之前的一块（顶部「過去のメッセージ」/ 离线说明 / 读不到）。 */
  before?: ReactNode;
  days: readonly NsThreadDay[];
  /** 消息之后（发件箱里排队的、最后的日程卡、空状态）。 */
  after?: ReactNode;
  /** null = 不画回复条（会话读不准 / 还没读到）。 */
  reply: Parameters<typeof NsReplyBar>[0] | null;
  /** 真实页：自带状态的回复条（ThreadReply）；给了就用它。 */
  actbar?: ReactNode;
  refreshControl?: ReactElement<RefreshControlProps>;
  initialOffset?: number;
  toast?: ReactNode;
}

export function NsInboxThreadView(p: NsInboxThreadViewProps) {
  return (
    <>
      <NsThreadFrame testID="ns-inbox-thread" backLabel={p.backLabel} onBack={p.onBack} who={p.who} bell={p.bell} initialOffset={p.initialOffset ?? 0}
        {...(p.refreshControl ? { refreshControl: p.refreshControl } : {})} actbar={p.actbar ?? (p.reply ? <NsReplyBar {...p.reply} /> : null)}>
        <NsThreadObjectCard tags={p.tags} facts={p.facts} profile={p.profile} />
        <NsMessages>
          {p.before}
          {p.days.map((d) => [
            <NsDayDivider key={`d:${d.key}`} label={d.label} />,
            ...d.items.flatMap((b) => [
              b.text.trim() ? <NsBubble key={b.id} me={b.me} text={b.text} time={b.time} {...(b.label ? { label: b.label } : {})} tail={b.tail} /> : null,
              b.after ? <ReactKey key={`a:${b.id}`}>{b.after}</ReactKey> : null,
            ]),
          ])}
          {p.after}
        </NsMessages>
      </NsThreadFrame>
      {p.toast}
    </>
  );
}

function ReactKey({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
