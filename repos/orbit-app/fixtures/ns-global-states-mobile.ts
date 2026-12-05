import type { ToastState } from "../src/components/ui/toast-model";
import type { AvatarMenuPerson } from "../src/ns/pages/global-states/NsAvatarMenu";
import { nsHomeFixture } from "./ns-home-mobile";
import { nsInboxThreadFixture } from "./ns-inbox-mobile";
import { nsIOrbitChat } from "./ns-iorbit-mobile";
import { nsNetworkFixture } from "./ns-network-mobile";

const noop = () => undefined;

export const globalStatesToastBackdrop = {
  ...nsIOrbitChat,
  tasks: nsIOrbitChat.tasks.map(task => task.initial === "伊" ? { ...task, meta: "期限 今日 · 下書きあり" } : task),
};

export const globalStatesToastFixture: readonly ToastState[] = [
  { id: 31, owner: 0, kind: "success", message: "タスクに追加しました", action: { label: "開く", onPress: noop }, keep: false, autoDismissMs: 5000 },
  { id: 32, owner: 0, kind: "success", message: "会話を削除しました", undo: noop, keep: true, autoDismissMs: null },
  { id: 33, owner: 0, kind: "error", message: "保存できませんでした", sub: "通信状況を確認して、もう一度お試しください。", action: { label: "再試行", onPress: noop }, keep: false, autoDismissMs: null },
];

export const globalStatesPerson: AvatarMenuPerson = { name: "佐藤 健", email: "k.sato@minatolink.example", initial: "佐" };

const home = nsHomeFixture(1);
export const globalStatesHomeFixture = {
  ...home,
  events: home.events ? { ...home.events, items: home.events.items.map(item => ({
    ...item, status: undefined, note: undefined, cover: item.cover?.replace("w=800", "w=400") ?? null,
  })) } : null,
};

const network = nsNetworkFixture(2);
export const globalStatesNetworkFixture = {
  ...network,
  strength: null,
  rows: network.rows.slice(0, 5).map(row => ({ ...row, org: row.org?.split(" · ")[0], how: row.how === "第4回 交流会" ? "交流会" : row.how })),
  loadingMore: false,
};

export const globalStatesThreadFixture = {
  ...nsInboxThreadFixture,
  failed: { id: "m4", me: true, text: "承知しました。資料は今週中にお送りします。", time: "10:51" },
};
