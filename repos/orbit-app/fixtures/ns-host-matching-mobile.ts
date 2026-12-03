import type { HostMatchingMember, HostMatchingResponse, HostMatchingTable } from "../src/api/contract/host-console";
import type { MatchingSample, NewcomerSample } from "../src/ns/pages/host-matching/NsHostMatchingView";
import { consoleFixture } from "./ns-host-console-mobile";

const people = [
  ["王","王 浩然","星海資本 · 投資"],
  ["陳","陳 婷","Kitchen Lab · 創業者"],
  ["高","高橋 美咲","青葉ベンチャーズ · VC"],
  ["佐","佐藤 健","ミナトリンク · CTO"],
  ["伊","伊藤 直子","ハルモニア · 事業開発"],
  ["李","李 明","杭州雲帆 · 代表"],
  ["張","張 亮","深圳智造 · 海外事業"],
  ["松","松井 遥","ソラノテ · 代表"],
  ["山","山本 彩","東都キャピタル · アソシエイト"],
  ["鈴","鈴木 大輔","北辰製作所 · DX 推進"],
  ["劉","劉 洋","早稲田大学 · 研究員"],
  ["田","田中 翔太","田中会計事務所 · 公認会計士"],
  ["周","周 静","上海言川 · マーケティング"],
  ["渡","渡辺 恵","みなと銀行 · 法人営業"],
  ["孫","孫 偉","越境ラボ · 創業者"],
  ["中","中村 拓也","Rakumo · PM"],
  ["趙","趙 敏","北京清研 · 技術移転"],
  ["小","小林 由美","小林国際法律事務所 · 弁護士"],
  ["吳","吳 磊","蘇州精密 · 日本法人代表"],
  ["加","加藤 亮","グロースX · 営業責任者"],
  ["黄","黄 琳","TeaLab Tokyo · 創業者"],
  ["吉","吉田 明","JETRO 東京 · 相談員"],
  ["楊","楊 帆","星海資本 · アナリスト"],
  ["井","井上 さやか","日経クロス · 記者"],
  ["林","林 美穂","Kizuna HR · 代表"],
  ["馬","馬 超","Orient Pay · BD"],
  ["清","清水 健","しみず製菓 · 2代目"],
  ["許","許 晴","慶應義塾大学 · MBA"],
  ["木","木村 洋平","Nexa Robotics · CEO"],
  ["郭","郭 峰","広州跨境 · 物流"],
  ["斎","斎藤 亮","斎藤商事 · 輸入"],
  ["何","何 欣","Bloom Beauty · 創業者"],
  ["岡","岡田 真理子","ベンチャー支援機構 · メンター"],
  ["羅","羅 剛","成都遊戯 · 日本代表"],
  ["大","大野 翼","Sakura Tech · CFO"],
  ["沈","沈 浩","杭州電商 · 日本担当"],
  ["前","前田 悠","Mirai Foods · 海外事業"],
  ["謝","謝 雨","東京大学 · 博士課程"],
  ["野","野口 誠","Kaeru Logistics · 代表"],
  ["邱","邱 文","台北設計 · 日本支社"],
  ["高","高田 涼","City Startup Hub · 運営"],
  ["葉","葉 子涵","東京工業大学 · 研究員"],
  ["森","森 亮介","森法律事務所 · 弁護士"],
  ["蔡","蔡 琪","Lumi Cosme · 創業者"],
  ["西","西村 愛","三和商事 · 新規事業"],
  ["唐","唐 杰","広州智能 · 日本代表"],
  ["原","原田 光","Yamato VC · アソシエイト"],
  ["韓","韓 雪","Xiyu Travel · BD"],
] as const;

const reasons = [
  "投資家 2 · 越境 EC の創業者 2 · 共通テーマ「日本での資金調達」",
  "製造業 3 · 「日本の販路」を探す人と提供できる人が同席",
  "飲食・消費財の創業者 3 · 士業 1（会社設立の相談先）",
  "前回同席なし · SaaS / IT 3 · 共通テーマ「採用」",
  "学生・研究者 2 と 起業経験者 3 · 共通テーマ「最初の顧客」",
  "輸入・物流 3 · 「中国からの調達」を探す人 2",
] as const;

const arrivals = [
  ["宋","宋 佳","Mirai Labs · 研究員","17:52","テーブル 6",1],
  ["平","平野 蓮","Kotoba AI · 創業者","18:05","テーブル 2",1],
  ["石","石川 大地","Tsunagu Capital · パートナー","18:41","テーブル 3",0,"空き 2 · 話の合う人 2"],
  ["范","范 磊","寧波貿易 · 日本担当","18:50","テーブル 5",0,"空き 2 · 話の合う人 3"],
  ["金","金子 葵","Hikari Bio · 研究開発","18:56","テーブル 1",0,"空き 3 · 話の合う人 1"],
] as const;

