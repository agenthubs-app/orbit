import { Pool } from "pg";
import { resolveLiveDatabaseConnectionConfig } from "../storage/live-database-config";
import { poolTimeoutOptions, resolveDatabaseRuntimeProfile } from "../storage/database-runtime-profile";
import { isSelfhost } from "./index";

let pool: Pool | undefined;
export function selfhostPool(): Pool {
  if (!isSelfhost()) throw new Error("Selfhost database requires explicit runtime opt-in");
  if (!pool) {
    const config = resolveLiveDatabaseConnectionConfig();
    if (!config) throw new Error("Selfhost database is unconfigured");
    const profile = resolveDatabaseRuntimeProfile();
    pool = new Pool({ connectionString: config.connectionString, max: 3, ...poolTimeoutOptions(profile) });
    pool.on("error", () => console.error("Selfhost idle database connection failed"));
  }
  return pool;
}
