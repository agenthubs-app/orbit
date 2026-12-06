export type RuntimeEnv = Record<string, string | undefined>;

/** Explicit opt-in: unset and all other values preserve the existing runtime. */
export function isSelfhost(env: RuntimeEnv = process.env): boolean {
  return env.ORBIT_RUNTIME_TARGET === "selfhost";
}

/** Platform deployment identity; never emulate Vercel flags on a selfhost process. */
export function deploymentEnvironment(env: RuntimeEnv = process.env): string | undefined {
  return isSelfhost(env) ? env.ORBIT_DEPLOY_ENV : env.VERCEL_ENV;
}

export function deploymentCommitSha(env: RuntimeEnv = process.env): string | undefined {
  return isSelfhost(env) ? env.ORBIT_RELEASE_SHA : env.VERCEL_GIT_COMMIT_SHA;
}

export function deploymentRegion(env: RuntimeEnv = process.env): string | undefined {
  return isSelfhost(env) ? env.ORBIT_REGION : env.VERCEL_REGION;
}
