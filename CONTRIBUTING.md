# Contributing

Thanks for helping out. Bug reports are as valuable as code here, because OCR quality depends
on real videos.

## Reporting text that was missed or misread

[Open an issue](https://github.com/Baraa-Rj/text-reader-from-videos/issues/new/choose) using the
**Text missed or misread** template, and include:

- the video link with a timestamp (right-click the video → "Copy video URL at current time"),
- what text you expected and what you got (or that nothing was selectable),
- whether Alt+Shift+T (the thorough read) found it,
- the video quality you were watching (gear icon → Quality).

A screenshot of the paused frame helps a lot.

## Development setup

Requirements: Node.js 22.18+ and Chrome 120+.

```sh
npm install
npm run build:debug   # unminified; logs every recognized line to the page console
```

Load `dist/` at `chrome://extensions` (Developer mode → Load unpacked). After each rebuild, click
the extension's reload icon and refresh the YouTube tab. `npm run dev` rebuilds on save.

Before opening a pull request, run what CI runs:

```sh
npm run lint && npm run format:check && npm run typecheck && npm test && npm run build
```

## How the code is organized

- `src/core/`: pure logic (coordinate mapping, line layout, OCR line extraction and merging,
  message types). No DOM or Chrome APIs, and every module has Vitest tests next to it. New logic
  should go here when it can.
- `src/content/`, `src/background/`, `src/offscreen/`, `src/popup/`: thin code that talks to the
  page and Chrome APIs.
- `docs/`: design notes with the measurements behind each decision. Read
  [docs/ocr.md](docs/ocr.md) before changing OCR settings.

## Pull requests

- Branch from `main` (`feat/…`, `fix/…`, `docs/…`, `chore/…`).
- Use small [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`,
  `docs:`, `test:`, `refactor:`, `chore:`). Each commit should build and pass the checks.
- Fill in the pull request template: what changed, why, and how you verified it.
- Keep permissions minimal. A change that needs a new permission should explain why in the PR and
  in the README's permissions table.

## Ideas that would help

- Keep code indentation when copying (leading spaces are lost today).
- Better recognition of small text, such as browser address bars in 480p videos.
- Faster OCR for dense frames.
- Other languages, other video sites, or embedded players (each needs its own design discussion
  first; please open an issue before starting).
