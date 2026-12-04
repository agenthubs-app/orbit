import { IndustryPickerSheet } from "../../../screens/network/IndustryPickerSheet";
import { NsAddButton as NsDetailButton } from "../../network-add-components";
import {
  NsScanBatchView,
  type NsBatchRow,
  type NsBatchStat,
} from "./NsScanBatchView";
import { NsScanReviewView } from "./NsScanReviewView";
import { NsManualInput } from "./NsManualView";
import {
  addCopy,
  nsScanEnrichment,
  nsEditScanField,
  nsPickScanField,
} from "./ns-network-add-model";
import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { appendAppGuideReturnTo } from "../../../view-models/guide-return-to";
import { NsCard } from "../../components";
import { NsText } from "../../NsText";
import { NsChip } from "../../controls";
import { NsDetailField } from "../../network-detail-components";
import { NsAddFrame } from "../../network-add-components";
// R12 `contacts/new/scan/[batchId]` (DESIGN §2.2 steps 4–7, b11 A1 ③④⑤, b9 A1 / A2 ④, b1 B6, App):
//   読み取り中 — each card: name / 読み取り中 / 重複 / 推測あり / 読み取れず; 閉じても続きます;
//   自動で人脈へ — when reading is over, every card the shared rule clears goes through the
//     existing confirm endpoint once (identical → merged; W0015 cards with an event
//     candidate, similar / 同名 duplicates and 要確認 stay for the person);
//   まとめて確認 — 重複 / 要確認 / そのまま追加 tiles, one 会った場所 for the batch, 既存 / 今回
//     side by side with 統合する / 別人として追加, 要確認 grouped by issue code with the fields,
//     読み取れず with 撮り直す (replace, camera single shot) / 手入力で補う (manual-entry,
//     pre-filled) / スキップ, 「N人を人脈に追加」 and あとで;
//   完成 — 新しく追加 / 既存と統合 / 読み取れず (never counted as added), the plan line.
// Closing the app keeps reading on the server; the automatic pass runs when this page opens again (§9 #8).
import { type Href, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNsPushPermissionPrompt } from "../app-diff/useNsPushPermissionPrompt";
import { StyleSheet, View } from "react-native";

import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type { PreparedBatchImage } from "../../../api/batch-images";
import { planTaskSegmentHref } from "../../../api/compute/plan-href";
import type {
  IngestBatchDetailContract,
  IngestContactCandidateContract,
} from "../../../api/contract/business-card-batch";
import type { SecondaryIndustryIdCode } from "../../../api/contract/industries";
import {
  industryLabel,
  isIndustryIdCode,
  secondaryIndustryLabel,
} from "../../../api/domain/industries";
import { AppScreen } from "../../../components/AppScreen";
import {
  ActionSheet,
  BottomSheet,
  Button,
  Card,
  Chip,
  FilterOption,
  Icon,
  IconButton,
  MacTile,
  ProgressBar,
  RetryCard,
  Skeleton,
  TextField,
  UiPressable,
  UiText,
} from "../../../components/ui";
import { createThemedStyles } from "../../../design/theme";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import type { MessageKey } from "../../../i18n/messages";
import {
  reconcileBusinessCardReviewCard,
  type BusinessCardConflictField,
  type BusinessCardReviewCardDraft,
  type BusinessCardReviewFields,
} from "../../../view-models/business-card-batch";
import {
  ingestCards,
  type IngestCard,
} from "../../../view-models/business-card-ingest";
import type { AppGuideReturnTo } from "../../../view-models/guide-return-to";
import {
  EMPTY_ATTRIBUTION,
  useAddApi,
  type BatchAttribution,
} from "../../../screens/add/add-api";
import {
  EMPTY_LEDGER,
  readScanLedger,
  writeScanLedger,
  type ScanLedger,
} from "../../../screens/add/add-storage";
import {
  Body,
  Caption,
  CountTiles,
  DensityBar,
  FadeIn,
  SectionTitle,
  useAddStyles,
} from "../../../screens/add/add-ui";
import { KitChip, KitEmo } from "../../../screens/plan/plan-kit";
import { UnifiedReviewApp } from "../../../screens/add/UnifiedReviewApp";
import {
  KIT_FOOT_SPACE,
  KitBar,
  KitBigNums,
  KitCardRow,
  KitDensityStack,
  KitErrCard,
  KitFoot,
  KitNg,
  KitOk,
  KitSpin,
  useScanKitStyles,
} from "../../../screens/add/scan-kit";
import { newAddKey } from "../../../screens/add/manual-model";
import {
  AfterSteps,
  CameraPermissionPanel,
  CardCameraPane,
} from "../../../screens/add/ScanCaptureScreen";
import {
  autoEligible,
  buildScanView,
  cardMatchFields,
  confirmBlock,
  confirmBody,
  confirmSeed,
  confirmTarget,
  initialEnrichment,
  ISSUE_GROUP_ORDER,
  lookupTargets,
  metEventFor,
  replaceTarget,
  retryTarget,
  type EnrichmentDraft,
  type ScanBatchView,
  type ScanCardKind,
  type ScanCardView,
  type ScanIssueGroup,
} from "../../../screens/add/scan-batch-model";
import { EMPTY_TRAY } from "../../../screens/add/scan-capture-model";
import { scanDesignFor } from "../../../screens/add/scan-design-fixtures";
import {
  forgetScanUpload,
  runScanUpload,
  scanUploadState,
  subscribeScanUpload,
  type ScanUploadState,
} from "../../../screens/add/scan-upload-queue";
import {
  pickCardImages,
  preparedImageBytes,
  useCameraAccess,
} from "../../../screens/add/scan-media";

