import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "../../../components/ui/Icon";
import { AuthBrand, AuthButton, AuthText } from "../../auth-components";
import { NsCard } from "../../components";
import { useNsFontsReady } from "../../NsText";
import { createNsStyles } from "../../theme";
import { nsAuthCopy, type NsAuthLanguage, type NsVerifyState } from "./ns-auth-model";

const descriptions = {
  done: ["check", "vDoneT", "vDoneS"],
  expired: ["clock", "vExpT", "vExpS"],
  fail: ["refresh", "vFailT", "vFailS"],
} as const;

export function NsVerifyEmailView({ state, language, onLogin, onRetry }: {
  state: NsVerifyState; language: NsAuthLanguage; onLogin: () => void; onRetry: () => void;
}) {
  const { s, c } = useStyles();
  const ready = useNsFontsReady();
  const [icon, heading, description] = descriptions[state];
  const done = state === "done";
  return <SafeAreaView edges={["top"]} style={s.screen}>
    {ready ? <>
      <AuthBrand label={nsAuthCopy(language, "brand")} />
      <NsCard style={s.card}>
        <View style={[s.icon, done && s.success]}>
          <Icon name={icon} color={done ? "#FFFFFF" : c.ink2} size={24} strokeWidth={2.6} />
        </View>
        <AuthText accessibilityRole="header" style={[s.title, state === "expired" && s.chromeCenter]}>{nsAuthCopy(language, heading)}</AuthText>
        <AuthText style={[s.subtitle, state !== "fail" && s.chromeCenter]}>{nsAuthCopy(language, description)}</AuthText>
        {!done ? <View style={s.action}>
          <AuthButton primary label={nsAuthCopy(language, state === "expired" ? "login" : "retry")}
            onPress={state === "expired" ? onLogin : onRetry} />
        </View> : null}
      </NsCard>
    </> : null}
  </SafeAreaView>;
}

const useStyles = createNsStyles(c => StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.pg, paddingTop: 8, paddingHorizontal: 14, gap: 10 },
  card: { paddingTop: 30, paddingBottom: 20, paddingHorizontal: 22, gap: 6, alignItems: "center" },
  icon: { width: 52, height: 52, borderRadius: 26, marginBottom: 4, backgroundColor: c.well, justifyContent: "center", alignItems: "center" },
  success: { backgroundColor: c.acc },
  title: { fontSize: 18, lineHeight: 26, fontWeight: "600", textAlign: "center" },
  subtitle: { color: c.ink2, fontSize: 12, lineHeight: 18, textAlign: "center" },
  chromeCenter: { transform: [{ translateX: 1 / 3 }] },
  action: { marginTop: 12, alignSelf: "stretch" },
}));
