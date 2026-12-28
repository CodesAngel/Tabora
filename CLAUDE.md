# Tabora

Browser new-tab extension (MV3, plain JS, no build step). Progress and decisions: `.claude/session.md`.

## Code map
- `shared.js`: state, storage, link and URL helpers (loaded first everywhere).
- `reader.html` / `reader.js` / `reader.css`: the PDF reader (pdf.js in `vendor/pdfjs/`, unmodified). Highlights, notes and strokes live in `link.annotations`; `cleanAnnotations` in `shared.js` validates them. Their positions are for the page as it is in the file; pages you turn (`link.pdf.turn`) only change the display, through `toScreen` and `toFile` in `reader.js`.
- `reader-copy.js`: writes the notes into a copy of the PDF (pdf.js `saveDocument`, plus an own update for turned pages) and opens the copy to check it.
- `tags.js`: tags and self-filling boards (`board.smart`), loaded before `dashboard.js`. Such a board has no links of its own: read any board through `boardLinkEntries(state, board)`, never `board.links`, when you show or open its links.
- `backup.js`: automatic backup files (own storage key `taboraAutoBackup`, not part of the state). It may only delete files at a path it noted itself, and never writes a readable file when a password is set but its key is missing.
- `dashboard.js` / `dashboard.html`: new-tab page. `features.js`: Workspace tools. `palette.js`: command palette (add new actions to `PALETTE_ACTIONS`). `popup.js`: toolbar popup. `background.js`: service worker.
- All state writes go through `updateTaboraState` (Web Lock). Never nest calls.

## Tests
- `node tests/shared.test.js` and `node --test tests/background.test.js`.
- Smoke test: start Edge with a throwaway profile, then run `node tests/browser-smoke.js`. Never use a real profile; the test erases boards.
  `msedge --remote-debugging-port=9333 --user-data-dir=<scratchpad>/edge-profile --load-extension=D:\Projects\Tabora --disable-sync --disable-features=msImplicitSignin,msEdgeSync --no-first-run`
- Chrome 137+ ignores `--load-extension`. Use Edge or Chromium. Brave also works: `brave.exe --remote-debugging-port=9334 --user-data-dir=<new folder> --load-extension=D:\Projects\Tabora --disable-sync --no-first-run <dashboard URL>` and `TABORA_DEBUG_PORT=9334`.
- Open the dashboard URL when starting a fresh profile. Do not reuse a browser after a test was killed: stray reader tabs make later runs fail.
- A fresh profile skips the online-PDF check, because the site permission prompt needs a person to click. `TABORA_SMOKE_TRACE=1` prints every evaluated expression.
- Wait for a state in tests, never sleep a fixed time. Background tabs do not run scroll updates; call `Page.bringToFront` on the reader tab.

## CDP screenshot gotchas
- Call `Page.bringToFront` first, or `Page.captureScreenshot` hangs.
- Wrap calls that return dialog promises in `void`, or `Runtime.evaluate` with `awaitPromise` never returns.
- In Node, the origin of a `chrome-extension://` URL is `"null"`; build it from the string.

## Conventions
- Dialog confirmations use `requestDeleteConfirmation({ tone })`: "trash" (default, reversible), "danger" (permanent) or "neutral".
- Use `countLabel(n, "word")` for counts and `formatRelativeTime` for dates.
