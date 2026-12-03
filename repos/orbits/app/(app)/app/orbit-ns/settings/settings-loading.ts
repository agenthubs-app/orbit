// Route fallback headers use the same copy and frame as their settled pages.
import type { NsPageKey } from "../ns-routes";
import type { NsSettingsPageProps } from "./NsSettingsFrame";
import { ST_G1B as B, ST_G1D as D, ST_G1G as G } from "./settings-copy";

type Header = Pick<NsSettingsPageProps, "on" | "title" | "desc" | "back" | "mobileBack">;
export const NS_SETTINGS_LOADING: Partial<Record<NsPageKey, Header>> = {
  settingsAccount: { on: "account", title: B.account, desc: B.accountSub },
  settingsDelete: { on: "account", title: B.leave, desc: B.leaveSub, back: { label: B.account, href: "/app/settings/account" }, mobileBack: { label: B.account, href: "/app/settings/account" } },
  settingsTaskList: { on: "tasks", title: D.tasks, desc: D.tasksDesc },
  settingsTaskCreate: { on: "tasks", title: D.tasks, desc: D.tasksDesc },
  settingsIntegrations: { on: "integrations", title: D.integrations },
  settingsAgent: { on: "agent", title: D.externalAi, desc: D.externalAiDesc },
  settingsNotificationPrefs: { on: "notifications", title: D.notifications, desc: D.notificationDesc },
  settingsAppearance: { on: "appearance", title: D.appearance, desc: D.appearanceDesc },
  settingsHelp: { on: "help", title: G.help, desc: G.helpSub },
  settingsExports: { on: "export", title: G.exports, desc: G.exportSub },
};
