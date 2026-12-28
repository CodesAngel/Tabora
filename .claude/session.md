# Tabora: session notes

Last updated: 2026-12-28

## Start here next time

**State:** `main` holds 3.8.0 plus the automatic backup files. 3.8.0 is tagged and published on GitHub (checked: same 179 files as commit `3181ff9`). The backup files are not released yet. Nothing is half-built.

**Next, in this order:**
1. [ ] Update the user's PC copy (`D:\Projects\Tabora`): when last checked, its local `main` was at 3.5.1, with an unpushed commit `917b648` and unsaved `.gitignore` lines. Look at both before pulling. Until then the user has not seen tags, the PDF tools or the visible buttons on their own bookmarks.
2. [ ] Chrome Web Store (only the user can upload): 3.8.0 can go up now and replaces 3.6.0 and 3.7.0 if those were never uploaded, or it waits for the next version.
3. [ ] Ask whether a downloaded PDF copy opens well in Adobe Acrobat, comment included (not tested here).
4. [ ] Next feature: the user picks from the list below.
5. [ ] The user runs Link health once on their own bookmarks.

**How the user wants to work:**
- Show a mockup before building any new feature. Draw it over the real app with its real styles; pictures from separate mockups have misled us before (see "Tried and dropped"). Try first whether it can be built.
- After building, the user usually asks for a test first ("test it and let me know"), then for the merge. Test new things then, not the same ones again.
- Merge to `main` only when the user says so.
- Release only when the user asks. They want enough new things in a release, not one feature.
- Explain things in simple words and short steps.

**Features to build, in the suggested order:**
1. **Session timeline:** reopen windows closed earlier.
2. **Quick capture:** save a piece of text with its link, and reminders.
3. **Link peek:** preview a page inside Tabora. Many sites block this.
4. **Adaptive columns and density.**
5. **Board views:** list, tiles or queue.
6. Last, because they are mostly about looks: new home page, theme studio, library insights. Do these in small steps.

**Release steps:**
1. Version in `manifest.json`, the date and links in `CHANGELOG.md`, the version badge and the "next release" note in `README.md`, and the version table in `CHROMEWEBSTORE.md`.
2. Take the store pictures again where the app changed (`docs/store/`, 1280x800, at most five; also copy the first one to `docs/images/dashboard.png`). Picture 5 (Data and backup) is out of date since the automatic backup files.
3. Build a zip with `git archive` from the release commit and test that zip. It holds `LICENSE`, `assets`, `icons`, `vendor`, `manifest.json` and every `.js`, `.html` and `.css` file at the top, now including `backup.js`, `reader-copy.js` and `tags.js`.
4. After the merge, give the user a prompt for Claude Code on their PC: `git fetch`, `git archive` from the exact commit (they prefer this to a download), tag, release. Cloud sessions cannot push tags or create releases (403).
5. Check the published release: tag, every file in the zip against the commit, notes, smoke test on the zip.
6. The next release adds the optional `downloads` permission; its text for the Store is in `CHROMEWEBSTORE.md`.

**Good to know:**
- Firefox: call `permissions.request` before any `await` in a click handler, or it refuses to ask. It never matches a site pattern with a port (`sourceOrigin` in `reader.js`). It cannot read or open `file:` addresses at all (`canOpenLocalFiles`), so local PDFs go through the file picker. It forgets finished downloads when it closes.
- Firefox can be tested in a cloud session: install `firefox` and `geckodriver` from conda-forge with micromamba, and start it with `MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1`. The preference `extensions.webextOptionalPermissionPrompts=false` grants optional permissions without a question.
- Chromium in a cloud session: headless reports no mouse (`hover: none`). Playwright moves downloads elsewhere, so test real downloads over plain CDP. The real permission question works in a visible browser under Xvfb, answered with `xdotool`.
- PDF text layer: pdf.js only sets CSS variables, so the size, stretch and rotation rules in `reader.css` must stay in step with pdf.js. The smoke test checks this. Highlights made before 3.6.0 keep their old, wrong position.
- `.pdf` web pages: `isPdfWebPage` (`shared.js`) knows GitHub, GitLab, Bitbucket and Wikipedia file pages. For other sites the reader looks at the download and goes to the page when it is HTML. Links with reading progress or notes stay in the reader.

## Where the designs live

Both folders are local only (listed in `.gitignore`).

