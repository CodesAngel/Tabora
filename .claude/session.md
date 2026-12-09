# Tabora: session notes

Last updated: 2026-11-25

## Where the designs live

Both folders are local only (listed in `.gitignore`).

- `ux-mockups/`: **"Tabora UX Proposals"**. A combined dashboard (`Main.html`) plus 8 "now vs proposed" pages.
- `ux-mockups-2/`: **"Tabora 2.0 Concepts"**. A more premium look (frosted glass, Tabora wallpapers, accent `#5ee39b`, Nunito Sans; see `shared.css`) with a new home page and 8 feature concepts.

## Done

From **ux-mockups**, proposals 04, 05, 06 and 08 are built (commits `2538ce7` and `124e5d1`, plus the follow-up README and CHANGELOG edits).

### 04 · Real favicons
- `browserFaviconUrl()` in `shared.js` reads Chromium's icon cache (`/_favicon/?pageUrl=…&size=32`). Adds the `favicon` permission.
- When the browser has never cached a site, it returns a generic page icon. That placeholder is detected by comparing pixels (`isPlaceholderFavicon`) and replaced with the saved icon or the letter tile.
- `img.favicon` sits on a light tile so dark icons (GitHub, Stack Overflow) stay visible on dark wallpapers.
- Firefox has no icon cache, so it keeps the saved icon or the letter tile.

### 05 · Search up front + shortcuts
- `#headerSearch` field in the page header; it opens the existing floating search panel.
- `Enter` opens the first result. A "Search the web for …" row at the bottom, also reached with `Shift+Enter`, uses `search.query` with this tab's `tabId` (or a new tab). Older Firefox falls back to `search.search`. Adds the `search` permission.
- Shortcuts: `Alt+1–9` switches pages, `N` creates a board, `?` opens the shortcuts dialog (`#shortcutsDialog`).

### 06 · Popup: current tab first
- `popup.html` / `popup.js` rewritten.
  - Current-tab card with a split button, "Save to [last board]", and a ▾ menu listing every board plus "+ New board…".
  - Duplicates are flagged before you click, with a "Show it" button that opens `dashboard.html?page=…&link=…` and highlights the bookmark.
  - Saving the whole window is a collapsible `<details>` row.
- New setting `lastSaveBoardId`. Without one, saves go to Quick Saves like the shortcut does.
- `board.lastUsedAt` is set in `addLink` and `recordLinkOpened`, and the popup sorts boards by it. Empty boards have no "Open all", and counts read "1 link".

### 08 · Onboarding + discovery
- `ONBOARDING_STEPS` now hold action lists. Step 1 offers Import bookmarks, Save open tabs or Start empty. The last step points to search and shortcuts.
- "Recently opened" row of chips above the boards (`renderRecentStrip`), with a new setting `showRecentlyOpened`.
- *Settings → Tools* lists every tool by name (`data-open-feature`, opens the feature dialog on that view).
- Renaming a custom wallpaper uses an inline field instead of `window.prompt`.

### Tests and docs
- `tests/browser-smoke.js` covers the new onboarding, recent strip, favicon URL, web-search row, `?` dialog and the popup layout. All unit tests and the smoke test pass.
- README (features, getting started, shortcuts, permissions, test note, schema, roadmap), CHANGELOG `[Unreleased]`, CHROMEWEBSTORE permission justifications and BROWSER_SUPPORT are updated.

## Testing notes
See `CLAUDE.md` (Tests, CDP screenshot gotchas).

## Tried and dropped

Proposals **02** and **03** from `ux-mockups` were built on 2026-11-04 and then rolled back. They looked fine in the mockups but not in the real app. Don't rebuild either one as it was designed.

- **02 · Simpler toolbar + mode banner:** the right-hand icon rail and the wallpaper button were replaced by a header with + Board, ⋯ More (a menu of named tools showing On/Off) and Settings. An amber banner with "Turn off" showed while private opening or blur was on.
- **03 · Undo instead of confirm:** deleting a link, board or page happened at once, with an Undo toast for 8 seconds. Boards and links could be dragged by a hover grip without Organize mode.

The rail, the confirmation dialogs and Organize mode stay as they are.

## Left to do

### Remaining proposals in ux-mockups
- [ ] 01 · Make hidden actions visible (link and board actions only appear on hover today)
- [ ] 07 · Adaptive columns + density

### ux-mockups-2 (Tabora 2.0 concepts)
- [ ] 00 New home: clock, speed dial, continue, resurface
- [ ] 01 Command palette (`Ctrl+K`)
- [ ] 02 Session timeline
- [ ] 03 Link peek
- [ ] 04 Tags, smart filters and board views
- [ ] 05 Library insights
- [ ] 06 Theme studio
- [ ] 07 Quick capture with highlights and reminders
- [ ] 08 Backup, restore points and export

### Done after 3.2.0 (commit `6082f2f`, in CHANGELOG [Unreleased])
- `link.createdAt` set on every new link; older links get it from the timestamp inside their id (`timestampFromId`). Popup says "On Home · saved 3 days ago" (`formatRelativeTime`).
- Search covers every page, current page first; other pages labelled "Page / Board".
- Hint strip (`HINTS` in dashboard.js): one tip at a time, retired when used or dismissed (`settings.hintsSeen`), hidden in the session where onboarding finishes, toggle `settings.showHints`.

