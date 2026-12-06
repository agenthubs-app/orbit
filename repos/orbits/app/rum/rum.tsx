"use client";

import { useEffect, useState, type ComponentType } from "react";

// Keep web-vitals off the initial shared bundle. Its buffered observers still
// collect initial-load timings when this chunk mounts after hydration.
export default function Rum() {
  const [Reporter, setReporter] = useState<ComponentType | null>(null);
  useEffect(() => {
    let active = true;
    void import("./rum-reporter").then(module => {
      if (active) setReporter(() => module.default);
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  return Reporter ? <Reporter /> : null;
}
