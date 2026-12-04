// 新用户引导 · 新风格（auth-host-mobile.html 画板 15–23）。只画 ObVm（ns-onboarding-model.ts）；状态与读写在 use-onboarding-flow，
// 选择面板（役職層 / 生年月日 / 立場 / 会社の事業 / 業界 / 追加）由 NsOnboardingScreen 画在外面，这里只调 acts。
// 结构照 Web 手机稿（orbit-ns/onboarding/NsOnboarding.tsx 的 Step1M / Step2M / Step3M / BarM / PICK_SHEET）。
import { Fragment, useState, type ReactNode, type Ref } from "react";
import { View, type ScrollView, type TextInput } from "react-native";

import type { OrbitLanguage } from "../../../api/contract/language";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { NsCard } from "../../components";
import { NsSheet } from "../../controls";
import { PageCard, SectionLabel } from "../../global-page-components";
import {
  ObActionBar, ObAnchor, ObAttachment, ObBanner, ObBarNote, ObBone, ObBrand, ObChip, ObChoice, ObField, ObFieldRow, ObFrame, ObGoalCard, ObGroupHead, ObHello,
  ObHidden, ObInput, ObLead, ObMenuRow, ObNeedList, ObPersonHead, ObPreviewBox, ObScanCard, ObSegXs, ObSelect, ObSource, ObSpin, ObSteps, ObTags, ObText,
  ObTextArea, ObVisRows, ObXsButton,
} from "../../onboarding-components";
import { createNsStyles } from "../../theme";
import type { ObGoalVm, ObGroupVm, ObPersonVm, ObStep1Vm, ObStep2Vm, ObStep3Vm, ObVm } from "./ns-onboarding-model";
import { obCopy, type ObCopyKey } from "./onboarding-copy";

export type ObTextKey = "name" | "company" | "title" | "homeMarket" | "lineId" | "wechatId" | "email" | "phone";

export interface ObActs {
  next: () => void;
  back: () => void;
  logout: () => void;
  retryLoad: () => void;
  text: (key: ObTextKey, value: string) => void;
  seniority: () => void;
  birth: () => void;
  scan: (source: "camera" | "library") => void;
  identity: () => void;
  sellsTo: (key: string) => void;
  business: () => void;
  removeBusiness: (id: string) => void;
  industries: () => void;
  addIndustry: (id: string) => void;
  removeIndustry: (id: string) => void;
  stage: (key: string) => void;
  contactMore: () => void;
  goal: (goal: ObGoalVm) => void;
  goalLine: (value: string) => void;
  tag: (group: ObGroupVm["key"], value: string) => void;
  addTag: (group: ObGroupVm["key"]) => void;
  bio: (value: string) => void;
  edit: () => void;
  regenerate: () => void;
  tone: (tone: "native" | "en") => void;
}

const noop = () => undefined;
export const OB_NOOP: ObActs = {
  next: noop, back: noop, logout: noop, retryLoad: noop, text: noop, seniority: noop, birth: noop, scan: noop, identity: noop, sellsTo: noop, business: noop,
  removeBusiness: noop, industries: noop, addIndustry: noop, removeIndustry: noop, stage: noop, contactMore: noop, goal: noop, goalLine: noop, tag: noop,
  addTag: noop, bio: noop, edit: noop, regenerate: noop, tone: noop,
};

export interface ObRefs { name?: Ref<TextInput> | undefined; bio?: Ref<TextInput> | undefined; scroll?: Ref<ScrollView> | undefined }

type C = (key: ObCopyKey, params?: Record<string, string | number>) => string;

