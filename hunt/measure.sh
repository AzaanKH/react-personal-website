#!/bin/sh
# Serialises timing runs across all agents: measure.sh <command...>
exec lockf -k "$(dirname "$0")/.measure.lock" "$@"
