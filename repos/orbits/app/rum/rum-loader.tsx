"use client";
import { useEffect, useState, type ComponentType } from "react";
import { useRouter } from "next/navigation";
import { observeRumRouter } from "./content-navigation";

// Buffered vitals and content marks survive the deferred reporter chunk.
export default function RumLoader({ build }: { build: string }) {
  const router = useRouter();
  const [Reporter, setReporter] = useState<ComponentType<{ build: string }> | null>(null);
  useEffect(() => {
    const stop = observeRumRouter(router);
    let active = true;
    void import("./rum-reporter").then(module => {
      if (active) setReporter(() => module.default);
    }).catch(() => {});
    return () => { active = false; stop(); };
  }, [router]);
  return Reporter ? <Reporter build={build} /> : null;
}
