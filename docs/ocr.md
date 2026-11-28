# OCR pipeline: design and findings

## Flow

```text
content script ──recognize-frame (PNG data URL)──▶ service worker
service worker ──creates if missing──▶ offscreen document (reason: WORKERS)
service worker ──offscreen-recognize──▶ offscreen document ──▶ Tesseract.js worker
offscreen document ──{ ok, lines }──▶ service worker ──▶ content script
```

- **Why an offscreen document:** a content script on youtube.com runs under the page's origin
  and CSP. It cannot start a `Worker` from a `chrome-extension://` URL, and a `blob:` worker
  would be subject to YouTube's CSP. MV3 service workers cannot start dedicated workers at all.
  An offscreen document is an extension page with DOM access, so it can host the Tesseract worker
  with the extension's own CSP.
- **One worker, kept alive:** `src/offscreen/index.ts` creates the worker on the first request
  and reuses it. Chrome does not close `WORKERS` offscreen documents on its own, so later pauses
  skip initialization. The service worker checks `chrome.runtime.getContexts` before creating
  the document, because only one may exist.
- **One queue for all tabs:** the single worker handles one frame at a time. For each tab only the
  newest waiting frame runs (`LatestOnlyQueue`). A tab that resumes playback sends
  `cancel-recognition`, which drops its waiting frame. A frame that Tesseract has already started
  can't be aborted without killing the worker, so it finishes and the content script ignores the
  result.
- **Ordering:** the service worker sends every message to the offscreen document after awaiting
  the same cached "document ready" promise, so a cancel can't overtake the same tab's next request.
- **Timeouts:** worker start-up and `recognize` each time out after 20 s. A worker that times out
  is terminated and a fresh one is created for the next frame. The content script gives up after
  60 s overall and removes the "Reading text…" label.
- **Transport:** runtime messages are JSON-serialized, so the frame travels as a lossless PNG
  data URL.

## Content Security Policy: `'wasm-unsafe-eval'` is required

Without a custom CSP, Chrome applies `script-src 'self'` to extension pages, and the Tesseract
core fails to compile:

> CompileError: WebAssembly.instantiate(): Compiling or instantiating WebAssembly module violates
> the following Content Security policy directive because neither 'wasm-eval' nor 'unsafe-eval'
> is an allowed source of script in the following Content Security Policy directive:
> "script-src 'self'"

The manifest therefore sets
`extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self';"`. This allows
compiling WebAssembly only. It does not allow `eval` of JavaScript or any remote script.

The worker is loaded from its packaged file (`workerBlobURL: false`) because the CSP does not
allow `blob:` scripts. The language data is not cached in IndexedDB (`cacheMethod: 'none'`)
because it ships with the extension.

## Preprocessing: grayscale and upscale

Measured on a 854×480 frame of a code tutorial. The expected lines are
`/Library/Frameworks/Python.framework/Versions/3.6/` (partly hidden by the presenter),
`Hello World`, and `Process finished with exit code 0`.

| Input                      | Result (words ≥ 60% confidence)                                        |
| -------------------------- | ---------------------------------------------------------------------- |
| Color, 1×                  | `finished with exit code`, `Hello` (the path line is not found at all) |
| Grayscale, 1×              | path line, `Hello World`, `finished with exit code`                    |
| Grayscale, 2× (what ships) | path line, `Hello World`, `finished with exit code 0`                  |

Grayscale gives the biggest gain. Upscaling helps small text, but it sometimes inserts a space
inside a word (`Libra ry`). `computeOcrScale` upscales by an integer factor until the frame is at
least 720 px tall, at most 3× (480p → 2×, 360p → 2×, 240p → 3×, 720p and up → 1×).

Words below 60% confidence (`DEFAULT_MIN_WORD_CONFIDENCE`) are dropped; most stray symbols on
this sample scored below 35.

## Page segmentation mode

Tesseract.js doesn't set `tessedit_pageseg_mode`, so it uses the Tesseract API default,
`PSM_SINGLE_BLOCK` (6), which treats the frame as one block of text. The `tesseract` command-line
tool defaults to 3 (fully automatic). Words at or above 60% confidence, 2× grayscale input:

| Frame               | PSM 6 (used)                                   | PSM 3 (auto)          | PSM 11 (sparse)              |
| ------------------- | ---------------------------------------------- | --------------------- | ---------------------------- |
| Code editor (React) | code lines intact (`3 const Header = () => {`) | most code lost        | code split into single words |
| Terminal (Python)   | `Hello World` intact                           | `Hello` only          | `Hello` only                 |
| GitHub sign-up page | navigation and form text                       | fragmented            | fragmented, extra noise      |
| Lecture slide (MIT) | all bullets; **title missed**                  | title and all bullets | title, bullets, and noise    |

