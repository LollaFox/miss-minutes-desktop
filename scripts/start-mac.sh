#!/bin/bash
set -euo pipefail

if [[ "${1:-}" == --help || "${1:-}" == -h ]]; then
    echo 'Usage: bash start-mac.sh [--allow-unnotarized] [APP_PATH [APP_ARGS...]]'
    echo 'Starts the Apple silicon executable. APP_PATH defaults to Miss Minutes.app next to this script.'
    echo 'Use --allow-unnotarized only for an official release whose ZIP checksum you have verified.'
    echo 'It removes the download quarantine attribute from this app bundle.'
    exit 0
fi

allow_unnotarized=false
if [[ "${1:-}" == --allow-unnotarized ]]; then
    allow_unnotarized=true
    shift
fi

if [[ $# -gt 0 ]]; then
    bundle="$1"
    shift
else
    bundle="$(dirname "$0")/Miss Minutes.app"
fi

case "$bundle" in
    /*) ;;
    *) bundle="$PWD/$bundle" ;;
esac

exe="$bundle/Contents/MacOS/MissMinutes"
if [[ ! -f "$exe" || ! -x "$exe" ]]; then
    printf 'Miss Minutes executable is missing or cannot be run: %s\n' "$exe" >&2
    exit 1
fi

if "$allow_unnotarized"; then
    /usr/bin/arch -arm64 /usr/bin/true
    /usr/bin/codesign --verify --strict --deep --all-architectures \
        -R='identifier "io.github.kosliin.missminutes"' "$bundle"
    /usr/bin/xattr -drs com.apple.quarantine "$bundle"
fi

exec /usr/bin/arch -arm64 "$exe" "$@"
