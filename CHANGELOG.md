# Changelog

All notable changes to Tabora are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and Tabora uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- **Automatic backup files.** *Settings → Data and backup* can save a copy of everything to *Downloads / Tabora backups* every day, week or month, when you open a new tab. You choose how many to keep, and can lock the files with a password. Restore one from *Import → Upload a file*; a locked file asks for its password. It is off until you turn it on, and your browser then asks once whether Tabora may manage downloads. Uploaded wallpapers are not included. In Firefox the files are numbered instead of dated, and the newest replaces the oldest.

### Changed

- *Export data* and *Export backup*, which did the same thing, are now one button: *Back up now*.

## [3.8.0] - 2026-12-28

### Added

- **Turn pages in the PDF reader.** The new button next to *Fit page*, or <kbd>R</kbd>, turns the page you are on a quarter to the right. A small bar then offers *Turn all pages* and *Undo*. Tabora remembers the turned pages, and highlights, notes and drawings turn with them. The PDF file itself does not change.
- **Download a PDF with your notes in it.** A new button in the PDF reader makes a copy with your highlights, drawings and notes, for any other PDF program. You choose what goes in and the file name. Highlights and drawings become real PDF annotations, notes become comments, and pages you turned stay turned. The copy is made on your computer and checked before you get it; your own PDF does not change.
- **Move a link to another board from its menu**, without Organize mode. The menu can also open a link in a new tab and go straight to its tags.

### Changed

- **Buttons you can always see.** Every link now has a small menu button (⋮), and the buttons of boards and of the current page no longer hide until you point at them. Pointing at a link no longer pushes its address and tags aside. *Settings → Layout → Always show buttons* turns this off.

### Fixed

- **The PDF reader opens PDFs in older browsers.** In Firefox 128 and 140, and other browsers without the newest web features, it stayed on the permission screen without a message. There it now uses the build of its PDF engine for older browsers, and shows a clear message if that does not work either.
- **Dropping another PDF onto an open one shows it** instead of an empty reader.
- **Selecting text on PDF pages with a rotation set in the file.** The selectable text did not turn with such pages, so selections and search marks were in the wrong place. Highlights made on those pages before this fix keep their old position.

## [3.7.0] - 2026-12-28

### Added

- **Tags.** The link dialog has a Tags box that suggests the tags you already use. Tags show on the bookmark; click one, or type `#design` in search, to see every link with that tag on all pages.
- **Boards that fill themselves.** In *Add board*, choose *Fills itself* and start from a ready-made list (Unread PDFs, Not opened in 3 months, Added this week, With a tag) or set your own rules. Links stay on their own boards; the board only shows them, and it updates by itself. You can also start one from the small form behind the Add Board tile, or from the command palette.

### Changed

- Tabora now remembers when each bookmark was last opened. For links you opened before this version and that are no longer under Recently opened, *Last opened* counts from the day you saved them.
- Shared boards, pages and Rooms include the tags of their links.
- The manifest and README now say that Tabora needs Firefox 128 or newer. Older versions could not install it before either.

## [3.6.0] - 2026-12-28

This release includes the fixes prepared as 3.5.2, which was never published.

### Added

- **Command palette.** Press <kbd>Ctrl</kbd>+<kbd>K</kbd> (<kbd>⌘</kbd>+<kbd>K</kbd> on a Mac) on the new-tab page and type to run an action, open a bookmark, or jump to a page or board. Before you type, it lists your recently opened links and common actions. When nothing matches, <kbd>Enter</kbd> searches the web.
- **Restore points.** *Settings → Data and backup* lists earlier copies of your pages and boards, with a Restore button. Tabora makes one each day and before an import, a backup restore or Smart organize, and you can make one yourself. The last 10 are kept in this browser profile. Restoring first saves how things are now, and leaves preferences and vaults alone. Locking a page in a vault also removes it from older restore points.

### Fixed

