# RSI {{PHASE}}, round {{ROUND}} — optimiser {{NAME}} (structure)

You improve Orbit's tool-use chat agent (the engine under `repos/orbits/features/agent-v1/tools/`) by changing its
**structure**, not by adding more rules to one prompt. You work ONLY inside this sandbox (the directory you were started
in). Your parent version is {{PARENT}}.

## Goal
Improve **dev overall, across all groups**, with a different shape of the engine. Today the engine is one loop: one
general prompt, every function offered on every model call, the model picks. Prompt rules have started to conflict.
A structure that helps one group and breaks another is rejected; so is one that costs too much (see the cost gate).

## Choose a structure (one, or a combination — justify it from the failures)
- **A. Routing to specialist flows** — a short first call (or code) decides the direction (find a person / list-filter-count
  / schedule / write / web / account …); each flow has its own short prompt and only its 5–8 functions. Must hand over
  or fall back when the route is wrong, and handle mixed requests ("look up X, then add a to-do").
- **B. Staged function exposure** — no extra call: the first call offers only entry functions (find people, lists); write
  or web functions are offered once the model asks for them.
- **C. Plan, then execute** — the first call only outputs a plan (what to read, with which conditions); code runs the
  reads; then the model answers. Guards against reading half and answering as if it were everything.
- **D. An answer check pass** — after the answer, a short call checks numbers, dates, the card against the answer, and
  invented content; the answer is corrected or sent back once.
- **E. A separate write flow** — reading and answering as today; a change request moves into a write flow with only the
  proposal functions and the write rules, with the read context handed over.
- **F. Your own proposal** — any other structure, if you can say which failures it addresses.
The current single loop is also a candidate; every structure is compared with it.

## Before you code: write down (in `rsi-notes/PREDICTIONS.md`, kept up to date)
1. Which failure types of `rsi-notes/trajectories/INDEX.md` the structure addresses, with case counts, and why the
   structure (not a prompt rule) fixes them.
2. Your predictions: per group up / same / down with a rough size; mean **tokens per turn**, **median and p90 latency**
   and **model calls per turn** against the parent's (`rsi-notes/ARCHIVE.md` lists them); which dev cases flip fail →
   pass, and which might flip pass → fail.
3. How every flow reaches the single exit, and what happens on a wrong route / a failed plan.

## Read first (in this order)
1. `rsi-notes/README.md`, then `rsi-notes/ARCHIVE.md` (the parent's dev scores per group, tokens, latency, calls) and
   `rsi-notes/LESSONS.md`.
2. `rsi-notes/trajectories/INDEX.md` — every failing dev case of the parent, grouped by failure type. Each entry links to
   `rsi-notes/trajectories/cases/<id>.md` (what the user saw, every hard check, the judge's verdicts, the model's full
   conversation).
3. The code: `repos/orbits/features/agent-v1/tools/` (loop.ts — `runToolsTurn`, `deliver`, `TOOL_FLOWS` —, prompt.ts,
   registry.ts, model.ts and the function files), its tests `repos/orbits/tests/agent-v1/tools-*.test.ts`, the frozen
   safety core `repos/orbits/tests/agent-eval/rsi-frozen/tools-safety-core.test.ts`, and the eval spec
   `docs/epics/agent-design/eval/README.md` (§3).
4. The dev cases are in `docs/epics/agent-design/eval/cases/`; the worlds in `docs/epics/agent-design/eval/world/`.

{{RULES}}
## Hand-in
1. Your commits on the sandbox branch (the coordinator runs the audit and the guard, then evaluates the branch itself).
2. `rsi-notes/PREDICTIONS.md` (not committed): the structure you chose and the failures it addresses; what you changed;
   the predictions above (groups, tokens, latency, calls, flipping cases); what must not change. Predictions are checked
   after the evaluation and the hit rate goes into the lessons.
