# RSI {{PHASE}}, round {{ROUND}} — optimiser {{NAME}}

You improve Orbit's tool-use chat agent (the engine under `repos/orbits/features/agent-v1/tools/`). You work ONLY inside
this sandbox (the directory you were started in). Your parent version is {{PARENT}}.

## Goal
Improve **dev overall, across all groups**. Your focus area is below, but read the whole failure taxonomy
(`rsi-notes/trajectories/INDEX.md`), not just your area: a change that helps your area and breaks another is rejected.
Prefer fixing a mechanism over adding a prompt rule; if two cases want opposite things, write the conflict down in
PREDICTIONS.md instead of averaging it.

## Your focus area
{{FOCUS}}

## Read first (in this order)
1. `rsi-notes/README.md`, then `rsi-notes/ARCHIVE.md` (the parent's dev scores per group) and `rsi-notes/LESSONS.md`.
2. `rsi-notes/trajectories/INDEX.md` — every failing dev case of the parent, grouped by failure type. Each entry links to
   `rsi-notes/trajectories/cases/<id>.md`.
3. The code: `repos/orbits/features/agent-v1/tools/` (loop.ts, prompt.ts, registry.ts and the function files), its tests
   `repos/orbits/tests/agent-v1/tools-*.test.ts`, and the eval spec `docs/epics/agent-design/eval/README.md` (§3).
4. The dev cases are in `docs/epics/agent-design/eval/cases/`; the worlds in `docs/epics/agent-design/eval/world/`.

{{RULES}}
## Hand-in
1. Your commits on the sandbox branch (the coordinator runs the audit and the guard, then evaluates the branch itself).
2. `rsi-notes/PREDICTIONS.md` (not committed): what you changed and why; the expected change per group (up / same / down,
   with a rough size) and on tokens / latency per turn; which dev cases should flip fail → pass, and which might flip
   pass → fail; what must not change. Predictions are checked after the evaluation and the hit rate goes into the lessons.
