# Production release checklist

## Before publishing

- Replace the placeholder support email in `PRIVACY.md` and publish that file
  at a stable HTTPS URL.
- Create 128px, 48px, and 16px PNG icons and add them to the WXT manifest.
- Set a unique fixed production extension ID and keep the native host manifest
  private to that ID.
- Test a clean macOS install on Apple Silicon and Intel, including native-host
  permission, folder selection, cancellation, resume, and uninstall.
- Test authorized direct MP4, HLS, DASH, and supported site URLs with the
  current `yt-dlp` and FFmpeg versions.
- In the Chrome Web Store dashboard, disclose that the extension handles URLs,
  page/media metadata, and local download history; link to the published
  privacy policy.
- Upload the production build and run `bun run verify` plus `bun run host:build`.
- Replace the placeholder support email, then run `bun run release` to create
  the Chrome upload zip and native-host archive under `release/`.

## Monetization recommendation

Use a privacy-friendly freemium model:

1. Keep direct downloads and a small daily limit free.
2. Sell a Pro license for unlimited queueing, batch downloads, higher
   concurrency, presets, automatic updates, and priority support.
3. Prefer a one-time macOS license first; add an optional subscription only
   for paid cloud features that genuinely have recurring infrastructure cost.
4. Do not monetize browsing history, inject ads, or use affiliate redirects.

Implement licensing outside the download path: a hosted checkout and a small
license-verification API can return a signed entitlement, while downloads
remain local. Add an offline grace period so a temporary outage cannot stop a
paid user's local workflow. Do not add analytics until it is necessary,
disclosed, and consented to.

