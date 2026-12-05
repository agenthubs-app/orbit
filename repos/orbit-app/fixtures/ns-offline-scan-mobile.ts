import type { NsNetworkRow } from "../src/ns/pages/network/NsNetworkView";

export const offlineScanFixture = {
  cards: [
    { id: "3", sequence: 3, time: "19:52", back: false },
    { id: "2", sequence: 2, time: "19:51", back: false },
    { id: "1", sequence: 1, time: "19:48", back: true },
  ],
  recognized: [
    { id: "hayashi", initial: "林", name: "林 俊介", org: "林電機工業 · 代表取締役", when: "今日", how: "名刺" },
    { id: "morita", initial: "森", name: "森田 恵", org: "森田精機 · 購買部 課長", when: "今日", how: "名刺" },
  ] satisfies NsNetworkRow[],
};
