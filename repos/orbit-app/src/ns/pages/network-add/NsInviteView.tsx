import { NsAddButton as NsDetailButton } from "../../network-add-components";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path, Rect } from "../../../components/ui/svg";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import qrcode from "qrcode-generator";
import { NsHuman, nsAvatarPick } from "../../human";
import { NsCard } from "../../components";
import { NsButton } from "../../controls";
import { NsText } from "../../NsText";
import {
  NsDetailFrame,
  NsDetailSheetObject,
} from "../../network-detail-components";
import {
  NsAddFrame,
  NsAddHeader,
  useAddNsStyles,
} from "../../network-add-components";
import { createNsStyles } from "../../theme";
import { addCopy } from "./ns-network-add-model";
export interface NsInviteViewProps {
  code: string;
  link: string;
  expires: string;
  remaining: string;
  name: string;
  organization: string;
  sharedLabel: string;
  message: string;
  tone: string;
  onBack: () => void;
  onCopyLink: () => void;
  onCopyMessage: () => void;
  onLine: () => void;
  onRevoke: () => void;
  onEdit: () => void;
  onTone: (tone: string) => void;
  onQr: () => void;
  onMore?: () => void;
  busy?: boolean;
  notice?: ReactNode;
  editor?: ReactNode;
  initialOffset?: number;
  fixtureQr?: readonly boolean[];
}
export function NsInviteView(p: NsInviteViewProps) {
  const { language, t } = useOrbitLocale();
  const cp = (
    key: Parameters<typeof addCopy>[1],
    params?: Record<string, string | number>,
  ) => addCopy(language, key, params);
  const { s, c, dark } = useAddNsStyles();
  const { s: q } = useStyles();
  const code = qrcode(0, "M");
  code.addData(p.link);
  code.make();
  const qr = { size: code.getModuleCount(), path: "" };
  for (let y = 0; y < qr.size; y++)
    for (let x = 0; x < qr.size; x++)
      if (code.isDark(y, x)) qr.path += `M${x} ${y}h1v1h-1z`;
  const [avatar, bg] = nsAvatarPick(p.name.trim()[0] ?? "·", null, true);
  return (
    <NsAddFrame
      title=""
      back={cp("network")}
      navTitle={t("add.invite.title")}
      navSub={cp("inviteSub")}
      onBack={p.onBack}
      initialOffset={p.initialOffset ?? 0}
      bar={
        <>
          <NsButton
            label={t("add.invite.revoke")}
            onPress={p.onRevoke}
            disabled={p.busy ?? false}
          />
          <NsDetailButton
            label={t("add.invite.copyLink")}
            primary
            icon="copy"
            onPress={p.onCopyLink}
            disabled={p.busy ?? false}
          />
        </>
      }
    >
      {p.notice}
      <NsCard style={s.card}>
        <View style={q.qrRow}>
          <UiPressable
            accessibilityRole="button"
            accessibilityLabel={t("add.invite.qrTitle")}
            onPress={p.onQr}
            onLongPress={p.onMore}
            accessibilityActions={[
              { name: "longpress", label: t("add.invite.historyTitle") },
            ]}
            onAccessibilityAction={(e) => {
              if (e.nativeEvent.actionName === "longpress") p.onMore?.();
            }}
            style={q.qr}
          >
            {p.fixtureQr ? (
              <Svg width={120} height={120} viewBox="0 0 25 25">
                <Path
                  d={p.fixtureQr
                    .map((on, i) =>
                      on ? `M${i % 25} ${Math.floor(i / 25)}h1v1h-1z` : "",
                    )
                    .join("")}
                  fill="#1F1D24"
                />
              </Svg>
            ) : (
              <Svg
                width={120}
                height={120}
                viewBox={`0 0 ${qr.size} ${qr.size}`}
              >
                <Path d={qr.path} fill="#1F1D24" />
              </Svg>
            )}
          </UiPressable>
          <View style={q.qrText}>
            <View
              accessible
              accessibilityRole="text"
              accessibilityLabel={p.code}
              style={{ flexDirection: "row" }}
            >
              {p.code.split(/(-)/u).map((part, k) => (
                <NsText
                  key={k}
                  maxFontSizeMultiplier={1}
                  style={[q.code, k > 0 && { marginLeft: -1 / 3 }]}
                >
                  {part}
                </NsText>
              ))}
            </View>
            <View style={q.kv}>
              <NsText
                maxFontSizeMultiplier={1}
                style={[s.caption, { width: 64 }]}
              >
                {t("add.invite.expiresLabel")}
              </NsText>
              <NsText maxFontSizeMultiplier={1} style={q.value}>
                {p.expires}
              </NsText>
            </View>
            <View style={q.kv}>
              <NsText
                maxFontSizeMultiplier={1}
                style={[s.caption, { width: 64 }]}
              >
                {t("add.invite.usesLabel")}
              </NsText>
              <NsText maxFontSizeMultiplier={1} style={q.value}>
                {p.remaining}
              </NsText>
            </View>
          </View>
        </View>
        <View style={[q.kv, { marginTop: 10 }]}>
          <NsText maxFontSizeMultiplier={1} style={[s.caption, { width: 64 }]}>
            {t("add.invite.linkLabel")}
          </NsText>
          <NsText
            maxFontSizeMultiplier={1}
            style={[q.value, s.grow]}
            numberOfLines={1}
          >
            {p.link.replace(/^https?:\/\//u, "")}
          </NsText>
          <NsDetailButton
            small
            raised
            height={24}
            label={cp("inviteCopy")}
            onPress={p.onCopyLink}
          />
        </View>
      </NsCard>
      <NsCard style={s.card}>
        <NsAddHeader
          textOffset={2 / 3}
          title={t("add.invite.shareTitle")}
          right={
            <NsDetailButton
              label={t("add.invite.shareChange")}
              small
              raised
              height={24}
              onPress={p.onEdit}
            />
          }
        />
        <View style={s.stack}>
          <View
            style={[
              s.row,
              {
                gap: 10,
                paddingVertical: 10,
                paddingHorizontal: 12,
                borderRadius: 12,
                backgroundColor: c.well,
              },
            ]}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
              }}
            >
              <View
                style={[
                  StyleSheet.absoluteFill,
                  {
                    borderRadius: 18,
                    boxShadow: `inset 0 0 0 ${dark ? 1 : 1.5}px ${dark ? "rgba(255,255,255,.16)" : c.acc}`,
                  },
                ]}
              />
              <NsHuman i={avatar} b={bg} size={36} />
            </View>
            <View style={[s.grow, { gap: 1 }]}>
              <NsText maxFontSizeMultiplier={1} style={s.bold}>
                {p.name}
              </NsText>
              <NsText
                maxFontSizeMultiplier={1}
                style={[s.small, { lineHeight: 16 }]}
              >
                {p.organization}
              </NsText>
            </View>
          </View>
          <NsText maxFontSizeMultiplier={1} style={s.caption}>
            {p.sharedLabel}
          </NsText>
        </View>
        {p.editor}
      </NsCard>
      <NsCard style={s.card}>
        <NsAddHeader
          textOffset={2 / 3}
          title={t("add.invite.draftTitle")}
          right={
            <View style={s.segment}>
              {(["polite", "casual", "english"] as const).map((tone) => (
                <UiPressable
                  key={tone}
                  accessibilityRole="button"
                  accessibilityLabel={t(
                    tone === "polite"
                      ? "add.invite.tonePolite"
                      : tone === "casual"
                        ? "add.invite.toneCasual"
                        : "add.invite.toneEnglish",
                  )}
                  onPress={() => p.onTone(tone)}
                  style={[s.option, p.tone === tone && s.optionOn]}
                >
                  <NsText
                    maxFontSizeMultiplier={1}
                    style={[
                      s.optionText,
                      p.tone === tone && s.optionTextOn,
                      { transform: [{ translateY: 1 / 3 }] },
                    ]}
                  >
                    {t(
                      tone === "polite"
                        ? "add.invite.tonePolite"
                        : tone === "casual"
                          ? "add.invite.toneCasual"
                          : "add.invite.toneEnglish",
                    )}
                  </NsText>
                </UiPressable>
              ))}
            </View>
          }
        />
        <NsText maxFontSizeMultiplier={1} selectable style={q.message}>
          {p.message}
        </NsText>
        <View style={q.actions}>
          <NsDetailButton
            label={t("add.invite.openLine")}
            small
            height={24}
            icon="lineapp"
            onPress={p.onLine}
          />
          <NsDetailButton
            label={cp("inviteDraftCopy")}
            small
            height={24}
            icon="copy"
            onPress={p.onCopyMessage}
          />
        </View>
      </NsCard>
    </NsAddFrame>
  );
}
const useStyles = createNsStyles((c) =>
  StyleSheet.create({
    qrRow: {
      paddingTop: 6,
      paddingBottom: 2,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
    },
    qr: {
      width: 136,
      height: 136,
      borderRadius: 12,
      backgroundColor: "#FFFFFF",
      boxShadow: `inset 0 0 0 1px ${c.line}`,
      padding: 8,
    },
    qrText: { gap: 4, flex: 1, minWidth: 0 },
    code: {
      fontSize: 22,
      lineHeight: 28,
      fontWeight: "600",
      letterSpacing: -0.44,
      color: c.ink,
    },
    kv: {
      height: 28,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 2,
    },
    value: { fontSize: 12, lineHeight: 18, color: c.ink },
    message: {
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 10,
      backgroundColor: c.well,
      color: c.ink,
      fontSize: 14,
      lineHeight: 22,
    },
    actions: {
      marginTop: 12,
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 8,
    },
  }),
);