export function NsOnboardingView({ language, vm, acts, fixture = false, y = 0, pickOpen = false, bottom = 26, refs = {}, onFieldLayout }: {
  language: OrbitLanguage; vm: ObVm; acts: ObActs; /** 示例数据：输入框只读展示。 */ fixture?: boolean; y?: number;
  /** 画板 18：读名片面板一开始就开着。 */ pickOpen?: boolean; bottom?: number; refs?: ObRefs; onFieldLayout?: (field: string, y: number) => void;
}) {
  const c: C = (key, params) => obCopy(language, key, params);
  const [pick, setPick] = useState(pickOpen);
  const editable = !fixture;
  const body = vm.step === 0 ? <Loading vm={vm} acts={acts} c={c} />
    : vm.step === 1 && vm.s1 ? <Step1 vm={vm} s1={vm.s1} acts={acts} c={c} editable={editable} openPick={() => setPick(true)} refs={refs} />
      : vm.step === 2 && vm.s2 ? <Step2 vm={vm} s2={vm.s2} acts={acts} c={c} editable={editable} />
        : vm.s3 ? <Step3 vm={vm} s3={vm.s3} acts={acts} c={c} editable={editable} refs={refs} /> : null;
  const f = vm.foot;
  const footer = vm.step ? (
    <ObActionBar bottom={bottom} testID="onboarding-actbar"
      note={f.note ? <ObBarNote icon={f.note.icon} text={f.note.text} {...(f.note.strong ? { strong: f.note.strong } : {})} /> : null}
      back={f.back ? { label: c("back"), onPress: acts.back, disabled: f.busy } : null}
      next={{ label: f.label, onPress: acts.next, arrow: f.arrow, off: f.off, busy: f.busy, testID: "onboarding-next" }} />
  ) : null;
  return (
    <>
      <ObFrame testID="app-profile-onboarding" y={y} footer={footer} bottom={vm.step ? 150 : 112} scrollRef={refs.scroll} onFieldLayout={onFieldLayout}>
        {vm.banner ? <ObBanner icon={vm.banner.icon} text={vm.banner.text} testID="onboarding-email-banner"
          button={vm.banner.button ? <ObXsButton label={vm.banner.button} onPress={vm.banner.onSend ?? (fixture ? noop : undefined)} disabled={!vm.banner.onSend && !fixture} /> : undefined} /> : null}
        <ObBrand logoutLabel={c("logout")} onLogout={acts.logout} disabled={f.busy} />
        {vm.step ? <ObSteps title={vm.stepTitle} meta={vm.stepMeta} index={vm.step - 1} /> : null}
        {body}
      </ObFrame>
      <NsSheet visible={pick} onClose={() => { if (!fixture) setPick(false); }} title={c("pickTitle")} closeLabel={c("close")} testID="onboarding-pick-sheet">
        <View style={{ marginTop: -16 }}>
          <ObMenuRow icon="scan" label={c("pickCamera")} em={c("pickCameraSub")} onPress={() => { setPick(false); acts.scan("camera"); }} testID="onboarding-pick-camera" />
          <ObMenuRow icon="image" label={c("pickPhoto")} em={c("scanTypes")} onPress={() => { setPick(false); acts.scan("library"); }} testID="onboarding-pick-library" />
        </View>
      </NsSheet>
    </>
  );
}

/** 手机 card(t, body, o)：.mw-sec 标题行 + .card（lead = 卡内第一行说明；stack = .mw-stack 间距 10）。 */
function Card({ title, end, lead, stack = false, children }: { title: string; end?: string | undefined; lead?: string | undefined; stack?: boolean; children: ReactNode }) {
  const { s } = useStyles();
  return <>
    <SectionLabel title={title} {...(end ? { end } : {})} spread />
    <PageCard style={stack || lead ? s.stack : undefined}>{lead ? <><ObLead text={lead} /><View>{children}</View></> : children}</PageCard>
  </>;
}

function Loading({ vm, acts, c }: { vm: ObVm; acts: ObActs; c: C }) {
  const { s } = useStyles();
  if (vm.loadError) return <ObBanner icon="x" text={vm.loadError} button={<ObXsButton label={c("retry")} icon="refresh" onPress={acts.retryLoad} />} />;
  return <>
    <NsCard style={s.boneCard}>
      <View accessibilityRole="progressbar" accessibilityLabel={c("loading")} style={s.bones}>
        <ObBone width="52%" height={18} /><ObBone width="62%" /><ObBone height={64} radius={10} /><ObBone height={40} radius={10} /><ObBone height={40} radius={10} /><ObBone height={40} radius={10} />
      </View>
    </NsCard>
    <NsCard style={s.boneCard}>
      <View style={s.bones}>
        <ObBone width="52%" height={18} />
        <View style={s.sk}><ObBone width={32} height={32} circle /><View style={s.skText}><ObBone width="70%" /><ObBone width="50%" /></View><View style={s.skEnd} /></View>
      </View>
    </NsCard>
  </>;
}

