import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  journeyOverview,
  journeyPrep,
} from "../../orbits/shared/mock/demo-world/events-journey";
import {
  startOfflinePageHarness,
  requestsOf,
} from "./helpers/offline-page-harness";
let harness: Awaited<ReturnType<typeof startOfflinePageHarness>>;
before(async () => {
  harness = await startOfflinePageHarness([
    {
      name: "detail",
      importPath: "./src/ns/pages/event-detail/NsEventDetailScreen",
      exportName: "NsEventDetailScreen",
    },
    {
      name: "people",
      importPath: "./src/ns/pages/event-detail/NsEventPeopleScreen",
      exportName: "NsEventPeopleScreen",
    },
    {
      name: "register",
      importPath: "./src/ns/pages/event-detail/NsEventRegisterScreen",
      exportName: "NsEventRegisterScreen",
    },
    {
      name: "prep",
      importPath: "./src/ns/pages/event-detail/NsEventPrepScreen",
      exportName: "NsEventPrepScreen",
    },
    {
      name: "code",
      importPath: "./src/ns/pages/event-detail/NsEventRegisterCodeScreen",
      exportName: "NsEventRegisterCodeScreen",
    },
  ]);
});
after(async () => {
  await harness?.close();
});
const overview = {
  ...journeyOverview("many", "app"),
  startsAt: "2099-12-10T19:00:00+09:00",
  endsAt: "2099-12-10T21:30:00+09:00",
  registrationClosesAt: "2099-12-10T21:30:00+09:00",
  hosting: false,
};
const id = overview.eventId,
  base = `/api/events/${encodeURIComponent(id)}`;
const current = {
  answers: [],
  ask: [],
  blocked: null,
  selfIntro: null,
  status: "none",
};
const question = {
  field: "valueOffered",
  prompt: "提供できることは？",
  multi: true,
  options: ["PoC 支援", "採用相談"],
  allowCustom: true,
  questionToken: "signed",
};
const profile = {
  coverage: 100,
  items: [
    { key: "company", done: true },
    { key: "offer", done: true },
  ],
  topics: [],
  selfIntro: { text: "自己紹介", source: "profile" },
  review: false,
};

