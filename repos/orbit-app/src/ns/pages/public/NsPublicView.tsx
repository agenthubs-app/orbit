import { ActivityIndicator, Image, Pressable, ScrollView, View } from "react-native";

import type { OrbitLanguage } from "../../../api/contract/language";
import { AuthBrand, AuthButton } from "../../auth-components";
import { NsSkeletonRow } from "../../components";
import { NsSheetFrame } from "../../controls";
import { PageButton, PageCard, PageButtonRow, PageEmpty, PageFrame, PageText, SectionLabel, StatusCard } from "../../global-page-components";
import { PublicCover, PublicEventMeta, PublicPortrait, PublicSheetHeader } from "../../host-public-components";
import { createNsStyles } from "../../theme";
import type { PublicEventCard, PublicOrganizer, PublicPastRow } from "./ns-public-model";
import { publicCopy, type PublicCopyKey } from "./public-copy";

export interface PublicActions {
  home: () => void;
  login: () => void;
  signup: () => void;
  google?: () => void;
  followLogin: () => void;
  follow: () => void;
  report: () => void;
  close: () => void;
  copy: () => void;
  terms: () => void;
  privacy: () => void;
  event: (event: PublicEventCard) => void;
  share: (event: PublicEventCard) => void;
  past: (event: PublicPastRow) => void;
  more?: () => void;
  edit?: () => void;
}

