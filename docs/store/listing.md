# Chrome Web Store listing

Everything the [Chrome Web Store developer dashboard](https://chrome.google.com/webstore/devconsole)
asks for, ready to paste. Publishing needs a developer account (one-time US$5 registration).

## Package

Upload the release zip (`text-reader-from-videos-vX.Y.Z.zip` from the
[latest release](https://github.com/Baraa-Rj/text-reader-from-videos/releases/latest)). It is the
contents of `dist/`, with `manifest.json` at the root.

## Store listing tab

**Name** (from the manifest): Paused Video Text Layer

**Summary** (manifest `description`, max 132 characters):

> Makes text in paused YouTube videos selectable and copyable. OCR runs locally.

**Description:**

```text
Pause a YouTube video, select the text in the frame, and copy it.

Code on a lecture slide, a terminal command in a tutorial, a URL in a talk: text inside a video
can't be selected. This extension fixes that. When you pause, it reads the frame with OCR and
places an invisible text layer exactly over the text, so you can select it with the mouse and
copy it with Ctrl+C or right-click → Copy. Line breaks are kept.

• Private: OCR (Tesseract.js) runs inside your browser. No cloud, no account, no tracking.
• Doesn't get in the way: selecting text never pauses or resumes the video. The layer disappears
  when you press play, seek, or open another video, and follows the player into theater mode.
• Thorough read: if the quick read misses something, press Alt+Shift+T for a second, slower pass.
• Off switch: click the toolbar icon to turn automatic reading off.

Works on youtube.com watch pages, for English text. OCR isn't perfect: small text in low-quality
streams, low-contrast text, and code indentation can be missed. Picking a higher video quality
helps.

Open source (MIT): https://github.com/Baraa-Rj/text-reader-from-videos

Screenshots show frames from MIT OpenCourseWare 6.0001 (Fall 2016), CC BY-NC-SA 4.0.
```

**Category:** Productivity → Tools (or "Developer Tools" if offered)

**Language:** English

**Graphic assets** (in this folder):

| Asset                  | File                              | Size     |
| ---------------------- | --------------------------------- | -------- |
| Store icon             | `../../public/icons/icon-128.png` | 128×128  |
| Screenshot 1           | `screenshot-1.png`                | 1280×800 |
| Screenshot 2           | `screenshot-2.png`                | 1280×800 |
| Small promotional tile | `promo-small.png`                 | 440×280  |

**Official URL / homepage:** https://github.com/Baraa-Rj/text-reader-from-videos

**Support URL:** https://github.com/Baraa-Rj/text-reader-from-videos/issues

## Privacy practices tab

**Single purpose:**

> Lets the user select and copy text that appears inside a paused YouTube video, by running OCR
> on the paused frame and overlaying the recognized text.

**Permission justifications:**

| Permission                    | Justification                                                                                                                                                                          |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Host access `www.youtube.com` | The content script reads the paused video frame and draws the selectable text layer over the player. It runs only on youtube.com.                                                      |
| `activeTab`                   | Fallback only: if the video frame can't be read directly, a screenshot of the current tab is cropped to the video. Used only after the user presses the extension's keyboard shortcut. |
| `offscreen`                   | Hosts the bundled Tesseract OCR worker (WebAssembly) in an offscreen document, because content scripts and service workers can't run it.                                               |
| `storage`                     | Saves the user's on/off setting from the toolbar popup (`chrome.storage.local`, one boolean).                                                                                          |

**Remote code:** No. All JavaScript and WebAssembly ship in the package. The extension-pages
CSP adds `'wasm-unsafe-eval'` only so the bundled WebAssembly can compile.

**Data usage:** the extension collects none of the listed data types. Tick the three
certifications (no selling, no unrelated use, no creditworthiness use).

**Privacy policy URL:** https://github.com/Baraa-Rj/text-reader-from-videos/blob/main/PRIVACY.md

## Before submitting

- The name says "YouTube" only in the description, as a description of where it works. Don't use
  YouTube's logo or red play-button styling in the icon or images.
- Review usually takes a few days. Extensions that request host permissions can take longer.
