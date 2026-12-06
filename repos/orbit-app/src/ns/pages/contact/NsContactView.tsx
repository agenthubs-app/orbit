// 人物ページ（NS 新风格 · 二级整页）。设计稿：new-style/ja-web-mobile_2026-11-30/contact-mobile.html
// 画板 1 やりとりあり / 2 プランなし / 3 名刺だけ / 4 プランの確認待ち / 5 その他の操作 底部面板 / 6 コピー直後 Toast / 7 読み込み中。
// 顺序（设计稿）：‹ 人脈 · ⋯ → 头卡（名字 · 会社 · 役職 · 三格数）→ 四个动作块（連絡する / メール / 電話 / 記録）→ 次の一手 提醒卡（或 プランの確認待ち）
// → 时间线（没有 = 一句）→ 资料卡（键值）→ 连絡先卡。只负责画；数据由 NsContactScreen 从原来的详情数据接进来（ns-contact-model.ts）。
// App 差异：顶栏固定（NsStackScreen）；Toast 离屏幕底 90（画板 .tst.mw-tst 离画框底 90，二级页没有标签栏）。
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsActionTiles, NsContactSkeleton, NsFitCard, NsHeadCard, NsKvCard, NsMethodsCard, NsNudgeCard, NsNums, NsTimelineCard, type NsNumCell } from "../../contact-components";
import { NsCard } from "../../components";
import { NsInlineEmpty } from "../../home-components";
import { NsStackScreen } from "../../NsStackScreen";
import { NsText } from "../../NsText";
import { NsToast } from "../../task-components";
import { createNsStyles } from "../../theme";
import { NS_METHOD_ICON, type NsContactData, type NsMethodKind } from "./ns-contact-model";

/** 画板 6：Toast 底边离画框底 90。 */
export const NS_CONTACT_TOAST_BOTTOM = 90;

export interface NsContactViewProps {
  /** null = 读取中（画板 7 骨架）。 */
  data: NsContactData | null;
  /** 读不到时的一句（不画骨架）。 */
  message?: string | null | undefined;
  onBack: () => void;
  menuOpen: boolean;
  onMore: () => void;
  onReach: () => void;
  onMail: () => void;
  onCall: () => void;
  onLog: () => void;
  onSchedule: () => void;
  onDraft: () => void;
  onFit: (decision: "accept" | "dismiss") => void;
  fitBusy?: boolean;
  onMethod: (kind: NsMethodKind, value: string) => void;
  onCopy: (kind: NsMethodKind, value: string) => void;
  /** 動作块下面、提醒卡上面的额外块（会面提议通知 / 关系初期化，旧组件原样挂上）。 */
  extra?: ReactNode;
  /** 门禁画板 6：只画时间线 + 资料 + 连絡先（设计稿 copied() 的页面片段）。 */
  only?: "lower";
  toast?: string | null | undefined;
  sheet?: ReactNode;
  initialOffset?: number;
}

export function NsContactView(p: NsContactViewProps) {
  const { s } = useStyles();
  const { t } = useOrbitLocale();
  const d = p.data;
  const tiles = (on: boolean) => (
    <NsActionTiles items={[
      { key: "reach", icon: "send", label: t("network.person.reach"), onPress: p.onReach, off: !on, testID: "ns-contact-reach" },
      { key: "mail", icon: "mail", label: t("network.person.mail"), onPress: p.onMail, off: !on || !d?.email, testID: "ns-contact-mail" },
      { key: "call", icon: "phone", label: t("network.person.call"), onPress: p.onCall, off: !on || !d?.phone, testID: "ns-contact-call" },
      { key: "log", icon: "plus", label: t("network.person.log"), onPress: p.onLog, off: !on, testID: "ns-contact-log" },
    ]} />
  );
  const nav = { backLabel: t("network.person.back"), onBack: p.onBack, actions: p.message ? [] : [{ key: "more", icon: "more" as const, label: t("network.person.more"), onPress: p.onMore, on: p.menuOpen, testID: "ns-contact-more" }] };
  const cells: NsNumCell[] = d ? [
    { key: "talk", label: t("network.person.numTalk"), value: d.interactions, unit: t("network.person.numTalkUnit") },
    ...(d.mutual !== null ? [{ key: "mutual", label: t("network.person.numMutual"), value: d.mutual, unit: t("network.person.numMutualUnit") }] : []),
    ...(d.strength ? [{ key: "strength", label: t("network.person.numStrength"), pips: d.strength }] : []),
  ] : [];
  return (
    <>
      <NsStackScreen testID="ns-contact" nav={nav} {...(p.initialOffset ? { initialOffset: p.initialOffset } : {})}>
        {p.message ? (
          <View style={s.message}><NsText accessibilityRole="alert" maxFontSizeMultiplier={1} style={s.messageText}>{p.message}</NsText></View>
        ) : !d ? (
          <NsContactSkeleton tiles={tiles(false)} />
        ) : (
          <>
            {p.only === "lower" ? null : (
              <>
                <NsHeadCard testID="ns-contact-head" name={d.name} org={d.org}><NsNums cells={cells} /></NsHeadCard>
                {tiles(true)}
                {p.extra}
                {d.fit ? (
                  <NsFitCard testID="ns-contact-fit" question={d.fit.question} basis={d.fit.basis} noLabel={t("network.detail.fitNo")} yesLabel={t("network.detail.fitYes")}
                    onNo={() => p.onFit("dismiss")} onYes={() => p.onFit("accept")} busy={p.fitBusy ?? false} />
                ) : d.nudge ? (
                  <NsNudgeCard testID="ns-contact-nudge" cal={d.nudge.cal} icon={d.nudge.icon} title={d.nudge.title} sub={d.nudge.sub} headline={d.nudge.headline} text={d.nudge.text} tags={d.nudge.tags}
                    buttons={[
                      { key: "schedule", label: t("network.person.schedule"), icon: "calendar", onPress: p.onSchedule },
                      { key: "draft", label: t("network.person.draft"), icon: "pen", primary: true, onPress: p.onDraft },
                    ]} />
                ) : null}
              </>
            )}
            {d.timeline.length
              ? <NsTimelineCard testID="ns-contact-timeline" entries={d.timeline} />
              : <NsCard testID="ns-contact-timeline-empty" style={s.plain}><NsInlineEmpty text={t("network.detail.noInteractions")} /></NsCard>}
            <NsKvCard testID="ns-contact-profile" rows={d.profile} noneLabel={t("network.person.none")} />
            {d.met?.length ? <NsKvCard testID="ns-contact-met" rows={d.met} noneLabel={t("network.person.none")} /> : null}
            {d.methods.length ? (
              <NsMethodsCard testID="ns-contact-methods" copyLabel={t("network.person.copy")}
                rows={d.methods.map((m) => ({ key: m.kind, icon: NS_METHOD_ICON[m.kind], value: m.value, onPress: () => p.onMethod(m.kind, m.value), onCopy: () => p.onCopy(m.kind, m.value) }))} />
            ) : null}
          </>
        )}
      </NsStackScreen>
      {p.toast ? <NsToast testID="ns-contact-toast" text={p.toast} bottom={NS_CONTACT_TOAST_BOTTOM} /> : null}
      {p.sheet}
    </>
  );
}

const useStyles = createNsStyles((c) => StyleSheet.create({
  plain: { paddingVertical: 12, paddingHorizontal: 14 },
  message: { marginVertical: 14, paddingHorizontal: 4 },
  messageText: { color: c.ink2, fontSize: 14, lineHeight: 20 },
}));
