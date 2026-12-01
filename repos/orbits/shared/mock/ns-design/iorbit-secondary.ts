import type { NsIOrbitVM, NsTurn } from "../../../app/(app)/app/orbit-ns/iorbit/iorbit-vm";

export const IO2_ROW = "n1-cfo";
export function nsIOrbitSecondaryFixture(board: number): NsIOrbitVM {
  const groups: NsIOrbitVM["groups"] = [
    { key: "pinned", rows: [["毎週の振り返り", "月"], ["シリーズA の進め方", "11/12"]].map(([title, stamp], i) => ({ id: `pin${i}`, title: title!, stamp: stamp!, pinned: true, on: false })) },
    { key: "today", rows: [{ id: "now", title: "今、誰に連絡すべき？", stamp: "10:12", pinned: false, on: true }, { id: IO2_ROW, title: "CFO Night に行く価値は？", stamp: "09:30", menuStamp: "今日 09:30", pinned: false, on: false }] },
    { key: "week", rows: [["高橋さんへの返信を考える", "水"], ["製造業の販路を探している人", "火"], ["第4回 交流会の振り返り", "月"]].map(([title, stamp], i) => ({ id: `week${i}`, title: title!, stamp: stamp!, pinned: false, on: false })) },
    { key: "older", rows: [["投資家リストの見直し", "11/20"], ["名刺 3 枚の整理", "11/18"], ["プランの最初の一歩", "11/15"]].map(([title, stamp], i) => ({ id: `old${i}`, title: title!, stamp: stamp!, pinned: false, on: false })) },
  ];
  const turns: NsTurn[] = [{ key: "q", who: "me", text: "今、誰に連絡すべきか、理由と次の一歩を教えて。" }, { key: "a", who: "ai", parts: [
    { t: "concl", text: ["今週連絡したいのは ", { b: "3 人" }, "です。いちばん先は山本 彩さん——約束した資料の再送が 24 日止まっています。"] },
    { t: "att", att: { key: "n1-tasks", icon: "task", title: { ja: "タスクに追加", zh: "加入 Task", en: "Add to Task" }, n: { ja: "3 件", zh: "3 项", en: "3 items" }, chip: { label: { ja: "確認待ち", zh: "待确认", en: "Pending" }, kind: "plain" },
      items: [["山", "山本 彩さんに DD 資料を再送", "期限 今日 · 11/20 の約束から 24 日"], ["伊", "伊藤 直子さんにお礼を送る", "期限 今日 · 下書きあり"], ["高", "高橋 美咲さんに DD 資料を送る", "期限 10/20 · プラン Step 3"]].map(([initial, title, meta], i) => ({ key: `${i}`, initial, title: title!, meta, add: { label: { ja: "追加", zh: "添加", en: "Add" } }, remove: () => undefined })),
      foot: { note: { ja: "確定するまで、何も変更しません。", zh: "确认前不会更改任何内容。", en: "Nothing changes until you confirm." }, noteIcon: "lock", buttons: [{ label: { ja: "変更しない", zh: "不修改", en: "Keep as is" } }, { label: { ja: "以上 3 件を確定", zh: "确认以上3项", en: "Confirm all 3" }, primary: true }] } } },
    { t: "refs", text: "参照：人脈 3 人 · Task 5 件 · メモ「6/21 交流会」", copy: "N1 fixture" },
  ] }];
  if (board === 14) {
    turns.splice(0, turns.length,
      { key: "q", who: "me", text: "高橋 美咲さんとの次の面談で、話すことを整理して。" },
      { key: "a", who: "ai", parts: [{ t: "prog", phase: 1, text: { ja: "関係の深さ・タイミング・目標を照らし合わせています", zh: "正在比较关系强度、时机与你的目标", en: "Comparing relationship strength, timing, and your goal" }, note: { ja: "通常 1 分以内 · 外部への操作は行いません", zh: "通常1分钟内完成 · 不执行外部操作", en: "Usually under a minute · No external actions" }, stop: () => undefined }] });
    groups[1]!.rows.unshift({ id: "meeting", title: "高橋さんとの次の面談", stamp: "11:02", pinned: false, on: true });
    groups[1]!.rows[1]!.on = false;
  }
  if (board === 16) {
    const part = turns[1]!.who === "ai" ? turns[1]!.parts.find(p => p.t === "att") : null;
    if (part?.t === "att") {
      const a = part.att;
      a.icon = "check"; a.results = [true, true, true]; a.chip = { label: { ja: "完了", zh: "完成", en: "Done" }, kind: "offer" };
      a.items = a.items?.map(it => ({ ...it, add: undefined, remove: undefined, status: { label: { ja: "追加済み", zh: "已添加", en: "Added" }, kind: "offer" } }));
      a.foot = { note: { ja: "3 件すべて完了しました。", zh: "3项全部完成。", en: "All 3 completed." }, noteIcon: "check", buttons: [{ label: { ja: "すべてのタスク", zh: "全部任务", en: "All tasks" } }] };
    }
  }
  if (board === 18) turns.unshift(
    { key: "q0", who: "me", text: "CFO Night 2026 冬に行く価値はある？" },
    { key: "a0", who: "ai", parts: [{ t: "concl", text: ["行く価値は ", { b: "高い" }, "です。合いそうな人が 6 人いて、うち 2 人はプラン Step 3 の VC です。早割は 12/5 までです。"] }] },
    { key: "q1", who: "me", text: "その 2 人と、どう話を始めればいい？" },
    { key: "a1", who: "ai", parts: [{ t: "p", text: "共通の知人から入るのが自然です。" }, { t: "pts", items: [{ text: "高橋 美咲さん：第4回 交流会で会っている。前回の続きとして「シリーズA の進め方」から" }, { text: "王 浩然さん：松井 遥さんが共通の知人。先に松井さんに紹介をお願いする" }] }] });
  if (board === 15) {
    turns.splice(0, turns.length, { key: "q", who: "me", text: "今、誰に連絡すべき？" }, { key: "a", who: "ai", parts: [
      { t: "concl", text: ["いちばん先は ", { b: "山本 彩さん" }, "です。約束した DD 資料の再送が 24 日止まっています。"] },
      { t: "att", att: { key: "n1b-basis", icon: "task", title: { ja: "タスクに追加しますか？", zh: "添加到任务？", en: "Add to Task?" }, chip: { label: { ja: "確認待ち", zh: "待确认", en: "Pending" }, kind: "plain" }, items: [{ key: "1", initial: "山", title: "山本 彩さんに DD 資料を再送", meta: "期限 今日 · 人脈のフォロー" }],
        basis: { links: [{ title: "山本 彩さんとのメッセージ", icon: "msg", go: () => undefined }, { title: "Task「山本さんに資料を再送」", icon: "task", go: () => undefined }] },
        foot: { buttons: [{ label: { ja: "根拠を閉じる", zh: "收起依据", en: "Hide basis" } }, { label: { ja: "今はしない", zh: "暂不添加", en: "Not now" } }, { label: { ja: "タスクに追加", zh: "添加到任务", en: "Add to Task" }, primary: true }] } } },
      { t: "refs", text: "参照：人脈 3 人 · Task 5 件 · メモ「6/21 交流会」", copy: "N1b fixture" },
    ] });
  }
  if (board === 17) {
    const part = turns[1]!.who === "ai" ? turns[1]!.parts.find(p => p.t === "att") : null;
    if (part?.t === "att") {
      const a = part.att;
      a.results = [true, true, false]; a.chip = { label: { ja: "一部完了", zh: "部分完成", en: "Partially completed" }, kind: "todo" };
      a.items = a.items?.map((it, index) => ({ ...it, add: undefined, remove: undefined, ...(index === 2 ? { meta: "今回は処理できませんでした。少し待ってからもう一度押してください。" } : {}), status: { label: index === 2 ? { ja: "保存できず", zh: "未能保存", en: "Could not save" } : { ja: "追加済み", zh: "已添加", en: "Added" }, kind: index === 2 ? "todo" : "offer" } }));
      a.foot = { note: { ja: "1 件は完了できませんでした。ほかは完了しました。", zh: "1项未完成，其余已完成。", en: "One item could not be completed. The others are done." }, buttons: [] };
    }
  }
  const referenceFixture: NsIOrbitVM["referenceFixture"] = board === 12 || board === 13 ? {
    query: board === 12 ? "高橋" : "半導体", chosen: [], bindings: [],
    result: { query: board === 12 ? "高橋" : "半導体", groups: [] },
  } : undefined;
  if (referenceFixture) {
    const contact = { type: "contact" as const, id: "contact1", name: "高橋 美咲", detail: { company: "青葉ベンチャーズ", role: "パートナー" } };
    if (board === 12) {
      referenceFixture.chosen = [contact];
      referenceFixture.result.groups = [
        { type: "contact", more: false, items: [contact, { type: "contact", id: "contact2", name: "高橋 翔太", detail: { company: "北辰製作所", role: "購買" } }] },
        { type: "memo", more: false, items: [{ type: "memo", id: "memo1", name: "高橋さんとの面談メモ", detail: {} }] },
        { type: "schedule", more: false, items: [{ type: "schedule", id: "schedule1", name: "高橋 美咲さんと面談", detail: {} }] },
        { type: "todo", more: false, items: [{ type: "todo", id: "todo1", name: "高橋 美咲さんに DD 資料を送る", detail: {} }] },
      ];
      referenceFixture.details = { "memo:memo1": "11/26 · シリーズA の進め方", "schedule:schedule1": "12/3（水）14:00 · オンライン", "todo:todo1": "期限 10/20 · 未完了" };
      referenceFixture.mobileDetails = { "schedule:schedule1": "12/3（木）14:00 · オンライン" };
    } else {
      referenceFixture.bindings = [{ type: "contact", id: contact.id, name: contact.name, start: 0, end: 6 }];
      referenceFixture.result.groups = [{ type: "contact", more: false, items: [] }, { type: "event", more: false, items: [] }, { type: "memo", more: false, items: [], unavailable: true }];
    }
  }
  const mobileGroups = groups.map(g => ({ ...g, rows: g.rows.filter(row => row.id !== "old2").map(row => ({ ...row, on: false })) }));
  return { secondary: true, fixtureBoard: board, degraded: board === 21, referenceFixture, mobileGroups, ...(board === 19 ? { quota: { reset: { ja: "12/1 に戻ります · これまでの内容はいつでも見られます", zh: "12/1恢复 · 以往内容可随时查看", en: "Resets 12/1 · Previous content is always available" }, rows: [
    { key: "chat", label: { ja: "iOrbit との会話", zh: "与iOrbit对话", en: "Chats with iOrbit" }, used: 18, limit: 100 },
    { key: "scan", label: { ja: "名刺の読み取り", zh: "名片识别", en: "Card scans" }, used: 4, limit: 30 },
    { key: "event", label: { ja: "イベントの判定", zh: "活动评估", en: "Event assessments" }, used: 6, limit: 10, note: { ja: "今日 2 / 5", zh: "今天 2 / 5", en: "Today 2 / 5" } },
    { key: "goal", label: { ja: "新しいプラン", zh: "新计划", en: "New plans" }, used: 1, limit: 1, note: { ja: "今月の上限に達しました", zh: "已达到本月上限", en: "Monthly limit reached" } },
  ] } } : {}), historyCount: { ja: "1–9 / 24 件", zh: "1–9 / 24项", en: "1–9 / 24" }, ...(board === 18 ? { earlier: { label: { ja: "以前のメッセージを読み込む", zh: "加载较早消息", en: "Load earlier messages" } } } : {}), fixtureOverlay: board === 9 ? "menu" : board === 10 ? "rename" : board === 19 ? "quota" : undefined, usage: board === 20 ? { used: 100, left: 0, pct: 100 } : { used: 18, left: 82, pct: 18 }, latest: board === 14 ? { title: "高橋さんとの次の面談", stamp: "11:02" } : { title: "今、誰に連絡すべき？", stamp: "10:12" }, name: "佐藤", inChat: true, chat: { title: board === 14 ? "高橋さんとの次の面談" : "今、誰に連絡すべき？", sub: board === 14 ? { ja: "今日 11:02 から", zh: "今天11:02开始", en: "Today from 11:02" } : { ja: "今日 10:12 から · 確認待ち 1", zh: "今天10:12开始 · 1项待确认", en: "Today from 10:12 · 1 pending" } }, ...(board === 18 ? { mobileChat: { title: "CFO Night に行く価値は？", sub: { ja: "今日 09:30 から · 3 往復", zh: "今天09:30开始 · 3轮", en: "Today from 09:30 · 3 turns" } } } : {}), turns, groups, noConversations: false, listState: "ready", hasMore: true };
}
