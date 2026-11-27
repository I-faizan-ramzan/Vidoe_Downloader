# Universal Video Downloader

A local-first Chrome MV3 extension for downloading media you are authorized to save. It uses WXT, React, TypeScript, and a Node native-messaging host backed by SQLite. `yt-dlp` handles supported site extraction and FFmpeg handles stream merging/conversion; no external backend is used.

## Requirements

- macOS 12+
- Bun 1.1+
- Google Chrome
- `brew install yt-dlp ffmpeg`

## Development

```sh
bun install
bun run verify
bun run dev
```

Load the generated `.wxt/chrome-mv3-dev` folder as an unpacked extension in `chrome://extensions`. For a production build, run `bun run build` and load `.output/chrome-mv3`.

## Native host installation

Build the extension once, copy its ID from `chrome://extensions`, then install the host:

```sh
UVD_EXTENSION_ID=your_extension_id bun run host:install
```

The host writes to `~/Downloads` and stores history in `~/Library/Application Support/Universal Video Downloader/history.db`. Remove it with `bun run host:uninstall`.

## Supported behavior

The extension scans page `<video>` elements, accepts manually entered URLs, and delegates direct URLs, HLS, DASH, and supported websites to `yt-dlp`. Available formats and qualities are discovered at probe time; audio/video streams are merged with FFmpeg. History is local SQLite data.

Cancellation is wired into the protocol surface for future process handles. Pause/resume is intentionally reported as unsupported when the source cannot guarantee it. DRM, encrypted streams, paywalls, login bypass, and protected access controls are not bypassed. Site-specific extraction may change as third-party websites change and should be verified per site.

## Security notes

The host accepts only HTTP(S) URLs, runs a no-playlist extraction/download policy, uses restricted filenames, and is explicitly allow-listed to the Chrome extension ID in the native host manifest. Keep the generated manifest private and use a fixed extension ID for production distribution.
