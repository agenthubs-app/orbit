import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { useEffect, useRef, useState } from "react";
import { Linking } from "react-native";
import { useRouter, type Href } from "expo-router";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import {
  useImportApi,
  newImportKey,
} from "../../../screens/add/import/import-api";
import { prepareLinkedInFile } from "../../../screens/add/import/import-device";
import { ContactsImportScreen } from "../../../screens/add/import/ImportScreens";
import type { AppGuideReturnTo } from "../../../view-models/guide-return-to";
import { NsCard } from "../../components";
import { NsText } from "../../NsText";
import { NsImportView } from "./NsImportView";
import { addCopy } from "./ns-network-add-model";

export function NsImportScreen({
  kind = "linkedin",
  returnTo = null,
}: {
  kind?: string;
  returnTo?: AppGuideReturnTo | null;
}) {
  const { language, t } = useOrbitLocale();
  const router = useRouter();
  const api = useImportApi();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [device, setDevice] = useState(false);
  const running = useRef(false);
  const mounted = useRef(true);
  const current = useRef(api);
  current.current = api;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const active = () => mounted.current && current.current === api;
  const cp = (
    key: Parameters<typeof addCopy>[1],
    params?: Record<string, string | number>,
  ) => addCopy(language, key, params);
  async function pick() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false,
        type:
          kind === "linkedin"
            ? [
                "text/csv",
                "text/comma-separated-values",
                "application/zip",
                "public.zip-archive",
              ]
            : [
                "text/vcard",
                "text/x-vcard",
                "public.vcard",
                "text/csv",
                "text/comma-separated-values",
              ],
      });
      if (result.canceled || !result.assets[0] || !active()) return;
      const asset = result.assets[0];
      const raw = (await new File(
        asset.uri,
      ).bytes()) as Uint8Array<ArrayBuffer>;
      const type = asset.name.toLowerCase().endsWith(".vcf") ? "vcard" : "csv";
      const prepared =
        type === "csv"
          ? prepareLinkedInFile(raw, asset.name)
          : { ok: true as const, bytes: raw, name: asset.name };
      if (!active()) return;
      if (!prepared.ok) {
        setError(t(prepared.reason));
        return;
      }
      const uploaded = await api.upload(
        prepared.bytes,
        prepared.name,
        type,
        newImportKey(),
      );
      if (!active()) return;
      if (!uploaded.ok) {
        const failure = uploaded.failure;
        const reason = failure.kind === "other" ? failure.reason : null;
        const key =
          failure.kind === "notImplemented"
            ? "add.import.errUnavailable"
            : reason === "too_large"
              ? "add.import.errTooLarge"
              : reason === "too_many_rows"
                ? "add.import.errTooMany"
                : reason === "empty" || reason === "NOTHING_TO_IMPORT"
                  ? "add.import.errEmpty"
                  : reason === "undecodable"
                    ? "add.import.errUndecodable"
                    : reason === "not_vcard"
                      ? "add.import.errNotVcard"
                      : "add.import.uploadFailed";
        setError(t(key));
        return;
      }
      router.replace({
        pathname: "/contacts/new/import/[importId]",
        params: {
          importId: uploaded.data.id,
          ...(returnTo ? { returnTo } : {}),
        },
      } as Href);
    } catch {
      if (active()) setError(t("add.import.uploadFailed"));
    } finally {
      running.current = false;
      if (active()) setBusy(false);
    }
  }
  if (device) return <ContactsImportScreen returnTo={returnTo} />;
  return (
    <NsImportView
      stage={1}
      title={cp(
        kind === "linkedin"
          ? "imLinkedinTitle"
          : kind === "csv"
            ? "imCsvTitle"
            : "imVcardTitle",
      )}
      source={
        kind === "linkedin"
          ? "LinkedIn"
          : kind === "csv"
            ? "CSV"
            : cp("imSourceVcard")
      }
      fileName=""
      count={0}
      exceptions={0}
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace("/contacts" as Href)
      }
      onPick={() => void pick()}
      onOpenLinkedIn={() =>
        void Linking.openURL(
          "https://www.linkedin.com/mypreferences/d/download-my-data",
        )
      }
      onContinue={() => undefined}
      {...(kind === "contacts" ? { onDevice: () => setDevice(true) } : {})}
      mapping={[]}
      preview={[]}
      tab="duplicate"
      onTab={() => undefined}
      totals={[]}
      totalHints={[]}
      rows={[]}
      autoMerged={0}
      onSeparate={() => undefined}
      onMerge={() => undefined}
      selected={0}
      add={0}
      merge={0}
      busy={busy}
      notice={
        error ? (
          <NsCard style={{ padding: 14 }}>
            <NsText accessibilityRole="alert">{error}</NsText>
          </NsCard>
        ) : undefined
      }
    />
  );
}
