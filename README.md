# text-reader-from-videos

A Chrome extension (Manifest V3) that makes text in paused YouTube videos selectable. When you pause a
video, it reads the current frame with local OCR (Tesseract.js) and places an invisible text layer
over the text in the video, so you can select it with the mouse and copy it with Ctrl+C.

All processing happens on your machine: no cloud calls, no API keys, no telemetry.

> **Status:** early development (v0.1.0 in progress). The current build captures the paused frame
> and logs it to the console; OCR and the text layer are not built yet.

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
the console logs `Captured W×H frame (source: video) in N ms` and the frame downloads as a PNG.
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
- `src/content/`: the content script that runs on youtube.com (frame capture).
- `src/background/`: the service worker (keyboard shortcut, screenshot fallback).
- `src/shared/`: small helpers used by both, such as logging.
- `public/manifest.json`: the extension manifest, copied into `dist/` as is.
- `scripts/build.ts`: the build (Vite), run with Node's built-in TypeScript support.
- `docs/frame-capture.md`: how frames are captured and what was verified.

## Permissions

| Permission / access                 | Why                                                                                                                                                                                                                              |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Content script on `www.youtube.com` | Reads the paused video frame and will draw the text layer. Shown at install as access to youtube.com.                                                                                                                            |
| `activeTab`                         | Fallback screenshot (`chrome.tabs.captureVisibleTab`) if the video frame can't be read directly. Granted only when you press the shortcut, for that tab. No install warning. See [docs/frame-capture.md](docs/frame-capture.md). |

Each permission added later will be listed and justified here.

## License

[MIT](LICENSE)
