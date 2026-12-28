# Tabora: session notes

Last updated: 2026-12-28

## Start here next time

**State:** 3.6.0 is prepared on `claude/vibrant-lovelace-gy7lsh` and waits for the user to try it. It is not merged, tagged or published. 3.5.2 is on `main` but is skipped as a release; its notes are part of 3.6.0. Cloud sessions cannot push tags: create `v3.6.0` with the GitHub release page after the merge. No CI runs on GitHub, so run the tests by hand.

The three problems noticed during the review (middle-click, web pages ending in `.pdf`, Linux and macOS paths) are fixed on `claude/vibrant-lovelace-gy7lsh`, with one more found while testing Firefox: `sourceOrigin` in `reader.js` must not contain a port, because Firefox never matches such a pattern.

**Next, in this order:**
1. Check by hand. Scripted runs in Chromium and Firefox 162 (2026-12-28, scripts not in the repo) covered part of this:
   - [x] Firefox: links, search, popup, dialogs, the reader (online and local PDFs), bookmark and pasted-link import, Rooms, vaults and dragging, with a real mouse and screenshots.
   - [x] Online PDF: the browser's own question, clicked with a real mouse in Chromium and Firefox.
   - [ ] Link health: a `#section` link passes in Chromium. Try it on your own bookmarks.
   - [x] "Close tabs after Save All Tabs" leaves the window open with a new tab, in both browsers.
2. [ ] Release 3.6.0: the user tries it, merge, GitHub release with the zip, then the stores (pictures are in `docs/store/`).
   Show a mockup before building any new feature. Next: a mockup for tags and smart filters.
3. [ ] Then pick from "Left to do" below.

**Firefox rules found while testing:** call `permissions.request` before any `await` in a click handler, or Firefox refuses to ask. Firefox cannot read or open `file:` addresses at all (`canOpenLocalFiles`), so local PDFs always go through the file picker.

**How `.pdf` web pages are handled:** `isPdfWebPage` (`shared.js`) knows GitHub, GitLab, Bitbucket and Wikipedia file pages. For any other site the reader looks at the download and goes to the page when it is HTML. Links that already have reading progress or notes stay in the reader.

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
- [x] 01 Command palette (`Ctrl+K`): `palette.js`, in 3.6.0
- [ ] 02 Session timeline
- [ ] 03 Link peek
- [ ] 04 Tags, smart filters and board views
- [ ] 05 Library insights
- [ ] 06 Theme studio
- [ ] 07 Quick capture with highlights and reminders
- [ ] 08 Backup, restore points and export: restore points are built (`TABORA_RESTORE_*` in `shared.js`), in 3.6.0. Locking a page must call `removeLockedPageFromRestorePoints`, or older points keep it in plain text. Scheduled or encrypted backup files are not built.

### Done after 3.2.0 (commit `6082f2f`, released in 3.3.0)
- `link.createdAt` set on every new link; older links get it from the timestamp inside their id (`timestampFromId`). Popup says "On Home · saved 3 days ago" (`formatRelativeTime`).
- Search covers every page, current page first; other pages labelled "Page / Board".
- Hint strip (`HINTS` in dashboard.js): one tip at a time, retired when used or dismissed (`settings.hintsSeen`), hidden in the session where onboarding finishes, toggle `settings.showHints`.

### UI pass on dialogs (commit `6082f2f`, released in 3.3.0)
- `requestDeleteConfirmation` takes `tone`: "trash" (default, reversible), "danger" (permanent, solid red), "neutral" (restore, reset, Smart organize). The default caution text is gone.
- Import: `resetImportDialog`, `showTextImportPanel`, `updateTextImportStatus`; the preview has an editable board name and `#importFetchDetails`.
- Workspace tools: 6 views (the Knowledge graph was removed), `showFeatureView`, `renderOverviewStatus`, Rooms split into share and join fields (`#roomShareCode`, `#roomSharePassword`, `#roomCode`, `#roomPassword`).
- `normalizeUrl` rejects hosts with spaces, and bare words without a dot.

