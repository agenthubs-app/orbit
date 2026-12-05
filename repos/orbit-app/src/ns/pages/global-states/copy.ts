import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { globalStatesNs as en } from "../../../i18n/en/globalStatesNs";
import { globalStatesNs as ja } from "../../../i18n/ja/globalStatesNs";
import { globalStatesNs as zh } from "../../../i18n/zh/globalStatesNs";

export function useGlobalStatesCopy() {
  const { language } = useOrbitLocale();
  return ({ ja, zh, en })[language] ?? ja;
}
