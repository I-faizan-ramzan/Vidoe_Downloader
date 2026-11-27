#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
EXTENSION_ID="${UVD_EXTENSION_ID:-}"
if [[ ! "$EXTENSION_ID" =~ ^[a-z]{32}$ ]]; then echo "UVD_EXTENSION_ID must be the 32-character ID shown by chrome://extensions." >&2; exit 2; fi
find_bin() { local value="$1"; shift; if [[ -x "$value" ]]; then echo "$value"; return; fi; for candidate in "$@"; do [[ -x "$candidate" ]] && { echo "$candidate"; return; }; done; command -v "$(basename "$value")" 2>/dev/null || true; }
NODE_BIN="$(find_bin "${NODE_BIN:-node}" /opt/homebrew/bin/node /usr/local/bin/node)"
YTDLP_BIN="$(find_bin "${YTDLP_PATH:-yt-dlp}" /opt/homebrew/bin/yt-dlp /usr/local/bin/yt-dlp)"
FFMPEG_BIN="$(find_bin "${FFMPEG_PATH:-ffmpeg}" /opt/homebrew/bin/ffmpeg /usr/local/bin/ffmpeg)"
[[ -n "$NODE_BIN" ]] || { echo "Node.js not found. Install it with: brew install node" >&2; exit 1; }
[[ -n "$YTDLP_BIN" ]] || { echo "yt-dlp not found. Install it with: brew install yt-dlp" >&2; exit 1; }
[[ -n "$FFMPEG_BIN" ]] || { echo "FFmpeg not found. Install it with: brew install ffmpeg" >&2; exit 1; }
bun --cwd "$ROOT" build
LAUNCHER="$ROOT/bin/uvd-native-host"
mkdir -p "$ROOT/bin" "$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts"
printf '%s\n' '#!/bin/sh' 'set -e' 'HOME_DIR="${HOME:-/tmp}"' 'LOG_DIR="$HOME_DIR/Library/Logs/Universal Video Downloader"' 'mkdir -p "$LOG_DIR"' "exec env YTDLP_PATH=\"$YTDLP_BIN\" FFMPEG_PATH=\"$FFMPEG_BIN\" \"$NODE_BIN\" \"$ROOT/dist/index.js\" 2>>\"\$LOG_DIR/native-host.stderr.log\"" > "$LAUNCHER"
chmod 755 "$LAUNCHER"
MANIFEST="$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.uvd.native_host.json"
printf '%s\n' "{\"name\":\"com.uvd.native_host\",\"description\":\"Universal Video Downloader local native host\",\"path\":\"$LAUNCHER\",\"type\":\"stdio\",\"allowed_origins\":[\"chrome-extension://$EXTENSION_ID/\"]}" > "$MANIFEST"
UVD_EXTENSION_ID="$EXTENSION_ID" YTDLP_PATH="$YTDLP_BIN" FFMPEG_PATH="$FFMPEG_BIN" "$LAUNCHER" </dev/null >/dev/null 2>/dev/null || true
echo "Installed native host: $MANIFEST"
echo "Runtime: $NODE_BIN | yt-dlp: $YTDLP_BIN | FFmpeg: $FFMPEG_BIN"
