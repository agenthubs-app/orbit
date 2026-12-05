import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { nsSize, nsTabBarBottom } from "../../tokens";
import { useGlobalStatesCopy } from "../global-states/copy";
import { NsOfflineStateBar, NsStatusRow } from "../global-states/NsStatusBar";

export function NsOfflineScanBanner({ offline, pending, blocked }: { offline: boolean; pending: number; blocked: boolean }) {
  const { bottom } = useSafeAreaInsets();
  const copy = useGlobalStatesCopy();
  return (
    <View pointerEvents="box-none" style={[styles.banner, { bottom: nsTabBarBottom(bottom) + nsSize.tabHeight + 12 }]}>
      {offline ? <NsStatusRow icon="flag" testID="ns-network-offline-state">{copy["globalStatesNs.offline"]}</NsStatusRow> : null}
      <View style={offline ? styles.hidden : undefined}>
        <NsOfflineStateBar offline={offline} pending={pending} syncBlocked={blocked} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { position: "absolute", left: 14, right: 14 },
  hidden: { display: "none" },
});
