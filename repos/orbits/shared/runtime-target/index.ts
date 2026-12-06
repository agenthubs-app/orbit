export type RuntimeEnv = Record<string, string | undefined>;

/** Explicit opt-in: unset and all other values preserve the existing runtime. */
export function isSelfhost(env: RuntimeEnv = process.env): boolean {
  return env.ORBIT_RUNTIME_TARGET === "selfhost";
}
