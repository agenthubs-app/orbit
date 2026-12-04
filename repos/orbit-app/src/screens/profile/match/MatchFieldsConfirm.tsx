/**
 * B · 老用户登录后确认一次匹配资料（match-fields-proposal B1–B6）。引导已完成、而服务端说 onboarding.matchFields 还
 * pending 时，从底部弹出；不能跳过（没有「以后再说」，点外面、下拉都不关）。逐项看推断和依据，点一行改；空项填完才能确认。
 * 确认 = 看得到的项全部保存为「已确认」，以后不再出现。不调用 AI。
 */
import * as Crypto from "expo-crypto";
import { usePathname } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";

import type { ProfileIdentityCode, ProfileInvestStageCode, ProfileMatchFieldCode, ProfileSellsToCode } from "../../../api/contract/profile";
import { readOnboardingProfile, saveOnboardingFields } from "../../../api/profile-onboarding";
import type { ProfileDetail } from "../../../api/profile-detail-contract";
import { BottomSheet, Icon, IconButton, UiPressable, UiText } from "../../../components/ui";
import { createThemedStyles } from "../../../design/theme";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import type { MessageKey, OrbitTranslator } from "../../../i18n/messages";
import { useOnboardingGate } from "../../../onboarding/OnboardingGateProvider";
import { onboardingExemptRoute } from "../../../onboarding/onboarding-gate";
import {
  IDENTITY_CODES,
  INVEST_STAGE_CODES,
  MAX_CUSTOMERS,
  SELLS_TO_CODES,
  matchDraftFromProfile,
  matchFieldsUpdate,
  matchMissing,
  setMatchField,
  visibleMatchFields,
  type MatchDraft,
} from "../../../view-models/profile-match-fields";
import { KitButton, MissLine, type } from "../onboarding/OnboardingParts";
import { Basis, BusinessCategorySheet, IndustryMultiSheet, InferredChip, MATCH_FIELD_ERROR, MATCH_FIELD_LABEL, matchValueText } from "./MatchFieldsGroup";

/** 服务端说还要确认时为 true。读不到就当不用（不拦人）。 */
export const matchFieldsPending = (detail: ProfileDetail) => detail.profile !== null && detail.onboarding?.status === "complete" && detail.onboarding.matchFields?.status === "pending";

/** 挂在根布局：引导已完成的账号，在普通页面上检查一次（回到前台再查）。 */
export function MatchFieldsConfirmHost() {
  const gate = useOnboardingGate();
  const client = useOrbitApiClient();
  const pathname = usePathname();
  const [detail, setDetail] = useState<ProfileDetail | null>(null);
  const checking = useRef(false);
  const done = useRef(false);
  const eligible = gate.status === "clear" && !onboardingExemptRoute(pathname);
  const check = useCallback(async () => {
    if (checking.current || done.current) return;
    checking.current = true;
    try {
      const result = await readOnboardingProfile(client);
      if (!result.ok) return;
      if (matchFieldsPending(result.detail)) setDetail(result.detail);
      else done.current = true;
    } finally {
      checking.current = false;
    }
  }, [client]);
  useEffect(() => { done.current = false; setDetail(null); }, [client]);
  useEffect(() => { if (eligible && !detail) void check(); }, [check, detail, eligible]);
  useEffect(() => {
    if (!eligible) return;
    const subscription = AppState.addEventListener("change", state => { if (state === "active" && !detail) void check(); });
    return () => subscription.remove();
  }, [check, detail, eligible]);
  if (!detail || !eligible) return null;
  return <MatchFieldsConfirmSheet detail={detail} onDone={() => { done.current = true; setDetail(null); }} />;
}

type Editor = ProfileMatchFieldCode | null;

