#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
name='Miss Minutes'
version=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' native/Info.plist)
mkdir -p dist build
staging=$(mktemp -d build/release.XXXXXXXX)
mkdir -p "$staging/$name"
ditto --norsrc "build/$name.app" "$staging/$name/$name.app"
cp -X LICENSE README.md NOTICE.md BUILD.md scripts/start-mac.sh "$staging/$name/"
ditto -c -k --norsrc --keepParent "$staging/$name" "dist/Miss-Minutes-$version-macOS-Universal.zip"
ditto -x -k "dist/Miss-Minutes-$version-macOS-Universal.zip" "$staging/verify"
codesign --verify --deep --all-architectures --strict "$staging/verify/$name/$name.app"
