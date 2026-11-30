import type { NsAccountFixture } from "../../../app/(app)/app/orbit-ns/settings/account/account-vm";
import { ST_G1B as C } from "../../../app/(app)/app/orbit-ns/settings/settings-copy";
import { NS_SETTINGS_DESIGN_ME } from "./settings";

export const nsSettingsAccountFixture: NsAccountFixture = {
  me: NS_SETTINGS_DESIGN_ME,
  organizationRole: "株式会社ミナトリンク · 代表取締役",
  rows: [
    { label: C.people, sub: "286人 · 名刺画像 · やりとりの記録" },
    { label: C.memo, sub: "148件 · 音声メモを含む" },
    { label: C.plan, sub: "目標 2件 · 進捗ログ 64件 · タスク" },
    { label: C.links, sub: "Gmail・Google カレンダーの接続と取り込んだデータ" },
    { label: C.eventsHost, sub: "参加履歴 24件 · 主催イベントの公開ページ" },
  ],
  requested: "11月29日", purgeOn: "12月29日", purgeStatus: "12月29日に削除",
  requestedStatus: "11月29日 申請", deletedStatus: "12月29日 削除", daysLeft: 30,
  host: { name: "ミナトリンク 製造業 DX 勉強会", sub: "12月18日（木）19:00 · 申込 24人" },
};
