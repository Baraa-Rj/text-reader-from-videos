# text-reader-from-videos

A Chrome extension (Manifest V3) that makes text in paused YouTube videos selectable. When you pause a
video, it reads the current frame with local OCR (Tesseract.js) and places an invisible text layer
over the text in the video, so you can select it with the mouse and copy it with Ctrl+C.

All processing happens on your machine: no cloud calls, no API keys, no telemetry.

> **Status:** early development (v0.1.0 in progress).

## Usage

1. Pause a YouTube video on a frame with text. A small "Reading text…" label appears for a second
   or two.
2. Select text in the video with the mouse, as on a web page. The selection is highlighted in blue.
3. Copy it with Ctrl+C or right-click → Copy. Line breaks are kept.
4. The layer goes away when you press Escape, resume playback, seek, or open another video. It
   follows the player through theater mode, fullscreen, and window resizes.
5. Alt+Shift+T reads the current frame again (and pauses a playing video first).

If no text is found, nothing is shown. To turn the extension off, click its toolbar icon and
uncheck **Read text when a YouTube video is paused**.

## Development

Requirements: Node.js 22.12+ (CI uses the version in `.nvmrc`) and Chrome 120+.

```sh
npm install
npm run build        # produces a loadable extension in dist/
```

Load it in Chrome:

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `dist/` folder.
3. Open a YouTube watch page and open DevTools (F12) → Console. You should see
   `[yt-text-layer] content script loaded (watch page: true)`.

To check frame capture, build with `npm run build:debug` instead, load `dist/`, and pause a video:
the console logs `Captured W×H frame (source: video) in N ms`, the frame downloads as a PNG, and
about a second later the console lists the recognized lines with their boxes (`OCR found N lines …`).
Alt+Shift+T captures the current frame too (it pauses a playing video first). You can change the
shortcut at `chrome://extensions/shortcuts`.

After rebuilding, click the reload icon on the extension's card in `chrome://extensions` and refresh
the YouTube tab.

### Scripts

| Script                 | What it does                                    |
| ---------------------- | ----------------------------------------------- |
| `npm run build`        | Bundle the extension into `dist/`               |
| `npm run build:debug`  | Unminified build that downloads captured frames |
| `npm run dev`          | Debug build that rebuilds on file changes       |
| `npm run lint`         | ESLint (type-aware)                             |
| `npm run format`       | Format all files with Prettier                  |
| `npm run format:check` | Check formatting without writing                |
| `npm run typecheck`    | TypeScript type check (`strict`)                |
| `npm test`             | Unit tests (Vitest) for the pure logic modules  |

### Project layout

- `src/core/`: pure logic with no DOM or Chrome API access, unit-tested next to the code (`*.test.ts`).
- `src/content/`: the content script that runs on youtube.com (frame capture, text layer).
- `src/background/`: the service worker (keyboard shortcut, screenshot fallback, OCR relay).
- `src/offscreen/`: the offscreen document that hosts the Tesseract worker.
- `src/popup/`: the toolbar popup with the on/off toggle.
- `src/shared/`: small helpers used by both, such as logging.
- `public/manifest.json`: the extension manifest, copied into `dist/` as is.
- `scripts/build.ts`: the build (Vite), run with Node's built-in TypeScript support.
- `docs/frame-capture.md`: how frames are captured and what was verified.
- `docs/ocr.md`: the OCR pipeline, CSP, preprocessing, timings, and bundled Tesseract assets.
- `docs/text-layer.md`: how the layer is mounted, placed, and kept from controlling playback.

## Permissions

| Permission / access                             | Why                                                                                                                                                                                                                              |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Content script on `www.youtube.com`             | Reads the paused video frame and draws the text layer. Shown at install as access to youtube.com.                                                                                                                                |
| `activeTab`                                     | Fallback screenshot (`chrome.tabs.captureVisibleTab`) if the video frame can't be read directly. Granted only when you press the shortcut, for that tab. No install warning. See [docs/frame-capture.md](docs/frame-capture.md). |
| `offscreen`                                     | Creates the hidden extension page that runs the Tesseract OCR worker. Content scripts and service workers can't host it. No install warning.                                                                                     |
| `storage`                                       | Remembers the popup's on/off setting (`chrome.storage.local`). No install warning.                                                                                                                                               |
| CSP `'wasm-unsafe-eval'` (extension pages only) | Lets the bundled Tesseract WebAssembly compile. It does not allow JavaScript `eval` or remote code. See [docs/ocr.md](docs/ocr.md).                                                                                              |

Each permission added later will be listed and justified here.

## Third-party assets

OCR uses [Tesseract.js](https://github.com/naptha/tesseract.js) 7.0.0, `tesseract.js-core` 7.0.0,
and English `4.0.0_best_int` data from `@tesseract.js-data/eng` 1.0.0 (all Apache-2.0). They are
installed from npm at pinned versions and copied into `dist/tesseract/` at build time, with their
license files. Nothing is downloaded at runtime. Details: [docs/ocr.md](docs/ocr.md).

## License

[MIT](LICENSE)
