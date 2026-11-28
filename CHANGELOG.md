# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Manifest V3 extension skeleton with a content script on youtube.com.
- TypeScript (strict), Vite build, ESLint, Prettier, Vitest, and GitHub Actions CI.
- Frame capture on pause at the video's native resolution, with a `captureVisibleTab` fallback.
- Alt+Shift+T keyboard shortcut to capture the current frame.
- Debug build (`npm run build:debug`) that downloads each captured frame as a PNG.
- Local OCR with Tesseract.js in an offscreen document, with one worker kept alive between
  pauses. Frames are converted to grayscale and upscaled when small, and words under 60%
  confidence are dropped. Recognized lines and their boxes are logged to the console.
