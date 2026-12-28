# Tabora: session notes

Last updated: 2026-12-28

## Start here next time

**State:** Always-visible buttons (`alwaysShowButtons`, approved mockup, 2026-12-28) are built on `claude/dreamy-noether-jisit9` and in the 3.8.0 changelog, not merged: the user should try them first. The Store picture of the dashboard has to be taken again before the release. "Download a copy with your notes" (`reader-copy.js`, approved mockup, 2026-12-28) is merged into `main` and in the 3.8.0 changelog. Not tested in Adobe Acrobat: ask the user to open one copy there before the release. A release zip must now include `reader-copy.js`. 3.8.0 is on `main`, not published yet: the rotate button in the PDF reader, PDFs in older browsers (pdf.js legacy build), and a second PDF dropped on an open one. 3.7.0 (tags, boards that fill themselves) is the last published release. Nothing is half-built.

**Next, in this order:**
1. [ ] **The 3.8.0 release is on hold** (the user's choice, 2026-12-28: too little new in it). Do not tag or publish it. Add the next features to the 3.8.0 section of the changelog, and update its date, the store texts and the zip when the user asks for the release. They prefer a zip made on their PC with `git archive`; cloud sessions cannot publish.
2. [ ] Chrome Web Store (only the user can upload): the published 3.7.0 can go up now, or wait for 3.8.0. Pictures are in `docs/store/`, texts in `CHROMEWEBSTORE.md`.
3. [ ] Update the user's PC copy (`D:\Projects\Tabora`): its local `main` was still at 3.5.1, with an unpushed commit `917b648` and unsaved `.gitignore` lines. Look at both before pulling.
4. [ ] The user runs Link health once on their own bookmarks.
5. [ ] Next feature: the user picks from the list below.

**How the user wants to work:**
- Show a mockup before building any new feature. Draw it over the real dashboard with its real styles; pictures from separate mockups have misled us before (see "Tried and dropped").
- Explain things in simple words and short steps.
- Merge to `main` only when the user says so.

**Features to build, in the suggested order** (the user has not picked one yet):
1. ~~Tags and smart filters~~: built, see above.
2. ~~Visible buttons~~: built, see above.
3. ~~Download a PDF with your notes in it~~: built, see above.
4. **Automatic backup files:** on a schedule, with an optional password.
5. **Session timeline:** reopen windows closed earlier.
6. **Quick capture:** save a piece of text with its link, and reminders.
7. **Link peek:** preview a page inside Tabora. Many sites block this.
8. **Adaptive columns and density.**
9. Last, because they are mostly about looks: new home page, theme studio, library insights. Do these in small steps.

**Good to know:**
- Cloud sessions cannot push tags or create GitHub releases (403). Give the user a prompt for Claude Code on their PC instead; that worked for 3.6.0.
- Firefox: call `permissions.request` before any `await` in a click handler, or it refuses to ask. It never matches a site pattern with a port (`sourceOrigin` in `reader.js`). It cannot read or open `file:` addresses at all (`canOpenLocalFiles`), so local PDFs go through the file picker.
- Firefox can be tested in a cloud session: install `firefox` and `geckodriver` from conda-forge with micromamba, and start geckodriver with `--allow-system-access`.
- PDF text layer: pdf.js only sets CSS variables, so the size and stretch rules in `reader.css` must stay in step with pdf.js. The smoke test checks this. Highlights made before 3.6.0 keep their old, wrong position.
- `.pdf` web pages: `isPdfWebPage` (`shared.js`) knows GitHub, GitLab, Bitbucket and Wikipedia file pages. For other sites the reader looks at the download and goes to the page when it is HTML. Links with reading progress or notes stay in the reader.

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
- [x] 01 · Make hidden actions visible: one menu button per link (`linkMenuItems` in `dashboard.js`), class `always-buttons` on the page
- [ ] 07 · Adaptive columns + density

### ux-mockups-2 (Tabora 2.0 concepts)
- [ ] 00 New home: clock, speed dial, continue, resurface
- [x] 01 Command palette (`Ctrl+K`): `palette.js`, in 3.6.0
- [ ] 02 Session timeline
- [ ] 03 Link peek
- [ ] 04 Tags, smart filters and board views: tags and self-filling boards are built (`tags.js`); board views are not.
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
- [x] Firefox 162, scripted with a real mouse (2026-12-28): links, search, popup, dialogs, reader, bookmark and pasted-link import with fetched titles, Rooms, vaults, dragging, palette, restore points.
- [x] The PDF reader did not open PDFs in Firefox 128 and 140 (3.7.0 has this bug). Fixed under `[Unreleased]`: `loadPdfEngine` in `reader.js` picks pdf.js's legacy build (`vendor/pdfjs/legacy/`, 1.9 MB) when a needed feature is missing. Tested in 128, 140, 148 and 162. Update both builds together.
- [x] Firefox 127 and older refuse to install Tabora: they reject `data_collection_permissions` in the manifest. 3.7.0 sets `strict_min_version` 128.0, but Firefox 127 still shows its unclear "invalid" message for a file, because it stops at that key first.
- [x] `search.search` fallback (2026-12-28): works in real Firefox 109 and 110, but only in a copy without that manifest key, so no real user reaches it.
- [x] Palette with Mac keys (2026-12-28): passes in Chromium set to report a Mac. Not tried on a real Mac.
- [x] Reader (2026-12-28): 619-page book, real page scans and a 320-page made-up scan all pass. The missing rotate button is built since.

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