test("preparation 403 retains the reason and the registration/detail navigation", async (t) => {
  for (const [reason, message, button, path] of [
    [
      "PREP_PENDING_REVIEW",
      "審査に通ったら会う準備ができます",
      "イベント詳細へ",
      `/events/${encodeURIComponent(id)}`,
    ],
    [
      "PREP_NOT_REGISTERED",
      "参加登録すると会う準備ができます",
      "参加登録",
      `/events/${encodeURIComponent(id)}/register`,
    ],
  ] as const) {
    const p = await harness.open(t, {
      screen: "prep",
      language: "ja",
      params: { id },
      responses: {
        [`${base}/prep`]: {
          __status: 403,
          __code: "FORBIDDEN",
          __reason: reason,
        },
      },
    });
    await p.getByText(message, { exact: true }).waitFor();
    await p.getByRole("button", { name: button, exact: true }).click();
    assert.ok(
      (
        await p.evaluate(() =>
          JSON.stringify((window as any).fixture.navigation),
        )
      ).includes(path),
    );
  }
});
test("person deep link shows the masked name and raw sign-up answers, with no topic generation or exchange write", async (t) => {
  const attendee = {
    ...overview.attendees[0]!,
    attendeeId: "person",
    name: "陳思遠",
    initial: "陳",
    known: false,
    planFit: false,
  };
  const p = await harness.open(t, {
    screen: "people",
    language: "ja",
    params: { id, person: ["person", "unused"], filter: "all" },
    responses: {
      [`${base}/overview`]: {
        ...overview,
        attendees: [attendee],
        rosterLocked: false,
      },
      [`${base}/attendees/profile`]: {
        attendeeId: "person",
        participantId: "p",
        name: "陳思遠",
        initial: "陳",
        answers: [{ q: "参加目的", a: "物流パートナー探し" }],
        together: { sharedRounds: [], recommended: false },
        exchange: "none",
        canRequestExchange: false,
      },
    },
  });
  await p.getByText("陳 ●●", { exact: true }).waitFor();
  await p.getByText("物流パートナー探し", { exact: true }).waitFor();
  assert.equal(await p.getByText("陳思遠", { exact: true }).count(), 0);
  assert.equal(
    await p.getByRole("button", { name: "つくる", exact: true }).count(),
    0,
  );
  assert.equal(
    await p.getByRole("button", { name: "人脈に追加", exact: true }).count(),
    0,
  );
  assert.ok(
    !(await requestsOf(p)).some((x) => /post:|patch:|delete:/u.test(x)),
  );
});
test("confirmation edits just the selected item and returns, while company opens profile", async (t) => {
  const p = await harness.open(t, {
    screen: "register",
    language: "ja",
    params: { id },
    responses: {
      [`${base}/overview`]: overview,
      [`${base}/join/current`]: {
        ...current,
        status: "registered",
        selfIntro: "自己紹介",
        answers: [
          {
            answer: "PoC 支援",
            field: "valueOffered",
            prompt: question.prompt,
            questionToken: "signed",
            item: "offer",
            question,
          },
        ],
        ask: [],
      },
      [`${base}/join/profile`]: profile,
      [`${base}/join/next`]: {
        done: false,
        index: 1,
        total: 1,
        remainingMinutes: 0,
        question,
      },
    },
  });
  await p
    .getByRole("button", { name: "編集 会社・役職", exact: true })
    .waitFor();
  await p.getByRole("button", { name: "編集 会社・役職", exact: true }).click();
  assert.ok(
    (
      await p.evaluate(() => JSON.stringify((window as any).fixture.navigation))
    ).includes("/profile"),
  );
  await p
    .getByRole("button", { name: "編集 提供できること", exact: true })
    .click();
  await p.getByRole("checkbox", { name: "採用相談", exact: true }).click();
  await p.getByTestId("events-join-next").click();
  await p.getByTestId("events-join-apply").waitFor();
  const bodies = await p.evaluate(() => (window as any).fixture.postBodies);
  const changed = bodies
    .filter((x: any) => x.path.endsWith("/join/profile"))
    .at(-1);
  assert.equal(changed.body.answers.length, 1);
  assert.equal(changed.body.answers[0].questionToken, "signed");
  assert.ok(changed.body.answers[0].answer.includes("採用相談"));
  assert.equal(
    bodies.filter((x: any) => x.path.endsWith("/join/next")).length,
    0,
    "stored signed question is reused",
  );
});
test("registration success keeps the calendar action and does not open host contact", async (t) => {
  const p = await harness.open(t, {
    screen: "register",
    language: "ja",
    params: { id },
    responses: {
      [`${base}/overview`]: overview,
      [`${base}/join/current`]: current,
      [`${base}/join/next`]: {
        done: true,
        index: 1,
        total: 1,
        remainingMinutes: 0,
        question: null,
      },
      [`${base}/join/profile`]: profile,
      [`${base}/join/submit`]: {
        eventId: id,
        status: "registered",
        submittedAt: "2026-12-04T10:00:00+09:00",
        startsAt: overview.startsAt,
        tentative: {
          startsAt: overview.startsAt,
          endsAt: overview.endsAt,
          title: "会",
        },
        calendar: { scheduleItemId: "s", title: "会", final: true },
        hostContact: {
          wechatId: "host-id",
          lineId: null,
          qrCodeUrl: null,
          note: null,
        },
      },
    },
  });
  await p.getByTestId("events-join-apply").click();
  await p.getByText("参加が確定しました", { exact: true }).waitFor();
  assert.equal(await p.getByRole("dialog").count(), 0);
  assert.equal(await p.getByText("host-id", { exact: true }).count(), 0);
  await p.getByRole("button", { name: "外す", exact: true }).click();
  assert.ok(
    (await requestsOf(p)).some(
      (x) => x.includes("delete:") && x.includes("/join/tentative"),
    ),
  );
});
test("prep reads never schedule a follow-up; only the explicit add button writes", async (t) => {
  const data = {
    ...journeyPrep(),
    sample: undefined,
    eventId: id,
    startsAt: overview.startsAt,
    endsAt: overview.endsAt,
    followupSuggestion: {
      startsAt: "2099-12-11T10:00:00+09:00",
      endsAt: "2099-12-11T10:30:00+09:00",
      title: "follow",
    },
  };
  const p = await harness.open(t, {
    screen: "prep",
    language: "ja",
    params: { id },
    responses: {
      [`${base}/prep`]: data,
      "/api/schedule-items": { id: "follow" },
    },
  });
  await p.getByRole("button", { name: "追加する", exact: true }).waitFor();
  assert.ok(
    !(await requestsOf(p)).some(
      (x) => x.includes("post:") && x.includes("/api/schedule-items"),
    ),
  );
  await p.getByRole("button", { name: "追加する", exact: true }).click();
  await p.waitForTimeout(150);
  assert.equal(
    (await requestsOf(p)).filter(
      (x) => x.includes("post:") && x.includes("/api/schedule-items"),
    ).length,
    1,
  );
});

