import { Redirect, useLocalSearchParams } from "expo-router";
import {
  nsEventPersonFixture,
  nsEventPersonBack,
  nsEventDetailFixture,
  nsEventPrepFixture,
  nsEventRegisterFixture,
} from "../../../fixtures/ns-event-detail-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { NsEventDetailView } from "../../../src/ns/pages/event-detail/NsEventDetailView";
import { NsEventPeopleView } from "../../../src/ns/pages/event-detail/NsEventPeopleView";
import { NsEventPrepView } from "../../../src/ns/pages/event-detail/NsEventPrepView";
import { NsEventRegisterView } from "../../../src/ns/pages/event-detail/NsEventRegisterView";
import { NsEventStateView } from "../../../src/ns/pages/event-detail/NsEventStateView";
export default function NsEventDetailShowcaseRoute() {
  const { board, y, frame } = useLocalSearchParams<{
    board?: string;
    y?: string;
    frame?: string;
  }>();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const n = Number(board ?? 1),
    offset = Number(y ?? 0),
    noop = () => undefined;
  if (n === 28 || n === 29)
    return (
      <NsEventStateView
        state={n === 28 ? "loading" : "missing"}
        onBack={noop}
        onUpcoming={noop}
      />
    );
  if (n === 6)
    return (
      <NsEventPeopleView
        back={nsEventPersonBack}
        onBack={noop}
        detail={nsEventPersonFixture}
        initialOffset={offset}
      />
    );
  if (n === 11)
    return (
      <NsEventPrepView
        vm={nsEventPrepFixture}
        onBack={noop}
        onMap={noop}
        onToggle={noop}
        onFollow={noop}
        onCards={noop}
        onCopy={noop}
        initialOffset={offset}
        {...(frame === "sheet" ? { sheetPerson: 0 } : {})}
      />
    );
  if (n === 8 || n === 9 || n === 10)
    return (
      <NsEventRegisterView
        vm={nsEventRegisterFixture(n)}
        onBack={noop}
        onFree={noop}
        onToggle={noop}
        onAnswer={noop}
        onReviewBack={noop}
        onApply={noop}
        onIntro={noop}
        onEditIntro={noop}
        onWechat={noop}
        onCalendar={noop}
        onProfile={noop}
        onDetail={noop}
        initialOffset={offset}
      />
    );
  return (
    <NsEventDetailView
      vm={nsEventDetailFixture(n)}
      onBack={noop}
      onShare={noop}
      onRegister={noop}
      onPrep={noop}
      onVenue={noop}
      onAfter={noop}
      onPerson={noop}
      onHost={noop}
      onFollow={noop}
      onMenu={noop}
      onCancel={noop}
      overlay={n === 4 ? "cancel" : frame === "menu" ? "menu" : null}
      onOverlay={noop}
      initialOffset={offset}
    />
  );
}
