"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import { createRumClient } from "./rum-client";

export default function RumReporter({ build }: { build: string }) {
  const [client] = useState(() => createRumClient(build));
  const pathname = usePathname();
  useReportWebVitals(useCallback(metric => client.vital(metric), [client]));
  useEffect(() => client.listen(), [client]);
  useEffect(() => client.navigate(pathname), [client, pathname]);
  return null;
}
