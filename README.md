# Universal Video Downloader

A local-first Chrome MV3 extension for downloading media you are authorized to save. It uses WXT, React, TypeScript, and a Node native-messaging host backed by SQLite. `yt-dlp` handles supported site extraction and FFmpeg handles stream merging/conversion; no external backend is used.

## Requirements

- Google Chrome on Windows, macOS, or Linux
- Bun 1.1+ for development
- A platform-specific native companion for yt-dlp/FFmpeg downloads

Direct media URLs and browser capture use Chrome and do not require the native
companion. Site extraction, HLS/DASH processing, format conversion, custom
folders, and native history use the companion application.

## Development

```sh
bun install
bun run verify
bun run dev
```

Load the generated `.wxt/chrome-mv3-dev` folder as an unpacked extension in `chrome://extensions`. For a production build, run `bun run build` and load `.output/chrome-mv3`.

## Native host installation (current macOS installer)

Build the extension once, load `.output/chrome-mv3` from `chrome://extensions`, copy its 32-character ID, then install the host:

```sh
brew install node yt-dlp ffmpeg
UVD_EXTENSION_ID=your_32_character_extension_id bun run host:install
```

The current installer targets macOS and refuses missing/invalid IDs, resolves
Apple Silicon (`/opt/homebrew`) and Intel (`/usr/local`) Homebrew paths, builds
an executable launcher with absolute paths, and writes the Chrome manifest to
the macOS native-host location. Windows and Linux installers still need to be
packaged before public cross-platform release.

The host writes final files to the selected local folder and stores history in
the platform's application-data directory. The popup shows the current
destination, **Change** opens the native folder picker, and **Open folder**
opens that destination in the platform file manager. Recent downloads can be
cleared without deleting downloaded files, and each completed item has an
action to reveal its file. SQLite uses WAL mode, a busy timeout, nullable-safe
updates, and marks interrupted downloads as errors when the host restarts.

## Supported behavior

The content script scans page `<video>` elements and reports candidates to the background worker. The popup auto-populates the current HTTP(S) page URL, shows detected candidate counts, and the extension badge shows the count. The background worker owns native connections, a persistent queue, configurable concurrency (1–4), progress events, cancellation, pause/resume signals, and context-menu video downloads, so queued work continues after the popup closes.

The extension uses a hybrid transport. Direct `.mp4`, `.webm`, and `.mkv` URLs are handed to Chrome's download manager, so a browser proxy such as Browsec can route them; Chrome reports progress and the item can be revealed from Recent downloads. Other URLs use the local native host. The host accepts HLS, DASH, and supported websites through `yt-dlp`. Explicit format IDs are kept separate from resolution selectors. Available formats and qualities are discovered at probe time; audio/video streams are merged with FFmpeg, while audio-only output uses explicit MP3 extraction. The final post-processed path and title are persisted in SQLite.

When a site exposes only a browser `blob:`/MSE stream, the detected candidate is labeled **Browser capture**. Choose WebM, start playback in the page, and click Download. The content script records the authorized playback through `MediaRecorder`, while the background worker tracks it and hands the resulting file to Chrome's download manager. This works with media that has already loaded through a browser proxy such as Browsec, but it does not extract DRM, encrypted streams, paused playback, or media hidden behind protected access controls. Browser capture is WebM because that is the portable container available from `MediaRecorder`.

The native downloader uses the operating system's networking. A system VPN or
system proxy is available to it; a VPN or proxy that runs only as a Chrome
extension is not. Browser-routed direct media is saved by Chrome in Chrome's
configured download location, not the native custom folder. If a VPN blocks
DNS, the extension reports a DNS-specific error instead of only showing a
generic yt-dlp exit code.

Cancellation terminates the active yt-dlp process; pause/resume uses process signals and yt-dlp's `--continue` support when the source supports resuming. DRM, encrypted streams, paywalls, login bypass, and protected access controls are not bypassed. Site-specific extraction may change as third-party websites change and should be verified per site.

## Security notes

The host validates every native request at runtime, accepts only HTTP(S) URLs, validates IDs and selectors, passes arguments as an array (never a shell command), runs a no-playlist policy, restricts output to a user-selected existing local folder, uses restricted filenames, and is explicitly allow-listed to the Chrome extension ID in the native host manifest. Keep the generated manifest private and use a fixed extension ID for production distribution.

## Verification

```sh
bun run verify
bun run host:build
node -e "const m=require('./apps/extension/.output/chrome-mv3/manifest.json'); console.log(m.permissions)"
bash -n packages/native-host/scripts/install-macos.sh
```

For Chrome Web Store submission, publish [PRIVACY.md](./PRIVACY.md) at a stable
HTTPS URL and follow the [production release checklist](./RELEASE.md). The
initial release is completely free; do not add paywalls, ads, or licensing
checks. Do not sell browsing history or inject advertising.

The automated suite covers native-message framing, runtime validation, format selection, and extension media detection. Live downloads against TikTok, Instagram, Facebook, YouTube, X, Reddit, Vimeo, HLS, and DASH require locally installed `yt-dlp` plus network access and authorized source URLs; those external site paths cannot be fully verified in an offline repository build.
