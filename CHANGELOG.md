# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.1] - 2026-11-28

### Added

- Extension icon in the toolbar, on `chrome://extensions`, and for the Chrome Web Store (until
  now Chrome showed a generic letter).

## [0.2.0] - 2026-11-28

### Added

- Alt+Shift+T now runs a thorough read: a second, sparse-text OCR pass is merged into the regular
  one, recovering text the quick read on pause misses (a URL beside an equation, slide titles).
  It takes about twice as long; the label reads "Reading all text…".

## [0.1.0] - 2026-11-28

First release: pause a YouTube video, select the text in the frame, and copy it.

### Added

- Manifest V3 extension skeleton with a content script on youtube.com.
- TypeScript (strict), Vite build, ESLint, Prettier, Vitest, and GitHub Actions CI.
- Frame capture on pause at the video's native resolution, with a `captureVisibleTab` fallback.
- Alt+Shift+T keyboard shortcut to capture the current frame.
- Debug build (`npm run build:debug`) that downloads each captured frame as a PNG.
- Local OCR with Tesseract.js in an offscreen document, with one worker kept alive between
  pauses. Frames are converted to grayscale and upscaled when small, and words under 60%
  confidence are dropped.
- Invisible, selectable text layer over the paused video, mounted inside the player in a shadow
  root. One span per line, stretched to the text's box, with letterbox/pillarbox-aware mapping.
  Ctrl+C and right-click → Copy keep line breaks. Selecting never toggles playback or opens
  YouTube's context menu. Escape dismisses the layer. A "Reading text…" label shows during OCR.
- The layer is removed on play, seek, and YouTube navigation, and follows the player through
  resizes, theater mode, and fullscreen.
- In-flight OCR is cancelled when the video resumes. One worker serves all tabs, and only each
  tab's newest frame runs. Worker start-up and recognition time out instead of hanging.
- Toolbar popup with an on/off toggle (`storage` permission).

[Unreleased]: https://github.com/Baraa-Rj/text-reader-from-videos/compare/v0.2.1...HEAD
[0.2.1]: https://github.com/Baraa-Rj/text-reader-from-videos/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/Baraa-Rj/text-reader-from-videos/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/Baraa-Rj/text-reader-from-videos/releases/tag/v0.1.0
