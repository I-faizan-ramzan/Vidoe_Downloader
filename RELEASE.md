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

## Launch pricing

The initial release is completely free. Do not add paywalls, download limits,
ads, affiliate redirects, or licensing checks. Keep the local-first workflow
available to every user while adoption and reliability are being measured.

Revisit monetization only after there is meaningful usage data and user
feedback. Any future paid feature should be optional, clearly disclosed, and
should not monetize browsing history or downloaded content. Do not add
analytics until it is necessary, disclosed, and consented to.

