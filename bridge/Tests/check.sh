#!/bin/bash
# The default suite uses only new, synthetic databases. Probing a local Codex
# installation is opt-in so checkouts can be tested offline or on CI.
set -euo pipefail
cd "$(dirname "$0")/../.."
out=build/bridge-tests
mkdir -p "$out"
arch="$(uname -m)"
suites=(Simulated)
case "${1:-}" in
    "") ;;
    --live) suites+=(ReadOnly) ;;
    *) echo "Usage: bash bridge/Tests/check.sh [--live]" >&2; exit 2 ;;
esac
for suite in "${suites[@]}"; do
    xcrun --sdk macosx swiftc -swift-version 5 -target "$arch-apple-macosx13.0" \
        -module-cache-path "$out/ModuleCache" -lsqlite3 bridge/StudioMonitor.swift \
        "bridge/Tests/$suite.swift" -o "$out/$suite"
    "$out/$suite" 3
done