### PDF support (released in 3.3.0, 3.4.0 and 3.5.0)
- **Links:** `normalizeUrl` accepts `C:\x.pdf`, UNC paths and `file:///…pdf` only (`normalizeLocalPdf`); other local files are refused. `isLocalPdfUrl`, `isPdfUrl`, `linkOpenUrl`, `linkSubtitle`, `defaultLinkTitle` live in `shared.js`. Local PDFs get a PDF icon, skip metadata and Link health, and are left out of shared boards and Rooms. "Resume at page" field in the link dialog (`#linkPdfField`).
- **Brave facts:** `showOpenFilePicker` does not exist, so no file handles. A Tabora page can `fetch("file:///…")` once the optional `file:///*` permission is granted and "Allow access to file URLs" is on. The Allow button needs the permission in the manifest, so after a manifest change a browser that kept the old one must be re-added (Load unpacked), not just reloaded. Fallbacks: "Choose the file…" and drag-and-drop.
- **Reader:** `reader.html/js/css`, vendored pdf.js 6.5.438 (`vendor/pdfjs/`, 3.9 MB, no CMaps). Lazy canvas render around the viewport, drawn at the screen's real resolution (at least 2x when small), zoom 25–500%, fit width (capped at 1000 px) and fit page, page box, password prompt, search (Ctrl+F) over a pdf.js text layer, page previews, contents (outline), Notes tab.
- **Saved per link:** `link.pdf = { page?, pages?, zoom? }` (`setLinkPdfProgress`, 500 ms after changes and on `pagehide`; skipped in private mode) and `link.annotations = { highlights?, strokes?, pins? }` (`updateLinkAnnotations`, 600 ms debounce). Coordinates are fractions of the page width. Not written into the PDF.
- **Opening at a saved page:** `opening` flag; pages stay hidden ("Opening at page N…") until scrolled; only pages near the saved one are measured first, the rest in the background (`NEAR_PAGES`). `restoreTarget` keeps returning to the saved page until you scroll, click or press a key. The current page is the one with most of it on screen.
- **Online PDFs:** open in the reader after a per-site optional permission (`origins: ["https://host/*"]`); a failed download offers Try again or the browser viewer.
- **Settings:** `openPdfsInReader` (default on), `readerCtrlWheelZoom` (default on; Ctrl+wheel and Ctrl+/- zoom the PDF around the pointer).
- **Smoke test:** covers save through the dialog, reading, search, zoom, previews, contents, fit page, highlights, pen, notes, Ctrl+wheel focus, opening a 300-page file with mixed page sizes without a flash, missing file, online PDF (skipped on a fresh profile). Waits poll for state. Run it on a fresh Brave profile started with the dashboard URL.
- **Not done:** CMaps for non-embedded CJK fonts, "download with annotations" (writing them into a copy of the PDF), Firefox by hand.

### Open questions and follow-ups
- [ ] Test by hand in **Firefox**: favicon fallback, `search.search` fallback, and the new popup.
- [ ] Test by hand: commit a bookmark import from the onboarding card (it asks for site access).
- [ ] Test by hand: Link health against real sites, and fetching titles during import (only tested with fake fetch results).
- [ ] Try the reader on a large real book (300+ pages) and on a scanned PDF (search finds no text).

### Settings window (3.5.1)
- Settings has five pages: General (`openLinksInNewTab`, Quick Save destination, shortcut, close tabs), Layout (density, toolbar and extras; nav id `data-settings-view="appearance"`), PDF reader, Tools, Data and backup (Account and Support merged; Reset in its own box). `data-view` names: general, appearance, reader, tools, data.
- The dialog uses the same measures as Workspace tools (920x660, 216px sidebar, 40px nav buttons, `feature-view-in` fade). Narrow layouts mirror the `.feature-*` rules in `styles.css`.
- Open: "Export data" and "Export backup" are near duplicates (both kept). Narrow layout not checked by hand.

### Data-loss and privacy fixes (3.6.0)
- **Undo** stores a change list (`createUndoChanges` / `applyUndoChanges`), not a whole state. Fields edited after the action keep the newer value.
- **Reader notes** save as changes against `link.annotations` (`annotationChanges`, `updateLinkAnnotations`). A hidden or closing tab hands them to `background.js` (`tabora:save-reader-work`). Open tabs do not refresh each other's notes live.
- **Rooms** use `sharedBoardSnapshot`, the same filter as `.tabora` files.
- **Vaults:** the unlock update checks that the vault still exists, so a second submit does nothing.

### Smaller fixes (3.6.0)
- **Link health:** `checkedAddress` compares addresses without the `#section`. `updateLink` clears `link.health` when the address changes.
- **Opening links:** `openSingleLink(link, event)` handles Ctrl/Cmd+click (new tab) and Shift+click (new window).
- **Pasted links:** `parseTextLink` finds where the address starts, so titles and addresses may contain commas or bars.
- **Rendering:** `renderBoards` keeps the new-board box (`form.dataset.pageId`) and leaves unchanged columns alone, so background saves do not interrupt typing.
- **Titles:** links use `cleanLinkTitle` (240 characters); pages and boards use `cleanName` (60).
- **Reader:** `drawing.erasing` holds the mode a drag started in; zoom steps start at 25%.

### Running the smoke test on Linux
- It passes in headless Chromium with `--window-size=1400,900`. At the default size the search-panel width check fails.
- It runs unchanged on Linux now that Linux paths are accepted.
