import assert from "node:assert/strict";
import test from "node:test";

import { notificationHrefFromDeepLink } from "../src/notifications/notification-model";
import {
  adCopy,
  EMPTY_PUSH_PROMPT,
  nsCameraPanel,
  nsLockScreenContent,
  nsNeedsPushPrimer,
  nsNoteRegistered,
  nsPhotosHref,
  nsPushDeepLink,
  nsReminderContent,
  nsScanEntry,
  nsShouldOfferPush,
} from "../src/ns/pages/app-diff/ns-app-diff-model";
import ja from "../src/i18n/ja/appDiffNs";
import zh from "../src/i18n/zh/appDiffNs";
import en from "../src/i18n/en/appDiffNs";

test("F scan entry: camera by default, ?mode=photos opens the A3 photo page, from=legacy keeps the old page", () => {
  assert.equal(nsScanEntry({}), "camera");
  assert.equal(nsScanEntry({ mode: "photos" }), "photos");
  assert.equal(nsScanEntry({ mode: ["photos", "x"] }), "photos");
  assert.equal(nsScanEntry({ mode: "camera" }), "camera");
  assert.equal(nsScanEntry({ from: "legacy", mode: "photos" }), "legacy");
  assert.equal(nsScanEntry({ from: ["legacy"] }), "legacy");
  assert.equal(nsScanEntry({ from: "album" }), "camera");
  assert.equal(nsPhotosHref(null), "/contacts/new/scan?mode=photos");
  assert.equal(nsPhotosHref("/profile/onboarding?screen=5"), "/contacts/new/scan?mode=photos&returnTo=%2Fprofile%2Fonboarding%3Fscreen%3D5");
});

test("F board 2: camera permission states map to explain / denied / camera; unknown draws nothing yet", () => {
  assert.equal(nsCameraPanel("unknown"), "loading");
  assert.equal(nsCameraPanel("ask"), "explain");
  assert.equal(nsCameraPanel("denied"), "denied");
  assert.equal(nsCameraPanel("granted"), "camera");
});

test("F board 3: offered once, only after 3 registered cards, only while the system has not asked", () => {
  let memory = EMPTY_PUSH_PROMPT;
  memory = nsNoteRegistered(memory, 2);
  assert.equal(nsShouldOfferPush("undetermined", memory), false);
  memory = nsNoteRegistered(memory, 1);
  assert.equal(memory.registered, 3);
  assert.equal(nsShouldOfferPush("undetermined", memory), true);
  for (const permission of ["granted", "provisional", "denied"] as const) assert.equal(nsShouldOfferPush(permission, memory), false);
  assert.equal(nsShouldOfferPush("undetermined", { ...memory, asked: true }), false);
  assert.equal(nsNoteRegistered(memory, -4).registered, 3);
  // A reminder the person asks for passes the primer whenever the system has not asked yet.
  assert.equal(nsNeedsPushPrimer("undetermined"), true);
  assert.equal(nsNeedsPushPrimer("denied"), false);
  assert.equal(nsNeedsPushPrimer("granted"), false);
});

test("F board 4: the three push kinds land on 対話 / 予定 / 提案 pages the notification router accepts", () => {
  assert.equal(notificationHrefFromDeepLink(nsPushDeepLink("message", "thread:1")), "/inbox/thread%3A1");
  assert.equal(notificationHrefFromDeepLink(nsPushDeepLink("meeting", "event:7")), "/schedule/events/event%3A7");
  assert.equal(notificationHrefFromDeepLink(nsPushDeepLink("suggestion", "task:9")), "/tasks/task%3A9");
});

test("F board 4: a local reminder's title is the person or event, the body one line", () => {
  assert.deepEqual(nsReminderContent("DD 資料を送る", "タスクリマインダー"), { title: "DD 資料を送る", body: "タスクリマインダー" });
  assert.deepEqual(nsReminderContent("  ", "タスクリマインダー"), { title: "タスクリマインダー", body: "" });
});

test("F board 5: 内容を隠す shows only 「新しい通知があります」", () => {
  const content = { title: "高橋 美咲", body: "DD 資料は 10/20 までにいただけると助かります" };
  assert.deepEqual(nsLockScreenContent("full", "ja", content), content);
  assert.deepEqual(nsLockScreenContent("private", "ja", content), { title: "Orbit", body: "新しい通知があります" });
  assert.equal(nsLockScreenContent("private", "zh", content).body, "你有一条新通知");
});

test("F copy: three languages carry the same keys and fill placeholders", () => {
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(ja).sort());
  assert.deepEqual(Object.keys(en).sort(), Object.keys(ja).sort());
  assert.equal(adCopy("ja", "cameraCount", { n: 3 }), "連続 · 3 枚");
  assert.equal(adCopy("ja", "offlineScanTitle", { n: 3 }), "名刺 3 枚 · 読み取り待ち");
  // The camera does not shoot by itself (§9 #6): the hint never promises it.
  for (const copy of [ja, zh, en]) assert.doesNotMatch(copy["appDiffNs.cameraHint"], /自動|自动|automatic/u);
});