Code and terminal text matter most for this extension, so a pause runs PSM 6 only. The cost is
that a slide title set far apart from the body can be missed. Small text that shares a row with
much larger text is missed too: on a CS231n slide, the URL
`http://cs.stanford.edu/people/karpathy/convnetjs/demo/classify2d.html` sat beside the equation
`L(W) = 1/N Σ …`. PSM 6 read both as one tall line, and the URL came out as `NO Gh A» html)` at
0–31% confidence.

## Thorough read (Alt+Shift+T)

The shortcut runs PSM 6 and then PSM 11 (sparse text) on the same preprocessed image, and
`mergeLines` (`src/core/merge-lines.ts`) combines them word by word. "Covers" means overlapping at
least half of a word's area:

1. Sparse-pass words that PSM 6 words cover are dropped, so the PSM 6 reading wins wherever both
   found text (code lines stay intact).
2. What is left of a sparse line is added if it has at least 3 letters or digits (drops `|`, `—~`).
3. PSM 6 words that the added words cover are dropped as misreads.
4. Added lines go into reading order (same row: left to right).

Measured in Chromium on four frames, after the worker had started:

| Frame              | Fast (PSM 6)         | Thorough (6 + 11)                                                                                                   |
| ------------------ | -------------------- | ------------------------------------------------------------------------------------------------------------------- |
| CS231n slide (URL) | 5 lines, 2.0 s       | 8 lines, 4.0 s: adds `cs.stanford.edu/people/karpathy/convnetjs/demo/classify2d.htm`, `λ = 0.01`, `TensorFlow Play` |
| MIT lecture slide  | 10 lines, 1.9 s      | 11 lines, 3.8 s: adds the title `WHAT DOES A COMPUTER DO`                                                           |
| React code editor  | 36 lines, 3.0 s      | 49 lines, 5.5 s: code lines unchanged; adds sidebar text                                                            |
| Python terminal    | 3–4 lines, 1.7–2.5 s | 5 lines, 3.4 s                                                                                                      |

Tesseract still drops characters in some words (the URL above lost `http://` and its final `l`).
The merge can't add what neither pass reads.

## Timing

Headless Chromium 152 on Linux, 8 cores, 854×480 frame (2× → 1708×960 for OCR):

| Step                                | First pause | Later pauses |
| ----------------------------------- | ----------- | ------------ |
| Capture                             | 3 ms        | 1 ms         |
| Offscreen document + worker start   | ~250 ms     | 0            |
| Preprocess                          | ~10 ms      | ~5 ms        |
| `recognize`                         | ~1.5 s      | ~1.2 s       |
| **Pause → lines in content script** | **~1.9 s**  | **~1.25 s**  |

Across the v0.1.0 manual test videos (later pauses, release build):

| Frame                                  | Lines | Pause → lines |
| -------------------------------------- | ----- | ------------- |
| No text, 240p                          | 0     | 1.4 s         |
| Terminal, 360p                         | 3     | 1.4 s         |
| Lecture slide, 480p                    | 10    | 1.8 s         |
| Web page, 480p                         | 10    | 2.0 s         |
| Code editor + sidebar, 480p            | 35    | 2.7 s         |
| Code editor + sidebar + browser, 1080p | 47    | 3.6 s         |

Most of the time is spent inside Tesseract recognizing actual text. Grayscale at 1× takes about
as long as 2×, because grayscale is what lets Tesseract find the text in the first place.

## Bundled assets

Copied from pinned npm packages into `dist/tesseract/` by `scripts/build.ts`. Nothing is
downloaded at runtime.

| File                                                    | Package                  | Version | License               |
| ------------------------------------------------------- | ------------------------ | ------- | --------------------- |
| `worker.min.js`                                         | `tesseract.js`           | 7.0.0   | Apache-2.0            |
| `core/tesseract-core-{,simd-,relaxedsimd-}lstm.wasm.js` | `tesseract.js-core`      | 7.0.0   | Apache-2.0            |
| `lang/eng.traineddata.gz` (`4.0.0_best_int`)            | `@tesseract.js-data/eng` | 1.0.0   | Apache-2.0 (tessdata) |

Only the LSTM-only core builds are shipped, since the worker runs with `OEM.LSTM_ONLY`;
Tesseract.js picks one of the three by the CPU's WebAssembly SIMD support. The bundled
`tesseract.js` library still contains its default CDN URLs as strings. They are never used,
because every path is set explicitly.