const POLL_MS = 3000;
const DENSITY_LABEL = {
  1: "add.doors.density1",
  2: "add.doors.density2",
  3: "add.doors.density3",
} as const;
const LOOKUP_DEBOUNCE_MS = 350;

type SettleResult =
  | "created"
  | "merged"
  | "duplicate"
  | "blocked"
  | "failed"
  | "skipped";

const KIND_CHIP: Partial<
  Record<
    ScanCardKind,
    { key: MessageKey; tone: "lav" | "apricot" | "coral" | "neutral" | "ok" }
  >
> = {
  added: { key: "add.batch.stateAdded", tone: "ok" },
  duplicate: { key: "add.batch.stateDuplicate", tone: "lav" },
  failed: { key: "add.batch.stateFailed", tone: "coral" },
  guess: { key: "add.batch.stateGuess", tone: "apricot" },
  queued: { key: "add.batch.stateQueued", tone: "neutral" },
  reading: { key: "add.batch.stateReading", tone: "neutral" },
  skipped: { key: "add.batch.stateSkipped", tone: "neutral" },
  uploading: { key: "add.batch.stateUploading", tone: "neutral" },
};

const GROUP_KEY: Record<ScanIssueGroup, MessageKey> = {
  enrichment: "add.batch.groupEnrichment",
  format: "add.batch.groupFormat",
  misread: "add.batch.groupMisread",
  name: "add.batch.groupName",
  orgSuffix: "add.batch.groupOrgSuffix",
  other: "add.batch.groupOther",
  sides: "add.batch.groupSides",
};

const MATCH_KEY: Record<string, MessageKey> = {
  email: "add.batch.matchedEmail",
  name: "add.batch.matchedName",
  name_organization: "add.batch.matchedNameOrg",
  phone: "add.batch.matchedPhone",
};

const FIELD_KEY: Record<
  "displayName" | "organization" | "role" | "email" | "phone",
  MessageKey
> = {
  displayName: "add.batch.fieldName",
  email: "add.batch.fieldEmail",
  organization: "add.batch.fieldOrganization",
  phone: "add.batch.fieldPhone",
  role: "add.batch.fieldRole",
};
const EDIT_FIELDS = [
  "displayName",
  "organization",
  "role",
  "email",
  "phone",
] as const;

const activeCard = (card: IngestCard) =>
  card.items.some((item) =>
    ["extracted", "terminal_failed", "queued", "processing"].includes(
      item.status,
    ),
  );

