#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
HOST_DIR="$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts"
EXTENSION_ID="${UVD_EXTENSION_ID:-*}"
mkdir -p "$HOST_DIR"
bun --cwd "$ROOT" build
if ! command -v yt-dlp >/dev/null 2>&1; then echo "Missing yt-dlp. Install with: brew install yt-dlp" >&2; exit 1; fi
if ! command -v ffmpeg >/dev/null 2>&1; then echo "Missing ffmpeg. Install with: brew install ffmpeg" >&2; exit 1; fi
cat > "$HOST_DIR/com.uvd.native_host.json" <<EOF
{
  "name": "com.uvd.native_host",
  "description": "Universal Video Downloader local native host",
  "path": "$ROOT/dist/index.js",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://$EXTENSION_ID/"]
}
EOF
chmod +x "$ROOT/dist/index.js"
echo "Native host installed at $HOST_DIR/com.uvd.native_host.json"
if [ "$EXTENSION_ID" = "*" ]; then echo "Set UVD_EXTENSION_ID to your unpacked extension ID and rerun this script."; fi