- `ux-mockups/`: **"Tabora UX Proposals"**. A combined dashboard (`Main.html`) plus 8 "now vs proposed" pages.
- `ux-mockups-2/`: **"Tabora 2.0 Concepts"**. A more premium look (frosted glass, Tabora wallpapers, accent `#5ee39b`, Nunito Sans; see `shared.css`) with a new home page and 8 feature concepts.

## Built since 3.6.0

### Tags and self-filling boards (3.7.0, `tags.js`)
- `link.tags`: lower case, without `#`, at most 20 per link (`cleanTags`). `#tag` in search lists links with that tag; a tag that does not exist is ordinary text.
- `board.smart = { rules: [{ field, value }] }`; fields are kind, reading, opened, added and tag. All rules must match. Such a board never holds links: `addLink` and `moveLink` refuse it, and `normalizeState` turns a board that has both back into an ordinary one, so no link is lost.
- `link.lastOpenedAt` exists since 3.7.0. Older links count from the day they were saved, and the card says "saved ..." instead of "last opened ...".
- `.tabora` files and Rooms include tags. A self-filling board exported on its own becomes an ordinary board with the links it shows.

### PDF reader (3.8.0)
- **Turned pages:** `link.pdf.turn = { all?, pages? }` in quarter turns. Notes stay stored for the page as it is in the file; `toScreen` and `toFile` translate.
- **Copy with notes** (`reader-copy.js`): real PDF highlights and drawings, notes as comments on a small yellow square. pdf.js cannot save turned pages, so `writeTurnedPages` adds a second update to the file. `checkCopy` opens the result before you get it. In a signed PDF the signature stays intact, but the copy counts as changed afterwards.
- **Older browsers:** `loadPdfEngine` picks pdf.js's legacy build (`vendor/pdfjs/legacy/`) when a needed feature is missing. Update both builds together; the smoke test compares their versions.

### Always-visible buttons (3.8.0)
- One menu button per link (`linkMenuItems` in `dashboard.js`); setting `alwaysShowButtons`, class `always-buttons` on the page. Organize mode keeps its three buttons, and touch screens always show the menu button.
- Moving a link from the menu uses the palette to choose the board (`openPaletteToMoveLink`).

### Automatic backup files (unreleased, `backup.js`)
- Runs when a dashboard opens or becomes visible and a file is due. A lock makes several tabs produce one file. An empty Tabora makes none, so a new profile cannot push out good files. A failed try waits an hour.
- Settings are in their own storage key (`taboraAutoBackup`), so restoring a backup never changes them.
- **Password:** only a key made from it is kept (IndexedDB, not readable back). Without that key Tabora reports a problem and never writes a readable file instead.
- **Tidying:** only files at a path Tabora noted itself. A tab closed halfway is settled on the next new tab (`settleInterruptedBackup`). Firefox files are numbered and overwritten (`nextBackupFile`).
- Turning it off gives the permission back.

## Done earlier

From **ux-mockups**, proposals 01, 04, 05, 06 and 08 are built (01 in 3.8.0; the others in commits `2538ce7` and `124e5d1`, plus the follow-up README and CHANGELOG edits).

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
- README (features, getting started, shortcuts, permissions, test note, schema, roadmap), CHANGELOG `[Unreleased]`, CHROMEWEBSTORE permission justifications and BROWSER_SUPPORT were updated.

## Testing notes
See `CLAUDE.md` (Tests, CDP screenshot gotchas).

## Tried and dropped

Proposals **02** and **03** from `ux-mockups` were built on 2026-11-04 and then rolled back. They looked fine in the mockups but not in the real app. Don't rebuild either one as it was designed.

- **02 · Simpler toolbar + mode banner:** the right-hand icon rail and the wallpaper button were replaced by a header with + Board, ⋯ More (a menu of named tools showing On/Off) and Settings. An amber banner with "Turn off" showed while private opening or blur was on.
- **03 · Undo instead of confirm:** deleting a link, board or page happened at once, with an Undo toast for 8 seconds. Boards and links could be dragged by a hover grip without Organize mode.

The rail, the confirmation dialogs and Organize mode stay as they are.

## Left to do

### Remaining proposals in ux-mockups
- [x] 01 · Make hidden actions visible, in 3.8.0
- [ ] 07 · Adaptive columns + density

