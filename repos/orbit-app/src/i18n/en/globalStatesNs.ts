import type { globalStatesNs as ja } from "../ja/globalStatesNs";

export const globalStatesNs: Record<keyof typeof ja, string> = {
  "globalStatesNs.offline": "Offline · Changes sync after reconnecting",
  "globalStatesNs.pending": "{n} to sync",
  "globalStatesNs.synced": "Synced",
  "globalStatesNs.sample": "Showing sample data · People and numbers are fictional",
  "globalStatesNs.guide": "Start guide",
  "globalStatesNs.version": "A new version is available",
  "globalStatesNs.versionBody": "Check anything you're editing before reloading.",
  "globalStatesNs.reload": "Reload",
  "globalStatesNs.slow": "Taking longer than usual to load",
  "globalStatesNs.notificationFailed": "Couldn't load notifications",
  "globalStatesNs.failureBody": "Check your connection and try again.",
  "globalStatesNs.notFound": "Page not found",
  "globalStatesNs.notFoundBody": "The link may be outdated or the URL may be incorrect.",
  "globalStatesNs.error": "Couldn't display this screen",
  "globalStatesNs.errorBody": "Your data is still here. Try again.",
  "globalStatesNs.needsNetwork": "This screen needs an internet connection",
  "globalStatesNs.home": "Back to home",
  "globalStatesNs.editHome": "Edit home",
  "globalStatesNs.offlineMessage": "Couldn't send while offline. Your message is still here.",
};