function Preview({ p, vis, c }: { p: ObPersonVm; vis: boolean; c: C }) {
  const named = Boolean(p.name || p.sub);
  return (
    <Card title={c("preview")} end={c("previewWhere")} stack>
      <ObPreviewBox>
        {named ? <><ObPersonHead initial={p.initial} seed={p.seed} name={p.name} sub={p.sub} />{p.tags.length ? <ObTags items={p.tags} /> : null}</> : <ObHidden text={c("previewName")} />}
        {p.offer.length ? <ObTags items={p.offer} tone="goal" /> : <ObHidden text={c("previewOffer")} />}
        {p.bio ? <ObText size={12} line={18}>{p.bio}</ObText> : <ObHidden text={c("previewBio")} />}
      </ObPreviewBox>
      {vis ? <ObVisRows rows={[{ label: c("visBirth"), value: c("visNever") }, { label: c("visContact"), value: c("visNetwork") }, { label: c("visMatch"), value: c("visHidden") }]} /> : null}
    </Card>
  );
}

const Err = ({ text }: { text: string | null }) => (text ? <ObBanner icon="x" text={text} /> : null);
const Form = ({ children }: { children: ReactNode }) => <View style={{ gap: 14 }}>{children}</View>;

function Step1({ vm, s1, acts, c, editable, openPick, refs }: { vm: ObVm; s1: ObStep1Vm; acts: ObActs; c: C; editable: boolean; openPick: () => void; refs: ObRefs }) {
  const busy = s1.scan.state === "reading";
  const on = (key: ObTextKey) => (editable ? (value: string) => acts.text(key, value) : undefined);
  const d = s1.industries;
  const k = s1.contact;
  return <>
    <ObBanner icon="ticket" text={c("once")} />
    <ObHello title={c("s1Title")} />
    <Card title={c("need")} end={s1.needCount}><ObNeedList items={s1.need} /></Card>
    <Card title={c("basics")} lead={c("basicsSub")}>
      {s1.scan.show ? <ObScanCard done={s1.scan.state === "done"} busy={busy} title={s1.scan.title} sub={s1.scan.sub}
        button={s1.scan.state === "done" ? <ObXsButton label={c("scanAnother")} onPress={openPick} disabled={busy} testID="onboarding-scan" />
          : <ObXsButton label={c("scanRead")} icon="scan" primary onPress={openPick} disabled={busy} testID="onboarding-scan" />} /> : null}
      {s1.scan.failed ? <ObText size={12} tone="red" accessibilityRole="alert" style={{ marginTop: -6, marginBottom: 12 }}>{s1.scan.failed}</ObText> : null}
      <Form>
        <ObAnchor fields={["name"]}><ObField label={s1.name.label} tag={s1.name.tag} error={s1.name.error}>
          <ObInput value={s1.name.value} placeholder={s1.name.placeholder} label={s1.name.label} error={s1.name.ring} onChangeText={on("name")} maxLength={60} inputRef={refs.name} testID="onboarding-name" />
        </ObField></ObAnchor>
        <ObField label={s1.company.label} tag={s1.company.tag}><ObInput value={s1.company.value} placeholder={s1.company.placeholder} label={s1.company.label} onChangeText={on("company")} maxLength={80} /></ObField>
        <ObFieldRow>
          <ObField label={s1.title.label} tag={s1.title.tag} style={{ flex: 1 }}><ObInput value={s1.title.value} placeholder={s1.title.placeholder} label={s1.title.label} onChangeText={on("title")} maxLength={80} /></ObField>
          <ObField label={s1.seniority.label} tag={s1.seniority.tag} style={{ flex: 1 }}><ObSelect text={s1.seniority.text} placeholder={s1.seniority.placeholder} label={c("seniority")} onPress={acts.seniority} testID="onboarding-seniority" /></ObField>
        </ObFieldRow>
        <ObFieldRow>
          <ObField label={s1.place.label} tag={s1.place.tag} style={{ flex: 1 }}><ObInput value={s1.place.value} placeholder={s1.place.placeholder} label={s1.place.label} onChangeText={on("homeMarket")} maxLength={80} /></ObField>
          <ObAnchor fields={["birthDate"]} style={{ flex: 1 }}><ObField label={c("birth")} error={s1.birth.error}>
            <ObSelect text={s1.birth.text} placeholder={s1.birth.placeholder} label={c("birth")} error={Boolean(s1.birth.error)} chevron={false} onPress={acts.birth} testID="onboarding-birth" />
          </ObField></ObAnchor>
        </ObFieldRow>
      </Form>
    </Card>
    <Card title={c("match")}>
      <Form>
        <ObAnchor fields={["identity"]}><ObField label={c("identity")} tag={s1.identity.tag} hint={s1.identity.hint} error={s1.identity.error}>
          <ObSelect text={s1.identity.text} placeholder={s1.identity.placeholder} label={c("identity")} onPress={acts.identity} testID="onboarding-identity" />
        </ObField></ObAnchor>
        {s1.sellsTo.show ? <ObAnchor fields={["sellsTo"]}><ObField label={c("sellsTo")} tag={s1.sellsTo.tag} error={s1.sellsTo.error}>
          <ObChoice label={c("sellsTo")}>{s1.sellsTo.options.map((o) => <ObChip key={o.key} label={o.label} on={o.on} role="radio" onPress={() => acts.sellsTo(o.key)} testID={`onboarding-sells-${o.key}`} />)}</ObChoice>
        </ObField></ObAnchor> : null}
        {s1.business.show ? <ObAnchor fields={["businessCategoryIds"]}><ObField label={c("business")} em={c("businessSmallM")} tag={s1.business.tag} hint={s1.business.hint} error={s1.business.error}>
          <ObChoice>
            {s1.business.items.map((x, i) => <ObChip key={x.id} label={x.label} on remove em={i === 0 && s1.business.items.length > 1 ? c("main") : undefined} role="button"
              accessibilityLabel={`${c("remove")}: ${x.label}`} onPress={() => acts.removeBusiness(x.id)} />)}
            {s1.business.full ? null : <ObChip label={c(s1.business.items.length ? "searchMore" : "searchPick")} more icon="search" role="button" onPress={acts.business} testID="onboarding-business" />}
          </ObChoice>
        </ObField></ObAnchor> : null}
        {d.show ? <ObAnchor fields={["customerIndustryIds"]}><ObField label={c(d.invest ? "investIndustries" : "customers")} em={c("upTo3")} tag={d.tag} error={d.error}>
          <ObChoice>
            {d.items.map((x) => <ObChip key={x.id} label={x.label} on remove role="button" accessibilityLabel={`${c("remove")}: ${x.label}`} onPress={() => acts.removeIndustry(x.id)} />)}
            {d.full ? null : d.cands.map((x) => <ObChip key={x.id} label={x.label} icon="plus" role="button" onPress={() => acts.addIndustry(x.id)} />)}
            {d.full ? null : <ObChip label={c("addIndustry")} more icon="plus" role="button" onPress={acts.industries} testID="onboarding-industries" />}
          </ObChoice>
        </ObField></ObAnchor> : null}
        {s1.stages.show ? <ObAnchor fields={["investStages"]}><ObField label={c("investStages")} tag={s1.stages.tag} error={s1.stages.error}>
          <ObChoice>{s1.stages.options.map((o) => <ObChip key={o.key} label={o.label} on={o.on} onPress={() => acts.stage(o.key)} />)}</ObChoice>
        </ObField></ObAnchor> : null}
      </Form>
    </Card>
    <Card title={c("contact")} lead={c("contactSubM")}>
      <ObAnchor fields={["contact"]}><Form>
        <ObField label={c("line")} tag={k.line.tag}><ObInput value={k.line.value} placeholder={k.line.placeholder} label={c("line")} error={k.line.ring} onChangeText={on("lineId")} maxLength={80} /></ObField>
        <ObField label={c("wechat")} tag={k.wechat.tag} error={k.none}><ObInput value={k.wechat.value} placeholder={k.wechat.placeholder} label={c("wechat")} error={k.wechat.ring} onChangeText={on("wechatId")} maxLength={80} /></ObField>
        {k.more ? <>
          <ObField label={c("email")} tag={k.email.tag} error={k.email.error}><ObInput value={k.email.value} placeholder={k.email.placeholder} label={c("email")} error={k.email.ring} onChangeText={on("email")} keyboardType="email-address" maxLength={120} /></ObField>
          <ObField label={c("phone")} tag={k.phone.tag} error={k.phone.error}><ObInput value={k.phone.value} placeholder={k.phone.placeholder} label={c("phone")} error={k.phone.ring} onChangeText={on("phone")} keyboardType="phone-pad" maxLength={40} /></ObField>
        </> : <View style={{ flexDirection: "row", justifyContent: "flex-end" }}><ObXsButton label={c("contactMore")} icon="plus" onPress={acts.contactMore} testID="onboarding-contact-more" /></View>}
      </Form></ObAnchor>
    </Card>
    <Preview p={vm.person} vis c={c} />
    <Err text={vm.error} />
  </>;
}

