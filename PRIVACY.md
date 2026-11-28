# Privacy policy

_Last updated: 2026-11-28. Applies to the "Paused Video Text Layer" Chrome extension
(this repository)._

**The extension does not collect, store, or send any personal data. It makes no network requests.**

## What it processes, and where

- **Video frames.** When you pause a video on `www.youtube.com/watch` (or press the keyboard
  shortcut), the extension copies the current frame into memory, runs OCR on it inside your
  browser, and draws the recognized text over the video. The frame and the text are kept in
  memory only while the text is shown, and are never saved or sent anywhere.
- **Your setting.** The on/off switch in the toolbar popup is saved with `chrome.storage.local` on
  your computer. That single true/false value is the only thing the extension stores.
- **Copied text.** Copying uses the browser's normal selection and clipboard. The extension does
  not read your clipboard.

## What it does not do

- No analytics, telemetry, crash reporting, or advertising.
- No accounts, sign-in, or API keys.
- No access to sites other than `www.youtube.com`, and no access to your browsing history.
- No remote code: the OCR engine (Tesseract.js) and its language data ship inside the extension
  and are loaded from it.

## Permissions

Each permission the extension requests is listed with its purpose in the
[README](README.md#permissions).

## Contact

Questions or concerns: open an issue at
<https://github.com/Baraa-Rj/text-reader-from-videos/issues>.