test("a failed registration retries with the same receipt, and editing the introduction starts a new receipt", async (t) => {
  const p = await harness.open(t, {
    screen: "register",
    language: "ja",
    params: { id },
    responses: {
      [`${base}/overview`]: overview,
      [`${base}/join/current`]: current,
      [`${base}/join/next`]: {
        done: true,
        index: 1,
        total: 1,
        remainingMinutes: 0,
        question: null,
      },
      [`${base}/join/profile`]: profile,
    },
  });
  const apply = p.getByTestId("events-join-apply");
  await apply.waitFor();
  await p.evaluate(() => ((window as any).fixture.writeFailure = 503));
  await apply.click();
  await p.waitForTimeout(100);
  await apply.click();
  await p.waitForTimeout(100);
  let calls = await p.evaluate(() =>
    (window as any).fixture.postBodies.filter((x: any) =>
      x.path.endsWith("/join/submit"),
    ),
  );
  assert.equal(calls.length, 2);
  assert.equal(calls[0].body.idempotencyKey, calls[1].body.idempotencyKey);
  await p.getByRole("button", { name: "編集 自己紹介", exact: true }).click();
  await p
    .getByRole("textbox", { name: "自己紹介", exact: true })
    .fill("変更した自己紹介");
  await apply.click();
  await p.waitForTimeout(100);
  calls = await p.evaluate(() =>
    (window as any).fixture.postBodies.filter((x: any) =>
      x.path.endsWith("/join/submit"),
    ),
  );
  assert.equal(calls.length, 3);
  assert.notEqual(calls[2].body.idempotencyKey, calls[0].body.idempotencyKey);
});

test("locked and missing person links settle without a profile read or an endless skeleton", async (t) => {
  const locked = await harness.open(t, {
    screen: "people",
    language: "ja",
    params: { id, person: "hidden" },
    responses: {
      [`${base}/overview`]: {
        ...overview,
        rosterLocked: true,
        attendees: [],
        registration: { ...overview.registration, status: "pending_review" },
      },
    },
  });
  await locked
    .getByText("審査に通ったら、名前と一言が見られます", { exact: true })
    .waitFor();
  assert.ok(
    !(await requestsOf(locked)).some((x) => x.includes("/attendees/profile")),
  );
  const absent = await harness.open(t, {
    screen: "people",
    language: "ja",
    params: { id, person: "missing" },
    responses: {
      [`${base}/overview`]: { ...overview, rosterLocked: false, attendees: [] },
    },
  });
  await absent.getByTestId("ns-event-missing").waitFor();
  await absent
    .getByRole("button", { name: "これからのイベント", exact: true })
    .click();
  assert.ok(
    (
      await absent.evaluate(() =>
        JSON.stringify((window as any).fixture.navigation),
      )
    ).includes("/events"),
  );
  assert.equal(await absent.getByTestId("ns-event-loading").count(), 0);
  assert.ok(
    !(await requestsOf(absent)).some((x) => x.includes("/attendees/profile")),
  );
});