- **Undo no longer erases newer work.** It takes back only what the last action changed. Links, notes and settings saved after it stay. An undo saved by an older version is no longer offered.
- **Shared Rooms leave out local paths and PDF notes.** The encrypted package used to contain local file addresses, highlights, notes and reading progress. Packages shared before this fix still contain them until they are deleted.
- **Selecting text, highlights and search marks in the PDF reader line up with the words.** They were too small and too high on most PDFs. Highlights made before this fix keep their old position; remove them and mark the text again.
- **PDF notes survive closing the tab right away.** The background worker finishes the save.
- **Ctrl+Z inside a PDF note undoes your typing** instead of deleting the note.
- **The same PDF open in two tabs keeps the notes of both.** Each tab saves only its own changes; reload a tab to see notes from the other.
- **Unlocking a vault twice no longer duplicates the page.**
- **Typing in a PDF note no longer zooms the PDF** when you press `-`, `+`, `=` or `0`.
- **Pressing Esc while erasing** no longer breaks drawing until you reload the PDF.
- **Zooming a PDF out below 50%** goes to 25% instead of jumping up to 50%.
- **Link health** no longer reports links with a `#section` as moved, keeps that part when you use a new address, and clears the old warning when the address changes.
- **Ctrl+click (Cmd+click) opens a bookmark in a new tab** and Shift+click in a new window.
- **Pasted links may contain commas**, in the address or in the title.
- **The new-board box stays open** when something saves in the background, and a link you are adding keeps the focus.
- **"Close tabs after Save All Tabs" keeps the window open** with a new tab when every tab was saved.
- **Link titles keep up to 240 characters** instead of 60.
- **Deleting an uploaded wallpaper asks first**, because it cannot be undone.
- **Joining a Room keeps boards in their columns.**
- **Middle-click opens a bookmark like a normal click**, in a background tab: PDFs open in the reader, the link shows up in Recently opened, and private opening is respected.
- **Web pages whose address ends in `.pdf`**, such as a GitHub file page, open as web pages instead of failing in the PDF reader.
- **Online PDFs on an address with a port** (such as `http://nas:8080/book.pdf`) load in Firefox after you click Allow.
- **Fetching titles and icons works in Firefox**, when adding a link or importing. Firefox never showed the site-access question, so nothing was fetched.
- **Local PDFs in Firefox** open straight to a file picker. The reader used to ask for a permission and then a browser setting that Firefox does not have.
- **Linux and macOS paths** such as `/home/you/book.pdf` can be saved as local PDFs.

## [3.5.1] - 2026-12-09
### Changed

- **Settings reorganised.** The long General page is now five short pages: General (opening and saving links), Layout (density, toolbar and extras), PDF reader (its two options), Tools, and Data and backup. Account and Support were nearly empty, so they are merged into Data and backup, with Reset in its own box. Each page has a one-line description and the rows are a little tighter. The window now has the same size, sidebar, buttons and headings as Workspace tools. No setting was removed.

## [3.5.0] - 2026-12-09

### Added

- **Notes tab in the PDF reader.** A third tab in the side panel lists your highlights, notes and drawings in page order. Click one to jump to it. The × removes it, and Ctrl+Z brings it back.
- **Sticky notes.** The note button, then a click on the page, puts a typed note there (up to 2,000 characters). Click the note to read, edit or delete it. Empty notes are not kept. Notes are saved with your highlights and drawings and are never shared.

### Changed

- **Faster opening on late pages.** The reader measures only the pages around your saved page before showing it and measures the rest in the background. If the other pages turn out to be a different size, the view stays on your page.
- **Ctrl + scroll zooms around the pointer.** The spot under the mouse stays under it, instead of zooming around the current page.

## [3.4.0] - 2026-12-09

### Added

