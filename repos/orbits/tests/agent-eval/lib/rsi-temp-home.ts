/**
 * Points the RSI scripts (scripts/agent-eval/rsi/lib.ts reads ORBIT_RSI_HOME once, when it is first imported) at a
 * temporary folder. Import it FIRST in every test file that imports an RSI script: under `npm test` the agent-eval
 * files share one process, so whichever file loads lib.ts first fixes its home for all of them. Without this, a test
 * that loaded lib.ts before the home was set wrote its fake held-out queries and costs into the real RSI ledgers.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const RSI_TEMP_HOME = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-home-"));
process.env.ORBIT_RSI_HOME = RSI_TEMP_HOME;