test("a code link keeps normalization and sends a settled registration to the event", async (t) => {
  for (const status of ["none", "registered"] as const) {
    const p = await harness.open(t, {
      screen: "code",
      language: "ja",
      params: { code: [" abcd 1234 ", "unused"] },
      responses: {
        "/api/events/by-code": { code: "ABCD-1234", eventId: id },
        [`${base}/overview`]: {
          ...overview,
          registration: { ...overview.registration, status },
        },
      },
    });
    await p.waitForFunction(() =>
      JSON.stringify((window as any).fixture.navigation).includes("/events/"),
    );
    const nav = await p.evaluate(() =>
      JSON.stringify((window as any).fixture.navigation),
    );
    assert.ok(
      nav.includes(
        `/events/${encodeURIComponent(id)}${status === "none" ? "/register" : ""}`,
      ),
    );
    assert.ok((await requestsOf(p)).some((x) => x.includes("ABCD-1234")));
  }
});

test("today opens the existing venue route and keeps report data absent", async (t) => {
  const now = Date.now(),
    d = {
      ...overview,
      startsAt: new Date(now - 1000).toISOString(),
      endsAt: new Date(now + 3600000).toISOString(),
      registration: { ...overview.registration, status: "registered" },
    };
  const p = await harness.open(t, {
    screen: "detail",
    language: "ja",
    params: { id: [id, "unused"] },
    responses: {
      [`${base}/overview`]: d,
      [`${base}/prep`]: {
        ...journeyPrep(),
        eventId: id,
        startsAt: d.startsAt,
        endsAt: d.endsAt,
      },
    },
  });
  await p.getByRole("button", { name: "会場モード", exact: true }).click();
  assert.ok(
    (
      await p.evaluate(() => JSON.stringify((window as any).fixture.navigation))
    ).includes(`/events/${encodeURIComponent(id)}/live`),
  );
  assert.equal(
    await p
      .getByRole("button", { name: "今日のレポート", exact: true })
      .count(),
    0,
  );
});

test("closed registration shows its stored answers read-only, including organizer questions", async (t) => {
  const extra = {
    field: "host:question",
    prompt: "主催者からの質問",
    multi: false,
    options: ["持参"],
    allowCustom: false,
    questionToken: "host-signed",
  };
  const p = await harness.open(t, {
    screen: "register",
    language: "ja",
    params: { id },
    responses: {
      [`${base}/overview`]: overview,
      [`${base}/join/current`]: {
        ...current,
        status: "registered",
        blocked: "JOIN_LOCKED",
        selfIntro: "保存した紹介",
        answers: [
          {
            field: extra.field,
            prompt: extra.prompt,
            answer: "持参",
            questionToken: extra.questionToken,
            item: null,
            question: extra,
          },
        ],
      },
      [`${base}/join/profile`]: profile,
    },
  });
  await p.getByText("持参", { exact: true }).waitFor();
  await p.getByText("保存した紹介", { exact: true }).waitFor();
  assert.equal(await p.getByTestId("events-join-apply").count(), 0);
  assert.equal(await p.getByRole("button", { name: /^編集 /u }).count(), 0);
  assert.ok(
    !(await requestsOf(p)).some(
      (x) => x.includes("/join/next") || x.includes("/join/submit"),
    ),
  );
});