function Groups({ g, acts, add }: { g: ObGroupVm; acts: ObActs; add: string }) {
  return <ObChoice label={g.title}>
    {g.on.map((v) => <ObChip key={`on-${v}`} label={v} on onPress={() => acts.tag(g.key, v)} />)}
    {g.off.map((v) => <ObChip key={`off-${v}`} label={v} disabled={g.full} onPress={() => acts.tag(g.key, v)} />)}
    {g.cands.map((v) => <ObChip key={`ai-${v}`} label={v} icon="sparkle" disabled={g.full} onPress={() => acts.tag(g.key, v)} />)}
    <ObChip label={add} more icon="plus" role="button" disabled={g.full} onPress={() => acts.addTag(g.key)} testID={`onboarding-add-${g.key}`} />
  </ObChoice>;
}

function Step2({ vm, s2, acts, c, editable }: { vm: ObVm; s2: ObStep2Vm; acts: ObActs; c: C; editable: boolean }) {
  const { s } = useStyles();
  return <>
    {vm.resume ? <ObBanner icon="check" text={vm.resume} /> : null}
    <ObHello title={c("s2Title")} sub={c("s2Sub")} />
    <Card title={c("goal")} end={s2.count}>
      <ObAnchor fields={["goals"]} style={s.goals}>{s2.goals.map((g) => <ObGoalCard key={g.id} icon={g.icon} title={g.title} sub={g.sub} n={g.n} disabled={g.disabled} onPress={() => acts.goal(g)} testID={`onboarding-goal-${g.id}`} />)}</ObAnchor>
      {s2.goalError ? <ObText size={12} tone="red" accessibilityRole="alert" style={s.goalErr}>{s2.goalError}</ObText> : null}
      <ObGroupHead title={c("line1M")} em={c("optional")} />
      <ObInput value={s2.line} placeholder={c("line1Ph")} label={c("line1M")} onChangeText={editable ? acts.goalLine : undefined} maxLength={80} />
      {/* 设计稿此处 .hint 是行内 span，未套 .fld .hint 样式：按卡片正文 14/20 墨色画（照稿）。 */}
      <View style={s.hint}><ObText>{c("line1Hint")}</ObText></View>
    </Card>
    <Card title={c("strengths")} lead={s2.lead}>
      {s2.groups.map((g, i) => <Fragment key={g.key}>
        <ObGroupHead first={i === 0} title={g.title} em={g.limit} tag={g.ai ? { label: c("aiGuess"), tone: "goal" } : null} />
        <Groups g={g} acts={acts} add={c("add")} />
      </Fragment>)}
    </Card>
    <Preview p={vm.person} vis={false} c={c} />
    <Err text={vm.error} />
  </>;
}

