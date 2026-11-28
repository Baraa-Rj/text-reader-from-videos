# Frame capture: findings

How the extension gets the pixels of the paused frame, and why.

## Primary path: draw the `<video>` to a canvas

On `pause`, the content script draws `#movie_player video.html5-main-video` onto an
`OffscreenCanvas` of `videoWidth × videoHeight` (the decoded resolution, not the displayed size), then
reads one pixel with `getImageData` to detect a tainted canvas.

**The canvas is not tainted on YouTube.** YouTube plays video through Media Source Extensions: the
element's `src` is a `blob:https://www.youtube.com/…` URL that the page itself creates and fills with
data it fetched. The media is therefore same-origin with the page, and `getImageData` succeeds.

Verified on 2026-11-28 (Chromium 152, Linux):

| Video                       | `src`                            | Frame   | Tainted | `drawImage` + read |
| --------------------------- | -------------------------------- | ------- | ------- | ------------------ |
| "Me at the zoo" (240p)      | `blob:https://www.youtube.com/…` | 320×240 | no      | —                  |
| Python tutorial (480p auto) | `blob:https://www.youtube.com/…` | 854×480 | no      | 2–4 ms             |

The extension was also loaded into a headless Chromium with the debug build. Pausing the tutorial
logged `Captured 854×480 frame (source: video) in 2 ms`, and the downloaded PNG matched the video
frame. It is the raw frame, so YouTube's player controls are not in it.

Note: YouTube picks the stream resolution from the player size and bandwidth, so "native
resolution" means the resolution of the stream currently playing. A larger player or a manually
chosen quality gives OCR more pixels.

## Fallback: `chrome.tabs.captureVisibleTab`

If `getImageData` throws a `SecurityError`, the content script asks the service worker for a
screenshot of the visible tab and crops it to the video element (`computeTabCrop` in
`src/core/geometry.ts`). The crop's pixel density is derived from the screenshot size, so page zoom
and HiDPI screens are handled.

Permissions: Chrome requires `activeTab` or `<all_urls>` for this call. A host permission for
youtube.com (from the content script match) is **not** enough. Calling it from the service worker
without a user gesture fails with:

> Either the '<all_urls>' or 'activeTab' permission is required.

The extension requests only `activeTab` (no install warning). That covers captures started with the
keyboard shortcut, which grants `activeTab`. A capture started by a plain pause cannot use the
fallback; it logs `Tab screenshot unavailable` and shows nothing. Since the canvas is not tainted on
YouTube, the fallback is not expected to run in practice.

Limitations of the fallback: it captures the video as displayed (player controls and overlays
included) at screen resolution, and it is limited to 2 calls per second by Chrome.

## DRM-protected videos

Videos protected with Encrypted Media Extensions (for example, some purchased movies) decode to a
black frame in both paths. No text will be found on them.