export function MatchFieldsConfirmSheet({ detail, onDone }: { detail: ProfileDetail; onDone: () => void }) {
  const { colors, styles } = useStyles();
  const { t, language } = useOrbitLocale();
  const client = useOrbitApiClient();
  const [draft, setDraft] = useState<MatchDraft>(() => matchDraftFromProfile(detail.profile?.matchFields));
  const [base, setBase] = useState(detail);
  const [editor, setEditor] = useState<Editor>(null);
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const missing = matchMissing(draft);
  const shown = attempted ? missing : [];
  const sep = t("matchFields.separator");
  const set = <K extends Exclude<keyof MatchDraft, "inferred">>(field: K, value: MatchDraft[K]) => setDraft(current => setMatchField(current, field, value));

  async function confirm() {
    if (saving) return;
    if (missing.length) { setAttempted(true); return; }
    setSaving(true); setFailed(false);
    try {
      const fields = { matchFields: matchFieldsUpdate(draft) };
      let result = await saveOnboardingFields(client, fields, base, () => `ios:match-fields:${Crypto.randomUUID()}`);
      if (!result.ok && result.kind === "conflict") {
        const newer = await readOnboardingProfile(client);
        if (newer.ok) { setBase(newer.detail); result = await saveOnboardingFields(client, fields, newer.detail, () => `ios:match-fields:${Crypto.randomUUID()}`); }
      }
      if (result.ok) onDone();
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  const rows = visibleMatchFields(draft);
  const summary = shown.length ? t("matchFields.missing", { count: shown.length, fields: shown.map(field => t(MATCH_FIELD_LABEL(field, draft.identity))).join(sep) }) : failed ? t("matchFields.saveFailed") : null;
  return (
    <BottomSheet accessibilityLabel={t("matchFields.confirmTitle")} dismissOnBackdrop={false} draggable={false} onClose={() => undefined} visible>
      <View testID="match-confirm-sheet">
        <UiText accessibilityRole="header" style={styles.h1}>{t("matchFields.confirmTitle")}</UiText>
        <UiText style={styles.sub}>{t("matchFields.confirmSub")}</UiText>
        <View style={styles.clist}>
          {rows.map((field, index) => {
            const value = matchValueText(draft, field, t, language, sep);
            const err = shown.includes(field);
            return (
              <UiPressable accessibilityLabel={`${t(MATCH_FIELD_LABEL(field, draft.identity))}：${value ?? t("matchFields.pending")}`} accessibilityRole="button" disabled={saving} key={field} onPress={() => setEditor(field)} pressedScale={1}
                style={[styles.crow, index > 0 && !err && !shown.includes(rows[index - 1]!) && styles.crowLine, err && styles.crowErr]} testID={`match-confirm-row-${field}`}>
                <View style={styles.grow}>
                  <View style={styles.crowLabel}>
                    <UiText style={styles.small}>{t(MATCH_FIELD_LABEL(field, draft.identity))}</UiText>
                    {draft.inferred[field] !== undefined ? <InferredChip /> : null}
                  </View>
                  <UiText style={[styles.value, !value && styles.ph]}>{value ?? t("matchFields.pending")}</UiText>
                  {draft.inferred[field] ? <Basis style={styles.basis} text={draft.inferred[field]!} /> : null}
                  {err ? <UiText style={styles.cmsg}>{t(MATCH_FIELD_ERROR(field))}</UiText> : null}
                </View>
                <Icon color={colors.ink4} name="right" size={16} />
              </UiPressable>
            );
          })}
        </View>
        <View style={styles.cfoot}>
          {summary ? <MissLine text={summary} /> : null}
          <KitButton block disabled={saving} label={t(saving ? "matchFields.confirming" : "matchFields.confirm")} onPress={() => void confirm()} size="xl" testID="match-confirm-ok" variant="primary" />
        </View>
      </View>
      <OptionSheet
        multi={false} onClose={() => setEditor(null)} options={IDENTITY_CODES.map(code => ({ id: code, label: t(`matchFields.id.${code}` as MessageKey) }))}
        onPick={ids => { set("identity", ids[0] as ProfileIdentityCode); setEditor(null); }} selected={draft.identity ? [draft.identity] : []} title={t("matchFields.identity")} visible={editor === "identity"} />
      <OptionSheet
        multi={false} onClose={() => setEditor(null)} options={SELLS_TO_CODES.map(code => ({ id: code, label: t(`matchFields.sell.${code}` as MessageKey) }))}
        onPick={ids => { set("sellsTo", ids[0] as ProfileSellsToCode); setEditor(null); }} selected={draft.sellsTo ? [draft.sellsTo] : []} title={t("matchFields.sellsTo")} visible={editor === "sellsTo"} />
      <OptionSheet
        multi onClose={() => setEditor(null)} options={INVEST_STAGE_CODES.map(code => ({ id: code, label: t(`matchFields.stage.${code}` as MessageKey) }))}
        onPick={ids => set("investStages", ids as ProfileInvestStageCode[])} selected={draft.investStages} title={t("matchFields.investStages")} visible={editor === "investStages"} />
      <BusinessCategorySheet onChange={ids => set("businessCategoryIds", ids)} onClose={() => setEditor(null)} selected={draft.businessCategoryIds} sourceText={[base.profile?.organization, base.profile?.role].filter(Boolean).join(" ")} visible={editor === "businessCategoryIds"} />
      <IndustryMultiSheet limit={MAX_CUSTOMERS} onChange={ids => set("customerIndustryIds", ids)} onClose={() => setEditor(null)} selected={draft.customerIndustryIds} title={t(MATCH_FIELD_LABEL("customerIndustryIds", draft.identity))} visible={editor === "customerIndustryIds"} />
    </BottomSheet>
  );
}

/** B6 叠一层的单选 / 多选面板：当前值预选；单选点了即关，✕ 或点外面不改。 */
function OptionSheet({ multi, onClose, onPick, options, selected, title, visible }: { multi: boolean; onClose: () => void; onPick: (ids: string[]) => void; options: { id: string; label: string }[]; selected: readonly string[]; title: string; visible: boolean }) {
  const { styles } = useStyles();
  const { t } = useOrbitLocale();
  return (
    <BottomSheet accessibilityLabel={title} onClose={onClose} visible={visible}>
      <View style={styles.sh}>
        <UiText accessibilityRole="header" style={styles.shTitle}>{title}</UiText>
        <IconButton accessibilityLabel={t("matchFields.close")} icon="x" onPress={onClose} />
      </View>
      {options.map(option => {
        const on = selected.includes(option.id);
        return (
          <UiPressable accessibilityLabel={option.label} accessibilityRole={multi ? "checkbox" : "radio"} accessibilityState={{ checked: on }} key={option.id} onPress={() => onPick(multi ? (on ? selected.filter(id => id !== option.id) : [...selected, option.id]) : [option.id])} pressedScale={1} style={[styles.opt, on && styles.optOn]}>
            <View style={[styles.rad, multi && styles.box, on && styles.radOn]}>{on ? <View style={[styles.radDot, multi && styles.boxDot]} /> : null}</View>
            <UiText numberOfLines={1} style={styles.optText}>{option.label}</UiText>
          </UiPressable>
        );
      })}
    </BottomSheet>
  );
}

const useStyles = createThemedStyles(colors => StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  h1: { color: colors.ink, marginTop: 4, ...type(22, "900", 1.35) },
  sub: { color: colors.ink2, marginTop: 4, marginBottom: 16, ...type(12.5) },
  clist: { borderRadius: 24, backgroundColor: colors.surface2, paddingHorizontal: 16, paddingVertical: 2, overflow: "hidden" },
  crow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 },
  crowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  crowErr: { backgroundColor: colors.coralSoft, marginHorizontal: -16, paddingHorizontal: 16 },
  crowLabel: { flexDirection: "row", alignItems: "center", gap: 6 },
  small: { color: colors.ink3Text, ...type(11.5, "700") },
  value: { color: colors.ink, marginTop: 3, ...type(15, "700", 1.45) },
  ph: { color: colors.ink4 },
  basis: { marginTop: 3 },
  cmsg: { color: colors.coralText, marginTop: 4, ...type(11.5, "700") },
  cfoot: { gap: 8, paddingTop: 12 },
  sh: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  shTitle: { flex: 1, color: colors.ink, ...type(18, "800") },
  opt: { height: 54, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, borderRadius: 14, marginTop: 2 },
  optOn: { backgroundColor: colors.accentSoft },
  optText: { flex: 1, minWidth: 0, color: colors.ink, ...type(15, "700") },
  rad: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.8, borderColor: colors.ink4, alignItems: "center", justifyContent: "center" },
  box: { borderRadius: 6 },
  radOn: { borderColor: colors.plum700 },
  radDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.plum700 },
  boxDot: { borderRadius: 3 },
}));