test("a pending introduction draft cannot be submitted or edited; the finished stub is the text sent", async (t) => {
  const p = await harness.open(t, {
    screen: "register",
    language: "ja",
    params: { id },
    responses: {
      [`${base}/overview`]: overview,
      [`${base}/join/current`]: current,
      [`${base}/join/next`]: {
        done: true,
        index: 1,
        total: 1,
        remainingMinutes: 0,
        question: null,
      },
      [`${base}/join/profile`]: { ...profile, selfIntro: null },
      [`${base}/join/submit`]: {
        eventId: id,
        status: "registered",
        submittedAt: "2026-12-04T10:00:00+09:00",
        startsAt: overview.startsAt,
      },
    },
    postDelays: [
      {
        prefix: `${base}/join/profile`,
        contains: '"draft":true',
        ms: 1500,
        response: {
          ...profile,
          selfIntro: { source: "ai_draft", text: "生成結果のスタブ" },
        },
      },
    ],
  });
  const apply = p.getByTestId("events-join-apply");
  await p
    .getByRole("button", { name: "自己紹介を作成中…", exact: true })
    .waitFor();
  assert.equal(await apply.isDisabled(), true);
  assert.equal(
    await p.getByRole("button", { name: "編集 自己紹介", exact: true }).count(),
    0,
  );
  assert.ok(!(await requestsOf(p)).some((x) => x.includes("/join/submit")));
  await p.getByText("生成結果のスタブ", { exact: true }).waitFor();
  await apply.click();
  await p.getByText("参加が確定しました", { exact: true }).waitFor();
  const writes = await p.evaluate(() =>
    (window as any).fixture.postBodies.filter((x: any) =>
      x.path.endsWith("/join/submit"),
    ),
  );
  assert.equal(writes[0].body.selfIntro, "生成結果のスタブ");
});

test("the required organizer-group answer gates registration and goes with the signed submission", async (t) => {
  const p = await harness.open(t, {
    screen: "register",
    language: "ja",
    params: { id },
    responses: {
      [`${base}/overview`]: overview,
      [`${base}/join/current`]: current,
      [`${base}/join/next`]: {
        done: true,
        index: 1,
        total: 1,
        remainingMinutes: 0,
        question: null,
      },
      [`${base}/join/profile`]: { ...profile, wechatCheck: true },
      [`${base}/join/submit`]: {
        eventId: id,
        status: "registered",
        submittedAt: "2026-12-04T10:00:00+09:00",
        startsAt: overview.startsAt,
      },
    },
  });
  const apply = p.getByTestId("events-join-apply");
  await apply.waitFor();
  assert.equal(await apply.isDisabled(), true);
  await p.getByRole("checkbox", { name: "参加済み", exact: true }).click();
  await apply.click();
  await p.getByText("参加が確定しました", { exact: true }).waitFor();
  const writes = await p.evaluate(() =>
    (window as any).fixture.postBodies.filter((x: any) =>
      x.path.endsWith("/join/submit"),
    ),
  );
  assert.equal(writes[0].body.wechatJoined, "joined");
});

test("offline detail reads the saved event copy and keeps its last-sync notice", async (t) => {
  const p = await harness.open(t, {
    screen: "detail",
    online: false,
    params: { id },
    copies: {
      [`event-overview|${id}`]: {
        data: overview,
        syncedAt: "2026-12-04T01:00:00.000Z",
      },
    },
  });
  await p.getByText(overview.title, { exact: true }).first().waitFor();
  await p.getByText(/无法连接 · 显示截至/u).waitFor();
  assert.equal(await p.getByTestId("ns-event-error").count(), 0);
});

test("without an offline copy the detail asks for a connection, rather than saying the event is missing", async (t) => {
  const p = await harness.open(t, {
    screen: "detail",
    online: false,
    params: { id },
  });
  await p.getByText("需要联网", { exact: true }).waitFor();
  assert.equal(await p.getByTestId("ns-event-missing").count(), 0);
});

