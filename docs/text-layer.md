# Text layer: design and findings

## Structure

```text
#movie_player                      (YouTube's player; the fullscreen element)
├─ .html5-video-container  z 10    └─ <video> (sized to the video's aspect ratio)
├─ …YouTube overlays…
├─ .ytp-ce-element         z 12    (end-screen cards)
├─ .ytp-chrome-bottom      z 59    (controls)
└─ <div> host              z 11    ← this extension, placed over the <video> element's box
   └─ #shadow-root
      ├─ <style>
      ├─ .layer  (pointer-events: none)
      │  └─ span.line × N  ("text\n", transparent, selectable)
      └─ .status ("Reading text…")
```

- **Mounted inside `#movie_player`,** so it stays visible in fullscreen (only the fullscreen
  element's descendants are drawn).
- **`z-index: 11`:** above the video (10), below end cards (12) and the controls (59). So YouTube's
  buttons keep working, and the text under the control bar is covered by it while the controls show.
- **Shadow DOM** keeps YouTube's CSS out. The host has inline `all: initial`. The player sets
  `user-select: none`, so the spans set `user-select: text` explicitly.
- **Only the spans take pointer events.** Clicking the video between lines still plays and pauses
  as usual.

## Placement

1. The host gets the `<video>` element's box relative to the player (YouTube offsets it a few
   pixels and sizes it to the video's aspect ratio).
2. Inside that box, frame pixels map to CSS pixels with `fitContent` (`object-fit` math; for
   `contain` it is `scale = min(w/vw, h/vh)` with centering offsets). YouTube currently uses
   `object-fit: cover` on an element that already has the video's aspect ratio, so the two
   agree.
3. Lines are split where the gap between two words is more than twice the word height. This keeps
   stray symbols and columns from stretching one span across the frame.
4. Each span gets `font-size` = box height and `line-height: 1`. It is then measured and
   stretched with `transform: scaleX(boxWidth / measuredWidth)`.

## Event handling (verified in Chromium 152 with real mouse events over CDP)

| Interaction on a text span             | Without handling                                     | With handling                   |
| -------------------------------------- | ---------------------------------------------------- | ------------------------------- |
| Click                                  | —                                                    | video stays paused              |
| Double-click                           | —                                                    | selects the word, no fullscreen |
| Drag-select released over the controls | `click` fires on `#movie_player` → **video resumes** | video stays paused              |
| Right-click                            | YouTube's own menu opens (`defaultPrevented = true`) | native menu (with Copy)         |
| Ctrl+C                                 | —                                                    | copies with line breaks         |
| Escape                                 | —                                                    | layer dismissed                 |

- The host stops propagation of `mousedown`, `click`, `dblclick`, and `contextmenu`. Default
  actions (selection, the native context menu) still run.
- **Drag release outside the layer:** a drag that starts on a span and ends elsewhere (the
  controls fade in on hover) makes the browser fire `click` on the nearest common ancestor, which
  is the player, and YouTube toggles playback. The layer flags a mousedown on itself, and a
  capture-phase `click` listener on `window` swallows the one click that ends that gesture. Any
  new mousedown clears the flag.
- **Keyboard:** only Escape is handled (and stopped). Every other key reaches YouTube unchanged.

## Copy format

Each span's text ends in `\n`. A drag across three spans copied
`/Library/Frameworks/Python.\nions/3.6/\nHello World:\n`: one line per span, no doubled breaks.

## Lifecycle

`FrameReader` (`src/content/reader.ts`) owns the layer:

| Event (on the player's `<video>`, or the document)   | Effect                                              |
| ---------------------------------------------------- | --------------------------------------------------- |
| `pause`                                              | read the frame (replaces any earlier layer or read) |
| `play`, `seeking`                                    | dismiss the layer and cancel the read               |
| `yt-navigate-finish` (YouTube's SPA navigation)      | dismiss                                             |
| Escape                                               | dismiss                                             |
| Popup toggle switched off                            | dismiss; later pauses and the shortcut are ignored  |
| `ResizeObserver` (video, player), `fullscreenchange` | re-place the layer and lay the spans out again      |

- **No re-attaching after navigation.** Media events don't bubble, so the listeners sit on
  `document` in the capture phase and check that the target is `#movie_player`'s main video. They
  keep working when YouTube swaps the page or the video element.
- **Cancellation.** Each read gets an id; `dismiss()` bumps it, and a read that finds its id
  stale stops without touching the page. If OCR was requested, a `cancel-recognition` message
  drops it from the offscreen queue when it is still waiting (see [ocr.md](ocr.md)).
- **Re-layout** is coalesced to one per animation frame and skipped when the video's box hasn't
  changed, so an unchanged layer keeps the user's selection.

Verified end to end in headless Chromium 152 (release build):

| Step                                 | Layer                                             |
| ------------------------------------ | ------------------------------------------------- |
| Pause                                | shown, aligned with the `<video>` box             |
| Viewport 1280×900 → 1000×700 → back  | follows (873×491 → 944×531 → 873×491), aligned    |
| `t` (theater mode)                   | follows (→ 1145×644), aligned                     |
| Play                                 | removed                                           |
| Pause, then seek +30 s               | removed (and not re-read; the video stays paused) |
| Pause, play 60 ms later, wait 4 s    | never shown; no OCR result applied                |
| SPA navigation to another video      | removed                                           |
| Pause on the new video               | shown, aligned                                    |
| Popup off / pause / popup on / pause | removed / not shown / — / shown                   |

## Not covered by automated checks

Headless Chromium accepts `requestFullscreen()` but does not change the layout, so fullscreen must
be checked by hand. The same `fullscreenchange` and `ResizeObserver` path that handles theater
mode handles it.