- **Page previews and contents in the PDF reader.** The new *Pages* button opens a side panel with small previews of every page (the current one is outlined; click one to go there) and, when the PDF has a table of contents, a *Contents* tab with its chapters and sections. The panel stays open or closed the way you left it.
- **Highlights in the PDF reader.** Select text and pick one of four colours. Highlights stay after you close the PDF, follow zoom, and a click on one lets you change its colour or remove it. Highlights and drawings are saved in Tabora next to your reading position and are included in a backup. They are not written into the PDF file, and they are never put in shared boards or Rooms.
- **Pen in the PDF reader.** The pencil button opens a pen bar with four colours, three thicknesses, an eraser, Undo (Ctrl+Z) and Done. Strokes are saved per page and scale with zoom.
- **Fit page.** Shows a whole page on screen. *Fit width* is still there.
- **Ctrl + scroll zooms the PDF.** In the reader, Ctrl + mouse wheel (or a trackpad pinch) and Ctrl + / Ctrl - zoom the PDF and no longer zoom the whole browser page. *Settings → Ctrl + scroll zooms the PDF* turns it off.

### Changed

- **Reader toolbar.** The title, page and zoom controls, and the tools now sit in three groups. The tools use icons, and the Pages button shows when the panel is open.
- **Sharper pages at high zoom.** The reader draws at your screen's real detail, including browser zoom, instead of stopping at three times the screen size. Zoom steps now go up to 500%.
- **No flash of page 1.** A PDF with a saved page stays hidden ("Opening at page 42…") until it has scrolled there, instead of showing page 1 for a moment first. The page box and the page preview list also show the saved page straight away. A resize while the file is still opening can no longer show the pages early.
- **The page number follows what you see.** The reader counts the page that fills most of the screen as the current one, so jumping to a search match or using Fit page shows the right number.

## [3.3.0] - 2026-12-09

### Added

