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

## Not covered by automated checks

Headless Chromium accepts `requestFullscreen()` but does not change the layout, so fullscreen
placement must be checked by hand. Resize, theater, and fullscreen changes after the layer is
shown are handled in the next milestone.