test("an online detail response updates its existing per-event copy", async (t) => {
  const p = await harness.open(t, {
    screen: "detail",
    params: { id },
    responses: { [`${base}/overview`]: overview },
  });
  await p.getByText(overview.title, { exact: true }).first().waitFor();
  await p.waitForFunction(
    (key) => (window as any).fixture.saves.includes(key),
    `event-overview|${id}`,
  );
});

test("an unknown code offers the existing code-entry route", async (t) => {
  const p = await harness.open(t, {
    screen: "code",
    language: "ja",
    params: { code: "UNKNOWN" },
    responses: { "/api/events/by-code": { code: "UNKNOWN", eventId: null } },
  });
  await p.getByRole("button", { name: "参加登録", exact: true }).click();
  assert.ok(
    (
      await p.evaluate(() => JSON.stringify((window as any).fixture.navigation))
    ).includes("/events/assess?mode=code"),
  );
  assert.ok(!(await requestsOf(p)).some((x) => x.includes("/join/")));
});

test("cancellation uses the existing endpoint once, refreshes the event, and saves the cancelled offline copy", async (t) => {
  const registered = {
    ...overview,
    registration: { ...overview.registration, status: "registered" },
  };
  const p = await harness.open(t, {
    screen: "detail",
    language: "ja",
    params: { id },
    responses: { [`${base}/overview`]: registered },
    postDelays: [
      {
        prefix: `${base}/join/cancel`,
        ms: 1000,
        response: { eventId: id, status: "cancelled" },
      },
    ],
  });
  await p.getByRole("button", { name: "その他の操作", exact: true }).click();
  await p.getByRole("button", { name: "参加を取り消す", exact: true }).click();
  await p.evaluate(
    ({ path, data }) => {
      (window as any).fixture.responses[path] = data;
    },
    {
      path: `${base}/overview`,
      data: {
        ...registered,
        registration: { ...registered.registration, status: "cancelled" },
      },
    },
  );
  const confirm = p.getByRole("button", {
    name: "参加を取り消す",
    exact: true,
  });
  await confirm.click();
  assert.equal(await confirm.isDisabled(), true);
  await p.getByRole("button", { name: "参加登録", exact: true }).waitFor();
  const writes = await p.evaluate(() =>
    (window as any).fixture.postBodies.filter((row: any) =>
      row.path.endsWith("/join/cancel"),
    ),
  );
  assert.equal(writes.length, 1);
  assert.ok(writes[0].body.idempotencyKey);
  await p.waitForFunction(
    () =>
      (window as any).fixture.requests.filter((x: string) =>
        x.includes("/overview"),
      ).length >= 2,
  );
  assert.ok(
    (await p.evaluate(() => (window as any).fixture.saves)).includes(
      `event-overview|${id}`,
    ),
  );
});

test("a rejected checklist write rolls back that item without writing a personal schedule", async (t) => {
  const source = journeyPrep();
  const prep = {
    ...source,
    eventId: id,
    checklist: source.checklist.map((x, i) =>
      i === 0 ? { ...x, done: false } : x,
    ),
  };
  const p = await harness.open(t, {
    screen: "prep",
    language: "ja",
    params: { id },
    responses: {
      [`${base}/prep`]: prep,
      [`${base}/prep/checklist`]: {
        __status: 500,
        __code: "INTERNAL_SERVER_ERROR",
      },
    },
  });
  const item = p.getByRole("checkbox").first();
  await item.waitFor();
  assert.equal(await item.isChecked(), false);
  // This browser mirror has a fixed tab overlay; dispatch the checkbox action
  // directly, as the existing preparation outbox harness does. Native layout is gated separately.
  await item.dispatchEvent("click");
  await p.waitForFunction(() =>
    (window as any).fixture.requests.some((x: string) =>
      x.includes("/prep/checklist"),
    ),
  );
  assert.equal(await item.isChecked(), false);
  assert.equal(
    (await requestsOf(p)).filter((x) => x.includes("/prep/checklist")).length,
    1,
  );
  assert.ok(
    !(await requestsOf(p)).some((x) => x.includes("/api/schedule-items")),
  );
});

