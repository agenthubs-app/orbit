import type { NsExportsFixture } from "../../../app/(app)/app/orbit-ns/settings/misc/exports-vm";
import { NS_SETTINGS_DESIGN_ME } from "./settings";
export const nsSettingsExportsFixture: NsExportsFixture = {
 me: NS_SETTINGS_DESIGN_ME,
 descriptions: ["286人 · 名刺画像は含みません", "148件 · CSV", "目標 2件 · 進捗ログ 64件 · CSV", "参加・評価 24件 · CSV"],
 dates: {requested:"11月29日",ready:"11月29日 21:40",expires:"12月6日 21:40 まで"},
 progress:"2 / 3 項目が完了",completed:["人脈 286人","メモ 148件"],
 file:{name:"orbit-export-20261129.zip",description:"4.2MB · 人脈 · メモ · プラン・ログ"},
 history:[{date:"9月2日",scope:"すべて（JSON）"},{date:"6月18日",scope:"人脈（vCard）"}],currentScope:"人脈 · メモ · プラン",
};
export { NS_SETTINGS_DESIGN_ME };
