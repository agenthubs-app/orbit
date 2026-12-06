"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import { createRumClient } from "./rum-client";

export default function RumReporter() {
  const [client] = useState(createRumClient);
  const pathname = usePathname();
  useReportWebVitals(useCallback(metric => client.vital(metric), [client]));
  useEffect(() => client.listen(), [client]);
  useEffect(() => client.navigate(pathname), [client, pathname]);
  return null;
}
