// 首页逐卡读取：null 表示该资源还没回答；空数组 / 空状态表示已经回答。
import type { NsHomeKpi, NsHomeKpiKey, NsHomeVM } from "./home-vm";

export type NsHomeFrameVM = Omit<NsHomeVM, "me" | "events" | "mobileEvents" | "kpis" | "nudges"> & {
  me: NsHomeVM["me"] | null;
  events: NsHomeVM["events"] | null;
  mobileEvents: NsHomeVM["events"] | null;
  kpis: { key: NsHomeKpiKey; data: NsHomeKpi | null }[];
  nudges: NsHomeVM["nudges"] | null;
  todoPending: boolean;
};

export function emptyNsHomeFrame(now = new Date()): NsHomeFrameVM {
  return { greeting: now.getHours() < 11 ? "morning" : now.getHours() < 18 ? "day" : "evening", surname: "", fullName: "", date: "",
    kpis: [{ key: "network", data: null }, { key: "events", data: null }], me: null, events: null, mobileEvents: null, todo: null, todoPending: true, mobileTodo: [],
    hasContacts: false, nudges: null, guide: null, venue: null };
}

/** 只为真实布局提供空的数据槽；这些空值在 presenter 中只画 bone，绝不冒充已读到的业务数据。 */
export function nsHomeFrame(input: NsHomeVM | NsHomeFrameVM) {
  const pending = {
    me: input.me === null, events: input.events === null, todo: "todoPending" in input && input.todoPending,
    nudges: input.nudges === null, kpis: input.kpis.map(k => "data" in k && k.data === null),
  };
  const kpis = input.kpis.map((slot): NsHomeKpi => ("data" in slot ? slot.data : slot) ?? ({ key: slot.key, value: 0, spark: [], bars: [], pill: { kind: "flat", text: "" }, note: "", mobileSub: { kind: "text", text: "" } }));
  const events: NsHomeVM["events"] = input.events ?? { mode: "upcoming", total: 0, href: "/app/events", items: [] };
  const vm: NsHomeVM = { ...input, kpis, events, mobileEvents: input.mobileEvents ?? events, nudges: input.nudges ?? [],
    me: input.me ?? { initial: "", name: "", orgLine: "", company: "", role: "", offering: null, seeking: null, contacts: [], score: 0, missing: [], editHref: "/app/profile?edit=card", missingHref: "/app/profile?edit=card" } };
  return { vm, pending };
}