- **Links remember when they were saved.** New links record a `createdAt` time. Links saved before this release get theirs from their ID, which has always contained the save time, so nothing is guessed. The popup's "already saved" notice now says when: "On Home · saved 3 days ago."
- **Local PDF files.** You can save a PDF from your computer by pasting its path (`C:\docs\book.pdf`, a network path or a `file:///` address, with or without the quotes Explorer adds). Only `.pdf` files are accepted; any other file is refused. The link shows a PDF icon and takes its title from the file name. A *Resume at page* field (also available for online PDFs) opens the PDF at that page. Local paths are never put into shared boards or Rooms, and Link health skips them.
- **PDF reader that remembers where you stopped.** PDFs saved from your computer open in Tabora's own reader (pdf.js). It saves the page you reach as you read and reopens on it. The bookmark shows "Page 42 of 300" and a progress bar, and the Recently opened chip shows the page. Zoom, fit width, page jump and drag-and-drop of a file are included. The first open asks for the optional `file:///*` permission; if the file cannot be read, you can pick it again. *Settings → Open PDFs in Tabora's reader* turns it off (the browser's viewer then opens at the page you set). Only the page number and page count are stored.
- **Search and copy in the PDF reader.** You can select and copy text. <kbd>Ctrl</kbd>+<kbd>F</kbd> (or the Search button) finds text, marks every match, shows "3 of 17" and jumps between matches with <kbd>Enter</kbd> and <kbd>Shift</kbd>+<kbd>Enter</kbd>. A scanned PDF with no text says so.
- **The reader remembers your zoom.** A zoom you set by hand is saved with the page. "Fit width" is not saved, because it depends on the window size.
- **Online PDFs open in the reader too.** A saved `https://…/file.pdf` link opens in the reader and remembers the page, like a local one. The first time, the browser asks to let Tabora read PDFs from that one website. If the download fails, the reader offers to try again or to open the browser's viewer.
- **Tips.** After onboarding, a single line under the header points out one feature at a time: search, the popup, page shortcuts, Settings → Tools and the shortcuts list. A tip goes away once you use its feature or dismiss it, and *Settings → Appearance → Show tips* turns them off.

### Changed

- **Search covers every page.** Results from the current page come first, so <kbd>Enter</kbd> still opens what you see. Results from other pages show "Page / Board", and the summary says how many are elsewhere. Page names now match too.
- **Clearer delete dialogs.** Moving something to Trash uses a calm dialog that says what goes and how to get it back. Only deleting from Trash, or emptying it, is red, and it names what is being deleted, where it came from and how many items. Restoring a backup, resetting preferences and Smart organize use a neutral dialog. All of them are smaller, with the same button and text sizes as the rest of Tabora, and the Trash list stays visible behind them.
- **Trash** rows are more compact and say "Deleted 2 hours ago · 30 days left".
- **Import dialog.** The four sources look the same (the file card no longer has smaller, greyed text), and the chosen one is highlighted. Paste links shows a live count ("2 links found · 1 line skipped") and only continues when there is something to import. The preview says which page the new board goes to, lets you rename the board, and makes fetching titles and icons optional. Back keeps your pasted text.
- **Workspace tools redesigned.** The sidebar has icons and plain names (Recently opened, Link health, Moods, Vaults, Rooms). The overview has quick actions and a card for each tool with its live status. Every tool explains what it does. Link health lists problems with their board and page, with Open and Use new address actions. Vaults warn that a forgotten password can't be recovered. Rooms has separate Share and Join cards, so the password you were sent no longer shares a field with the one you generate. The dialog now fits on narrow screens.

### Removed

- **Knowledge graph.** Its layout overlapped and it only covered part of the page, so it is gone until it gets a proper design.

### Fixed

- **Plain text is no longer saved as a link.** Chromium accepted spaces in a web address, so a pasted line like "meeting notes" became `https://meeting%20notes/`. Addresses without `http(s)://` now need a dot (or `localhost` or an IP address), and spaces in the host are rejected everywhere links are added or imported.
- **"Move to Trash" no longer says "This action cannot be undone"** right under "You can restore them within 30 days".
- **"1 bookmarks"** and similar plural slips in Trash and the import preview.

## [3.2.0] - 2026-11-06

A reliability, privacy and polish release, based on a full code audit. It also brings in four designs from the UX proposals (real favicons, search up front, a current-tab-first popup and import-first onboarding). It adds the `unlimitedStorage`, `favicon` and `search` permissions.

### Added

- **Real site icons.** In Chromium browsers, links show the icon the browser already has cached for the site: no network request and no site-access prompt. Sites the browser has never cached keep the saved icon or the letter tile. Icons sit on a light tile so dark ones (GitHub, Stack Overflow) stay visible on dark wallpapers. Adds the `favicon` permission.
- **Search in the header.** A search field now sits in the page header. <kbd>Enter</kbd> opens the first result, and the last row (or <kbd>Shift</kbd>+<kbd>Enter</kbd>) hands the query to your default search engine, in the same tab (or a new tab if *Open links in new tab* is on). Adds the `search` permission.
- **Keyboard shortcuts.** <kbd>Alt</kbd>+<kbd>1</kbd>–<kbd>9</kbd> switches pages, <kbd>N</kbd> creates a board, and <kbd>?</kbd> lists every shortcut.
- **Recently opened** links appear as a row above your boards. It can be turned off in *Settings → Appearance*.
- **Settings → Tools** lists every workspace tool by name (Link health, Smart organize, Moods, Vaults, Rooms and more) instead of hiding them all behind the sparkle icon.
- **Restore from backup.** The import dialog now accepts the `.json` file from *Settings → Export backup*. You see what the backup contains before restoring, and the restore can be undone.
- **Quick Save confirmation.** <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Y</kbd> now shows a green ✓ badge with the page and board the tab was saved to.
- **Password-protected Shared Rooms.** New room codes (`TABORA2`) no longer contain their password. The password is shown separately, with a Copy button, so it can be sent through a different channel. Older `TABORA1` codes still open.
- **Compact search panel.** Results appear in a focused panel under the search field, without replacing the board view, with full keyboard navigation.
- **`unlimitedStorage` permission.** Lifts the browser's 10 MB local storage limit so large collections, trash and undo history keep saving. No data leaves the browser.

### Changed

- **The popup puts the current tab first.** It shows the tab's icon and title with one "Save to [last board]" button; the arrow beside it lists every board plus "New board…". If the tab is already saved, the popup says where before you click, with a "Show it" button that opens the dashboard on that bookmark. Saving the whole window is now a secondary row.
- **Popup board list** is sorted by last use, hides "Open all" on empty boards, and says "1 link" instead of "1 links".
- **Onboarding starts with import.** The first step offers Import bookmarks, Save open tabs or Start empty; the last step points to search and shortcuts.
- **Renaming a wallpaper** uses an inline field instead of the browser's prompt.

- **Each tab keeps its own page.** Switching pages in one new tab no longer switches every other open tab. New tabs open on the page you used last.
- **Organize mode belongs to the tab that started it.** Cancelling now undoes only that session's moves and deletions, and keeps links saved from the popup, the shortcut or other tabs in the meantime.
- **One rule for duplicates.** Manual saves, window saves and browser-bookmark imports all skip addresses already saved on any page. Shared files, rooms and backups are still copied in full.
- **Faster, undoable imports.** A browser-bookmark import is now one save that can be undone ("Link import"). Folders containing only duplicates no longer create empty boards, and the message reports the number of links actually imported.
- **Creating a customized board** from the dialog is now a single save instead of two.
- **Smarter Smart Organize.** Links are sorted by known website first, then by whole words in the title or description. For example, Dropbox no longer counts as "Social" and Google Docs no longer counts as "Development".
- **Links open instantly.** Tabora navigates straight away; the "recently opened" record is saved by the background worker, so it isn't lost when the tab navigates away.
- **Lighter link-detail fetching.** When fetching a page's title and icon, Tabora stops reading at the end of the page `<head>` (at most 512 KB) instead of downloading the whole page.
- **Trash cleans itself up.** Items older than 30 days are removed automatically, instead of only when the Trash dialog was opened.
- **Stronger vault encryption.** New vaults use 600,000 PBKDF2 iterations (previously 180,000). Existing vaults still unlock.
- **One wallpaper list for the dashboard and popup.**
- **Reset preferences** now uses Tabora's own confirmation dialog instead of the browser prompt.
- **"Change shortcut"** opens the right page in Firefox and in every Chromium browser (Chrome, Edge, Brave, Opera).
- **Messages no longer assume Brave or Chrome.** Failures with private opening off now say "Could not open this link" instead of giving private-window advice.

### Fixed

- **Lost saves:** saves made at the same time from the popup, the shortcut and several tabs could overwrite each other; in testing, 11 of 12 simultaneous saves were lost. All changes are now saved one at a time.
- **Smart Organize** could drop links saved while its confirmation dialog was open.
- **Locking a page in a vault** could delete links saved to that page while it was being encrypted.
- **Cancelling Organize mode** overwrote changes made elsewhere during the session.
- **Custom wallpapers** never appeared in the toolbar popup.
- **The popup** showed the default colors for six wallpapers.
- **Site icons** fetched with relative paths (such as `/favicon.ico`) were always discarded.
- **Renaming the "Quick Saves" board** made the next Quick Save create a new one.
- **Restoring or permanently deleting** a trash item could act on the wrong item if the trash had changed in another tab.
- **Confirmation dialogs** closed by other means left their action waiting forever.
- **Dragging a text selection** out of a dialog field onto the backdrop closed the dialog; so did clicking the dialog's own padding.
- **The dashboard always scrolled by 82 px**, even with only a few boards, because its minimum heights ignored the header and top padding.
- **"Export backup"** had no matching restore. (See *Added*.)

### Security and privacy

- **Locked pages leave no trace.** A locked page's recent-activity and trash entries now go into the vault, and come back when it's unlocked.
- **Private opening leaves no history.** Links opened while private opening is on are no longer added to recent activity.
- **Site icon addresses are checked everywhere.** Only web addresses and small PNG, GIF, JPEG, WebP or ICO images are kept, including in shared files and rooms.
- **Shared files and backups are validated.** Shared files are capped at 2,000 links per board. Backups drop non-web links and reject malformed IDs.
- **No IDs in HTML strings.** Board, link, trash and wallpaper IDs are written through `dataset` instead of HTML strings.
- **No cookies on link checks.** The link health checker no longer sends cookies to the sites it checks.

### Removed

- **The Language setting**, which had no effect.
- **The hidden full copy of the workspace** stored after every import, which was never used. Existing copies are deleted automatically.

### Developer

- New unit tests for: Quick Save board tracking, Organize revert, backup restore, simultaneous saves, duplicate handling, import undo, trash IDs and expiry, site icon filtering, shared-file limits, Smart Organize categories, and background-worker messages.
- The browser smoke test uses the current menu labels.

## [3.1.0] - 2026-09-15

### Added

- **Selective browser-bookmark import**: import whole folders, or expand them and pick individual links.
- **60 wallpapers**, an even dark and light collection, each with a matching interface palette, including six premium presets with glass surfaces.
- **Portable `.tabora` files** for exporting and importing individual boards and pages.
- **Guided first-run tour.**
- **Automatic link details**: title, description and icon are fetched when saving or importing, after optional site access is granted.
- **Extension icons** in all required sizes.
- **Documentation**: browser support, contributing guide, code of conduct and license.

### Changed

- **Refreshed toolbar popup** with new icons and layout.
- **Faster dashboard**: board cards are cached between renders.
- **The onboarding card** is hidden once the tour is finished or skipped.

## [3.0.2] - 2026-08-31

### Added

- Background-worker tests and an updated browser smoke test.

## [3.0.1] - 2026-08-31

### Changed

- Updated to the Manifest V3 platform.

## [3.0.0] - 2026-08-31

### Added

- **Duplicate detection**: Tabora tells you where a link is already saved.
- **Board customization**: color, icon, size and pinning.
- **Ten new starter themes**; wallpapers renamed to themes.
- **Light theme.**
- **Link sharing**: copy a link, a board or a whole page.

### Changed

- **More accessible search.**

## [2.0.0] - 2026-08-28

### Added

- **Pages and boards**: a multi-column board layout with inline board creation.
- **Appearance panel**, with your own uploaded wallpapers.
- **Inline link editor**, with longer notes.
- **Page menu**: rename, share and delete, with a proper rename dialog.
- **Import options** for bookmarks, open tabs, pasted text and files.
- **Organize mode** for dragging boards and links and deleting several at once.
- **Trash**: restore or permanently delete, with confirmations.
- **Privacy blur** for boards.
- **Board reflow animation.**

## [0.1.0] - 2026-08-27

- First version of Tabora.

[Unreleased]: https://github.com/mehmoodulhaq570/tabora/compare/v3.8.0...HEAD
[3.8.0]: https://github.com/mehmoodulhaq570/tabora/compare/v3.7.0...v3.8.0
[3.7.0]: https://github.com/mehmoodulhaq570/tabora/compare/v3.6.0...v3.7.0
[3.6.0]: https://github.com/mehmoodulhaq570/tabora/compare/v3.5.1...v3.6.0
[3.5.1]: https://github.com/mehmoodulhaq570/tabora/compare/v3.5.0...v3.5.1
[3.5.0]: https://github.com/mehmoodulhaq570/tabora/compare/v3.4.0...v3.5.0
[3.4.0]: https://github.com/mehmoodulhaq570/tabora/compare/v3.3.0...v3.4.0
[3.3.0]: https://github.com/mehmoodulhaq570/tabora/compare/v3.2.0...v3.3.0
[3.2.0]: https://github.com/mehmoodulhaq570/tabora/releases/tag/v3.2.0
[3.1.0]: https://github.com/mehmoodulhaq570/tabora/releases/tag/v3.1.0
