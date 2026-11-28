<p align="center">
  <img src="public/icons/icon-128.png" width="96" height="96" alt="" />
</p>

<h1 align="center">text-reader-from-videos</h1>

<p align="center">
  <strong>Pause a YouTube video. Select the text in the frame. Copy it.</strong><br />
  A Chrome extension for code, URLs, commands, and slides that are stuck inside a video.
</p>

<p align="center">
  <a href="https://github.com/Baraa-Rj/text-reader-from-videos/actions/workflows/ci.yml"><img src="https://github.com/Baraa-Rj/text-reader-from-videos/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://github.com/Baraa-Rj/text-reader-from-videos/releases/latest"><img src="https://img.shields.io/github/v/release/Baraa-Rj/text-reader-from-videos" alt="Latest release" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Baraa-Rj/text-reader-from-videos" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/Chrome-120%2B-4285F4" alt="Chrome 120+" />
  <img src="https://img.shields.io/badge/OCR-100%25%20local-2ea44f" alt="OCR runs locally" />
</p>

<p align="center">
  <img src="docs/assets/demo.gif" width="720" alt="Pausing a lecture video, selecting the Python code on the slide, and pasting it as text" />
  <br />
  <sub>Demo video frame: <a href="https://ocw.mit.edu/courses/6-0001-introduction-to-computer-science-and-programming-in-python-fall-2016/">MIT OpenCourseWare 6.0001</a>, <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a>. See <a href="docs/assets/CREDITS.md">credits</a>.</sub>
</p>

