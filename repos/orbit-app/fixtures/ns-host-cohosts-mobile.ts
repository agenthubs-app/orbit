import type { HostCohostsResponse } from "../src/api/contract/host-cohosts";
import type { CohostsSample } from "../src/ns/pages/host-cohosts/NsHostCohostsView";
import { consoleFixture } from "./ns-host-console-mobile";

export const { data: { event: cohostEvent } } = consoleFixture(47);
export const cohostFixture: HostCohostsResponse = {
  eventId: cohostEvent.eventId, eventTitle: cohostEvent.title, canManage: true, invites: [], history: [],
  members: [
    { actorId: "1", name: "林 誠", initial: "林", role: "owner", org: null, revision: 1, isMe: true },
    { actorId: "2", name: "陳 婷", initial: "陳", role: "manager", org: null, revision: 2, isMe: false },
    { actorId: "3", name: "佐藤 健", initial: "佐", role: "check_in", org: null, revision: 1, isMe: false },
  ],
};
export function cohostSample(missing: boolean): CohostsSample {
  return {
    query: missing ? "k.mori@example.com" : "yamada@kizuna-hr.example",
    ...(!missing ? { found: { initial: "山", name: "山田 健太", detail: "Kizuna HR · 代表 · Orbit に登録済み" } } : {}),
    memberDetails: ["オーナー · 変更不可", "管理者 · 参加者・テーブル編成・受付", "受付 · 当日の受付と到着の記録"],
    history: [
      { title: "陳 婷 を管理者に", detail: "理由：当日の受付責任者としてテーブル編成も担当するため · 林 誠", date: "11/20" },
      { title: "佐藤 健 を追加（受付）", detail: "林 誠", date: "11/12" },
    ],
  };
}
