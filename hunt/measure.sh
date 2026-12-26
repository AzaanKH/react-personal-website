#!/bin/sh
# One heavy command at a time on this machine, across agents, on 4 CPUs: measure.sh <command...>
# The lock lives in ~/10wh-local because a WSL restart wipes /tmp.
mkdir -p "$HOME/10wh-local"
exec flock "$HOME/10wh-local/measure.lock" taskset -c 0-3 nice -n 5 "$@"
