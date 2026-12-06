// 12-06 · 会った人を人脈に追加（events-detail 手机稿 #51 推荐 / #54 同じテーブル / #55 完成 / #23 入口卡 / #52 参加者から選ぶ 整页 / #53 絞り込み 面板）。
// 行为对齐 Web after-add.tsx：卡里推荐默认勾（已在人脈 = 灰勾 + 人脈にいます）；整页名单服务端分页 20 / 批、滑到底接着读；
// 筛选不清空勾选；写入逐个调 POST /api/contact-drafts/event-attendees/import（由 Screen 注入）；部分失败 = 一句 + もう一度。
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsAvatar, NsSkeletonRow, NsTag } from "../../components";
import { NsButton, NsSheet } from "../../controls";
import { NsText } from "../../NsText";
import { NsAddEllipsisText } from "../../network-add-components";
import { EvCard, EvTitle, useEventDetailStyles } from "../../event-detail-components";
import { VenueFrame, VenueSearch, VenueSmallButton, VenueStatus, VenueText } from "../../events-venue-components";
import { afterCopy } from "./after-copy";
import {
  addFilterIsLocal,
  addRosterQuery,
  defaultSelection,
  localAddFilter,
  mergeDone,
  mobileTags,
  type NsAddChip,
  type NsAddDone,
  type NsAddPerson,
  type NsAfterAdd,
} from "./after-add-model";

