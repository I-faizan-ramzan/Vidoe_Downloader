#!/usr/bin/env bash
set -euo pipefail
HOST="$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.uvd.native_host.json"
if [ -f "$HOST" ]; then rm "$HOST"; echo "Removed $HOST"; else echo "Native host manifest not found; nothing to remove."; fi
