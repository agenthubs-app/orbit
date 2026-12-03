import { ActivityIndicator, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { OrbitLanguage } from "../../../api/contract/language";
import type { PlanGoalKind } from "../../../api/contract/plan-v2";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { NsTag } from "../../components";
import { NsButton } from "../../controls";
import { PageButton, PageCard, PageButtonRow, PageFrame, PageText, StatusCard } from "../../global-page-components";
import { StartIllustration, StartKindIcon, StartPlaceholder, StartPortrait } from "../../start-components";
import { createNsStyles } from "../../theme";
import { startCopy, START_KIND_ICON, type StartCopyKey } from "./start-copy";
import type { StartGuide, StartStep } from "./ns-start-model";

const KINDS = ["fundraising", "sales", "hiring", "partnership"] as const;

interface StartActions {
  home: () => void;
  scan: () => void;
  importContacts: () => void;
  select: (step: StartStep) => void;
  pick: (kind: PlanGoalKind) => void;
  make: () => void;
  retry?: () => void;
}

export function NsStartView({ language, guide, step, pending, kind, busy, error, banner, actions, y, fixture = false }: {
  language: OrbitLanguage; guide: StartGuide | null; step: StartGuide["view"]; pending?: boolean;
  kind: PlanGoalKind | null; busy?: boolean; error?: string; banner?: { label: string; button?: string; onSend?: () => void };
  actions: StartActions; y?: number; fixture?: boolean;
}) {
  const { s, c, dark } = useStyles();
  const { bottom } = useSafeAreaInsets();
  const t = (key: StartCopyKey) => startCopy(language, key);
  const count = t("progress").replace("{n}", String(guide?.completed ?? 0));
  const footer = !pending && guide && step !== "done" ? <View style={[s.bar, { paddingBottom: fixture ? 26 : Math.max(26, bottom) }]}>
    {error ? <PageText accessibilityRole="alert" tone="ink2" size={12}>{error}</PageText> : null}
    <PageButtonRow>
      {step === "contacts" ? <>
        <PageButton label={t("importContacts")} icon="layers" onPress={actions.importContacts} />
        <PageButton label={t("scan")} icon="scan" primary onPress={actions.scan} />
      </> : <>
        <PageButton label={t("later")} onPress={actions.home} />
        <PageButton label={t(busy ? "opening" : "makePlan")} icon="sparkle" primary disabled={busy || !kind || !guide.planGoal.text.trim() || guide.planDone} onPress={actions.make} />
      </>}
    </PageButtonRow>
  </View> : null;
  return <PageFrame testID="app-start-guide" y={y ?? 0} footer={footer} bottom={footer ? 150 : 112}>
    {banner ? <PageCard style={s.banner}>
      <View style={s.bannerIcon}><Icon name="mail" size={14 as IconSize} color={dark ? c.acc : c.accInk} /></View>
      <PageText style={s.grow}>{banner.label}</PageText>
      {banner.button ? <PageButton height={24} lifted label={banner.button} onPress={banner.onSend ?? actions.home} disabled={!banner.onSend} /> : null}
    </PageCard> : null}
    <View style={s.nav}>
      <Pressable onPress={actions.home} accessibilityRole="button" style={s.back}>
        <Icon name="left" size={18 as IconSize} color={c.ink2} /><PageText tone="ink2">{t("home")}</PageText>
      </Pressable>
      <PageText size={12} tone="ink2">{count}</PageText>
    </View>
    <View style={s.heading}>
      <PageText accessibilityRole="header" strong size={18} line={26}>{t("title")}</PageText>
      <PageText tone="ink2" line={22}>{t("eitherM")}</PageText>
    </View>
    {pending ? <ActivityIndicator accessibilityRole="progressbar" /> : guide ? <>
      <PageCard style={s.tiles}>
        {(["contacts", "plan"] as const).map((tile) => {
          const plan = tile === "plan";
          const done = plan ? guide.planDone : guide.contactsDone;
          const summary = plan ? t(done ? "planDone" : "optional") : guide.confirmed >= 3 ? t("contactsDone") : t("contactsCount").replace("{n}", String(guide.confirmed));
          return <Pressable key={tile} accessibilityRole="tab" accessibilityState={{ selected: tile === step }} onPress={() => actions.select(tile)}
            style={[s.tile, tile === step && s.selected]}>
            <StartIllustration plan={plan} done={done} />
            <PageText strong size={12} line={16}>{t(plan ? "stepPlan" : "stepContacts")}</PageText>
            <PageText size={12} line={16} tone="ink2">{summary}</PageText>
          </Pressable>;
        })}
      </PageCard>
      {step === "done" ? <StatusCard icon="check" muted={false} title={t("doneTitle")} detail={t("doneSub")}
        actions={<NsButton label={t("goHome")} primary onPress={actions.home} />} /> : null}
      {step === "contacts" ? <PageCard style={s.body}>
        <View style={s.band}>
          <PageText strong size={12} line={16} tone={dark ? "acc" : "accInk"}>{t("stepContacts")}</PageText>
          <PageText strong line={22}>{t("contactsTitle")}</PageText>
          <PageText size={12} line={18} tone="ink2">{t("contactsSubM")}</PageText>
        </View>
        <View style={s.contacts}>
          {guide.people.map((person, index) => {
            const sub = [person.organization, person.role].filter(Boolean).join(" · ");
            return <View key={index} style={s.person}>
              <StartPortrait text={person.displayName} size={36} />
              <View style={s.personInfo}>
                <PageText strong>{person.displayName}</PageText>
                {sub ? <PageText size={12} line={16} tone="ink2">{sub}</PageText> : null}
              </View>
              <NsTag label={t("confirmed")} />
            </View>;
          })}
          {Array.from({ length: 3 - guide.confirmed }, (_, i) => <StartPlaceholder key={i}
            label={t("slot").replace("{n}", String(guide.confirmed + i + 1))} />)}
        </View>
      </PageCard> : null}
      {step === "plan" ? <PageCard style={s.body}>
        <View style={s.band}>
          <PageText strong size={12} line={16} tone={dark ? "acc" : "accInk"}>{t("stepPlan")}</PageText>
          <PageText strong line={22}>{t("planTitle")}</PageText>
          <PageText size={12} line={18} tone="ink2">{t("planSubM")}</PageText>
          <View style={[s.person, s.figure]}>
            {guide.people.length ? <View style={s.avatars}>{guide.people.map((person, index) => <View key={index} style={index ? { marginLeft: -6 } : undefined}>
              <StartPortrait text={person.displayName} size={24} />
            </View>)}</View> : null}
            <View style={s.personInfo}>
              <PageText size={12} line={16} tone="ink2">{t("planReads")}</PageText>
              {guide.people.length ? <PageText strong>{guide.people.map((person) => person.displayName).join(language === "en" ? ", " : "、")}</PageText> : null}
            </View>
          </View>
        </View>
        <View>
          <PageText size={12} tone="ink2" style={s.goalLabel}>{t("signupGoal")}</PageText>
          <PageText line={22} style={s.draft}>{guide.goal || t("noGoal")}</PageText>
        </View>
        <View>
          <PageText strong size={12} line={18} tone="ink2" style={s.kindLabel}>{t("planKind")}</PageText>
          <View style={s.kinds}>
            {[...KINDS, ...(kind === "launch" || kind === "career" ? [kind] : [])].map((value) => (
              <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: kind === value }} onPress={() => actions.pick(value)}
                style={[s.kind, kind === value && s.kindSelected]}>
                <StartKindIcon name={START_KIND_ICON[value]} color={c.ink2} />
                <PageText strong style={s.grow}>{t(value)}</PageText>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={s.question}>
          <NsTag tone="goal" label={t("question")} />
          <PageText line={22} style={s.grow}>{t("questionText")}</PageText>
        </View>
      </PageCard> : null}
    </> : <StatusCard icon="refresh" title={t("errTitle")} detail={t("errSub")}
      actions={<PageButtonRow>
        <NsButton label={t("backHome")} onPress={actions.home} />
        {actions.retry ? <NsButton label={t("retry")} primary onPress={actions.retry} /> : null}
      </PageButtonRow>} />}
  </PageFrame>;
}

const useStyles = createNsStyles((c, dark) => ({
  grow: { flex: 1 },
  banner: { flexDirection: "row" as const, alignItems: "center" as const, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, gap: 10 },
  bannerIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: dark ? "#2a2a2f" : c.accSoft, alignItems: "center" as const, justifyContent: "center" as const },
  nav: { height: 44, flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "space-between" as const, paddingLeft: 16, paddingRight: 8, marginBottom: -2 },
  back: { minHeight: 36, flexDirection: "row" as const, alignItems: "center" as const, gap: 2 },
  heading: { gap: 4, paddingTop: 12, paddingBottom: 4, paddingHorizontal: 14 },
  tiles: { flexDirection: "row" as const, gap: 8 },
  tile: { flex: 1, gap: 4, padding: 10, borderRadius: 12, backgroundColor: c.well },
  selected: { boxShadow: `inset 0 0 0 1.5px ${c.acc}` },
  body: { gap: 10 },
  band: { gap: 4 },
  contacts: { gap: 6 },
  person: { paddingVertical: 10, paddingHorizontal: 12, flexDirection: "row" as const, alignItems: "center" as const, gap: 10, backgroundColor: c.well, borderRadius: 12 },
  personInfo: { flex: 1, gap: 1 },
  figure: { marginTop: 10 },
  avatars: { flexDirection: "row" as const },
  goalLabel: { paddingVertical: 4 },
  draft: { backgroundColor: c.well, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12 },
  kindLabel: { paddingBottom: 2 },
  kinds: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: 8, justifyContent: "space-between" as const },
  kind: { width: "48.8%" as const, minHeight: 64, paddingHorizontal: 12, paddingVertical: 10, boxShadow: `inset 0 0 0 1px ${c.line2}`, borderRadius: 12, gap: 10, flexDirection: "row" as const, alignItems: "flex-start" as const },
  kindSelected: { backgroundColor: c.accSoft, boxShadow: `inset 0 0 0 1.5px ${c.acc}` },
  question: { flexDirection: "row" as const, gap: 6, alignItems: "flex-start" as const },
  bar: { position: "absolute" as const, bottom: 0, left: 0, right: 0, paddingTop: 10, paddingHorizontal: 14, gap: 8, backgroundColor: c.card, boxShadow: `0 -1px 0 ${c.line}` },
}));
