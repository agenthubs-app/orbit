import { NsManualView, NsManualInput } from "./NsManualView";
import { addCopy } from "./ns-network-add-model";
import { NsCard } from "../../components";
import { NsButton, NsSheet } from "../../controls";
import { NsText } from "../../NsText";
import { splitSignature } from "../../../api/compute/signature-split";
// R12 `contacts/new/manual` 手入力 (DESIGN §2.3, b11 A3 ①–④, App):
//   名前 (必須); 会社 (people's companies already in 人脈 as you type) and 業界 (the contact-edit
//   picker, primary industry only) always on the form (0146); あるといいもの chips — 出会った場所 (参加予定 / recent events, 紹介, その他), メモ (saved through the existing optional note field),
//   連絡先 (メール / 電話); the density the save would give;
//   duplicates checked as you type, a name alone included (same rule as cards + 同名):
//   いま入力中 / 人脈にいる人 with 統合する（おすすめ） — only the differing fields, one
//   choice each — or 別の人として保存;
//   保存 opens the person's page with 「人脈に追加しました · 手入力 [元に戻す]」 for 5 s
//   (元に戻す = the server's undo: within 10 minutes and untouched only).
// The sample account cannot save (403 SAMPLE_READ_ONLY): the page says so.
// 0146: what is typed is kept as a draft on this device (per server + account); the next open restores it
// with 「前回保存しなかった内容を戻しました [クリア]」; saving or クリア deletes it, and so does sign-out.
import { type Href, useRouter } from "expo-router";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import {
  Keyboard,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";

import type { IngestContactCandidateContract } from "../../../api/contract/business-card-batch";
import type { IndustryIdCode } from "../../../api/contract/industries";
import type {
  ManualContactFieldChoice,
  ManualContactMergeField,
  ManualContactOrganizationSuggestion,
} from "../../../api/contract/manual-contact";
import { INDUSTRY_CATALOG } from "../../../api/domain/industries";
import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { AppScreen } from "../../../components/AppScreen";
import {
  BottomSheet,
  Button,
  ConfirmDialog,
  FilterOption,
  Icon,
  MacTile,
  Radio,
  UiPressable,
  UiText,
  useToast,
} from "../../../components/ui";
import { createThemedStyles } from "../../../design/theme";
import { floatShadow } from "../../../design/tokens";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import type { MessageKey } from "../../../i18n/messages";
import {
  manualContactDraftStorage,
  type ManualDraftExtra,
} from "../../../storage/manual-contact-draft-storage";
import { IndustryPickerSheet } from "../../../screens/network/IndustryPickerSheet";
import { useAddApi } from "../../../screens/add/add-api";
import { addDesignMock } from "../../../screens/add/add-design-mock";
import {
  ManualSavedView,
  type ManualSaved,
} from "../../../screens/add/ManualSavedView";
import { Caption, FadeIn, KitHeadAction } from "../../../screens/add/add-ui";
import {
  createBody,
  defaultChoices,
  differingFields,
  duplicateCheckBody,
  EMPTY_MANUAL_FORM,
  eventChips,
  formDensity,
  formFingerprint,
  monthDay,
  newAddKey,
  type EventChip,
  type ManualDecision,
  type ManualForm,
} from "../../../screens/add/manual-model";

const DUPLICATE_DEBOUNCE_MS = 400;
const ORGANIZATION_DEBOUNCE_MS = 250;
const DRAFT_DEBOUNCE_MS = 500;

type Extra = ManualDraftExtra;
const EMPTY_FORM_KEY = JSON.stringify(EMPTY_MANUAL_FORM);

const FIELD_KEY: Record<ManualContactMergeField, MessageKey> = {
  displayName: "add.manual.name",
  email: "add.manual.email",
  organization: "add.manual.organization",
  phone: "add.manual.phone",
  role: "add.manual.role",
};

const deviceNow = () => new Date();

export function NsManualScreen({ now = deviceNow }: { now?: () => Date } = {}) {
  const router = useRouter();
  const api = useAddApi();
  const toast = useToast();
  const { t, language } = useOrbitLocale();
  const [mergeOpen, setMergeOpen] = useState(false);
  const [paste, setPaste] = useState<string | null>(null);
  const auth = useOrbitAuthSession();
  const server = useOrbitApiBaseUrl();
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [form, setForm] = useState<ManualForm>(EMPTY_MANUAL_FORM);
  const [open, setOpen] = useState<Set<Extra>>(() => new Set());
  const [candidates, setCandidates] = useState<
    IngestContactCandidateContract[]
  >([]);
  const [decision, setDecision] = useState<ManualDecision>({ kind: "none" });
  const [organizations, setOrganizations] = useState<
    ManualContactOrganizationSuggestion[]
  >([]);
  const [orgFocused, setOrgFocused] = useState(false);
  // The company the person just chose (a suggestion or 「新しく登録」): the list stays closed until they edit it.
  const [orgChosen, setOrgChosen] = useState<string | null>(null);
  const [events, setEvents] = useState<EventChip[]>([]);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<
    "name" | "review" | "sample" | "failed" | null
  >(null);
  const key = useRef<{ fingerprint: string; key: string } | null>(null);
  // Simulator QA M1: a chip that adds a field moves the keyboard there (or closes it when the field has no text box),
  // so typing no longer runs on into 名前.
  const [justOpened, setJustOpened] = useState<Extra | null>(null);
  const emailInput = useRef<TextInput>(null);
  const mounted = useRef(true);
  // Set on every mount: Fast Refresh and StrictMode re-run effects, and a ref left false would drop answers.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [industryOpen, setIndustryOpen] = useState(false);

  // 0146 下書き: restored once per account; what the person types before it loads wins. Autosave starts after the load.
  const draftScope = useMemo(
    () =>
      auth.actorId && server.ready
        ? { accountId: auth.actorId, server: server.baseUrl }
        : null,
    [auth.actorId, server.baseUrl, server.ready],
  );
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [restored, setRestored] = useState(false);
  const touched = useRef(false);
  const pendingDraft = useRef<(() => void) | null>(null);
  useEffect(() => {
    setDraftLoaded(false);
    if (!draftScope) return;
    let active = true;
    void manualContactDraftStorage
      .load(draftScope)
      .catch(() => null)
      .then((stored) => {
        if (!active || !mounted.current) return;
        setDraftLoaded(true);
        if (!stored || touched.current) return;
        setForm(stored.form);
        setOpen(new Set(stored.open));
        setRestored(true);
      });
    return () => {
      active = false;
    };
  }, [draftScope]);
  useEffect(() => {
    if (!draftScope || !draftLoaded) return;
    const empty = JSON.stringify(form) === EMPTY_FORM_KEY;
    const draft = { form, open: [...open], savedAt: new Date().toISOString() };
    const write = () => {
      pendingDraft.current = null;
      void (
        empty
          ? manualContactDraftStorage.clear(draftScope)
          : manualContactDraftStorage.save(draftScope, draft)
      ).catch(() => undefined);
    };
    pendingDraft.current = write;
    const timer = setTimeout(write, DRAFT_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [draftScope, draftLoaded, form, open]);
  // Leaving within the debounce still keeps what was typed last.
  useEffect(() => () => pendingDraft.current?.(), []);

  useEffect(() => {
    void api.listEvents().then((list) => {
      if (mounted.current) setEvents(eventChips(list, now()));
    });
  }, [api, now]);

  // Duplicates as you type (a name alone is checked too): the same rule the cards use, plus 同名.
  const checkBody = duplicateCheckBody(form);
  const checkKey = JSON.stringify(checkBody);
  useEffect(() => {
    if (!checkBody) {
      setCandidates([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void api
        .checkManualDuplicates(checkBody, controller.signal)
        .then((result) => {
          if (!mounted.current || controller.signal.aborted) return;
          setCandidates(result.ok ? [...result.data.candidates] : []);
        });
    }, DUPLICATE_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [api, checkKey]);

  // The decision belongs to the candidate shown: a different first candidate asks again.
  const candidate = candidates[0] ?? null;
  useEffect(() => {
    setDecision((current) =>
      current.kind === "merge" && current.contactId !== candidate?.contactId
        ? { kind: "none" }
        : current,
    );
  }, [candidate?.contactId]);

  const orgQuery = form.organization.trim();
  useEffect(() => {
    if (!orgQuery || !orgFocused) {
      setOrganizations([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void api
        .suggestOrganizations(orgQuery, controller.signal)
        .then((result) => {
          if (mounted.current && !controller.signal.aborted)
            setOrganizations(
              result.ok ? result.data.organizations.slice(0, 5) : [],
            );
        });
    }, ORGANIZATION_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [api, orgFocused, orgQuery]);

  const set = <K extends keyof ManualForm>(field: K, value: ManualForm[K]) => {
    touched.current = true;
    setForm((current) => ({ ...current, [field]: value }));
    setProblem(null);
  };
  const toggle = (extra: Extra) => {
    touched.current = true;
    setOpen((current) => new Set(current).add(extra));
    setJustOpened(extra);
  };
  useEffect(() => {
    if (!justOpened) return;
    const input = justOpened === "contact" ? emailInput.current : null;
    if (input) input.focus();
    else Keyboard.dismiss();
    setJustOpened(null);
  }, [justOpened]);
  const differing = useMemo(
    () => (candidate ? differingFields(candidate, form) : []),
    [candidate, form],
  );

  // クリア: the restored draft goes, on the form and on the device.
  function clearDraft() {
    setForm(EMPTY_MANUAL_FORM);
    setOpen(new Set());
    setCandidates([]);
    setDecision({ kind: "none" });
    setOrgChosen(null);
    setProblem(null);
    setRestored(false);
    key.current = null;
    if (draftScope)
      void manualContactDraftStorage.clear(draftScope).catch(() => undefined);
  }

  async function save() {
    if (saving) return;
    if (!form.displayName.trim()) {
      setProblem("name");
      return;
    }
    if (candidate && decision.kind === "none") {
      setMergeOpen(false);
      setProblem("review");
      return;
    }
    const fingerprint = formFingerprint(form, decision);
    if (key.current?.fingerprint !== fingerprint)
      key.current = { fingerprint, key: newAddKey("manual") };
    setSaving(true);
    setProblem(null);
    const snapshot = form;
    const result = await api.saveManual({
      ...createBody(form, decision, key.current.key),
      ...(form.note.trim() ? { note: form.note.trim() } : {}),
    });
    if (!mounted.current) return;
    setSaving(false);
    if (!result.ok) {
      setProblem(result.failure.kind === "sample" ? "sample" : "failed");
      return;
    }
    const answer = result.data;
    if (answer.outcome === "duplicate_review" || !answer.contactId) {
      setCandidates([...(answer.candidates ?? [])]);
      setDecision({ kind: "none" });
      setMergeOpen(false);
      setProblem("review");
      return;
    }
    setMergeOpen(false);
    const contactId = answer.contactId;
    if (draftScope)
      void manualContactDraftStorage.clear(draftScope).catch(() => undefined);
    setRestored(false);
    setForm(EMPTY_MANUAL_FORM);
    setOpen(new Set());
    setCandidates([]);
    setDecision({ kind: "none" });
    key.current = null;
    if (answer.outcome === "merged") {
      // Push (not replace): this page stays underneath.
      router.push(`/contacts/${encodeURIComponent(contactId)}` as Href);
      toast.success(t("add.manual.mergedToast"), {
        sub: snapshot.displayName.trim(),
      });
      return;
    }
    // A3: open the contact; the existing server undo remains on the toast.
    router.push(`/contacts/${encodeURIComponent(contactId)}` as Href);
    toast.success(t("add.manual.addedToast"), {
      sub: snapshot.displayName.trim(),
      undo: () => void undoSaved(contactId, snapshot),
    });
  }

  // 元に戻す (simulator walkthrough fix): the server can take a few seconds, so say so at once;
  // the answer is always reported (the toast lives at the root, so it shows even if this page
  // has gone); the form comes back only while this page is still there, and dismissTo returns to
  // it whether the person's page is still on top or the person already went back by themselves.
  async function undoSaved(contactId: string, snapshot: ManualForm) {
    const request = api.undoManual(contactId).catch(() => null);
    // The toast closes itself right after this callback returns; show 元に戻しています… just after that.
    await Promise.resolve();
    toast.info(t("add.manual.undoing"));
    const undone = await request;
    if (!undone?.ok) {
      const expired =
        undone?.failure.kind === "other" && undone.failure.status === 409;
      toast.error(
        t(expired ? "add.manual.undoExpired" : "add.manual.undoFailed"),
      );
      return;
    }
    if (mounted.current) {
      setForm(snapshot);
      router.dismissTo("/contacts/new/manual" as Href);
    }
    toast.info(t("add.manual.undoneToast"));
  }

  const cp = (
    key: Parameters<typeof addCopy>[1],
    params?: Record<string, string | number>,
  ) => addCopy(language, key, params);
  const update = (patch: Partial<ManualForm>) => {
    touched.current = true;
    setForm((v) => ({ ...v, ...patch }));
    setProblem(null);
  };
  const issue =
    problem === "name"
      ? t("add.manual.nameMissing")
      : problem === "review"
        ? t("add.manual.reviewNeeded")
        : problem === "sample"
          ? cp("sampleBlocked")
          : problem === "failed"
            ? t("add.manual.saveFailed")
            : null;
  return (
    <NsManualView
      form={form}
      events={events}
      candidate={candidate}
      decision={decision}
      organization={organizations[0] ?? null}
      onChange={(patch) => {
        update(patch);
        if (patch.organization !== undefined) {
          setOrgFocused(true);
          setOrgChosen(null);
        }
      }}
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace("/contacts" as Href)
      }
      onSave={() => void save()}
      onPaste={() => setPaste("")}
      onSeparate={() => {
        setDecision({ kind: "separate" });
        setMergeOpen(false);
      }}
      onMerge={() => {
        if (candidate) {
          setDecision({
            kind: "merge",
            contactId: candidate.contactId,
            choices: defaultChoices(differing),
          });
          setMergeOpen(true);
        }
      }}
      onStopMerge={() => {
        setDecision({ kind: "none" });
        setMergeOpen(false);
      }}
      onChoice={(field, value) =>
        setDecision((d) =>
          d.kind === "merge"
            ? { ...d, choices: { ...d.choices, [field]: value } }
            : d,
        )
      }
      mergeOpen={mergeOpen}
      busy={saving}
      industry={
        form.primaryIndustryId
          ? (INDUSTRY_CATALOG.find((i) => i.id === form.primaryIndustryId)
              ?.labels[language] ?? "")
          : cp("industryPick")
      }
      onIndustry={() => setIndustryOpen(true)}
      notice={
        issue || restored ? (
          <NsCard style={{ padding: 14 }}>
            {issue ? <NsText accessibilityRole="alert">{issue}</NsText> : null}
            {restored ? (
              <>
                <NsText>{t("add.manual.draftRestored")}</NsText>
                <NsButton
                  label={t("add.manual.draftClear")}
                  onPress={clearDraft}
                />
              </>
            ) : null}
          </NsCard>
        ) : undefined
      }
      sheet={
        <>
          {industryOpen ? (
            <IndustryPickerSheet
              visible={industryOpen}
              onClose={() => setIndustryOpen(false)}
              role={form.role}
              primary={form.primaryIndustryId}
              secondary={null}
              seniority={null}
              primaryOnly
              onDone={(value) => {
                update({
                  primaryIndustryId:
                    value.primaryIndustryId as IndustryIdCode | null,
                });
                setIndustryOpen(false);
              }}
            />
          ) : null}
          <NsSheet
            visible={paste !== null}
            title={cp("paste")}
            closeLabel={cp("cancel")}
            onClose={() => setPaste(null)}
            footer={
              <>
                <NsButton label={cp("cancel")} onPress={() => setPaste(null)} />
                <NsButton
                  label={cp("pasteApply")}
                  primary
                  disabled={!paste?.trim()}
                  onPress={() => {
                    const patch: Partial<ManualForm> = {};
                    for (const span of splitSignature(paste ?? "")) {
                      if (
                        [
                          "displayName",
                          "organization",
                          "role",
                          "email",
                          "phone",
                        ].includes(span.field)
                      )
                        patch[span.field as "displayName"] = span.value;
                    }
                    update(patch);
                    setPaste(null);
                  }}
                />
              </>
            }
          >
            <NsManualInput
              multiline
              label={cp("pastePlaceholder")}
              value={paste ?? ""}
              onChangeText={setPaste}
            />
          </NsSheet>
        </>
      }
    />
  );
}