function Step3({ vm, s3, acts, c, editable, refs }: { vm: ObVm; s3: ObStep3Vm; acts: ObActs; c: C; editable: boolean; refs: ObRefs }) {
  const { s, c: col } = useStyles();
  const gen = s3.mode === "gen";
  const p = vm.person;
  const title = gen ? c("s3Gen") : s3.mode === "err" ? c("s3Err") : c("s3Ready");
  const tones = [{ key: "native" as const, label: c("toneBiz") }, { key: "en" as const, label: c("toneEn") }];
  const area = (focus: boolean) => <ObTextArea value={s3.bio} placeholder={c("bioPh")} label={c("bioLabel")} focus={focus} error={Boolean(s3.problem)}
    onChangeText={editable ? acts.bio : undefined} maxLength={400} inputRef={refs.bio} testID="onboarding-bio" />;
  return <>
    {vm.resume ? <ObBanner icon="check" text={vm.resume} /> : null}
    <ObHello title={title} sub={c("s3Sub")} />
    <Card title={c("intro")} stack>
      <ObAnchor fields={["intro"]}>
        {s3.mode === "err" ? (
          <Form>
            <ObBanner icon="flag" tone="warn" text={s3.errText ?? ""} button={s3.retry ? <ObXsButton label={c("retry")} icon="refresh" onPress={acts.regenerate} /> : undefined} />
            <ObField label="" hint={s3.count} error={s3.problem}>{area(!editable)}</ObField>
          </Form>
        ) : <View style={s.stack}>
          <ObAttachment
            head={<>
              <Icon name="sparkle" size={15 as IconSize} color={col.ink2} /><ObText strong>{c("draft")}</ObText>
              {gen ? null : <ObText size={12} tone={s3.over ? "red" : "ink2"}>{s3.count}</ObText>}
              <View style={s.spacer} />
              <ObSegXs items={tones} value={s3.tone} onChange={acts.tone} label={c("style")} disabled={gen} />
              {gen ? null : <ObXsButton label={c(s3.editing ? "editDone" : "editDirect")} icon="pen" iconSize={15} iconTone="ink2" onPress={acts.edit} testID="onboarding-edit" />}
            </>}
            body={gen ? <View style={s.genBody}><ObBone width="92%" /><ObBone width="96%" /><ObBone width="88%" /><ObBone width="54%" /></View>
              : s3.editing ? <View style={s.editBody}>{area(true)}</View>
                : <View style={s.attBody}><ObText line={22}>{s3.bio}</ObText></View>}
            foot={gen ? <View style={s.attNote}><ObSpin still={!editable} /><ObText size={12} tone="ink2">{c("drafting")}</ObText></View> : <>
              <View style={s.attNote}><ObText size={12} tone="ink2">{s3.used}</ObText></View>
              <View style={s.spacer} />
              <ObXsButton label={s3.another} icon="refresh" onPress={acts.regenerate} disabled={s3.regenLeft <= 0} testID="onboarding-regenerate" />
            </>} />
          {s3.message ? <ObText size={12} tone="ink2" accessibilityRole="alert">{s3.message}</ObText> : null}
          {s3.problem && !gen ? <ObText size={12} tone="red" accessibilityRole="alert">{s3.problem}</ObText> : null}
        </View>}
      </ObAnchor>
    </Card>
    <Card title={c("useWhere")} stack>
      <ObSource icon="ticket" text={c("useEvent")} />
      <ObPreviewBox><ObPersonHead initial={p.initial} seed={p.seed} name={p.name} sub={p.sub} />{!gen && p.bio ? <ObText size={12} line={18}>{p.bio}</ObText> : <ObHidden text={c("useBioPending")} />}</ObPreviewBox>
      <ObSource icon="mail" text={c("useMail")} />
      <ObPreviewBox>{!gen && p.mail ? <ObText size={12} line={18}>{p.mail}</ObText> : <><ObBone width="92%" /><ObBone width="64%" /></>}</ObPreviewBox>
    </Card>
    <Err text={vm.error} />
  </>;
}

const useStyles = createNsStyles((c) => ({
  stack: { gap: 10 },
  boneCard: { paddingVertical: 12, paddingHorizontal: 14 },
  bones: { gap: 8 },
  sk: { height: 52, flexDirection: "row" as const, alignItems: "center" as const, gap: 10 },
  skText: { flex: 1, gap: 6 },
  skEnd: { width: 48 },
  goals: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: 8 },
  goalErr: { marginTop: 6 },
  hint: { minHeight: 40 },
  spacer: { flexGrow: 1, flexBasis: 0 },
  genBody: { paddingHorizontal: 12, gap: 8 },
  attBody: { paddingVertical: 10, paddingHorizontal: 12 },
  editBody: { padding: 12 },
  attNote: { flexDirection: "row" as const, alignItems: "center" as const, gap: 5, flexShrink: 1 },
  line: { color: c.ink },
}));