type Cp = (k: Parameters<typeof afterCopy>[1], v?: Record<string, string | number>) => string;
function useCp(): Cp {
  const { language } = useOrbitLocale();
  return (k, v) => afterCopy(language, k, v);
}
export interface NsAddPage {
  people: NsAddPerson[];
  total: number;
  nextCursor: string | null;
}
/** Screen 注入的读写（示例数据时不传）。 */
export interface NsAddIo {
  add: (people: NsAddPerson[]) => Promise<{ ok: NsAddPerson[]; failed: NsAddPerson[] }>;
  page: (query: string) => Promise<NsAddPage | null>;
  log: (p: NsAddPerson) => void;
  reach: (p: NsAddPerson) => void;
  network: () => void;
}
export interface NsAddState {
  add: NsAfterAdd;
  sel: Map<string, NsAddPerson>;
  toggle: (p: NsAddPerson) => void;
  busy: boolean;
  done: NsAddDone | null;
  submit: () => void;
  retry: () => void;
  pick: boolean;
  openPick: () => void;
  closePick: () => void;
  error: boolean;
  io: NsAddIo | null;
}
/** 勾选（卡 / 整页 / 筛选都保留）、写入、完成。 */
export function useNsAddState(add: NsAfterAdd | null, io: NsAddIo | null): NsAddState | null {
  const [sel, setSel] = useState<Map<string, NsAddPerson>>(() => (add ? defaultSelection(add) : new Map()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [done, setDone] = useState<NsAddDone | null>(add?.fixture?.done ? { ...add.fixture.done, failed: [] } : null);
  const [pick, setPick] = useState(Boolean(add?.fixture?.open));
  const seeded = useRef(Boolean(add));
  useEffect(() => {
    if (!add || seeded.current) return;
    seeded.current = true;
    setSel(defaultSelection(add));
  }, [add]);
  const toggle = useCallback((p: NsAddPerson) => {
    if (p.known) return;
    setSel((cur) => {
      const next = new Map(cur);
      if (next.has(p.id)) next.delete(p.id);
      else next.set(p.id, p);
      return next;
    });
  }, []);
  const running = useRef(false);
  const run = useCallback(
    async (people: NsAddPerson[]) => {
      if (!add || !people.length || running.current) return;
      running.current = true;
      setBusy(true);
      setError(false);
      const res = io ? await io.add(people).catch(() => ({ ok: [] as NsAddPerson[], failed: people })) : { ok: people, failed: [] };
      running.current = false;
      setBusy(false);
      if (!res.ok.length) {
        setError(true);
        return;
      }
      setPick(false);
      setSel(new Map(res.failed.map((p) => [p.id, p])));
      setDone((cur) => {
        const all = mergeDone(add.list, cur?.people ?? [], res.ok.map((p) => ({ ...p, known: true })));
        return { n: all.length, people: all, failed: res.failed };
      });
    },
    [add, io],
  );
  if (!add) return null;
  return {
    add,
    sel,
    toggle,
    busy,
    done,
    error,
    io,
    submit: () => void run([...sel.values()]),
    retry: () => void run(done?.failed ?? []),
    pick,
    openPick: () => setPick(true),
    closePick: () => setPick(false),
  };
}

// ——— 小件 ———
function Check({ on, known, onPress, label }: { on: boolean; known: boolean; onPress: () => void; label: string }) {
  const { c, dark } = useEventDetailStyles();
  return (
    <UiPressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      aria-checked={on}
      accessibilityState={{ checked: on, disabled: known }}
      disabled={known}
      onPress={onPress}
      hitSlop={{ top: 8, bottom: 20, left: 3, right: 3 }}
      style={{
        width: 18,
        height: 18,
        borderRadius: 9,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: on ? c.acc : known ? c.well : "transparent",
        ...(!on && !known ? { boxShadow: `inset 0 0 0 1.5px ${c.ink4}` } : {}),
      }}
    >
      {on ? (
        <View style={{ transform: [{ translateX: 1 / 3 }, { translateY: 1 / 3 }] }}>
          <Icon name="check" size={11 as IconSize} color={dark ? "#000000" : "#FFFFFF"} strokeWidth={3} />
        </View>
      ) : null}
    </UiPressable>
  );
}
/** 名字（600）+ 同行会社（12 / 15，ink2）；已在人脈 = 名字也灰。 */
function Heading({ name, sub, muted }: { name: string; sub: string; muted?: boolean }) {
  const { s, c } = useEventDetailStyles();
  return (
    <View style={{ height: sub ? 21 : 20, overflow: "hidden" }}>
      <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.personName, muted && { color: c.ink2 }]}>
        {sub ? `${name} ` : name}
        {sub ? (
          <NsText maxFontSizeMultiplier={1} style={s.personSub}>
            {sub}
          </NsText>
        ) : null}
      </NsText>
    </View>
  );
}
/** 会場の記録 多选行（#58）共用同一个勾与名字行。 */
export { Check as NsAddCheck, Heading as NsAddHeading };
/** 一人两行（.mw-row.pk.al）：rec = 名字 会社 / 推荐理由；all = 名字 会社 / 事实标签（最多 2）+ 業界。 */
export function NsAddRow({ p, on, onToggle, kind }: { p: NsAddPerson; on: boolean; onToggle: () => void; kind: "rec" | "all" }) {
  const { s } = useEventDetailStyles();
  const cp = useCp();
  const tagLabel = { rec: cp("tagRec"), wanted: cp("tagWanted"), same: cp("tagSame") } as const;
  return (
    <UiPressable
      accessibilityRole="checkbox"
      accessibilityLabel={p.name}
      accessibilityState={{ checked: on, disabled: p.known }}
      disabled={p.known}
      onPress={onToggle}
      style={{ height: 61, paddingVertical: 9, flexDirection: "row", alignItems: "flex-start", gap: 10 }}
    >
      <Check on={on} known={p.known} onPress={onToggle} label={p.name} />
      <NsAvatar text={p.a} seed={p.seed} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Heading name={p.name} sub={p.subM} muted={p.known} />
        {kind === "rec" ? (
          p.why ? <NsAddEllipsisText style={s.small20}>{p.why}</NsAddEllipsisText> : null
        ) : (
          <View style={{ height: 20, flexDirection: "row", alignItems: "center", gap: 6 }}>
            {mobileTags(p).map((k) => (
              <NsTag key={k} label={tagLabel[k]} tone={k === "wanted" ? "goal" : "plain"} />
            ))}
            {p.industry ? (
              <View style={{ flexShrink: 1, minWidth: 0 }}>
                <NsAddEllipsisText style={s.small20}>{p.industry}</NsAddEllipsisText>
              </View>
            ) : null}
          </View>
        )}
      </View>
      {p.known ? <VenueStatus label={cp("inNetwork")} /> : null}
    </UiPressable>
  );
}
function Avatars({ people, n }: { people: readonly NsAddPerson[]; n: number }) {
  const { c } = useEventDetailStyles();
  return (
    <View style={{ flexDirection: "row" }}>
      {people.slice(0, n).map((p, i) => (
        <View key={p.id} style={{ width: 24, height: 24, marginLeft: i ? -6 : 0 }}>
          <View style={{ width: 24, height: 24, transform: [{ scale: 0.75 }], transformOrigin: "top left" }}>
            <NsAvatar text={p.a} seed={p.seed} outline={c.card} />
          </View>
        </View>
      ))}
    </View>
  );
}
function PrimaryXs({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const { c } = useEventDetailStyles();
  return (
    <UiPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={{ top: 10, bottom: 10, left: 2, right: 2 }}
      style={{ height: 24, paddingHorizontal: 8, borderRadius: 6, backgroundColor: c.acc, justifyContent: "center", opacity: disabled ? 0.5 : 1 }}
    >
      <VenueText small bold style={{ color: "#FFFFFF" }}>
        {label}
      </VenueText>
    </UiPressable>
  );
}
const names = (people: readonly NsAddPerson[], n: number, cp: Cp) => people.slice(0, n).map((p) => p.name).join(cp("nameSep"));
const namesMore = (people: readonly NsAddPerson[], n: number, cp: Cp, total = people.length) =>
  total > n ? cp("namesMore", { names: names(people, n, cp), n: total - n }) : names(people, n, cp);

// ——— 卡（#51 / #54 / #55）———
export function NsAddCard({ st }: { st: NsAddState }) {
  const { c, dark } = useEventDetailStyles();
  const cp = useCp();
  const { add } = st;
  const n = st.sel.size;
  if (st.done) {
    const d = st.done;
    return (
      <EvCard title={cp("addTitle")} testID="ns-after-add-done">
        <View style={{ paddingVertical: 4, gap: 8, alignItems: "center" }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.acc, alignItems: "center", justifyContent: "center" }}>
            <Icon name="check" size={20 as IconSize} color={dark ? "#000000" : "#FFFFFF"} strokeWidth={2.5} />
          </View>
          <NsText maxFontSizeMultiplier={1} style={{ color: c.ink, fontSize: 18, lineHeight: 20, fontWeight: "600" }}>
            {cp("doneN", { n: d.n })}
          </NsText>
          <View style={{ height: 24, flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Avatars people={d.people} n={5} />
            <VenueText small>{namesMore(d.people, 3, cp, d.n)}</VenueText>
          </View>
        </View>
        {d.failed.length ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
            <VenueText small>{cp("partial", { n: d.failed.length })}</VenueText>
            <VenueSmallButton label={cp("retry")} outline disabled={st.busy} onPress={st.retry} />
          </View>
        ) : null}
        <View style={{ paddingTop: 10, paddingBottom: 2 }}>
          <VenueText small bold style={{ lineHeight: 18, color: c.ink2 }}>
            {cp("keepUp")}
          </VenueText>
        </View>
        {d.people.slice(0, 3).map((p) => (
          <View key={p.id} style={{ height: 60, paddingVertical: 9, flexDirection: "row", alignItems: "center", gap: 10 }}>
            <NsAvatar text={p.a} seed={p.seed} />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <VenueText bold lines={1}>
                {p.name}
              </VenueText>
              <VenueText small lines={1}>
                {p.subM}
              </VenueText>
            </View>
            <View style={{ flexDirection: "row", gap: 6, transform: [{ translateY: 6 }] }}>
              <VenueSmallButton label={cp("logTouch")} tinted labelStyle={dark ? null : { color: "#4551B4" }} onPress={() => st.io?.log(p)} />
              <VenueSmallButton label={cp("reach")} tinted labelStyle={dark ? null : { color: "#4551B4" }} onPress={() => st.io?.reach(p)} />
            </View>
          </View>
        ))}
        <View style={{ marginTop: 12, flexDirection: "row", justifyContent: "flex-end" }}>
          <VenueSmallButton label={cp("seeNetwork")} outline onPress={() => st.io?.network()} />
        </View>
      </EvCard>
    );
  }
  const empty = !add.list.length;
  const count = add.list.length ? cp(add.source === "recs" ? "recsN" : "sameN", { n: add.list.length }) : "";
  return (
    <EvCard
      title={cp("addTitle")}
      testID="ns-after-add-card"
      right={
        count ? (
          <VenueText small style={{ color: c.ink, transform: [{ translateX: 1 / 3 }, { translateY: 2 / 3 }] }}>
            {count}
          </VenueText>
        ) : null
      }
    >
      <VenueText small style={{ lineHeight: 18 }}>
        {cp("addSub")}
      </VenueText>
      {empty ? (
        <View style={{ paddingTop: 8 }}>
          <VenueText small style={{ lineHeight: 18 }}>
            {cp("noSame")}
          </VenueText>
        </View>
      ) : (
        add.list.map((p) => <NsAddRow key={p.id} p={p} on={!p.known && st.sel.has(p.id)} onToggle={() => st.toggle(p)} kind={add.source === "recs" ? "rec" : "all"} />)
      )}
      {st.error ? (
        <View style={{ paddingTop: 8 }}>
          <VenueText small>{cp("error")}</VenueText>
        </View>
      ) : null}
      {/* iOS 把文字宽度向上取整到设备像素，右对齐的一行会整体左移 ≤1 设备像素：补回 1/3pt。 */}
      <View style={{ marginTop: 12, flexDirection: "row", justifyContent: "flex-end", gap: 8, transform: [{ translateX: 1 / 3 }] }}>
        <VenueSmallButton label={cp("fromAttendees")} outline onPress={st.openPick} />
        {empty ? null : <PrimaryXs label={cp("addN", { n })} disabled={!n || st.busy} onPress={st.submit} />}
      </View>
    </EvCard>
  );
}

// ——— ふりかえり（少量）入口卡（#23）：推荐都在人脈 = 不画 ———
export function NsAddEntry({ st }: { st: NsAddState }) {
  const { c } = useEventDetailStyles();
  const cp = useCp();
  const pend = st.add.pending;
  if (!pend.length || st.done) return null;
  return (
    <EvCard
      title={cp("entryK")}
      testID="ns-after-add-entry"
      right={
        <VenueText small style={{ color: c.ink, transform: [{ translateY: 2 / 3 }] }}>
          {cp("entryRecsM", { n: pend.length })}
        </VenueText>
      }
    >
      <View style={{ height: 42, paddingVertical: 9, flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ width: 60 }}>
          <Avatars people={pend} n={3} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <NsAddEllipsisText style={{ color: c.ink2, fontSize: 12, lineHeight: 20 }}>{names(pend, 3, cp)}</NsAddEllipsisText>
        </View>
        <VenueSmallButton label={cp("choose")} tinted onPress={st.openPick} />
      </View>
    </EvCard>
  );
}

// ——— 参加者から選ぶ（#52）+ 絞り込み（#53）———
interface PickList {
  rows: NsAddPerson[];
  loading: boolean;
  failed: boolean;
  more: boolean;
  next: () => void;
  reload: () => void;
}
/**
 * 絞り込み 面板的 .mw-chip（外观同 NsChip：32 高 · 左右 10 · 12 字 · 选中 = 浅主色底 + 主色细边 + 600 + ✓）。
 * iOS 把每段文字的宽度向上取整到设备像素，名称 + 件数两段叠加后一行里的后续选项会右移 1～4 个设备像素；
 * 这里量出两段文字的实际宽度，按 CSS（左右 10 + ✓14 + 间距 4 + 文字 + 间距 4 + 左距 2 + 件数）定宽。
 * 件数（.mw-chip em）基线比 15 行高居中低 2 个设备像素（3x 实测），下移 2/3。
 */
function AddChip({ label, count, selected, icon, onPress }: { label: string; count: number; selected: boolean; icon?: "check" | undefined; onPress: () => void }) {
  const { c, dark } = useEventDetailStyles();
  const [lw, setLw] = useState<{ key: string; w: number } | null>(null);
  const [cw, setCw] = useState<{ key: string; w: number } | null>(null);
  const key = `${label}|${selected ? 1 : 0}`;
  const width =
    lw?.key === key && cw?.key === String(count) ? 20 + (icon ? 18 : 0) + lw.w + 6 + cw.w : undefined;
  const one = (set: (v: { key: string; w: number }) => void, k: string) => (e: { nativeEvent: { lines: { width: number }[] } }) => {
    const [line, ...rest] = e.nativeEvent.lines;
    if (line && !rest.length) set({ key: k, w: line.width });
  };
  return (
    <UiPressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${label} ${count}`}
      onPress={onPress}
      style={[
        { height: 32, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, borderRadius: 8, backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255, 255, 255, 0.14)" : c.line2}` },
        selected && { backgroundColor: c.accSoft, boxShadow: `inset 0 0 0 1px ${c.acc}` },
        width !== undefined && { width },
      ]}
    >
      {icon ? <Icon name={icon} size={14 as IconSize} color={selected ? (dark ? c.acc : c.accInk) : c.ink2} /> : null}
      <NsText maxFontSizeMultiplier={1} onTextLayout={one(setLw, key)} style={[{ color: c.ink, fontSize: 12, lineHeight: 20 }, selected && { color: dark ? c.acc : c.accInk, fontWeight: "600" }]}>
        {label}
      </NsText>
      <NsText maxFontSizeMultiplier={1} onTextLayout={one(setCw, String(count))} style={{ color: c.ink2, fontSize: 12, lineHeight: 15, marginLeft: 2, transform: [{ translateY: 2 / 3 }] }}>
        {count}
      </NsText>
    </UiPressable>
  );
}
/** 絞り込み 面板的一组：.mw-grp（12/18 600 灰，下 2）+ .mw-choice（换行，间距 6）。 */
function AddGroup({ label, children }: { label: string; children: ReactNode }) {
  const { c } = useEventDetailStyles();
  return (
    <View>
      <NsText maxFontSizeMultiplier={1} style={{ fontSize: 12, lineHeight: 18, fontWeight: "600", color: c.ink2, marginBottom: 2 }}>
        {label}
      </NsText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{children}</View>
    </View>
  );
}
function usePickList(st: NsAddState, chips: ReadonlySet<NsAddChip>, inds: ReadonlySet<string>, q: string): PickList {
  const { add, io, sel } = st;
  const local = !io || addFilterIsLocal(chips);
  const key = `${[...chips].sort().join(",")}|${[...inds].sort().join(",")}|${q}`;
  const [acc, setAcc] = useState<{ key: string; rows: NsAddPerson[]; cursor: string | null; loading: boolean; failed: boolean }>({
    key: "",
    rows: [],
    cursor: "0",
    loading: false,
    failed: false,
  });
  const seq = useRef(0);
  const load = useCallback(
    (cursor: string, reset: boolean) => {
      if (!io || local) return;
      const mine = ++seq.current;
      setAcc((cur) => ({ ...(reset ? { key, rows: [], cursor } : cur), loading: true, failed: false }));
      void io.page(addRosterQuery(chips, q, Number(cursor), inds)).then((res) => {
        if (mine !== seq.current) return;
        setAcc((cur) =>
          res
            ? { key, rows: [...new Map([...(reset ? [] : cur.rows), ...res.people].map((p) => [p.id, p])).values()], cursor: res.nextCursor, loading: false, failed: false }
            : { ...cur, loading: false, failed: true },
        );
      });
    },
    [io, local, key], // eslint-disable-line react-hooks/exhaustive-deps
  );
  useEffect(() => {
    if (!local) {
      const timer = setTimeout(() => load("0", true), q ? 250 : 0);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [key, local]); // eslint-disable-line react-hooks/exhaustive-deps
  if (local) {
    const pool = add.fixture?.pool ?? [...new Map([...add.list, ...(chips.has("rec") ? [] : [...sel.values()])].map((p) => [p.id, p])).values()];
    const all = add.fixture ? pool : localAddFilter(chips.has("sel") ? [...new Map([...pool, ...sel.values()].map((p) => [p.id, p])).values()] : pool, chips, q, sel, inds);
    return { rows: all, loading: false, failed: false, more: false, next: () => undefined, reload: () => undefined };
  }
  const rows = acc.key === key ? acc.rows : [];
  return {
    rows,
    loading: acc.key !== key || acc.loading,
    failed: acc.key === key && acc.failed,
    more: acc.key === key && acc.cursor !== null && !acc.loading,
    next: () => {
      if (acc.key === key && acc.cursor && !acc.loading && !acc.failed) load(acc.cursor, false);
    },
    reload: () => load(acc.key === key && acc.rows.length ? (acc.cursor ?? "0") : "0", !(acc.key === key && acc.rows.length)),
  };
}
/** 「N人を表示」：暂存筛选下的人数（服务端 = limit 1 只取 total；本机条件 = 本机数）。 */
function useStagedCount(st: NsAddState, chips: ReadonlySet<NsAddChip>, inds: ReadonlySet<string>, q: string, active: boolean): number | null {
  const { add, io, sel } = st;
  const local = !io || addFilterIsLocal(chips);
  const query = addRosterQuery(chips, q, 0, inds, 1);
  const [remote, setRemote] = useState<{ query: string; n: number } | null>(null);
  useEffect(() => {
    if (!active || local || !io) return;
    let live = true;
    void io.page(query).then((res) => {
      if (live && res) setRemote({ query, n: res.total });
    });
    return () => {
      live = false;
    };
  }, [active, local, io, query]);
  if (add.fixture) return add.fixture.staged?.count ?? null;
  if (local) return localAddFilter([...new Map([...add.list, ...sel.values()].map((p) => [p.id, p])).values()], chips, q, sel, inds).length;
  return remote?.query === query ? remote.n : null;
}

export function NsAddPick({ st, eventTitle, initialOffset }: { st: NsAddState; eventTitle: string; initialOffset?: number }) {
  const { c, dark } = useEventDetailStyles();
  const cp = useCp();
  const insets = useSafeAreaInsets();
  const { add } = st;
  const fx = add.fixture;
  const [q, setQ] = useState("");
  const [chips, setChips] = useState<Set<NsAddChip>>(new Set());
  const [inds, setInds] = useState<Set<string>>(new Set());
  const [sheet, setSheet] = useState(false);
  // 示例数据（画板 #53）：页面挂上之后再开 絞り込み 面板——冷启动时路由还会从 / 换到本页，挂载即开的面板会被「换页即关」关掉。
  useEffect(() => {
    if (fx?.open !== "filters") return;
    const t = setTimeout(() => setSheet(true), 400);
    return () => clearTimeout(t);
  }, [fx?.open]);
  const [staged, setStaged] = useState<Set<NsAddChip>>(new Set(fx?.staged?.chips ?? []));
  const [stagedInds, setStagedInds] = useState<Set<string>>(new Set(fx?.staged?.industries ?? []));
  const list = usePickList(st, chips, inds, q);
  const stagedN = useStagedCount(st, sheet ? staged : chips, stagedInds, q, sheet);
  const n = st.sel.size;
  const nf = fx ? 0 : chips.size + inds.size;
  const chipList = useMemo(
    () =>
      (
        [
          ["rec", cp("tagRec"), add.counts.rec],
          ["same", cp("fSame"), add.counts.same],
          ["wanted", cp("tagWanted"), add.counts.wanted],
          ["sel", cp("fSel"), n],
        ] as [NsAddChip, string, number][]
      ).filter(([k, , cnt]) => k === "sel" || cnt > 0),
    [add.counts, n, cp],
  );
  const flip = <T,>(set: Set<T>, v: T) => {
    const next = new Set(set);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    return next;
  };
  const bar = (
    <View
      testID="ns-after-pick-bar"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        paddingHorizontal: 14,
        paddingTop: 10,
        paddingBottom: Math.max(26, insets.bottom + 8),
        gap: 8,
        backgroundColor: c.card,
        boxShadow: `0 -1px 0 0 ${c.line}`,
      }}
    >
      <View style={{ height: 18, flexDirection: "row", alignItems: "center", gap: 6 }}>
        <VenueText small style={{ lineHeight: 18 }}>
          {cp("fSel")}
        </VenueText>
        <VenueText small bold style={{ lineHeight: 18, color: c.ink }}>
          {String(n)}
        </VenueText>
        {cp("selUnit") ? (
          <VenueText small style={{ lineHeight: 18 }}>
            {cp("selUnit")}
          </VenueText>
        ) : null}
      </View>
      <NsButton primary label={cp("addN", { n })} disabled={!n || st.busy} onPress={st.submit} />
    </View>
  );
  return (
    <>
      <VenueFrame back={cp("title")} onBack={st.closePick} initialOffset={initialOffset ?? 0} onNearEnd={list.next} bar={bar}>
        <EvTitle title={cp("fromAttendees")} sub={cp("pickSub", { title: eventTitle, n: add.total })} />
        <View style={{ height: 40, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <VenueSearch compact controlSurface label={cp("search")} value={q} onChange={setQ} />
          </View>
          <UiPressable
            accessibilityRole="button"
            accessibilityLabel={cp("filters")}
            onPress={() => {
              setStaged(new Set(chips));
              setStagedInds(new Set(inds));
              setSheet(true);
            }}
            style={{ width: 40, height: 40, borderRadius: c.ctlRadius, alignItems: "center", justifyContent: "center", backgroundColor: c.ctlBg, boxShadow: c.liftSm }}
          >
            <Icon name="sliders" size={16 as IconSize} color={c.ink2} />
            {nf ? (
              <View style={{ position: "absolute", top: -4, right: -4, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 4, backgroundColor: c.acc, alignItems: "center", justifyContent: "center" }}>
                <VenueText small bold style={{ fontSize: 10, lineHeight: 16, color: dark ? "#000000" : "#FFFFFF" }}>
                  {String(nf)}
                </VenueText>
              </View>
            ) : null}
          </UiPressable>
        </View>
        <EvCard testID="ns-after-pick-list">
          {list.rows.map((p) => (
            <NsAddRow key={p.id} p={p} on={!p.known && st.sel.has(p.id)} onToggle={() => st.toggle(p)} kind="all" />
          ))}
          {!list.rows.length && !list.loading ? <VenueText small>{cp(add.total ? "noMatch" : "noOthers")}</VenueText> : null}
          {list.failed ? (
            <View style={{ paddingTop: 8, flexDirection: "row" }}>
              <VenueSmallButton label={cp("retry")} outline onPress={list.reload} />
            </View>
          ) : null}
          {fx || list.loading || list.more ? <NsSkeletonRow /> : null}
        </EvCard>
        {st.error ? <VenueText small>{cp("error")}</VenueText> : null}
      </VenueFrame>
      <NsSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title={cp("filters")}
        closeLabel={cp("close")}
        footer={
          <>
            <NsButton
              label={cp("clear")}
              onPress={() => {
                setStaged(new Set());
                setStagedInds(new Set());
              }}
            />
            <NsButton
              primary
              label={stagedN === null ? cp("show") : cp("showN", { n: stagedN })}
              onPress={() => {
                if (!fx) {
                  setChips(new Set(staged));
                  setInds(new Set(stagedInds));
                }
                setSheet(false);
              }}
            />
          </>
        }
      >
        {/* #53：.mw-sheet 里的 .mw-grp（首行无上内边距：12/18 600 灰 + 下 2）+ .mw-choice；面板脚上方比 NsSheet 默认多留 8。 */}
        <View style={{ gap: 12, paddingBottom: 8 }}>
          <AddGroup label={cp("show")}>
            {chipList.map(([k, label, cnt]) => (
              <AddChip key={k} label={label} count={cnt} selected={staged.has(k)} icon={staged.has(k) ? "check" : undefined} onPress={() => setStaged((cur) => flip(cur, k))} />
            ))}
          </AddGroup>
          {add.industries ? (
            <AddGroup label={cp("industry")}>
              {add.industries.map((it) => (
                <AddChip
                  key={it.label}
                  label={it.label}
                  count={it.n}
                  selected={stagedInds.has(it.label)}
                  icon={stagedInds.has(it.label) ? "check" : undefined}
                  onPress={() => setStagedInds((cur) => flip(cur, it.label))}
                />
              ))}
            </AddGroup>
          ) : null}
        </View>
      </NsSheet>
    </>
  );
}