export function NsScanBatchScreen({
  batchId,
  returnTo = null,
}: {
  batchId: string;
  returnTo?: AppGuideReturnTo | null;
}) {
  // 本机像素门禁的只读演示（scan-design-fixtures）：开发包 + 开关下 design-* 用示例数据，不读服务器。
  const design = useMemo(() => scanDesignFor(batchId), [batchId]);

  const api = useAddApi();
  const router = useRouter();
  const { t, language } = useOrbitLocale();
  const { styles } = useAddStyles();
  const auth = useOrbitAuthSession();
  const base = useOrbitApiBaseUrl();
  const ownerId = auth.actorId ?? null;
  const pushPrompt = useNsPushPermissionPrompt();
  const noteRegistered = pushPrompt.noteRegistered;
  const [detail, setDetail] = useState<IngestBatchDetailContract | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [drafts, setDrafts] = useState<
    Record<string, BusinessCardReviewCardDraft>
  >({});
  const [enrichment, setEnrichment] = useState<Record<string, EnrichmentDraft>>(
    {},
  );
  const edited = useRef(new Set<string>());
  const [matches, setMatches] = useState<
    Record<string, IngestContactCandidateContract | null>
  >({});
  const matchKeys = useRef<Record<string, string>>({});
  // R12 review m9: cards whose duplicate lookup failed — never added automatically.
  const lookupFailed = useRef(new Set<string>());
  const [attribution, setAttribution] = useState<BatchAttribution | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<
    string | null | undefined
  >(design?.selectedEventId);
  const [ledger, setLedger] = useState<ScanLedger>(EMPTY_LEDGER);
  const ledgerRef = useRef<ScanLedger>(EMPTY_LEDGER);
  const autoAttempted = useRef(new Set<string>());
  const [autoRunning, setAutoRunning] = useState(false);
  const [writtenEvents, setWrittenEvents] = useState<string[]>([]);
  const intents = useRef<Record<string, { seed: string; id: string }>>({});
  const [now, setNow] = useState(() => Date.now());
  const [retake, setRetake] = useState<string | null>(null);
  const [replaceFailed, setReplaceFailed] = useState(false);
  const [industryOpen, setIndustryOpen] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);
  const [reviewQueue, setReviewQueue] = useState<string[]>([]);
  const [listMode, setListMode] = useState(false);
  const [separate, setSeparate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const mounted = useRef(true);
  const loading = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const again = useRef(false);
  const load = useCallback(async (): Promise<void> => {
    // One read at a time; a read asked for meanwhile runs right after (never dropped).
    if (design) return;
    if (loading.current) {
      again.current = true;
      return;
    }
    loading.current = true;
    try {
      const result = await api.getBatch(batchId, ownerId);
      if (!mounted.current) return;
      setNow(Date.now());
      if (!result.ok) {
        setLoadFailed(true);
        return;
      }
      setLoadFailed(false);
      const next = result.data;
      setDetail(next);
      const cards = ingestCards(next);
      setDrafts((current) => {
        const out: Record<string, BusinessCardReviewCardDraft> = {};
        for (const card of cards)
          if (activeCard(card))
            out[card.cardId] = reconcileBusinessCardReviewCard(
              card.items,
              current[card.cardId],
            );
        return out;
      });
      setEnrichment((current) => {
        const out: Record<string, EnrichmentDraft> = {};
        for (const card of cards)
          if (activeCard(card))
            out[card.cardId] =
              edited.current.has(card.cardId) && current[card.cardId]
                ? current[card.cardId]!
                : nsScanEnrichment(initialEnrichment(card.items));
        return out;
      });
    } finally {
      loading.current = false;
      if (again.current && mounted.current) {
        again.current = false;
        await load();
      }
    }
  }, [api, batchId, design, ownerId]);

  useEffect(() => {
    void load();
    void readScanLedger(batchId).then((stored) => {
      if (!mounted.current) return;
      ledgerRef.current = stored;
      setLedger(stored);
    });
  }, [batchId, load]);

  // R12 review m7: photos still going up from the camera page (the queue keeps going when that page closes).
  const [upload, setUpload] = useState<ScanUploadState | null>(() =>
    scanUploadState(ownerId, batchId),
  );
  useEffect(
    () =>
      subscribeScanUpload(ownerId, batchId, (state) => {
        if (!mounted.current) return;
        setUpload(state);
        if (state.finished) {
          forgetScanUpload(ownerId, batchId);
          void load();
        }
      }),
    [batchId, load, ownerId],
  );

  const status = detail?.batch.status ?? null;
  useEffect(() => {
    if (status !== "collecting" && status !== "processing") return;
    const timer = setInterval(() => void load(), POLL_MS);
    return () => clearInterval(timer);
  }, [load, status]);

  // W0015: the batch's event candidates, read once reading is over. A failure is retried
  // once, then treated as "no candidates" — the automatic pass never waits forever.
  useEffect(() => {
    if (
      attribution ||
      (status !== "ready_for_review" && status !== "completed")
    )
      return;
    let alive = true;
    void (async () => {
      let result = await api.attribution(batchId);
      if (!result.ok && alive) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        if (alive) result = await api.attribution(batchId);
      }
      if (alive) setAttribution(result.ok ? result.data : EMPTY_ATTRIBUTION);
    })();
    return () => {
      alive = false;
    };
  }, [api, attribution, batchId, status]);

  useEffect(() => {
    if (!attribution || selectedEventId !== undefined) return;
    const candidates = new Set(
      Object.values(attribution.cards).filter(Boolean),
    );
    setSelectedEventId(
      attribution.events.find((event) => candidates.has(event.eventId))
        ?.eventId ?? null,
    );
  }, [attribution, selectedEventId]);

  // 「可能是同一个人」: looked up for every card still waiting, again when its fields change.
  const cards = useMemo(() => (detail ? ingestCards(detail) : []), [detail]);
  const targets = useMemo(
    () =>
      status === "ready_for_review" || status === "processing"
        ? lookupTargets(cards, drafts)
        : [],
    [cards, drafts, status],
  );
  const keyOf = (draft: BusinessCardReviewCardDraft) =>
    JSON.stringify(cardMatchFields(draft));
  const matchesReady = targets.every(
    (card) =>
      matchKeys.current[card.cardId] === keyOf(drafts[card.cardId]!) &&
      card.cardId in matches,
  );
  useEffect(() => {
    const stale = targets.filter(
      (card) =>
        matchKeys.current[card.cardId] !== keyOf(drafts[card.cardId]!) ||
        !(card.cardId in matches),
    );
    if (!stale.length) return;
    const timer = setTimeout(() => {
      const request = stale.map((card) => ({
        cardId: card.cardId,
        fields: cardMatchFields(drafts[card.cardId]!),
      }));
      void api.duplicates(batchId, request).then((result) => {
        if (!mounted.current) return;
        for (const entry of request) {
          matchKeys.current[entry.cardId] = JSON.stringify(entry.fields);
          if (result.ok) lookupFailed.current.delete(entry.cardId);
          else lookupFailed.current.add(entry.cardId);
        }
        // A failed lookup never blocks the page, but those cards wait for the person (R12 review m9:
        // the confirm endpoint does not check 同名, so it cannot be the safety net).
        setMatches((current) => {
          const next = { ...current };
          for (const entry of request)
            next[entry.cardId] = result.ok
              ? (result.data[entry.cardId] ?? null)
              : null;
          return next;
        });
      });
    }, LOOKUP_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [api, batchId, drafts, matches, targets]);

  const remember = useCallback(
    (cardId: string, source: "auto" | "user", merged: boolean) => {
      const current = ledgerRef.current;
      const next: ScanLedger = {
        auto:
          source === "auto"
            ? [...new Set([...current.auto, cardId])]
            : current.auto,
        merged: merged
          ? [...new Set([...current.merged, cardId])]
          : current.merged.filter((id) => id !== cardId),
        user:
          source === "user"
            ? [...new Set([...current.user, cardId])]
            : current.user,
      };
      ledgerRef.current = next;
      setLedger(next);
      void writeScanLedger(batchId, next);
    },
    [batchId],
  );

  const confirmCard = useCallback(
    async (
      card: IngestCard,
      options: {
        allowDuplicate?: boolean;
        mergeInto?: string | null;
        metEventId?: string | null;
      },
      source: "auto" | "user",
    ): Promise<SettleResult> => {
      const draft = drafts[card.cardId];
      const extra = enrichment[card.cardId];
      if (!draft || !extra || confirmBlock(draft, extra)) return "blocked";
      const seed = confirmSeed(card, draft, extra, options);
      const known = intents.current[card.cardId];
      const intentId =
        known && known.seed === seed ? known.id : newAddKey("confirm");
      intents.current[card.cardId] = { id: intentId, seed };
      const target = confirmTarget(card);
      const result = await api.confirmCard(
        batchId,
        target.itemId,
        target.manual,
        confirmBody(card, draft, extra, intentId, options),
      );
      if (!mounted.current) return "failed";
      if (!result.ok) return "failed";
      if (result.data.kind === "duplicate") {
        // The server found a candidate this page had not: show it in 重複 (never added twice).
        const candidate = result.data.candidate;
        if (candidate) {
          matchKeys.current[card.cardId] = keyOf(draft);
          setMatches((current) => ({ ...current, [card.cardId]: candidate }));
        }
        return "duplicate";
      }
      const metEventId = result.data.metEventId;
      if (metEventId)
        setWrittenEvents((current) => [...new Set([...current, metEventId])]);
      remember(card.cardId, source, result.data.kind === "merged");
      // F 画板 3：名刺登録累计满 3 枚才问一次通知（只算新加的人）。
      if (result.data.kind === "created") noteRegistered(1);
      return result.data.kind;
    },
    [api, batchId, drafts, enrichment, remember, noteRegistered],
  );

  const input = {
    attribution,
    autoAttempted: autoAttempted.current,
    autoRunning,
    detail,
    drafts,
    enrichment,
    ledger,
    loadFailed,
    lookupFailed: lookupFailed.current,
    matches,
    matchesReady,
    now,
    selectedEventId: selectedEventId ?? null,
  };
  const view = design?.view ?? buildScanView(input);
  const reviewQueueKey =
    view.phase === "review"
      ? view.cards
          .filter((c) => c.section !== null)
          .map((c) => c.cardId)
          .join("|")
      : "";
  useEffect(() => {
    if (reviewQueueKey)
      setReviewQueue((prev) => [
        ...new Set([...prev, ...reviewQueueKey.split("|")]),
      ]);
  }, [reviewQueueKey]);

  // 自動で人脈へ: when reading is over and the lookups are known, every card waiting at that
  // moment is decided once by the shared rule; the eligible ones go through the same confirm
  // endpoint as a manual confirmation. A card the person then edits is never added behind
  // their back (a card read again after 撮り直す is decided when it comes back).
  const [, setConsidered] = useState(0);
  const autoReady =
    detail?.batch.status === "ready_for_review" &&
    matchesReady &&
    attribution !== null;
  const waitingKey = targets.map((card) => card.cardId).join(",");
  useEffect(() => {
    if (!autoReady || autoRunning) return;
    const eligible = autoEligible(input);
    for (const card of targets) autoAttempted.current.add(card.cardId);
    if (!eligible.length) {
      setConsidered((value) => value + 1);
      return;
    }
    setAutoRunning(true);
    void (async () => {
      for (const entry of eligible) {
        const card = cards.find(
          (candidate) => candidate.cardId === entry.cardId,
        );
        if (card)
          await confirmCard(card, { mergeInto: entry.mergeInto }, "auto").catch(
            () => "failed" as const,
          );
      }
      await load();
      if (mounted.current) setAutoRunning(false);
    })();
    // waitingKey stands for the waiting cards (targets is a new array every render).
  }, [autoReady, autoRunning, waitingKey]);

  const settle = useCallback(
    async (
      cardId: string,
      kind: "confirm" | "merge" | "separate" | "skip",
    ): Promise<SettleResult> => {
      const card = cards.find((candidate) => candidate.cardId === cardId);
      if (!card) return "failed";
      if (kind === "skip") {
        const result = await api.skipCard(batchId, card.front.id);
        return result.ok ? "skipped" : "failed";
      }
      const candidate = matches[cardId] ?? null;
      return confirmCard(
        card,
        {
          allowDuplicate: kind === "separate",
          mergeInto: kind === "merge" && candidate ? candidate.contactId : null,
          metEventId: metEventFor(cardId, attribution, selectedEventId ?? null),
        },
        "user",
      );
    },
    [api, attribution, batchId, cards, confirmCard, matches, selectedEventId],
  );

  const setDraft = (cardId: string, next: BusinessCardReviewCardDraft) =>
    setDrafts((current) => ({ ...current, [cardId]: next }));
  const setEnrichmentFor = (cardId: string, next: EnrichmentDraft) => {
    edited.current.add(cardId);
    setEnrichment((current) => ({ ...current, [cardId]: next }));
  };

  async function replaceWith(
    cardId: string,
    image: PreparedBatchImage,
  ): Promise<boolean> {
    const card = cards.find((candidate) => candidate.cardId === cardId);
    const target = card ? replaceTarget(card) : null;
    if (!target) return false;
    try {
      const bytes = await preparedImageBytes(image);
      const result = await api.replaceItem(
        batchId,
        target,
        bytes,
        image.mimeType,
      );
      await load();
      return result.ok;
    } catch {
      return false;
    }
  }

  if (retake) {
    return (
      <RetakeCamera
        onClose={() => setRetake(null)}
        onShot={async (image) => {
          const cardId = retake;
          setRetake(null);
          const ok = await replaceWith(cardId, image);
          if (mounted.current) setReplaceFailed(!ok);
          return ok;
        }}
      />
    );
  }

  const cp = (
    key: Parameters<typeof addCopy>[1],
    params?: Record<string, string | number>,
  ) => addCopy(language, key, params);
  const close = () => router.replace((returnTo ?? "/contacts") as Href),
    scan = () =>
      router.replace(
        appendAppGuideReturnTo("/contacts/new/scan", returnTo) as Href,
      );
  const pending = view.cards.filter((c) => c.section !== null);
  const current = pending.find((c) => c.cardId === focus) ?? pending[0];
  const reviewing = view.phase === "review" && !listMode && Boolean(current);
  const openCard = (id: string) => {
    setFocus(id);
    setListMode(false);
    setSeparate(false);
    setProblem(null);
  };
  const kindKey = {
    added: "stAdded",
    duplicate: "stDup",
    guess: "stGuess",
    failed: "stFailed",
    reading: "stReading",
    queued: "stQueued",
    uploading: "stUploading",
    ready: "stOk",
    skipped: "stSkipped",
  } as const;
  const why = (card: ScanCardView) =>
    card.kind === "queued"
      ? cp("uploadedWaiting")
      : card.kind === "uploading"
        ? cp("stUploading")
        : card.kind === "reading"
          ? cp("readingName")
          : card.candidate
            ? card.candidate.matchedOn
                .map((k) => t(MATCH_KEY[k] ?? "add.batch.matchedNameOrg"))
                .join(" · ")
            : card.issueGroup
              ? cp(
                  (
                    {
                      name: "gName",
                      orgSuffix: "gOrgSuffix",
                      misread: "gMisread",
                      sides: "gSides",
                      enrichment: "gEnrichment",
                      format: "gFormat",
                      other: "gOther",
                    } as const
                  )[card.issueGroup],
                )
              : card.failure
                ? cp(card.failure === "busy" ? "gBusy" : "gImage")
                : [card.organization, card.role].filter(Boolean).join(" · ");
  const row = (card: ScanCardView): NsBatchRow => ({
    id: card.cardId,
    name:
      card.kind === "reading"
        ? cp("readingNth", { n: card.card.front.seq })
        : card.name || cp("nth", { n: card.card.front.seq }),
    sub: why(card),
    status: cp(kindKey[card.kind]),
    kind: card.kind,
    twoSided: card.twoSided,
    tone:
      card.kind === "reading"
        ? "goal"
        : card.kind === "failed"
          ? "todo"
          : "plain",
    ...(card.section ? { action: cp("check") } : {}),
  });
  async function act(kind: "confirm" | "merge" | "separate" | "skip") {
    if (!current || saving) return;
    setSaving(true);
    setProblem(null);
    try {
      const result = await settle(current.cardId, kind);
      if (mounted.current) {
        if (!["created", "merged", "skipped"].includes(result))
          setProblem(
            result === "blocked" && current.draft
              ? confirmBlock(current.draft, current.enrichment!) === "name"
                ? t("add.batch.blockedName")
                : confirmBlock(current.draft, current.enrichment!) === "sides"
                  ? t("add.batch.blockedSides")
                  : cp("industryPick")
              : cp("saveFailed"),
          );
        else setSeparate(false);
        await load();
      }
    } catch {
      if (mounted.current) setProblem(cp("saveFailed"));
    } finally {
      if (mounted.current) setSaving(false);
    }
  }
  const cardTotal = view.cards.length;
  const elapsed = view.createdAt ? now - Date.parse(view.createdAt) : NaN;
  const minutes =
    view.settled > 0 && cardTotal > view.settled && Number.isFinite(elapsed)
      ? Math.max(
          1,
          Math.ceil(
            ((elapsed / view.settled) * (cardTotal - view.settled)) / 60000,
          ),
        )
      : null;
  const done = view.phase === "done",
    date = view.createdAt
      ? `${new Date(view.createdAt).getMonth() + 1}/${new Date(view.createdAt).getDate()}`
      : "";
  const stats: NsBatchStat[] = done
    ? [
        {
          label: cp("newAdded"),
          value: String(view.counts.created),
          unit: cp("peopleUnit"),
        },
        {
          label: cp("merged"),
          value: String(view.counts.merged),
          unit: cp("peopleUnit"),
        },
        {
          label: cp("unreadable"),
          value: String(view.counts.unreadable),
          unit: cp("cardsUnit"),
        },
      ]
    : reviewing
      ? [
          {
            label: cp("cards"),
            value: String(cardTotal),
            unit: cp("cardsUnit"),
          },
          {
            label: cp("asIs"),
            value: String(view.counts.autoAdded),
            unit: cp("peopleUnit"),
          },
          {
            label: cp("checked"),
            value: String(
              reviewQueue.filter((id) => !pending.some((c) => c.cardId === id))
                .length,
            ),
            unit: cp("ofN", { n: reviewQueue.length || pending.length }),
            pips: Math.min(40, reviewQueue.length || pending.length),
          },
        ]
      : [
          {
            label: cp("readDone"),
            value: String(view.settled),
            unit: cp("ofCards", { n: cardTotal }),
            progress: cardTotal ? view.settled / cardTotal : 0,
          },
          {
            label: cp("needCheck"),
            value: String(pending.length),
            unit: cp("cardsUnit"),
          },
          {
            label: cp("waiting"),
            value: String(
              view.cards.filter(
                (c) => c.kind === "queued" || c.kind === "uploading",
              ).length,
            ),
            unit: cp("cardsUnit"),
          },
          {
            label: cp("timeLeft"),
            value: minutes ? cp("about", { n: minutes }) : "—",
            unit: minutes ? cp("minUnit") : "",
          },
        ];
  const editor = current?.draft ? (
    <View style={{ gap: 14 }}>
      {EDIT_FIELDS.map((field) => (
        <NsDetailField key={field} label={t(FIELD_KEY[field])}>
          <NsManualInput
            label={t(FIELD_KEY[field])}
            value={current.draft!.fields[field]}
            onChangeText={(value) =>
              setDraft(
                current.cardId,
                nsEditScanField(current.draft!, field, value),
              )
            }
          />
          {(current.draft!.conflicts[field] ?? [])
            .filter(() => current.draft!.unresolvedConflicts.includes(field))
            .map((ch) => (
              <NsDetailButton
                key={ch.itemId}
                label={t("add.batch.pickSide", {
                  side: cp(ch.side === "front" ? "front" : "back"),
                  value: ch.value,
                })}
                onPress={() =>
                  setDraft(
                    current.cardId,
                    nsPickScanField(current.draft!, field, ch.value, ch.itemId),
                  )
                }
              />
            ))}
        </NsDetailField>
      ))}
      <NsDetailField label={cp("industry")}>
        <NsDetailButton
          label={
            current.enrichment?.industry.value &&
            isIndustryIdCode(
              current.enrichment.industry.value.primaryIndustryId,
            )
              ? industryLabel(
                  current.enrichment.industry.value.primaryIndustryId,
                  language,
                )
              : cp("industryPick")
          }
          onPress={() => setIndustryOpen(true)}
        />
      </NsDetailField>
      <NsDetailField label={t("add.batch.fieldNotes")}>
        <NsManualInput
          multiline
          label={t("add.batch.fieldNotes")}
          value={current.draft.fields.notes}
          onChangeText={(value) =>
            setDraft(
              current.cardId,
              nsEditScanField(current.draft!, "notes", value),
            )
          }
        />
      </NsDetailField>
    </View>
  ) : null;
  const imageSource = (side: "front" | "back") => {
    const item = current?.card.items.find((i) => i.side === side);
    return item?.derivativeObjectKey && item.imageDigest
      ? {
          uri: `${base.baseUrl}/api/contact-drafts/business-card/batches/v2/${encodeURIComponent(batchId)}/items/${encodeURIComponent(item.id)}/image`,
          headers: { Cookie: auth.cookieHeader },
          cache: "reload" as const,
        }
      : undefined;
  };
  if (view.phase === "loading")
    return (
      <NsAddFrame title={cp("readTitle")} back={cp("network")} onBack={close}>
        <Skeleton lines={6} />
      </NsAddFrame>
    );
  return (
    <>
      <NsScanBatchView
        phase={
          reviewing
            ? "review"
            : view.phase === "review"
              ? "reading"
              : view.phase === "importing"
                ? "reading"
                : view.phase
        }
        header={{
          title: done
            ? cp("doneTitleM", { n: view.counts.created + view.counts.merged })
            : cp(reviewing ? "confirmTitle" : "readTitle"),
          date: cp(done ? "doneSub" : reviewing ? "batchOf" : "readStarted", {
            date,
            n: cardTotal,
          }),
          tag: cp(done ? "done" : reviewing ? "confirming" : "reading"),
          tone: done ? "plain" : reviewing ? "todo" : "goal",
          ...(!done
            ? {
                sub: reviewing
                  ? cp("savesNow")
                  : `${cp("readKeep")} · ${cp("readOnlyExceptions")}`,
              }
            : {}),
          stats,
        }}
        rows={view.cards.map(row)}
        seats={view.cards.map((c) =>
          c.kind === "added"
            ? "added"
            : c.section
              ? "review"
              : c.kind === "reading"
                ? "reading"
                : "",
        )}
        onBack={reviewing ? () => setListMode(true) : close}
        onScan={scan}
        onNetwork={close}
        onPlan={() => router.push(planTaskSegmentHref("app") as Href)}
        onFailed={scan}
        onOpen={openCard}
        density={
          view.density
            ? [view.density[3], view.density[2], view.density[1]]
            : null
        }
        eventNote={[
          ...(view.events.find((e) => writtenEvents.includes(e.eventId))
            ? [
                cp("metAll", {
                  event: view.events.find((e) =>
                    writtenEvents.includes(e.eventId),
                  )!.title,
                }),
              ]
            : []),
          cp("laterFill"),
        ].join(" · ")}
        unreadable={view.counts.unreadable}
        bar={
          reviewing && current ? (
            <>
              <NsDetailButton
                textOffsetX={1 / 3}
                textOffsetY={1 / 3}
                label={cp("stopHere")}
                onPress={close}
              />
              <NsDetailButton
                textOffsetX={1 / 3}
                textOffsetY={1 / 3}
                label={cp(
                  current.candidate && !separate ? "mergeNext" : "addNext",
                  { name: current.candidate?.displayName ?? current.name },
                )}
                primary
                grow
                disabled={saving}
                onPress={() =>
                  void act(
                    current.candidate
                      ? separate
                        ? "separate"
                        : "merge"
                      : "confirm",
                  )
                }
              />
            </>
          ) : undefined
        }
        review={
          reviewing && current ? (
            <>
              <NsScanReviewView
                key={current.cardId}
                id={current.cardId}
                name={current.name}
                sequence={current.card.front.seq}
                duplicate={current.section === "duplicate"}
                reason={why(current)}
                same={!separate}
                twoSided={current.twoSided}
                onSame={(same) => setSeparate(!same)}
                onSkip={() => void act("skip")}
                onOpen={openCard}
                onNetwork={close}
                rows={pending.map(row)}
                photoVersion={current.card.items
                  .map((item) => `${item.id}:${item.version}`)
                  .join("|")}
                comparison={EDIT_FIELDS.map((field) => ({
                  key: field,
                  label: t(FIELD_KEY[field]),
                  old: current.candidate?.[field] ?? "",
                  next: current.draft?.fields[field] ?? "",
                  ...((field === "organization" || field === "role") &&
                  current.candidate?.[field] !== current.draft?.fields[field]
                    ? { difference: t(FIELD_KEY[field]) }
                    : {}),
                }))}
                {...(imageSource("front")
                  ? { photo: imageSource("front")! }
                  : {})}
                {...(imageSource("back")
                  ? { backPhoto: imageSource("back")! }
                  : {})}
                editor={editor}
                notice={
                  problem ? (
                    <NsText accessibilityRole="alert">{problem}</NsText>
                  ) : undefined
                }
                failureActions={
                  current.section === "failed" ? (
                    <View>
                      <NsDetailButton
                        label={cp("retake")}
                        onPress={() => setRetake(current.cardId)}
                      />
                      <NsDetailButton
                        label={cp("retry")}
                        onPress={() => {
                          const target = retryTarget(current.card);
                          if (target)
                            void api.retryItem(batchId, target.id).then(load);
                        }}
                      />
                      <NsDetailButton
                        label={cp("leaveOut")}
                        onPress={() => void act("skip")}
                      />
                    </View>
                  ) : undefined
                }
              />
              {view.events.length ? (
                <NsCard style={{ padding: 14 }}>
                  {view.events.map((e) => (
                    <NsChip
                      key={e.eventId}
                      label={e.title}
                      selected={e.eventId === selectedEventId}
                      onPress={() => setSelectedEventId(e.eventId)}
                    />
                  ))}
                </NsCard>
              ) : null}
            </>
          ) : undefined
        }
      />
      {industryOpen && current?.enrichment ? (
        <IndustryPickerSheet
          visible={industryOpen}
          onClose={() => setIndustryOpen(false)}
          role={current.role}
          primary={current.enrichment.industry.value?.primaryIndustryId ?? null}
          secondary={
            current.enrichment.industry.value?.secondaryIndustryId ?? null
          }
          seniority={current.enrichment.seniority.value}
          onDone={(value) => {
            setEnrichmentFor(current.cardId, {
              ...current.enrichment!,
              industry: {
                value: value.primaryIndustryId
                  ? {
                      primaryIndustryId: value.primaryIndustryId,
                      secondaryIndustryId: value.secondaryIndustryId,
                    }
                  : null,
                conflicted: false,
                choices: [],
              },
              seniority: {
                value: value.seniorityLevel,
                conflicted: false,
                choices: [],
              },
            });
            setIndustryOpen(false);
          }}
        />
      ) : null}
      {pushPrompt.sheet}
    </>
  );
}

function RetakeCamera({
  onClose,
  onShot,
}: {
  onClose: () => void;
  onShot: (image: PreparedBatchImage) => Promise<boolean>;
}) {
  const { t } = useOrbitLocale();
  const { access, request } = useCameraAccess();
  const [notice, setNotice] = useState<"limit" | "pick" | "camera" | null>(
    null,
  );
  if (access !== "granted") {
    return (
      <AppScreen title={t("add.batch.retake")} onBack={onClose}>
        <CameraPermissionPanel
          access={access}
          onAllow={() => void request()}
          onPick={() => {
            void pickCardImages(1)
              .then((picked) => {
                if (picked?.[0]) void onShot(picked[0]);
              })
              .catch(() => setNotice("pick"));
          }}
        />
        {notice ? (
          <Caption tone="error">{t("add.scan.pickFailed")}</Caption>
        ) : null}
      </AppScreen>
    );
  }
  return (
    <CardCameraPane
      mode="single"
      tray={EMPTY_TRAY}
      notice={notice}
      onTray={() => undefined}
      onNotice={setNotice}
      onClose={onClose}
      onSingle={(image) => void onShot(image)}
    />
  );
}