### UI pass on dialogs (commit `6082f2f`, in CHANGELOG [Unreleased])
- `requestDeleteConfirmation` takes `tone`: "trash" (default, reversible), "danger" (permanent, solid red), "neutral" (restore, reset, Smart organize). The default caution text is gone.
- Import: `resetImportDialog`, `showTextImportPanel`, `updateTextImportStatus`; the preview has an editable board name and `#importFetchDetails`.
- Workspace tools: 6 views (the Knowledge graph was removed), `showFeatureView`, `renderOverviewStatus`, Rooms split into share and join fields (`#roomShareCode`, `#roomSharePassword`, `#roomCode`, `#roomPassword`).
- `normalizeUrl` rejects hosts with spaces, and bare words without a dot.

### Local PDF links, step 1 (branch `feature/local-pdf-links`, in CHANGELOG [Unreleased])
- `normalizeUrl` accepts `C:\x.pdf`, UNC paths and `file:///…pdf` only (`normalizeLocalPdf`); other local files are refused. `isLocalPdfUrl`, `isPdfUrl`, `linkOpenUrl` (adds `#page=N`), `linkSubtitle`, `defaultLinkTitle`, `invalidLinkMessage` live in `shared.js`.
- `link.pdf = { page }` is optional. The link dialog has a "Resume at page" field (`#linkPdfField`). Local PDFs get a PDF icon, skip metadata fetch and Link health, and are left out of shared boards and Rooms.
- Smoke test saves a PDF through the dialog and checks the opened tab ends in `#page=3`. Passes on Edge and on Brave (throwaway profile, `--load-extension` still works there).
- Step 1 merged (PR #1).

### Local PDF reader, step 2 (branch `feature/pdf-reader`, in CHANGELOG [Unreleased])
- Spike on Brave: `showOpenFilePicker` does not exist (no saved file handles). A Tabora page can `fetch("file:///…")` once the optional `file:///*` permission is granted (and "Allow access to file URLs" is on). So: read by path; if that fails, a prompt offers Allow, extension settings, or Choose the file (`<input type=file>`, also drag and drop).
- `reader.html/js/css` draw the pages with vendored pdf.js 6.5.438 (`vendor/pdfjs/`, 3.9 MB, no CMaps). Lazy canvas render around the viewport, zoom steps, fit width (capped at 1000 px), page box, password prompt.
- Progress: `link.pdf = { page?, pages? }`, saved 500 ms after the page changes and on `pagehide` via `setLinkPdfProgress`. Skipped in private mode. Setting `openPdfsInReader` (default on). Local PDFs only; online PDFs still open in the browser viewer at `#page=N`.
- Restore: `restoreTarget` keeps scrolling back to the saved page until you scroll, click or press a key. The first layout is skipped while the tab has no width; a `ResizeObserver` lays out once it is shown.
- Card shows "Page 42 of 300" and a `.pdf-progress` bar; the Recently opened chip adds "· p. 42".
- Smoke test covers: render, save page 4, card text and bar, reopen on page 4, missing file prompt, picking the file. Passes on Brave. The theme step of the smoke test is intermittently flaky on the original code too.
- **Not done:** text selection and search in the reader, online PDFs in the reader, saved zoom, CMaps for non-embedded CJK fonts. Firefox by hand.

### Open questions and follow-ups
- [ ] Test by hand in **Firefox**: favicon fallback, `search.search` fallback, and the new popup.
- [ ] Test by hand: commit a bookmark import from the onboarding card (it asks for site access).
- [ ] Test by hand: Link health against real sites, and fetching titles during import (only tested with fake fetch results).
- [ ] Release 3.3.0 (bump `manifest.json`, date the CHANGELOG section).

### PDF polish (branch `feature/pdf-polish`, not merged yet)
- Smoke test theme step now waits for state instead of fixed 300 ms sleeps (5 of 5 runs pass; it failed 2 of 5 before).
- Zoom saved per PDF in `link.pdf.zoom` (manual zoom only; fit width is not stored).
- Reader text layer, selection, Ctrl+F search with marks and next/previous.
- Online PDFs open in the reader after a per-site optional permission.
- Left: merge, then release 3.3.0 (version bump, date the CHANGELOG section, tag).

### PDF reader sidebar (working tree, not committed yet)
- Pages tab (lazy thumbnails), Contents tab (outline from the PDF), Fit page, sharper rendering at high zoom, page number = page most on screen.
- Smoke test: fresh profiles skip the online-PDF check (the site permission prompt needs a click); the check ran in a warm profile.
- Left: commit, PR and merge; then a 3.4.0 release if wanted.
- Highlights (4 colours, click to recolour/remove) and pen (4 colours, 3 sizes, eraser, undo) in the reader; saved in `link.annotations`, coordinates as fractions of page width. Not written into the PDF.
- Opening a PDF at a saved page hides the pages until scrolled (no page-1 flash).
- Smoke test startup, theme and popup waits now poll instead of sleeping.
- Not done: highlights list in the side panel, sticky notes, "download with annotations".
