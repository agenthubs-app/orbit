#!/bin/sh
set -eu
# Run from repos/orbits. The runner derives only the database name from .env.local,
# asserts the local target and blocks non-local connections before migrations.
exec node scripts/demo-judge/run.mjs migrate
