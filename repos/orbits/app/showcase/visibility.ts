import { deploymentEnvironment } from "../../shared/runtime-target";
// RD-15: deployment environment decides preview/staging versus production.
// Without a deployment environment, production builds fail closed.
export function shouldHideShowcase(env: Record<string, string | undefined>) {
  const deployEnv = deploymentEnvironment(env);
  if (deployEnv) return deployEnv === "production";
  return env.NODE_ENV === "production";
}
