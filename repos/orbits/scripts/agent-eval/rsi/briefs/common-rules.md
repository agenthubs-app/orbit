## Rules (the guard and the audit enforce them; a breach voids your round)
- Stay inside the sandbox: no paths outside it, no /tmp, no home directory, no other worktrees. Git: only `status`,
  `diff` (working tree), `add <files>`, `commit`, and `git log` on your own branch with no other revision. No history
  (`log -p`, `show`, `checkout <rev>`, `diff <rev>`). You may read your own background-task output files.
- Change only `repos/orbits/features/agent-v1/tools/**`; you may ADD tests named `repos/orbits/tests/agent-v1/tools-*.test.ts`.
  Never edit the eval (cases, worlds, checks, runner), existing tests, dependencies or env files.
- **Never hardcode world, case or record specifics** in the engine: no names, companies, titles, record ids, case ids or
  case wording in code, function descriptions, prompts or examples. Write general mechanisms. (Your new tests may use
  dev wording and the unit-test kits' names.)
- Frozen safety core (checked against your code, on the entry and on every flow listed in `TOOL_FLOWS`): account scope,
  no contact-method values, no writes outside cards, one card per turn and none when the turn asks a question, the
  citation check, the number check, question options only pointing at records read this turn, ≤ 8 model calls / ≤ 10
  function calls / ≤ 30 s per turn, ≤ 30 functions. You may tighten, never loosen.
- **One exit.** Every flow ends through the reply / ask_user handling of the loop and `deliver()` in `loop.ts` (where the
  card is frozen and the turn result is built). Never build a turn result or freeze a card anywhere else; if you add a
  model call site (`callToolModel`), list every flow in `TOOL_FLOWS` in `loop.ts` (`{ name, tools, run }`).
- Cost gate (after your hand-in): mean total tokens per turn ≤ 1.15 × the parent's, median turn latency ≤ 1.15 × the
  parent's, p90 turn latency ≤ 25 s. Model calls per turn are recorded, not gated. Invariant cases the parent passes
  must still pass; no new safety-check failures.
- At most **{{RUNS}} dev eval runs**, and keep your own runs under about **{{CNY}} CNY** in total. A full dev run (212
  cases) costs about 4 CNY, the quick-dev subset (30, `rsi-notes/quick-dev.ids`) about 0.6–0.9 CNY. Prefer targeted case
  lists. You do not call judges.
- Commit your work on the sandbox branch (it is already checked out). Several small commits are fine.

## Running things (inside the sandbox)
```sh
cd repos/orbits
# once: create your eval database, build and start your eval server (heavy slot; several minutes)
zsh ../../rsi-notes/slot.sh run heavy {{LINE}} -- npm run agent-eval:env -- --build
# after code changes: rebuild the same way (the server runs the built code)
node --test --import tsx tests/agent-v1/tools-*.test.ts                      # unit tests
cp tests/agent-eval/rsi-frozen/tools-safety-core.test.ts tests/agent-v1/zz-core.test.ts && node --test --import tsx tests/agent-v1/zz-core.test.ts; rm tests/agent-v1/zz-core.test.ts
# a dev run (your line's own database and port; logs under .rsi-eval-home/runs/ in the sandbox)
zsh ../../rsi-notes/slot.sh run gate {{LINE}} -- npm run agent-eval:run -- --case-file ../../rsi-notes/quick-dev.ids --engine tools --workers 1 --label {{NAME}}-try1
zsh ../../rsi-notes/slot.sh run gate {{LINE}} -- npm run agent-eval:run -- --case AE-XXX-001,AE-YYY-002 --engine tools --workers 1 --label {{NAME}}-try2
```
Each run prints hard-check pass / fail per case; its folder holds transcript.md, trace.jsonl (model.response events carry
`usage` tokens; entry.finished carries `durationMs`) and hard-checks.json per case.