### ux-mockups-2 (Tabora 2.0 concepts)
- [ ] 00 New home: clock, speed dial, continue, resurface
- [x] 01 Command palette (`Ctrl+K`): `palette.js`, in 3.6.0
- [ ] 02 Session timeline
- [ ] 03 Link peek
- [ ] 04 Tags, smart filters and board views: tags and self-filling boards are in 3.7.0; board views are not built.
- [ ] 05 Library insights
- [ ] 06 Theme studio
- [ ] 07 Quick capture with highlights and reminders
- [x] 08 Backup, restore points and export: restore points in 3.6.0 (`TABORA_RESTORE_*` in `shared.js`), automatic backup files unreleased (`backup.js`). Locking a page must call `removeLockedPageFromRestorePoints`, or older points keep it in plain text.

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
- **Reader:** `reader.html/js/css`, vendored pdf.js 6.5.438 (`vendor/pdfjs/`, 5.7 MB with the legacy build, no CMaps). Lazy canvas render around the viewport, drawn at the screen's real resolution (at least 2x when small), zoom 25–500%, fit width (capped at 1000 px) and fit page, page box, password prompt, search (Ctrl+F) over a pdf.js text layer, page previews, contents (outline), Notes tab.
- **Saved per link:** `link.pdf = { page?, pages?, zoom?, turn? }` (`setLinkPdfProgress`, 500 ms after changes and on `pagehide`; skipped in private mode) and `link.annotations = { highlights?, strokes?, pins? }` (`updateLinkAnnotations`, 600 ms debounce). Coordinates are fractions of the page width. The user's own PDF is never changed.
- **Opening at a saved page:** `opening` flag; pages stay hidden ("Opening at page N…") until scrolled; only pages near the saved one are measured first, the rest in the background (`NEAR_PAGES`). `restoreTarget` keeps returning to the saved page until you scroll, click or press a key. The current page is the one with most of it on screen.
- **Online PDFs:** open in the reader after a per-site optional permission (`origins: ["https://host/*"]`); a failed download offers Try again or the browser viewer.
- **Settings:** `openPdfsInReader` (default on), `readerCtrlWheelZoom` (default on; Ctrl+wheel and Ctrl+/- zoom the PDF around the pointer).
- **Smoke test:** covers save through the dialog, reading, search, zoom, previews, contents, fit page, highlights, pen, notes, Ctrl+wheel focus, opening a 300-page file with mixed page sizes without a flash, missing file, online PDF (skipped on a fresh profile). Waits poll for state. Run it on a fresh Brave profile started with the dashboard URL.
- **Not done:** CMaps for non-embedded CJK fonts, Firefox by hand.

### Open questions and follow-ups
- [x] Firefox 162, scripted with a real mouse (2026-12-28): links, search, popup, dialogs, reader, bookmark and pasted-link import with fetched titles, Rooms, vaults, dragging, palette, restore points.
- [x] The PDF reader did not open PDFs in Firefox 128 and 140 (3.7.0 has this bug). Fixed in 3.8.0; tested in 128, 140, 148 and 162.
- [x] Firefox 127 and older refuse to install Tabora: they reject `data_collection_permissions` in the manifest. 3.7.0 sets `strict_min_version` 128.0, but Firefox 127 still shows its unclear "invalid" message for a file, because it stops at that key first.
- [x] `search.search` fallback (2026-12-28): works in real Firefox 109 and 110, but only in a copy without that manifest key, so no real user reaches it.
- [x] Palette with Mac keys (2026-12-28): passes in Chromium set to report a Mac. Not tried on a real Mac.
- [x] Reader (2026-12-28): 619-page book, real page scans and a 320-page made-up scan all pass.

### Settings window (3.5.1)
- Settings has five pages: General (`openLinksInNewTab`, Quick Save destination, shortcut, close tabs), Layout (density, toolbar and extras; nav id `data-settings-view="appearance"`), PDF reader, Tools, Data and backup (Account and Support merged; Reset in its own box). `data-view` names: general, appearance, reader, tools, data.
- The dialog uses the same measures as Workspace tools (920x660, 216px sidebar, 40px nav buttons, `feature-view-in` fade). Narrow layouts mirror the `.feature-*` rules in `styles.css`.
- "Export data" and "Export backup" did the same and became one "Back up now" button with the automatic backup files. Narrow layout not checked by hand.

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