export function NsPublicView({ language, data, loading, signedIn, busy, panel, urlLabel, actions, fixture, y = 0, ownerLabel }: {
  language: OrbitLanguage; data: PublicOrganizer | null; loading?: boolean; signedIn: boolean; busy?: boolean;
  panel: "follow" | "report" | null; urlLabel: string; actions: PublicActions; fixture?: boolean; y?: number; ownerLabel?: string;
}) {
  const { s, dark } = useStyles();
  const t = (key: PublicCopyKey) => publicCopy(language, key);
  const [next, ...other] = data?.upcoming ?? [];
  const report = panel === "report";
  const panelTitle = t(report ? "reportTitle" : "loginTitle");
  return <PageFrame y={y} scrollEnabled={!panel} testID="host-organizer-page" floating={data && panel ? (
    <NsSheetFrame visible onClose={actions.close} title={panelTitle} closeLabel={t("close")} grabGap={16} overlayColor="rgba(21,16,29,0.38)" sheetStyle={s.sheet}>
      <View style={s.panelBody}>
        <PublicSheetHeader title={panelTitle} close={t("close")} showBell={!report} onClose={actions.close} />
        <PageText size={12} line={18} tone="ink2" style={s.note}>{t(report ? "reportSub" : "loginSub")}</PageText>
        <View style={s.panelOrganizer}>
          <PublicPortrait name={data.name} seed={data.seed} size={36} />
          <View style={s.panelOrganizerText}>
            <PageText strong>{data.name}</PageText>
            <PageText size={12} line={16} tone="ink2">{t("host")} · {urlLabel}</PageText>
          </View>
        </View>
        {report ? <PageText line={22} style={s.note}>{t("reportBody")}</PageText> : <>
          {actions.google ? <>
          <AuthButton google label={t("google")} onPress={actions.google} />
          <PageText size={12} line={18} tone="ink2" style={s.note}>
            {t("consentA")}<PageText strong size={12} line={18} tone={dark ? "acc" : "accInk"} onPress={actions.terms}>{t("terms")}</PageText>{t("and")}
            <PageText strong size={12} line={18} tone={dark ? "acc" : "accInk"} onPress={actions.privacy}>{t("privacy")}</PageText>{t("consentB")}
          </PageText></> : null}
          <PageButton icon="mail" label={t("email")} onPress={actions.followLogin} />
          <PageText size={12} line={18} tone="ink2" style={s.note}>{t("loginNote")}</PageText>
        </>}
        <PageButtonRow top={4}>
          <PageButton height={36} label={t("cancel")} onPress={actions.close} />
          {report ? <PageButton height={36} primary label={t("copyUrl")} onPress={actions.copy} /> : null}
        </PageButtonRow>
      </View>
    </NsSheetFrame>
  ) : null}>
    <AuthBrand label="Orbit">
      {data && signedIn ? <PageButton lifted height={24} label={t("openApp")} onPress={actions.home} /> : null}
      {data && !signedIn ? <>
        <PageButton lifted height={24} label={t("login")} onPress={actions.login} />
        <PageButton lifted height={24} primary label={t("start")} onPress={actions.signup} />
      </> : null}
    </AuthBrand>
    {loading ? <ActivityIndicator accessibilityRole="progressbar" /> : !data ? <StatusCard icon="link" title={t("missingTitle")} detail={t("missingSub")}
      actions={<PageButton primary label={t("home")} onPress={actions.home} />} /> : <>
      <PageCard>
        <View style={s.identity}>
          <PublicPortrait name={data.name} seed={data.seed} size={56} />
          <View style={s.grow}>
            <PageText strong size={12} line={16} tone={dark ? "acc" : "accInk"}>{t("host")}</PageText>
            <PageText accessibilityRole="header" strong size={22} line={28} style={s.organizerName}>{data.name}</PageText>
          </View>
        </View>
        {data.bio ? <PageText size={12} line={18} tone="ink2" style={s.bio}>{data.bio}</PageText> : null}
        <View style={s.numbers}>
          {([["held", data.held, "heldUnit"], ["attendees", data.attendees, "peopleUnit"], ["followers", data.followers, null]] as const).map(([label, value, unit]) => (
            <View key={label} style={s.grow}>
              <PageText size={12} line={16} tone="ink2">{t(label)}</PageText>
              <PageText size={18} line={24} strong style={[s.number, unit !== null && s.numberWithUnit]}>{value.toLocaleString(language)}
                {unit && language !== "en" ? <PageText size={12} line={16} tone="ink2">{` ${t(unit)}`}</PageText> : null}
              </PageText>
            </View>
          ))}
        </View>
        <View style={s.follow}>
          {actions.edit && ownerLabel ? <PageButton label={ownerLabel} onPress={actions.edit} /> : <PageButton
            primary={!data.following} icon={data.following ? "check" : "plus"} label={t(data.following ? "following" : "follow")}
            onPress={actions.follow} {...(busy ? { disabled: true } : {})} />}
        </View>
      </PageCard>
      <SectionLabel title={t("upcoming")} {...(data.upcoming.length > 1 ? { end: t("count").replace("{n}", String(data.upcoming.length)) } : {})} />
      {next ? <PageCard style={s.coverCard}>
        <PublicCover event={next} />
        <View style={s.coverBody}>
          <PageText strong size={12} line={16} tone={dark ? "acc" : "accInk"}>{t("next")}</PageText>
          <PageText strong size={18} line={26}>{next.title}</PageText>
          <View style={s.eventMeta}>
            {next.when ? <PublicEventMeta icon="clock" label={next.when} /> : null}
            {next.venue ? <PublicEventMeta icon="pin" label={next.venue} /> : null}
            <PublicEventMeta icon="ticket" label={next.fee} />
          </View>
          <View style={s.eventActions}>
            <View style={s.grow}>{next.seats ? <PageText size={12} line={18} tone="ink2">{next.seats}</PageText> : null}</View>
            <PageButton height={24} icon="share" label={t("share")} onPress={() => actions.share(next)} />
            <PageButton height={24} primary label={t("detail")} onPress={() => actions.event(next)} />
          </View>
        </View>
      </PageCard> : <PageCard style={s.empty}>
        <PageEmpty icon="calendar" title={t("noneTitle")} detail={t("noneSub")} />
        {fixture ? (["ghost1", "ghost2"] as const).map((key) => <PageText key={key} size={12} line={18} tone="ink2" style={s.ghost}>{t(key)}</PageText>) : null}
      </PageCard>}
      {other.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.carousel} contentContainerStyle={s.carouselContent}>
        {other.map((event) => <Pressable key={event.id} accessibilityRole="link" onPress={() => actions.event(event)} style={s.smallCard}>
          <PublicCover event={event} small />
          <View style={s.smallBody}>
            <PageText strong>{event.title}</PageText>
            <PageText size={12} tone="ink2">{[event.when, event.venue, event.fee].filter(Boolean).join(" · ")}</PageText>
            {event.seats ? <PageText strong size={12} tone={dark ? "acc" : "accInk"}>{event.seats}</PageText> : null}
          </View>
        </Pressable>)}
      </ScrollView> : null}
      {data.past.length ? <>
        <SectionLabel title={t("past")} />
        <PageCard>
          {data.past.map((event) => <Pressable key={event.id} accessibilityRole="link" onPress={() => actions.past(event)}
            style={s.pastRow}>
            {event.cover ? <Image source={{ uri: event.cover }} resizeMode="cover" style={s.thumbnail} /> : null}
            <View style={s.pastText}>
              <PageText strong>{event.title}</PageText>
              {event.line ? <PageText size={12} tone="ink2">{event.line}</PageText> : null}
            </View>
          </Pressable>)}
          {data.pastTotal > data.past.length ? fixture ? <NsSkeletonRow /> :
            (actions.more ? <PageButton label={t("seeAll")} onPress={actions.more} /> : null) : null}
        </PageCard>
      </> : null}
      <View style={s.footer}>
        <PageText size={12} line={18} tone="ink2" style={s.footerText}>{t("footer")}</PageText>
        <PageButton height={24} lifted label={t("report")} onPress={actions.report} />
      </View>
    </>}
  </PageFrame>;
}

