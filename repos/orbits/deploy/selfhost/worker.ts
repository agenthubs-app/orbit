import { runSelfhostWorker } from "../../shared/runtime-target/worker";
runSelfhostWorker().then(() => process.exit(0)).catch(() => { console.error("Selfhost worker stopped unexpectedly"); process.exit(1); });