test("existing people filter deep links retain known and plan-fit selection, including array parameters", async (t) => {
  const people = [
    {
      ...overview.attendees[0]!,
      attendeeId: "known",
      name: "知人 氏名",
      initial: "知",
      known: true,
      planFit: false,
    },
    {
      ...overview.attendees[1]!,
      attendeeId: "plan",
      name: "計画 人物",
      initial: "計",
      known: false,
      planFit: true,
    },
  ];
  for (const [filter, shown, hidden] of [
    ["known", "知人 氏名", "計画 ●●"],
    ["planFit", "計画 ●●", "知人 氏名"],
  ] as const) {
    const p = await harness.open(t, {
      screen: "people",
      language: "ja",
      params: { id: [id, "unused"], filter: [filter, "all"] },
      responses: {
        [`${base}/overview`]: {
          ...overview,
          rosterLocked: false,
          attendees: people,
        },
      },
    });
    await p.getByRole("button", { name: shown, exact: true }).waitFor();
    assert.equal(
      await p.getByRole("button", { name: hidden, exact: true }).count(),
      0,
    );
    assert.ok(
      !(await requestsOf(p)).some((x) => x.includes("/attendees/profile")),
    );
  }
});

test("detail and roster gates distinguish review and waitlist from a person who has not registered", async (t) => {
  for (const [status, copy] of [
    ["pending_review", "審査に通ったら、名前と一言が見られます"],
    ["waitlisted", "キャンセル待ち · 空きが出たらお知らせします"],
  ] as const) {
    const data = {
      ...overview,
      rosterLocked: true,
      attendees: [],
      registration: { ...overview.registration, status },
    };
    for (const screen of ["detail", "people"]) {
      const p = await harness.open(t, {
        screen,
        language: "ja",
        params: { id },
        responses: { [`${base}/overview`]: data },
      });
      await p.getByText(copy, { exact: true }).first().waitFor();
      assert.equal(
        await p.getByRole("button", { name: "参加登録", exact: true }).count(),
        0,
      );
      assert.equal(
        await p
          .getByText("参加登録すると、参加者の名前と一言が見られます", {
            exact: true,
          })
          .count(),
        0,
      );
    }
  }
});

test("the host opening their own event gets the NS host card and console button instead of an attendee signup CTA", async (t) => {
  // 12-06 #59 / #60：不再回退旧页；「あなたが主催」卡 + 底部「運営ページを開く」。
  const p = await harness.open(t, {
    screen: "detail",
    language: "ja",
    params: { id },
    responses: { [`${base}/overview`]: { ...overview, hosting: true } },
  });
  const ops = p.getByRole("button", { name: "運営ページを開く", exact: true });
  await ops.waitFor();
  await p.getByTestId("ns-event-host-people").waitFor();
  assert.equal(await p.getByTestId("events-detail-host-manage").count(), 0);
  assert.equal(
    await p.getByRole("button", { name: "参加登録", exact: true }).count(),
    0,
  );
  await ops.dispatchEvent("click");
  assert.ok(
    (
      await p.evaluate(() => JSON.stringify((window as any).fixture.navigation))
    ).includes(`/events/${encodeURIComponent(id)}/operations`),
  );
});

test("preparation's local grid tab bar keeps the existing task navigation", async (t) => {
  const p = await harness.open(t, {
    screen: "prep",
    language: "ja",
    params: { id },
    responses: { [`${base}/prep`]: { ...journeyPrep(), eventId: id } },
  });
  const task = p.getByRole("tab", { name: "Task", exact: true });
  await task.waitFor();
  await task.dispatchEvent("click");
  assert.ok(
    (
      await p.evaluate(() => JSON.stringify((window as any).fixture.navigation))
    ).includes("/task"),
  );
});