const useStyles = createNsStyles((c) => ({
  grow: { flex: 1 },
  organizerName: { marginTop: 2, transform: [{ translateY: 4 / 3 }] },
  identity: { flexDirection: "row" as const, alignItems: "center" as const, gap: 12 },
  bio: { marginTop: 10 },
  numbers: { flexDirection: "row" as const, gap: 12, marginTop: 16 },
  number: { marginTop: 1 },
  numberWithUnit: { minHeight: 26 },
  follow: { marginTop: 16 },
  coverCard: { padding: 0, paddingHorizontal: 0, paddingVertical: 0 },
  coverBody: { paddingTop: 12, paddingHorizontal: 14, paddingBottom: 14, gap: 6 },
  eventMeta: { flexDirection: "row" as const, flexWrap: "wrap" as const, columnGap: 14 },
  eventActions: { flexDirection: "row" as const, alignItems: "center" as const, gap: 8, marginTop: 4 },
  empty: { gap: 10 },
  ghost: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: c.well, marginVertical: 6 },
  carousel: { marginHorizontal: -14, marginBottom: 0 },
  carouselContent: { paddingHorizontal: 14, paddingBottom: 2, gap: 10 },
  smallCard: { width: 214, borderRadius: 14, backgroundColor: c.card, boxShadow: c.lift },
  smallBody: { paddingTop: 8, paddingHorizontal: 10, paddingBottom: 10, gap: 2 },
  pastRow: { flexDirection: "row" as const, alignItems: "center" as const, paddingVertical: 9, gap: 10 },
  pastText: { flex: 1, gap: 2 },
  thumbnail: { width: 36, height: 36, borderRadius: 8 },
  footer: { flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, columnGap: 12, paddingTop: 8, paddingBottom: 4 },
  footerText: { flexShrink: 1 },
  sheet: { paddingHorizontal: 24, paddingBottom: 28 },
  panelBody: { gap: 12, paddingBottom: 0 },
  panelOrganizer: { alignItems: "center" as const, flexDirection: "row" as const, paddingVertical: 10, paddingHorizontal: 12, gap: 10, borderRadius: 12, backgroundColor: c.well },
  panelOrganizerText: { flex: 1, gap: 1 },
  note: { paddingHorizontal: 12 },
}));
