import { useGlobalSearchParams, useIsFocused, useRouter, type Href } from "expo-router";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useOrbitApiBaseUrl } from "../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../api/AuthSessionProvider";
import { serverReachability } from "../../api/server-reachability";
import { AppScreenEmbeddingProvider } from "../../components/AppScreenEmbedding";
import { TabPageBar } from "../../components/TabPageBar";
import { ShellBackground } from "../../components/ShellBackground";
import { shellHeaderDate } from "../../components/shell-date";
import { SHELL_GUTTER, ShellTopBar, useShellTopGap } from "../../components/ShellTopBar";
import { IconButton } from "../../components/ui/IconButton";
import { SwipeSegments } from "../../components/ui/Segmented";
import { createThemedStyles } from "../../design/theme";
import { useOrbitLocale } from "../../i18n/OrbitLocaleContext";
import { useStandardCopy } from "../../i18n/standard-copy";
import { useOrbitTimeZone } from "../../time/OrbitTimeZoneProvider";
import { CalendarScreen } from "../calendar/CalendarScreen";
import { MemoListScreen } from "../memo/MemoListScreen";
import { PlanSegment } from "../plan/PlanSegment";
import { PlanGoalInputShown } from "../plan/plan-goal-input-shown";

// Task 旧容器（R05 RD-20）。2026-11-30 起 Task 一级页 = NS 新风格 To-do（src/ns/pages/task，app/task.tsx 分流）；
// カレンダー / プラン / メモ 的新稿属 task-detail 二级页（NSA-2），做成之前这三段仍由本容器显示（/task?seg=calendar|plan|memo，
// NS 页的三个入口块打开这里；ホーム 引导横条的 /task?seg=plan 也是）。To-do 段、TaskQuickAdd、示例模式提示已删（示例模式取消）。
type LegacySegment = "calendar" | "plan" | "memo";
const LEGACY_SEGMENTS: readonly LegacySegment[] = ["calendar", "plan", "memo"];
const asLegacy = (value: unknown): LegacySegment => {
  const v = Array.isArray(value) ? value[0] : value;
  return LEGACY_SEGMENTS.includes(v as LegacySegment) ? v as LegacySegment : "calendar";
};

const SLOTS: Readonly<Record<LegacySegment, () => ReactNode>> = {
  calendar: () => <CalendarScreen />,
  plan: () => <PlanSegment />,
  memo: () => <MemoSlot />,
};

export function TaskScreen() {
  const { styles } = useStyles();
  const router = useRouter();
  const locale = useOrbitLocale();
  const copy = useStandardCopy();
  const { timeZone } = useOrbitTimeZone();
  const params = useGlobalSearchParams<{ seg?: string | string[] }>();
  const linked = Array.isArray(params.seg) ? params.seg[0] : params.seg;
  const [segment, setSegment] = useState<LegacySegment>(() => asLegacy(linked));
  const observedLink = useRef(linked);
  // 本页 setParams 写出、还没回来的值：回来时只消耗、不跟随（否则连点两下会被第一下拉回去，R05 review M2）。
  // 其他值是新链接（通知、旧地址），切到那一段。
  const ownWrites = useRef<string[]>([]);
  if (linked !== observedLink.current) {
    observedLink.current = linked;
    const own = linked === undefined ? -1 : ownWrites.current.indexOf(linked);
    if (own >= 0) ownWrites.current.splice(0, own + 1);
    else {
      ownWrites.current = [];
      const next = asLegacy(linked);
      if (next !== segment) setSegment(next);
    }
  }
  const [visited, setVisited] = useState<ReadonlySet<LegacySegment>>(() => new Set([segment]));
  if (!visited.has(segment)) setVisited(new Set([...visited, segment]));
  const choose = (next: LegacySegment) => { setSegment(next); ownWrites.current.push(next); router.setParams({ seg: next }); };
  const segments = useMemo(() => LEGACY_SEGMENTS.map((key) => ({ key, label: copy.taskSegments[key === "memo" ? "notes" : key] })), [copy]);
  const addLabel = segment === "calendar" ? locale.t("shell.task.addCalendar") : segment === "memo" ? locale.t("shell.task.addMemo") : locale.t("plan.goals.add");
  // A new note needs the server on the Web (the notes page disables its own 「＋」 the same way, review m3).
  const unreachable = useServerUnreachable();
  const addDisabled = segment === "memo" && Platform.OS === "web" && unreachable;
  const add = () => {
    if (segment === "calendar") router.push("/schedule/personal/new" as Href);
    else if (segment === "memo") router.push("/notes/new" as Href);
    else router.setParams({ new: "1", seg: "plan" });
  };
  const today = shellHeaderDate(new Date(), locale.language, timeZone, locale.t);
  // 目標入力时副标题是一句说明（b10 ①、b12 A-R23-02a～c）；PlanSegment 通过 PlanGoalInputShown 报上来。
  const [planGoalInput, setPlanGoalInput] = useState(false);
  const goalInput = segment === "plan" && planGoalInput;
  const topGap = useShellTopGap();

  return (
    <SafeAreaView edges={["top"]} style={[styles.page, { paddingTop: topGap }]}>
      <ShellBackground />
      <View style={styles.header}>
        <ShellTopBar title={copy.nav.task} subtitle={goalInput ? locale.t("plan.goal.headerHint") : today}
          left={<IconButton icon="search" accessibilityLabel={locale.t("search.open")} onPress={() => router.push("/search" as Href)} />}
          right={<IconButton icon="plus" accessibilityLabel={addLabel} onPress={add} disabled={addDisabled} />} />
      </View>
      <SwipeSegments
        segments={segments}
        value={segment}
        onChange={choose}
        accessibilityLabel={copy.nav.task}
        renderPage={(key) => visited.has(key)
          ? <AppScreenEmbeddingProvider segment={key}><PlanGoalInputShown.Provider value={setPlanGoalInput}>{SLOTS[key]()}</PlanGoalInputShown.Provider></AppScreenEmbeddingProvider>
          : null}
      />
      <TabPageBar tab="task" />
    </SafeAreaView>
  );
}

function useServerUnreachable(): boolean {
  const { baseUrl } = useOrbitApiBaseUrl();
  const [state, setState] = useState(() => serverReachability.state(baseUrl));
  useEffect(() => {
    setState(serverReachability.state(baseUrl));
    return serverReachability.subscribe((url, next) => { if (url === baseUrl) setState(next); });
  }, [baseUrl]);
  return state === "unreachable";
}

function MemoSlot() {
  const focused = useIsFocused();
  const auth = useOrbitAuthSession();
  const server = useOrbitApiBaseUrl();
  const actorId = auth.actorId ?? "";
  const enabled = focused && auth.ready && auth.signedIn && server.ready && Boolean(actorId);
  const sequence = useRef(0);
  const scope = useMemo(() => ({ key: String(++sequence.current), enabled }), [enabled, actorId, auth.cookieHeader, server.baseUrl]);
  return enabled ? <MemoListScreen key={scope.key} actorId={actorId} scopeKey={scope.key} /> : null;
}

const useStyles = createThemedStyles((colors) => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: SHELL_GUTTER },
}));