When you pause, the extension reads the current frame with OCR ([Tesseract.js](https://github.com/naptha/tesseract.js))
and places an invisible text layer exactly over the text in the video, the same technique PDF
viewers use. You select it with the mouse and copy it like any text on a web page.

- **Private:** OCR runs on your computer. No cloud calls, no account, no API keys, no tracking.
  See the [privacy policy](PRIVACY.md).
- **Doesn't get in the way:** selecting text never pauses or resumes the video, and the layer
  disappears when you press play.
- **Keeps the structure:** copied text keeps its line breaks.
- **Thorough read on demand:** if the quick read misses something, Alt+Shift+T runs a second,
  slower OCR pass.

## Install

Requires Chrome 120 or newer (or another Chromium-based browser that loads unpacked extensions).

1. Download `text-reader-from-videos-v0.2.0.zip` from the
   [latest release](https://github.com/Baraa-Rj/text-reader-from-videos/releases/latest).
2. Unzip it into a folder you will keep. Chrome loads the extension from this folder every time.
3. Open `chrome://extensions` and turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the unzipped folder (the one that contains `manifest.json`).
5. Open any YouTube video and pause it on a frame with text.

To build it yourself instead, see [Development](#development).

## Usage

1. Pause a YouTube video on a frame with text. A small "Reading text…" label appears for a second
   or two.
2. Select text in the video with the mouse, as on a web page. The selection is highlighted in blue.
3. Copy it with Ctrl+C or right-click → Copy. Line breaks are kept.
4. The layer goes away when you press Escape, resume playback, seek, or open another video. It
   follows the player through theater mode, fullscreen, and window resizes.
5. **Missing some text? Press Alt+Shift+T** for a thorough read. It takes about twice as long
   (3–5 s) and finds text that the quick read on pause merges or skips, such as a URL next to an
   equation or a slide title. It also pauses a playing video first. You can change the shortcut at
   `chrome://extensions/shortcuts`.

If no text is found, nothing is shown. To turn the extension off, click its toolbar icon and
uncheck **Read text when a YouTube video is paused**.

**Tip:** OCR works on the video stream's pixels. For small text, pick a higher quality (gear icon →
Quality) or use theater mode or fullscreen before pausing.

## How it works

```mermaid
flowchart LR
  subgraph tab["youtube.com tab"]
    video["video element"] -- "pause" --> content["Content script"]
    content -- "draws" --> layer["Text layer<br/>(shadow DOM inside #movie_player)"]
  end
  content -- "1. recognize-frame<br/>(PNG of the frame)" --> sw["Service worker"]
  sw -- "creates once" --> offscreen["Offscreen document"]
  sw -- "2. offscreen-recognize" --> offscreen
  offscreen -- "grayscale, upscale" --> worker["Tesseract.js worker<br/>(WebAssembly, bundled)"]
  worker -- "blocks → lines → words" --> offscreen
  offscreen -- "3. lines + boxes" --> sw
  sw -- "4. lines + boxes" --> content
  shortcut["Alt+Shift+T<br/>(thorough read)"] --> sw
  sw -- "read-frame-text" --> content
  popup["Popup toggle"] --> storage[("chrome.storage")] --> content
```

1. **Capture.** On `pause`, the content script draws the `<video>` element onto a canvas at the
   stream's native resolution. YouTube streams through a same-origin `blob:` URL, so the pixels
   are readable. A tab-screenshot fallback exists for tainted frames.
2. **OCR.** Content scripts on youtube.com can't host the extension's worker, so the frame goes to
   an offscreen document through the service worker. One Tesseract worker stays alive between
   pauses and serves all tabs, and only each tab's newest frame is processed. A pause runs one
   single-block pass; the shortcut adds a sparse-text pass and merges in what it finds.
3. **Layout.** Line boxes are mapped from video pixels to the player (`object-fit` letterbox and
   pillarbox math), split at wide gaps, and drawn as transparent spans stretched to each box.
4. **Lifecycle.** Play, seek, navigation, and Escape remove the layer; resizes, theater mode, and
   fullscreen re-lay it out.

Design notes and measurements: [frame capture](docs/frame-capture.md), [OCR](docs/ocr.md),
[text layer](docs/text-layer.md).

## Permissions

| Permission / access                             | Why                                                                                                                                                                                                                              |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Content script on `www.youtube.com`             | Reads the paused video frame and draws the text layer. Shown at install as access to youtube.com.                                                                                                                                |
| `activeTab`                                     | Fallback screenshot (`chrome.tabs.captureVisibleTab`) if the video frame can't be read directly. Granted only when you press the shortcut, for that tab. No install warning. See [docs/frame-capture.md](docs/frame-capture.md). |
| `offscreen`                                     | Creates the hidden extension page that runs the Tesseract OCR worker. Content scripts and service workers can't host it. No install warning.                                                                                     |
| `storage`                                       | Remembers the popup's on/off setting (`chrome.storage.local`). No install warning.                                                                                                                                               |
| CSP `'wasm-unsafe-eval'` (extension pages only) | Lets the bundled Tesseract WebAssembly compile. It does not allow JavaScript `eval` or remote code. See [docs/ocr.md](docs/ocr.md).                                                                                              |

The extension does not request access to other sites, browsing history, downloads, or the
clipboard. Copying uses the browser's normal selection.

## Known limitations

- **YouTube watch pages only** (`www.youtube.com/watch`): not Shorts, embedded players, or
  `m.youtube.com`. **English only.**
- **Accuracy depends on the stream's resolution.** YouTube picks the quality from the player size,
  so a small player often plays 480p, where small text such as a browser's address bar (about 7 px
  tall) is not recognized. The same frame at 1080p was read correctly.
- **Hard text is missed or garbled.** That includes low-contrast grey text, text on colored
  buttons, stylized fonts, and text behind a presenter. Stray symbols (a mouse cursor, a logo) can
  appear as extra one-character lines. Upscaling small frames sometimes puts a space inside a word.
- **The quick read on pause can miss text.** It reads each frame as a single text block, which
  keeps code and terminal lines intact, but a large title set apart from the body, or small text
  that shares a row with something much bigger (a URL beside an equation), may be skipped. Press
  Alt+Shift+T for the thorough read. See [docs/ocr.md](docs/ocr.md).
- **Speed:** about 1.2–2 s from pause to layer for typical frames, and up to 3–4 s for dense frames
  (40+ lines, such as a full code editor at 1080p). The thorough read takes about twice as long. The first pause after starting the browser
  adds about 0.3 s while the OCR worker starts.
- **Text under the player controls** can't be selected while the controls are visible; they stay
  on top so they keep working. They hide after a moment without mouse movement.
- **The selection highlight is approximate.** It covers the detected box but uses a standard font,
  so it doesn't trace the video's letters exactly. The copied text is unaffected.
- **Seeking while paused** removes the layer without reading the new frame. Press Alt+Shift+T.
- **Indentation isn't copied.** Code keeps its line breaks but loses leading spaces, and OCR
  sometimes adds a space before `(`.
- **URLs aren't corrected.** OCR can drop or misread characters (for example `http://` or a final
  letter), so check a copied URL before using it.
- **DRM-protected videos** (some purchased movies) decode to black frames, so no text is found.
- **No custom icon yet;** Chrome shows a generic letter icon in the toolbar.

## Manual test checklist

Run against a fresh `npm run build` before each release. Results for v0.1.0: release build in
Chromium 152 on Linux (headless, driven over the DevTools protocol), 2026-11-28. Times are for a
pause after the worker has started.

| #   | Scenario                                                                  | Expected                                                         | v0.1.0 result                                                                                                            |
| --- | ------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 1   | Code tutorial with a URL on screen (React crash course, 25:00)            | Code and URL selectable; copy keeps line breaks                  | Pass at 1080p: `localhost:3000` and code lines read, 3.6 s (47 lines). At 480p the code is read but the 7 px URL is not. |
| 2   | Slide-based lecture (MIT 6.0001 Lecture 1, 7:00)                          | Bullet text selectable and aligned                               | Pass: all 9 bullet lines read and aligned, 1.8 s. The slide title was missed (see limitations).                          |
| 3   | Low-resolution video at 360p (Python course, 10:00)                       | Layer aligned; terminal text read                                | Pass: path, `Hello World`, and `finished with exit code` read and aligned, 1.4 s.                                        |
| 4   | Frame with no text ("Me at the zoo", 0:08)                                | Nothing shown, no error                                          | Pass: OCR found 0 lines, no layer, no error.                                                                             |
| 5   | Pause → fullscreen → select                                               | Layer follows into fullscreen; selecting doesn't toggle playback | Pending: needs a real display. The same re-layout path passed for theater mode and window resizes.                       |
| 6   | Pause → navigate to another video                                         | Layer removed; pausing the new video works                       | Pass: removed on `yt-navigate-finish`; next pause shows an aligned layer.                                                |
| 7   | Select across lines, Ctrl+C, paste                                        | Line breaks preserved; video stays paused                        | Pass: `/Library/Frameworks/Python.\nions/3.6/\nHello World:\n…` copied, still paused.                                    |
| 8   | Click, double-click, drag released over the controls, right-click on text | No play/pause, no fullscreen, native context menu                | Pass.                                                                                                                    |
| 9   | Play, seek, Escape, popup toggle off                                      | Layer removed each time; no reading while off                    | Pass.                                                                                                                    |

## Development

Requirements: Node.js 22.18+ (runs `scripts/build.ts` with built-in TypeScript support; CI uses
the version in `.nvmrc`) and Chrome 120+.

```sh
npm install
npm run build        # produces a loadable extension in dist/
```

Load `dist/` with **Load unpacked** as in [Install](#install). After rebuilding, click the reload
icon on the extension's card in `chrome://extensions` and refresh the YouTube tab.

`npm run build:debug` makes an unminified build that also downloads each captured frame as a PNG
and logs every recognized line to the page console (prefix `[yt-text-layer]`).

### Scripts

| Script                 | What it does                                              |
| ---------------------- | --------------------------------------------------------- |
| `npm run build`        | Bundle the extension into `dist/`                         |
| `npm run build:debug`  | Unminified build that downloads frames and logs OCR lines |
| `npm run dev`          | Debug build that rebuilds on file changes                 |
| `npm run lint`         | ESLint (type-aware)                                       |
| `npm run format`       | Format all files with Prettier                            |
| `npm run format:check` | Check formatting without writing                          |
| `npm run typecheck`    | TypeScript type check (`strict`)                          |
| `npm test`             | Unit tests (Vitest) for the pure logic modules            |

CI (GitHub Actions) runs install → lint → format check → typecheck → test → build on every pull
request and on pushes to `main`.

### Project layout

- `src/core/`: pure logic with no DOM or Chrome API access, unit-tested next to the code
  (`*.test.ts`): coordinate mapping, line layout, OCR line extraction, message types, queueing.
- `src/content/`: the content script on youtube.com (capture, text layer, lifecycle).
- `src/background/`: the service worker (keyboard shortcut, screenshot fallback, OCR relay).
- `src/offscreen/`: the offscreen document that hosts the Tesseract worker.
- `src/popup/`: the toolbar popup with the on/off toggle.
- `src/shared/`: small helpers used by more than one context, such as logging.
- `public/manifest.json`: the extension manifest, copied into `dist/` as is.
- `scripts/build.ts`: the build (Vite JS API), which also copies the Tesseract assets.
- `docs/`: design notes and measurements.

### Releasing

1. Update `CHANGELOG.md` and the version in `package.json` and `public/manifest.json`.
2. Run the [manual test checklist](#manual-test-checklist) against `npm run build`.
3. After the release PR is merged: tag `main` (`git tag -a vX.Y.Z`), push the tag, run
   `npm ci && npm run build`, zip the contents of `dist/`
   (`cd dist && zip -r ../text-reader-from-videos-vX.Y.Z.zip .`), and attach the zip to a GitHub
   Release with the changelog entry as notes.

## Third-party assets

OCR uses [Tesseract.js](https://github.com/naptha/tesseract.js) 7.0.0, `tesseract.js-core` 7.0.0,
and English `4.0.0_best_int` data from `@tesseract.js-data/eng` 1.0.0 (all Apache-2.0). They are
installed from npm at pinned versions and copied into `dist/tesseract/` at build time, with their
license files. Nothing is downloaded at runtime. Details: [docs/ocr.md](docs/ocr.md).

## Contributing

Bug reports with a video link and timestamp are the most useful thing you can send. See
[CONTRIBUTING.md](CONTRIBUTING.md) for how to report a missed or misread text and how to set up
the project.

## License

Code: [MIT](LICENSE). The demo GIF and store images contain frames from MIT OpenCourseWare under
CC BY-NC-SA 4.0; see [docs/assets/CREDITS.md](docs/assets/CREDITS.md).
