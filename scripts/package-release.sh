#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if grep -q 'support@example.com' PRIVACY.md; then
  echo "Replace the placeholder support email in PRIVACY.md before packaging." >&2
  exit 2
fi

bun run verify
bun run host:build
mkdir -p release
rm -f release/universal-video-downloader-chrome.zip release/universal-video-downloader-native-host.tar.gz
(cd apps/extension/.output/chrome-mv3 && zip -qr "$ROOT/release/universal-video-downloader-chrome.zip" .)
tar -czf release/universal-video-downloader-native-host.tar.gz \
  packages/native-host/dist \
  packages/native-host/bin/launcher.c \
  packages/native-host/scripts \
  packages/native-host/package.json

echo "Created release/universal-video-downloader-chrome.zip"
echo "Created release/universal-video-downloader-native-host.tar.gz"
