import { Redirect, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  nsSuggestionsFixtures,
  nsManualFixture,
  nsScanFixture,
  nsBatchFixture,
  nsScanReviewFixture,
  nsBatchReviewFooterFixture,
  nsImportFixture,
  nsInviteFixture,
} from "../../../fixtures/ns-network-add-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsSuggestionsView } from "../../../src/ns/pages/network-add/NsSuggestionsView";
import {
  nsSuggestionSamples,
  type NsSuggestionDecision,
} from "../../../src/ns/pages/network-add/ns-network-add-model";
import {
  NsManualView,
  NsManualMergeSheet,
} from "../../../src/ns/pages/network-add/NsManualView";
import { NsNetworkView } from "../../../src/ns/pages/network/NsNetworkView";
import { nsNetworkFixture } from "../../../fixtures/ns-network-mobile";
import { NsScanView } from "../../../src/ns/pages/network-add/NsScanView";
import { NsScanBatchView } from "../../../src/ns/pages/network-add/NsScanBatchView";
import { NsScanReviewView } from "../../../src/ns/pages/network-add/NsScanReviewView";
import { NsImportView } from "../../../src/ns/pages/network-add/NsImportView";
import { NsInviteView } from "../../../src/ns/pages/network-add/NsInviteView";
import { NsAddButton as NsDetailButton } from "../../../src/ns/network-add-components";
const noop = () => undefined;
export default function NsNetworkAddShowcaseRoute() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const { language, t } = useOrbitLocale();
  const [decisions, setDecisions] = useState<
    Record<string, NsSuggestionDecision>
  >({});
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const n = Number(board) || 35;
  const base =
    n === 36
      ? nsSuggestionsFixtures["36"]
      : n === 37
        ? nsSuggestionsFixtures["37"]
        : [];
  const cards = base.map((c) => ({
    ...c,
    rows: c.rows.map((r) => ({
      ...r,
      decision: decisions[r.id] ?? r.decision,
    })),
  }));
  if (n === 23 || n === 24)
    return <NsScanView {...nsScanFixture(n)} initialOffset={Number(y) || 0} />;
  if ([25, 26, 27, 28].includes(n))
    return (
      <NsScanBatchView
        {...nsBatchFixture(n)}
        initialOffset={Number(y) || 0}
        review={
          n === 26 ? <NsScanReviewView {...nsScanReviewFixture} /> : undefined
        }
        bar={
          n === 26 ? (
            <>
              <NsDetailButton
                textOffsetX={1 / 3}
                textOffsetY={1 / 3}
                label={nsBatchReviewFooterFixture.secondary}
                onPress={noop}
              />
              <NsDetailButton
                textOffsetX={1 / 3}
                textOffsetY={1 / 3}
                label={nsBatchReviewFooterFixture.primary}
                primary
                grow
                onPress={noop}
              />
            </>
          ) : undefined
        }
      />
    );
  if (n === 31 || n === 32 || n === 33)
    return (
      <NsImportView {...nsImportFixture(n)} initialOffset={Number(y) || 0} />
    );
  if (n === 34)
    return <NsInviteView {...nsInviteFixture} initialOffset={Number(y) || 0} />;
  if (n === 29)
    return (
      <NsManualView {...nsManualFixture(29)} initialOffset={Number(y) || 0} />
    );
  if (n === 30)
    return (
      <>
        <NsNetworkView
          {...nsNetworkFixture(1)}
          ownTabBar
          shell={{
            searchLabel: t("network.ns.shellSearch"),
            onSearch: noop,
            inboxLabel: t("network.ns.shellInbox"),
            inboxUnread: true,
            onInbox: noop,
            meLabel: t("network.ns.shellMe"),
            meInitial: nsNetworkFixture(1).meInitial,
            onMe: noop,
          }}
          onAdd={noop}
          query=""
          onQuery={noop}
          onFilter={noop}
          onOpen={noop}
        />
        <NsManualMergeSheet {...nsManualFixture(30)} />
      </>
    );
  return (
    <NsSuggestionsView
      cards={cards}
      sampleRows={nsSuggestionSamples(language)}
      onBack={noop}
      onDecision={(id, d) => setDecisions((v) => ({ ...v, [id]: d }))}
      onAll={noop}
      onSkipAll={noop}
      onApply={noop}
      onText={noop}
      onScan={noop}
      initialOffset={Number(y) || 0}
      many={n === 37}
      {...(n === 37 ? { count: 6, fieldCount: 10 } : {})}
    />
  );
}
