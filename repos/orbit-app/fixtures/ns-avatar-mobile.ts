// 像素门禁用：与 docs/designs/redesign-2026-10/new-style/shell-polish_2026-11-30/avatar-picker.html 同一份示例数据
// （const st = { a: 1, b: 2 } 与预览行的名字），只在开发包的 /showcase/ns/avatar 里用。
import type { NsAvatarChoice } from "../src/ns/human";

/** 设计稿打开时选中的那张：人像下标 1 = m2，底色下标 2。 */
export const nsAvatarFixtureChoice: NsAvatarChoice = { style: "m2", bg: 2 };
/** 设计稿预览行的示例名字。 */
export const nsAvatarFixtureName = "佐藤 健一";