function person(id: string, initial: string, name: string, detail: string, placedByHost = false): HostMatchingMember {
  const [org, role] = detail.split(" · ");
  return { participantId: id, name, initial, org: org ?? null, role: role ?? null, standing: null, placedByHost };
}

export const newcomers: NewcomerSample[] = arrivals.map(([initial, name, detail, time, table, checked, why], index) => ({
  member: person(`nc-${index}`, initial, name, detail), time, table: table.slice(-1), checked: checked === 1, why: why ?? "",
}));

function makeTables(round: number) {
  return Array.from({ length: 6 }, (_, index): HostMatchingTable => ({
    round, table: String(index + 1), theme: null, why: reasons[index] ?? null, absent: 0,
    members: people.flatMap(([initial, name, detail], i) => (i % 6 + (round === 2 ? Math.floor(i / 6) : 0)) % 6 === index
      ? [person(`guest-${i}`, initial, name, detail)] : []),
  }));
}

const rounds = [{ index: 1, startsAt: "2025-12-06T10:20:00Z", endsAt: "2025-12-06T11:00:00Z" },
  { index: 2, startsAt: "2025-12-06T11:10:00Z", endsAt: "2025-12-06T11:50:00Z" }];

export function matchingFixture(board: number): { data: HostMatchingResponse; when: string; sample: MatchingSample } {
  const pub = board === 58;
  const { data, sample: overview } = consoleFixture(pub ? 58 : 47);
  const round = pub ? 2 : 1;
  const empty = board === 53 || board === 54;
  const tables = makeTables(round);
  if (pub) {
    const guest = tables[0]!.members[0]!;
    tables[0]!.members = tables[0]!.members.filter((p) => p.participantId !== guest.participantId);
    tables[1]!.members = [...tables[1]!.members, newcomers[1]!.member];
    tables[3]!.members = [...tables[3]!.members, { ...guest, placedByHost: true }];
    tables[5]!.members = [...tables[5]!.members, newcomers[0]!.member];
  }
  const sample: MatchingSample = {
    ...(board === 53 ? {
      table: { ...tables[0]!, members: people.slice(0, 4).map(([initial, name, detail], i) => person(`example-${i}`, initial, name, detail)) },
      conditionHints: ["定員 60名 · 1テーブル 10席まで", "第4回の同席者が対象", "投資家 7名 · オンにすると各テーブルに 1名ずつ"],
    } : {}),
    ...(board === 56 ? { previewMove: { member: tables[0]!.members[0]!, from: "1" } } : {}),
    ...(pub ? { newcomers, publishAt: "17:30", toast: "王 浩然をテーブル 4 に移しました",
      ...(overview.absent ? { absent: overview.absent } : {}) } : {}),
  };
  return { when: overview.when, sample, data: {
    event: data.event, state: board === 53 ? "none" : board === 54 ? "generating" : pub ? "published" : "draft",
    applied: data.applied, profileComplete: 41, minimumApplied: 6, generationsUsed: empty ? 0 : 1, generationsLimit: 3,
    conditions: { tableSize: 8, roundCount: 2, separateCompanies: true, avoidPreviousTablemates: true, investorPerTable: false },
    round, rounds, tables: empty ? [] : tables, unplaced: pub ? newcomers.filter((p) => !p.checked).map((p) => p.member) : [],
    participantCount: empty ? 0 : 48, tableCount: 6, tableSizeMin: pub ? 7 : 8, tableSizeMax: pub ? 9 : 8,
    unsatisfiedTables: 0, generationId: empty ? null : "showcase-matching", overridesVersion: 0, sample: true,
  } };
}

export const matchingMoveSample = {
  selected: "4",
  options: [
    ["1", "王 浩然・張 亮・周 静 ほか", "8名"],
    ["2", "陳 婷・渡辺 恵・小林 由美 ほか", "8 → 9名"],
    ["3", "高橋 美咲・松井 遥・孫 偉 ほか · 投資家 1", "8 → 9名"],
    ["4", "佐藤 健・山本 彩・中村 拓也 ほか · 投資家 0", "8 → 9名"],
    ["5", "伊藤 直子・鈴木 大輔・趙 敏 ほか", "8 → 9名"],
    ["6", "李 明・劉 洋・黄 琳 ほか", "8 → 9名"],
  ].map(([table, people, count]) => ({ table: table!, people: people!, count: count! })),
};

export const seatOptions = [
  ["3", "空き 2 · 話の合う人 2"], ["1", "空き 3 · 話の合う人 1"], ["5", "空き 2 · 話の合う人 1"],
  ["2", "空き 1"], ["4", "空き 1"], ["6", "空き 1"],
] as const;
