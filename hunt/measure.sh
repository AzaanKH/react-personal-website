#!/bin/sh
# One timing run at a time on this machine, across agents: measure.sh <command...>
lock="${TMPDIR:-/tmp}/10wh-measure.lock"
if command -v flock >/dev/null; then exec flock "$lock" "$@"; fi
exec lockf -k "$lock" "$@"
