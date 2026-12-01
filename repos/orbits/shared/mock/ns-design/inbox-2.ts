// N2 fixtures. Loaded only beneath the existing server-authorized ns-inbox fixture.
import type { NsInboxVM } from "../../../app/(app)/app/orbit-ns/inbox/inbox-vm";

export function nsInbox2DesignFixture(base: NsInboxVM, state: string): NsInboxVM {
  const vm = structuredClone(base);
  vm.status!.quiet!.text = { ja: "22:00–7:30 · 面談前は例外", zh: "22:00–7:30 · 面谈前除外", en: "22:00–7:30 · except before meetings" };
  vm.notifs[4] = { ...vm.notifs[4]!, icon: "note", title: "メモ「製造業の販路」に合うイベントがあります", sub: "第5回 交流会 · 12/6", kind: { ja: "提案", zh: "建议", en: "Suggestion" }, kc: "goal" };
  if (vm.thread) { vm.thread.aptFixture = null; vm.thread.tags = vm.thread.tags.slice(0, 1); }
  if (state === "few") {
    vm.unread = vm.week = 2;
    vm.counts = { msg: 0, notif: 2 };
    vm.latest = "高橋 美咲さんとの面談まで 30 分 · 13:30";
    vm.notifs = [vm.notifs[0]!, vm.notifs[2]!];
    vm.notifTotal = 2; vm.notifsMore = false; vm.decisions = []; vm.selectedNotif = null; vm.detail = null;
  }
  if (state === "source-error") {
    const n = vm.notifs[4]!;
    vm.selectedNotif = n.id;
    vm.detail = { id: n.id, icon: "note", title: n.title, kind: n.kind, kc: n.kc, reason: "第5回 交流会 · 12/6 · 製造業の参加者 8 人", source: null, sourceUnavailable: true, legacy: false,
      buttons: [{ key: "open", label: { ja: "イベントを開く", zh: "打开活动", en: "Open event" }, primary: true }, { key: "dismiss", label: { ja: "不要", zh: "不要", en: "Dismiss" }, primary: false }] };
  }
  return vm;
}
