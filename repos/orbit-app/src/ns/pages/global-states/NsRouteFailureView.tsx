import { View } from "react-native";
import type { MainTab } from "../../../view-models/app-navigation";
import { NsShellBar, type NsShellProps } from "../../NsTabScreen";
import { NsTabBar } from "../../NsTabBar";
import { PageFrame } from "../../global-page-components";
import { NsFailureCard } from "./NsFailureCard";

export function NsRouteFailureView({ kind, shell, tab = null, onHome, onRetry, retrying }: {
  kind: "notFound" | "error" | "onlineOnly";
  shell?: NsShellProps | undefined;
  tab?: MainTab | null;
  onHome: () => void;
  onRetry?: (() => void) | undefined;
  retrying?: boolean;
}) {
  return (
    <PageFrame testID={`ns-route-${kind}`} floating={shell ? <NsTabBar active={tab} alignIconTracks /> : undefined}>
      {shell ? <View style={{ height: 40 }}><NsShellBar {...shell} /></View> : null}
      <NsFailureCard kind={kind} onHome={onHome} onRetry={onRetry} retrying={retrying ?? false} />
    </PageFrame>
  );
}
