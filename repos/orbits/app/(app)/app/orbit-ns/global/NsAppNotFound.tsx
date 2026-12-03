"use client";
import { type ReactNode } from "react";
import { usePathname, useParams, useRouter } from "next/navigation";
import { NsShell } from "../NsShell";
import { useNsPages } from "../ns-pages-context";
import { NsGlobalFailureCard } from "./NsGlobalStates";

export function NsAppNotFound({ fallback }: { fallback: ReactNode }) {
  const enabled = useNsPages().includes("search");
  const pathname = usePathname() ?? "";
  const missing = useParams()?.missing;
  const router = useRouter();
  const active = enabled && pathname.startsWith("/app/") && Array.isArray(missing) && missing.length > 0;
  if (!active) return <>{fallback}</>;
  const home = () => router.push("/app/home");
  return <NsShell active="home" noActiveNav main={<NsGlobalFailureCard kind="notFound" mobile={false} onHome={home} />} mobile={<NsGlobalFailureCard kind="notFound" mobile onHome={home} />} />;
}
