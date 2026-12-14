#!/bin/bash
# Build the same Universal 2 bundle on either Intel or Apple silicon.
set -euo pipefail
cd "$(dirname "$0")/.."
out=build
web=web
monitor=bridge/StudioMonitor.swift
name="Miss Minutes"
case "${1:-}" in
    "") ;;
    --fixture)
        web=native/fixture
        monitor="$web/StudioMonitor.swift"
        name="Test Clock"
        ;;
    *) echo "Usage: bash scripts/macos.sh [--fixture]" >&2; exit 2 ;;
esac
for file in "$web/index.html" "$monitor" native/main.swift native/Info.plist icon.icns; do
    test -s "$file" || { echo "Missing $file" >&2; exit 1; }
done
slices="$out/slices/$name"
bundle="$out/$name.app"
exe="$bundle/Contents/MacOS/MissMinutes"
sdk="$(xcrun --sdk macosx --show-sdk-path)"
mkdir -p "$slices" "$bundle/Contents/MacOS" "$bundle/Contents/Resources/web"
for arch in arm64 x86_64; do
    xcrun --sdk macosx swiftc -sdk "$sdk" -swift-version 5 \
        -O -whole-module-optimization -module-name MissMinutes \
        -target "$arch-apple-macosx13.0" -file-prefix-map "$PWD=." \
        -module-cache-path "$out/ModuleCache/$arch" \
        -framework AppKit -framework WebKit -lsqlite3 \
        native/main.swift "$monitor" -o "$slices/$arch"
done
xcrun lipo -create "$slices/arm64" "$slices/x86_64" -output "$exe"
# Some releases of lipo accept a single architecture per verification.
for arch in arm64 x86_64; do
    xcrun lipo "$exe" -verify_arch "$arch"
done
cp -X native/Info.plist "$bundle/Contents/Info.plist"
cp -X "$web/index.html" "$bundle/Contents/Resources/web/index.html"
cp -X icon.icns "$bundle/Contents/Resources/icon.icns"
if [[ "$web" == native/fixture ]]; then
    plutil -replace CFBundleIdentifier -string io.github.kosliin.missminutes.fixture "$bundle/Contents/Info.plist"
fi
plutil -lint "$bundle/Contents/Info.plist"
codesign --force --sign - --timestamp=none "$bundle"
codesign --verify --all-architectures --strict --deep "$bundle"
xcrun lipo -info "$exe"
echo "$bundle"
