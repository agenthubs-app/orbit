import { Redirect, useLocalSearchParams } from "expo-router";

import { nsContactCopiedToast, nsContactFixture } from "../../../fixtures/ns-contact-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { NsContactMenuSheet } from "../../../src/ns/pages/contact/NsContactMenuSheet";
import { NsContactView } from "../../../src/ns/pages/contact/NsContactView";

// NS 人物ページ 像素门禁：设计稿 contact-mobile.html 的示例数据（?board=1..7，&y= 初始滚动；board=5 その他の操作 面板开着、6 = コピー直後 Toast、7 = 読み込み中），
// 开发包 / TestFlight 才有。面板常开不用 useState(param)（第一帧路由参数可能还没到，同 イベント showcase）。
export default function NsContactShowcaseRoute() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const n = Number(board ?? 1) || 1;
  const d = nsContactFixture(n);
  const noop = () => undefined;
  return (
    <NsContactView data={d} onBack={noop} menuOpen={n === 5} onMore={noop} onReach={noop} onMail={noop} onCall={noop} onLog={noop} onSchedule={noop} onDraft={noop}
      onFit={noop} onMethod={noop} onCopy={noop} {...(n === 6 ? { only: "lower" as const, toast: nsContactCopiedToast } : {})} initialOffset={Number(y ?? 0) || 0}
      sheet={d ? <NsContactMenuSheet visible={n === 5} onClose={noop} linked={d.linked} onPick={noop}
        person={{ initial: d.initial, avatar: null, name: d.name, orgShort: d.orgShort }} /> : null} />
  );
}
