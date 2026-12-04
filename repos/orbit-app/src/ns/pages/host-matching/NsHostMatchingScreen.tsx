import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import type { HostMatchingConditions, HostMatchingMove, HostMatchingResponse } from "../../../api/contract/host-console";
import { presentConfirm, useToast } from "../../../components/ui";
import type { HostApi, HostApiResult } from "../../../screens/host/host-api";
import type { HostT } from "../../../screens/host/host-model";
import { ConditionsSheet, fillSeatsMoves, roundTables, type Moving } from "../../../screens/host/matching-view";
import { OpsButton, OpsCard, OpsLoading, OpsText } from "../host-console/OperationsParts";
import type { OperationsCopy } from "../host-console/operations-copy";
import { MatchingMoveDialog, MatchingPublishDialog } from "./MatchingDialogs";
import { MatchingActionsDock, NsHostMatchingView, type MatchingActions } from "./NsHostMatchingView";
import { matchingPermissions } from "./matching-model";

const POLL_MS = 4000;
type MatchingResult = HostApiResult<HostMatchingResponse>;

export function NsHostMatchingScreen({ api, id, when, copy, t, remind, changed, frame }: {
  api: HostApi; id: string; when: string; copy: OperationsCopy; t: HostT; remind: () => void; changed: () => void;
  frame: (body: ReactNode, footer?: ReactNode) => ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ round?: string; publish?: string }>();
  const requestedRound = Number(params.round);
  const round = Number.isSafeInteger(requestedRound) && requestedRound > 0 ? requestedRound : 1;
  const [result, setResult] = useState<{ api: HostApi; round: number; value: MatchingResult } | null>(null);
  const [conditions, changeConditions] = useState<HostMatchingConditions | null>(null);
  const [dialog, setDialog] = useState<"conditions" | "publish" | null>(null);
  const [moving, setMoving] = useState<Moving | null>(null);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const readSequence = useRef(0);
  const activeRound = useRef(round);
  const publishConsumed = useRef(false);
  activeRound.current = round;
  const record = result?.api === api && result.round === round ? result.value : null;
  const data = record?.ok ? record.data : null;
  const load = useCallback(async (target: number) => {
    if (!id) return;
    const sequence = ++readSequence.current;
    const value = await api.matching(id, target);
    if (sequence !== readSequence.current || target !== activeRound.current) return;
    setResult((previous) => !value.ok && previous?.api === api && previous.round === target && previous.value.ok
      ? previous
      : { api, round: target, value });
  }, [api, id]);
  useEffect(() => {
    void load(round);
    return () => { readSequence.current++; };
  }, [load, round]);
  useEffect(() => {
    if (data?.state !== "generating") return;
    const timer = setInterval(() => void load(round), POLL_MS);
    return () => clearInterval(timer);
  }, [data?.state, load, round]);
  const openPublish = params.publish === "1";
  useEffect(() => {
    if (!openPublish) { publishConsumed.current = false; return; }
    if (publishConsumed.current || data?.state !== "draft") return;
    publishConsumed.current = true;
    if (matchingPermissions(data).publish) setDialog("publish");
    router.setParams({ publish: undefined });
  }, [openPublish, data, router]);

  if (!data) return frame(record || !id ? <OpsCard style={{ gap: 8 }}>
    <OpsText kind="strong">{copy("hostNs.matching.error")}</OpsText>
    <OpsButton label={copy("hostNs.matching.retry")} action={() => void load(round)} />
  </OpsCard> : <OpsLoading copy={copy} matching />);

  const current = conditions ?? data.conditions;
  const permissions = matchingPermissions(data);
  const close = () => { setMoving(null); setDialog(null); };
  const write = async (task: () => Promise<MatchingResult>, done: string, kind: "generate" | "publish" | "move") => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      const response = await task();
      close();
      if (!response.ok) {
        if (kind === "generate" && (response.reason === "rate_limited" || response.reason === "conflict")) {
          toast.error(t("mLimit", { n: data.generationsLimit }));
        } else if (response.reason === "conflict") {
          toast.error(t("conflictFirst"));
          await load(activeRound.current);
        } else {
          toast.error(t(response.reason === "sample" ? "appSampleReadOnly" : "saveError"));
        }
        return;
      }
      if (kind === "generate") changeConditions(null);
      if (activeRound.current === response.data.round) {
        readSequence.current++;
        setResult({ api, round: response.data.round, value: response });
      } else {
        await load(activeRound.current);
      }
      if (response.data.state !== "generating") toast.success(done);
      if (kind !== "move") changed();
    } finally {
      setBusy(false);
      locked.current = false;
    }
  };
  const generate = async (next: HostMatchingConditions) => {
    if (!permissions.generate || locked.current) return;
    if (data.state === "draft") {
      if (!await presentConfirm({ cancelLabel: t("cancel"), confirmLabel: t("mRegenConfirm"), icon: "refresh",
        message: t("mRegenBody", { n: Math.max(0, data.generationsLimit - data.generationsUsed) }), title: t("mRegenTitle") })) return;
    }
    await write(() => api.generate(id, next), t("mGenerated"), "generate");
  };
  const move = (moves: HostMatchingMove[], message: string) => {
    if (!permissions.move || !data.generationId || !moves.length) return;
    const generation = data.generationId;
    void write(() => api.overrides(id, generation, data.overridesVersion, moves), message, "move");
  };
  const actions: MatchingActions = {
    round: (next) => { close(); router.setParams({ round: next === 1 ? undefined : String(next) }); },
    conditions: () => setDialog("conditions"),
    change: changeConditions,
    save: () => toast.success(copy("hostNs.matching.saved")),
    generate: () => void generate(current),
    publish: () => { if (permissions.publish) setDialog("publish"); },
    remind,
    fill: () => {
      const moves = fillSeatsMoves(data);
      if (moves.length) move(moves, t("mFilled", { n: moves.length }));
      else toast.info(t("mNoSeats"));
    },
    move: (target) => { if (permissions.move && !busy) setMoving(target); },
  };
  return <>
    {frame(<NsHostMatchingView data={data} conditions={current} copy={copy} t={t} when={when} actions={actions} busy={busy} />,
      <MatchingActionsDock data={data} copy={copy} actions={actions} busy={busy} />)}
    {dialog === "conditions" ? <ConditionsSheet visible initial={current} t={t} remaining={Math.max(0, data.generationsLimit - data.generationsUsed)}
      regenerate={data.state === "draft"} busy={busy} onClose={close} onApply={(next) => { close(); if (data.state === "none") changeConditions(next); else void generate(next); }} /> : null}
    {moving && permissions.move ? <MatchingMoveDialog moving={moving} tables={roundTables(data)} round={data.round}
      copy={copy} busy={busy} close={close} choose={(toTable) => {
        if (moving.from === toTable) return;
        const name = moving.member.name;
        move([{ participantId: moving.member.participantId, round: data.round, toTable }],
          toTable ? t("mMoved", { name, t: toTable }) : t("mMovedOut", { name }));
      }} /> : null}
    {dialog === "publish" && permissions.publish ? <MatchingPublishDialog data={data} t={t} copy={copy} busy={busy} close={close}
      send={(notify) => {
        const generation = data.generationId;
        if (generation) void write(() => api.publishMatching(id, generation, data.overridesVersion, notify), t("pubDone"), "publish");
      }} /> : null}
  </>;
}
