import { useRouter, type Href } from "expo-router";
import { useRef, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";

import { UiPressable, useToast } from "../../../components/ui";
import { addDesignMock } from "../../../screens/add/add-design-mock";
import { CodeBoxes, normalizeCode, TEMPLATES } from "../../../screens/host/center-view";
import type { HostApi } from "../../../screens/host/host-api";
import type { HostT } from "../../../screens/host/host-model";
import { NsButton, NsSheet } from "../../controls";
import { HostText } from "../../host-components";

export function HostCenterCodeSheet({ visible, onClose, api, t, closeLabel }: {
  visible: boolean; onClose: () => void; api: HostApi; t: HostT; closeLabel: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const input = useRef<TextInput>(null);
  const busy = useRef(false);
  const [code, setCode] = useState("");
  const join = async () => {
    if (code.replace("-", "").length !== 8 || busy.current) return;
    busy.current = true;
    try {
      const response = await api.acceptInvite(code);
      if (!response.ok) { toast.error(t("appCodeInvalid")); return; }
      onClose();
      setCode("");
      router.push(response.data.href.replace(/^\/app(?=\/)/u, "") as Href);
    } finally { busy.current = false; }
  };
  return <NsSheet visible={visible} onClose={onClose} title={t("joinCohost")} closeLabel={closeLabel}
    testID="host-code-sheet" footer={<NsButton testID="host-code-join" label={t("jnJoin")} primary onPress={() => void join()} />}>
    <HostText kind="sub">{t("appCodeSub")}</HostText>
    <UiPressable accessibilityRole="button" accessibilityLabel={t("appCodeSub")} onPress={() => input.current?.focus()}>
      <CodeBoxes value={code} />
    </UiPressable>
    <TextInput ref={input} value={code} onChangeText={(text) => setCode(normalizeCode(text))}
      autoCapitalize="characters" autoCorrect={false} keyboardType="ascii-capable" autoFocus={visible}
      showSoftInputOnFocus={!addDesignMock("no-keyboard")} maxLength={9} accessibilityLabel={t("appCodeSub")}
      style={styles.hiddenInput} onSubmitEditing={() => void join()} />
  </NsSheet>;
}

export function HostCenterTemplateSheet({ visible, onClose, onPick, t, closeLabel }: {
  visible: boolean; onClose: () => void; onPick: (id: (typeof TEMPLATES)[number]["id"]) => void; t: HostT; closeLabel: string;
}) {
  return <NsSheet visible={visible} onClose={onClose} title={t("appTplTitle")} subtitle={t("appTplSub")}
    closeLabel={closeLabel} testID="host-template-sheet">
    {TEMPLATES.map((template) => <UiPressable key={template.id} accessibilityRole="button" onPress={() => onPick(template.id)}>
      <View style={styles.template}>
        <HostText kind="strong">{t(template.title)}</HostText>
        <HostText kind="sub">{t(template.sub)}</HostText>
      </View>
    </UiPressable>)}
    <HostText kind="sub">{t("appTplPc")}</HostText>
  </NsSheet>;
}

const styles = StyleSheet.create({
  hiddenInput: { position: "absolute", width: 1, height: 1, opacity: 0 },
  template: { paddingVertical: 8 },
});
