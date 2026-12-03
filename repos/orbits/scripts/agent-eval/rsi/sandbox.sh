#!/bin/zsh
# Build an optimiser's sandbox (PLAN.md; tools-rsi/HOW-TO-RUN.md): a git worktree of the parent version under
# /Volumes/ORICO/Dev/worktrees/orbit/rsi-opt-<name>, on branch rsi/opt/<round>-<name>, that holds NO held-out and NO
# sealed case, with its own eval line (database orbit_agent_eval_<line>, port, eval home inside the sandbox) so its dev
# runs never touch the coordinator's eval, and the reading pack in rsi-notes/.
#
#   scripts/agent-eval/rsi/sandbox.sh <name> <line> <port> <parent commit> <round> <feedback dir> [<brief file>]
#     the brief: render it first with brief.ts (Amendment 3: one structure brief per round, ≈ 5 CNY / ≤ 10 runs;
#     content briefs ≈ 3 CNY / ≤ 8 runs), e.g. tsx scripts/agent-eval/rsi/brief.ts --kind structure --round r02 --name a --line opta --parent t01b --out BRIEF-a.md
#     name: a short label (a, b, c, merge); line: 2–12 lower-case letters/digits (e.g. opta); port: e.g. 3140
#
# After it: the optimiser works only inside the sandbox (audit.ts checks its transcript), commits on its branch, and the
# coordinator runs guard.ts --worktree <sandbox> --parent <parent commit>.
set -euo pipefail
NAME="$1"; LINE="$2"; PORT="$3"; PARENT="$4"; ROUND="$5"; FEEDBACK="$6"; BRIEF="${7:-}"
SRC="$(cd "$(dirname "$0")/../../../../.." && pwd)"              # the coordinator's checkout (repo root)
ORBITS="$SRC/repos/orbits"
SB="/Volumes/ORICO/Dev/worktrees/orbit/rsi-opt-$NAME"
BRANCH="rsi/opt/$ROUND-$NAME"
case "$LINE" in [a-z][a-z0-9]*) ;; *) echo "line must be lower-case letters/digits" >&2; exit 2 ;; esac
[ -e "$SB" ] && { echo "$SB exists; remove it first (git worktree remove)" >&2; exit 2; }
[ -d /Volumes/ORICO ] || { echo "/Volumes/ORICO is not mounted" >&2; exit 2; }

git -C "$SRC" worktree add --no-checkout -b "$BRANCH" "$SB" "$PARENT"
# Never on disk in a sandbox (lib.ts sandboxVisible says the same): the sealed set, the judge prompts, docs/ (sprint reports, CHANGES.md,
# RUNS.md quote cases), the App, and the orbits tests other than the eval lib / preload and the tool engine's own tests and kits.
git -C "$SB" sparse-checkout set --no-cone '/*' '!/docs/' '/docs/epics/agent-design/eval/README.md' '/docs/epics/agent-design/eval/world/' '/docs/epics/agent-design/eval/cases/' '!/docs/epics/agent-design/eval/cases/sealed/' '!/repos/orbit-app/' '!/repos/orbits/lab/' '!/repos/orbits/scripts/agent-eval/rsi/' '!/repos/orbits/tests/' '/repos/orbits/tests/agent-eval/lib/' '/repos/orbits/tests/agent-eval/preload/' '/repos/orbits/tests/agent-eval/rsi-frozen/' '/repos/orbits/tests/agent-v1/tools-*.test.ts' '/repos/orbits/tests/agent-v1/*-kit.ts' '/repos/orbits/tests/performance/read-cost-ledger.ts' '/repos/orbits/tests/services/agent-ledger-card-kit.ts' '/repos/orbits/tests/support/completion-runtime-fixture.ts' '/repos/orbits/tests/support/completion-runtime-http.ts' '/repos/orbits/tests/support/completion-runtime-scenarios.ts' '/repos/orbits/tests/support/network-analysis-harness.ts' '/repos/orbits/tests/support/plan-fixture.ts' '/repos/orbits/tests/support/plan-matching-harness.ts' '/repos/orbits/tests/support/sync-revision-fixture.ts'
git -C "$SB" checkout -q "$BRANCH"
[ -e "$SB/docs/epics/agent-design/eval/cases/sealed" ] && { echo "sealed cases are in the sandbox" >&2; exit 1; }

# Dependencies: APFS clones of the coordinator's (no extra disk); the eval line's env file; snapshots copied, so the
# line restores the same worlds without seeding again.
cp -c -R "$ORBITS/node_modules" "$SB/repos/orbits/node_modules"
HOME_DIR="$SB/.rsi-eval-home"
mkdir -p "$HOME_DIR/env"
cp -c -R "$(grep -E '^ORBIT_AGENT_EVAL_HOME=' "$ORBITS/.env.agent-eval" | cut -d= -f2-)/env/snapshots" "$HOME_DIR/env/snapshots"
sed -E \
  -e "s#^(ORBIT_LOCAL_DATABASE_URL=.*/)orbit_agent_eval\$#\\1orbit_agent_eval_${LINE}#" \
  -e "s#^ORBIT_AGENT_EVAL_PORT=.*#ORBIT_AGENT_EVAL_PORT=${PORT}#" \
  -e "s#^ORBIT_AGENT_EVAL_HOME=.*#ORBIT_AGENT_EVAL_HOME=${HOME_DIR}#" \
  -e "s#^ORBIT_AGENT_ENGINE=.*#ORBIT_AGENT_ENGINE=tools#" \
  "$ORBITS/.env.agent-eval" > "$SB/repos/orbits/.env.agent-eval"
echo "ORBIT_AGENT_EVAL_LINE=${LINE}" >> "$SB/repos/orbits/.env.agent-eval"
chmod 600 "$SB/repos/orbits/.env.agent-eval"

# Reading pack and brief (kept out of git by the shared info/exclude).
mkdir -p "$SB/rsi-notes"
cp -R "$FEEDBACK"/. "$SB/rsi-notes/"
[ -n "$BRIEF" ] && cp "$BRIEF" "$SB/rsi-notes/RSI-BRIEF.md"
cp /Volumes/ORICO/Dev/orbit-sprint-evidence/agent-design/coordination/parallel/slot.sh "$SB/rsi-notes/slot.sh"
EXCLUDE="$(git -C "$SB" rev-parse --git-common-dir)/info/exclude"
mkdir -p "$(dirname "$EXCLUDE")"
for pattern in /rsi-notes/ /.rsi-eval-home/; do grep -qxF "$pattern" "$EXCLUDE" 2>/dev/null || echo "$pattern" >> "$EXCLUDE"; done

# Leak check: no held-out / reserve case id or sentence anywhere in the sandbox's files (node_modules aside).
"$ORBITS/node_modules/.bin/tsx" "$ORBITS/scripts/agent-eval/rsi/sandbox-check.ts" "$SB"
echo "sandbox ready: $SB (branch $BRANCH from ${PARENT:0:10}; line $LINE on port $PORT; eval home $HOME_DIR)"
echo "next (inside the sandbox, heavy slot): rsi-notes/slot.sh run heavy $LINE -- npm --prefix repos/orbits run agent-eval:env -- --build"
