import { useLocalSearchParams } from "expo-router";
import { afterAddFixture, afterFixture } from "../../../fixtures/ns-events-after-mobile";
import { NsEventsAfterView } from "../../../src/ns/pages/events-after/NsEventsAfterView";
export default function Showcase() {
  const p = useLocalSearchParams<{
    board?: string;
    y?: string;
  }>();
  const board = Number(p.board ?? 22);
  // 51–55（12-06 会った人を人脈に追加）= 空状态的页面 + 卡 / 整页；23 = 少量 + 入口卡。
  const variant =
    (
      { 22: "empty", 23: "few", 25: "many", 26: "draft" } as Record<
        number,
        string
      >
    )[board] ?? "empty";
  return (
    <NsEventsAfterView
      key={String(p.board) + String(p.y)}
      vm={afterFixture(variant)}
      add={afterAddFixture(board)}
      fixture
      initialOffset={Number(p.y ?? 0)}
      onBack={() => undefined}
      onPick={() => undefined}
      onScan={() => undefined}
      onPerson={() => undefined}
      onConfirm={() => undefined}
      onCopy={() => undefined}
      onMail={() => undefined}
    />
  );
}
