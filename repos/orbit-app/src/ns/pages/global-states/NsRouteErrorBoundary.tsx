import { usePathname } from "expo-router";
import { mainTabForPath } from "../../../view-models/app-navigation";
import { NsRouteFailureScreen } from "./NsRouteFailureScreen";

export function NsRouteErrorBoundary({ retry }: { error: Error; retry: () => Promise<void> }) {
  const pathname = usePathname();
  return <NsRouteFailureScreen kind="error" tab={mainTabForPath(pathname)} onRetry={() => void retry()} />;
}
