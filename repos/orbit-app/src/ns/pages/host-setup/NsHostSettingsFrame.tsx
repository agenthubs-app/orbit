import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { NsStackScreen, type NsNavAction } from "../../NsStackScreen";
import { useNsFontsReady } from "../../NsText";
import { HostActionDock, HostSectionTitle } from "../host-people/PeopleParts";

export type SettingsNav = { backLabel: string; onBack: () => void; actions?: readonly NsNavAction[] };

export function NsHostSettingsFrame({ nav, title, subtitle, children, dock, offset = 0, testID }: {
  nav: SettingsNav; title: string; subtitle?: string | undefined; children: ReactNode;
  dock?: ReactNode; offset?: number; testID: string;
}) {
  const ready = useNsFontsReady();
  return <View style={styles.page}>
    <NsStackScreen nav={nav} initialOffset={offset} testID={testID}>
      <HostSectionTitle title={title} subtitle={subtitle} />
      {children}
    </NsStackScreen>
    {ready && dock ? <HostActionDock>{dock}</HostActionDock> : null}
  </View>;
}
const styles = StyleSheet.create({ page: { flex: 1 } });
