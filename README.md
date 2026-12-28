<div align="center">

<img src="icons/tabora-128.png" width="96" height="96" alt="Tabora logo">

# Tabora

**Your new tab, organized.** Turn every new tab into a calm, visual workspace of pages and boards for the links you actually use. Private by design: everything stays in your browser.

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-5ee39b?style=flat-square)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![Version](https://img.shields.io/badge/version-3.8.0-5ee39b?style=flat-square)](CHANGELOG.md)
[![License: MIT](https://img.shields.io/badge/license-MIT-5ee39b?style=flat-square)](LICENSE)
[![Local-first](https://img.shields.io/badge/data-local--only-5ee39b?style=flat-square)](#privacy)

[Features](#features) · [Install](#install) · [Shortcuts](#keyboard-shortcuts) · [Privacy](#privacy) · [Development](#development) · [Changelog](CHANGELOG.md)

</div>

<p align="center">
  <img src="docs/images/dashboard.png" alt="The Tabora dashboard: page tabs across the top, link boards with tags in columns over a dark library wallpaper, and the tool rail on the right" width="900">
</p>

## Why Tabora

- **Everything in its place.** Group links into boards, and boards into pages such as *Home*, *Work* and *Learning*.
- **Saving takes a second.** One shortcut saves the current tab; one click saves a whole window.
- **Nothing leaves your browser.** No account, no server, no tracking.

## Features

### Organize

- **Pages and boards.** Multiple pages, each with column-based boards you can color, label with an icon, resize and pin.
- **Drag to arrange.** Use Organize mode to move boards and links or delete several at once.
- **Smart Organize.** Regroups a page's links into categories such as Development, Videos and Reading, based on the website and whole words in the title. It can be undone.
- **No duplicates.** Tabora tells you where a link is already saved, whether you save it by hand or import it.

### Save

- **Quick Save** with <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Y</kbd>, confirmed by a ✓ badge showing where the tab went.
- **The toolbar popup puts the current tab first**: one "Save to [last board]" button, a ▾ menu with every board plus "New board…", and a warning *before* you save if the tab is already in Tabora (saying where and when you saved it), with a "Show it" button that opens the dashboard on that bookmark.
- **Save a whole window** as a board from the same popup.
- **Import** browser bookmarks (whole folders or individual links), open tabs, pasted lists, HTML, CSV and text files.
- **Automatic link details**: title, description and site icon are fetched when you save, once you allow optional site access.

### Find

- **Search in the header** across every page: titles, addresses, notes, tags, and board and page names. Results from the current page come first, and results from other pages show which page they are on. Press <kbd>/</kbd> to start, <kbd>Enter</kbd> to open the first result, or <kbd>Shift</kbd>+<kbd>Enter</kbd> to search the web with your default search engine.
- **Tags and boards that fill themselves.** Add tags to any bookmark, then click a tag or search for `#design` to list its links from every page. A board can also fill itself by rules, such as unread PDFs, links not opened in 3 months, or everything with one tag.
- **A menu on every link**: open it in a new tab, edit it, add tags, copy it, move it to another board, or delete it.
- **Command palette** with <kbd>Ctrl</kbd>+<kbd>K</kbd>: type a few letters to run any action, open a bookmark, or jump to a page or board.
- **Recently opened** links sit in a row above your boards (you can hide it in *Settings → Layout*).
- **Tips** point out one feature at a time, such as search, the popup or page shortcuts, and stop once you have used it or dismissed it (you can turn them off in *Settings → Layout*).
- **Real site icons** in Chromium browsers, read from the browser's own icon cache: no network request and no site-access prompt. Sites the browser has never visited keep a letter tile.
- **PDF files from your computer.** Paste a path such as `C:\docs\book.pdf` or `/home/you/book.pdf` to save it. Only `.pdf` files are accepted. Local paths are never shared in boards or Rooms.
- **PDF reader that remembers your page.** A saved PDF (local or online) opens in Tabora's own reader. It saves the page you reach, shows "Page 42 of 300" and a progress bar on the bookmark, and reopens on that page without showing page 1 first. The first time, your browser asks whether Tabora may read local files, or the one website an online PDF comes from. You can turn the reader off in *Settings*; the browser's own viewer then opens the PDF at the page you set under *Resume at page*.
  - **Reading:** zoom (remembered per PDF), fit width, fit page, turning pages that are sideways, page previews, a table of contents when the PDF has one, text selection and copy, and search with <kbd>Ctrl</kbd>+<kbd>F</kbd>.
  - **Marking up:** highlight text in four colours, stick typed notes on a page, and draw with a pen (four colours, three thicknesses, eraser, undo). A Notes tab lists them all and jumps to each. Download a copy of the PDF with them in it, for other PDF programs.
  - **Zoom:** <kbd>Ctrl</kbd> + mouse wheel (or a trackpad pinch) zooms the PDF around the pointer instead of zooming the browser page. A setting turns this off.
  - **Where it is stored:** only the page number, page count, zoom, turned pages, highlights, notes and drawings are stored, in this browser profile. Your PDF file is never changed, so other viewers do not show your highlights unless you download a copy with them in it. Local paths, highlights, notes and drawings are never shared in boards or Rooms.
- **Link health check** finds links that are broken or have moved, and updates moved ones in one click.

### Make it yours

- **60 wallpapers**, dark and light, each with a matching interface palette. You can also upload your own.
- **Light and dark themes**, compact mode, shorter titles and optional descriptions.
- **Moods** save a page, theme and wallpaper together so you can switch contexts in one click.
- **Workspace tools** (the sparkle icon, or *Settings → Tools*): Recently opened, Link health with Smart organize, Moods, Vaults and Rooms. The overview shows each tool's status, such as when links were last checked and how many need attention.

### Stay safe

- **Restore points**: Tabora keeps the last 10 copies of your pages and boards, made daily and before big changes. Go back in *Settings → Data and backup*. They live in this browser profile, so keep backup files too.
- **Undo** the last change with <kbd>Ctrl</kbd>+<kbd>Z</kbd>.
- **Trash** keeps deleted boards and links for 30 days.
- **Automatic backup files**: save your whole workspace to *Downloads / Tabora backups* every day, week or month, with an optional password, and keep as many as you like. Off until you turn it on in *Settings → Data and backup*. *Back up now* saves one by hand.
- **Restore** a backup file later, or in another browser. The restore can be undone. Uploaded wallpapers are not in it.
- **Private vaults** lock a page behind a password (AES-GCM, 600,000-round PBKDF2), together with its recent activity and trash.
- **Privacy blur** hides board contents when you share your screen. **Private opening** opens links in a private window and keeps them out of your history.

### Share

- **`.tabora` files** share a single board or page with anyone.
- **Shared Rooms** send a page as an encrypted code that expires after 24 hours. The password travels separately.
- **Copy** a link, a board or a whole page as plain text.

> **New in the next release:** automatic backup files. They are in the source code already, but not in 3.8.0. See the [changelog](CHANGELOG.md#unreleased).

## Install

### From a store

Chrome Web Store, Microsoft Edge Add-ons and Firefox Add-ons listings are coming soon.

### From source

1. Clone the repository:

   ```bash
   git clone https://github.com/CodesAngel/Tabora.git
   ```

2. Load it in your browser:

   | Browser | Steps |
   |---|---|
   | Chrome, Edge, Brave, Opera, Vivaldi | Open the extensions page (for example `chrome://extensions`), turn on **Developer mode**, click **Load unpacked**, and select the `Tabora` folder. |
   | Firefox | Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and select `manifest.json`. |

3. Open a new tab. Tabora is your new-tab page.

## Getting started

1. **Bring your bookmarks in**: the welcome card offers *Import bookmarks*, *Save open tabs* or *Start empty*.
2. **Fill it**: press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Y</kbd> on any page, use the toolbar popup, or import your existing bookmarks.
3. **Make it yours**: choose a wallpaper and theme from the appearance panel at the bottom left.

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Y</kbd> | Save the current tab to Quick Saves (works on any page) |
| <kbd>Ctrl</kbd>+<kbd>K</kbd> | Open the command palette (<kbd>⌘</kbd>+<kbd>K</kbd> on a Mac) |
| <kbd>/</kbd> | Open search |
| <kbd>Enter</kbd> | Open the first search result |
| <kbd>Shift</kbd>+<kbd>Enter</kbd> | Search the web for what you typed |
| <kbd>↑</kbd> <kbd>↓</kbd> | Move through search results and menus |
| <kbd>Alt</kbd>+<kbd>1</kbd>–<kbd>9</kbd> | Switch to page 1–9 |
| <kbd>N</kbd> | New board |
| <kbd>?</kbd> | Show all shortcuts |
| <kbd>Ctrl</kbd>+<kbd>Z</kbd> | Undo the last change |
| <kbd>Esc</kbd> | Close search, menus and dialogs |

Change the Quick Save shortcut under **Settings → General → Saving → Change**, or in your browser's extension shortcut settings.

In the PDF reader:

| Shortcut | Action |
|---|---|
| <kbd>R</kbd> | Turn the page to the right |
| <kbd>Ctrl</kbd>+<kbd>F</kbd> | Search in the PDF (<kbd>Enter</kbd> and <kbd>Shift</kbd>+<kbd>Enter</kbd> step through matches) |
| <kbd>Ctrl</kbd> + wheel, <kbd>Ctrl</kbd>+<kbd>+</kbd> / <kbd>-</kbd> | Zoom the PDF (<kbd>Ctrl</kbd>+<kbd>0</kbd> fits the width) |
| <kbd>+</kbd> / <kbd>-</kbd> / <kbd>0</kbd> | Zoom in, zoom out, fit width |
| <kbd>Ctrl</kbd>+<kbd>Z</kbd> | Undo the last highlight, note or stroke |
| <kbd>Esc</kbd> | Leave the pen or note mode, close search or a note |

## Privacy

Tabora has no account, no server and no analytics.

- Your pages, boards, links and settings are stored only in this browser profile.
- Your PDF reading position, highlights, notes and drawings are stored there too. The PDF files are not.
- Restore points are copies kept in the same place. Something you delete for good can stay in them until 10 newer ones have replaced them. A page you lock in a vault is removed from them.
- Tabora contacts a website only after you grant optional site access: to fetch the title and icon of a link you save, to run the link health check, or to download an online PDF you open in the reader. The first two send no cookies. A PDF download sends your cookies for that site, so PDFs behind a sign-in open.
- "Search the web" hands what you typed to your browser's default search engine.
- Exports, backups and shared files stay on your device until you choose to share them. A backup file without a password can be read by anyone who can open it.
- The password of your backup files is never stored. Tabora keeps a key made from it in this browser, and that key cannot be read back. A lost password cannot be recovered.

### Permissions

| Permission | Why Tabora needs it |
|---|---|
| `tabs` | Read the title and address of tabs you save, open saved links, and optionally close tabs after saving a window. |
| `storage` | Keep your workspace, trash and undo history in local browser storage. |
| `unlimitedStorage` | Lift the 10 MB local storage limit so large collections keep saving. No data leaves the browser. |
| `clipboardWrite` | Copy links, boards, pages and room codes when you ask. |
| `favicon` | Show site icons from the browser's own icon cache (Chromium browsers), without contacting the site. |
| `search` | Hand a search to your default search engine when you choose "Search the web". |
| `downloads` *(optional)* | Save automatic backup files to your Downloads folder and remove the oldest ones Tabora made. Requested only when you turn them on. |
| `bookmarks` *(optional)* | Import browser bookmarks, requested only when you choose to. |
| `http://*/*`, `https://*/*` *(optional)* | Fetch link details and check link health, requested only when first needed. |
| `file:///*` *(optional)* | Let the PDF reader read a PDF you saved from your computer. Requested the first time you open one. |
| A single website *(optional)* | Let the PDF reader download an online PDF from that site. Requested per site, the first time you open a PDF from it. |

## Your data

| Format | What it holds | How to use it |
|---|---|---|
| Backup (`.json`) | Your entire workspace: pages, boards, trash and preferences | **Settings → Data and backup → Back up now**, or automatically every day, week or month (optional password); restore from **Import → Upload a file**. |
| `.tabora` file | One board or one page | Board or page menu → **Export**; anyone with Tabora can import it. |
| Room code | One page, encrypted, valid for 24 hours | **Workspace tools → Rooms**; send the code and the password separately. |

Each browser profile has its own separate workspace. Use a backup or `.tabora` files to move data between profiles or computers.

## Browser support

| Browser | Status |
|---|---|
| Chrome, Edge, Brave, Opera, Vivaldi (111+) | Supported. All use the same package. |
| Firefox (128+) | Supported through the same `manifest.json`. |
| Safari | Possible through Apple's converter; see [BROWSER_SUPPORT.md](BROWSER_SUPPORT.md). |

## Development

Tabora is plain JavaScript, HTML and CSS, with no build step and no dependencies.

### Project structure

```text
Tabora/
├── manifest.json       Extension manifest (Manifest V3, Chromium and Firefox)
├── shared.js           State layer: storage, locking, migrations, import/export, wallpapers
├── background.js       Service worker: Quick Save shortcut, recording opened links
├── dashboard.html/js   The new-tab dashboard
├── tags.js             Tags, and boards that fill themselves
├── features.js         Workspace tools: overview, recent activity, link health, Smart Organize,
│                       moods, vaults, rooms
├── backup.js           Automatic backup files and their password
├── palette.js          The command palette (Ctrl+K)
├── popup.html/js       The toolbar popup
├── reader.html/js/css  The PDF reader that remembers your page
├── reader-copy.js      Its "Download a copy with your notes"
├── vendor/pdfjs/       pdf.js 6.5.438 (Apache-2.0), unmodified; see vendor/pdfjs/README.txt
│                       (legacy/ is its build for older browsers)
├── styles.css          Styles for the dashboard and popup
├── assets/             Wallpapers, thumbnails and the bundled font
├── icons/              Extension icons
├── docs/images/        README images
├── docs/store/         Chrome Web Store pictures
└── tests/              Unit tests and a browser smoke test
```

### How it fits together

- **One state object** is stored under a single `storage.local` key and normalized on every read (`normalizeState`). Older data is upgraded automatically.
- **All writes are serialized.** `updateTaboraState` runs each read-change-write inside a Web Lock, so the dashboard, popup and background worker never overwrite each other. Don't call it from inside another update; Web Locks are not re-entrant.
- **Two things live outside that state:** restore points, and the settings of the automatic backup files (`taboraAutoBackup`). Restoring an older copy therefore never changes them.
- **Per-tab state stays in memory.** The current page and Organize mode belong to each tab; storage only remembers the last page used.
- **Undo** stores what the last undoable action changed (`createUndoChanges`), so undoing it keeps newer work; trash keeps items for 30 days.

### Running the tests

```bash
# Unit tests (Node.js 18+)
node tests/shared.test.js
node --test tests/background.test.js

# Browser smoke test (Node.js 22+): start a Chromium browser with a throwaway profile, then run it
"<path-to-browser>" --remote-debugging-port=9333 --user-data-dir=.browser-profile \
  --load-extension=. --disable-background-timer-throttling --disable-renderer-backgrounding \
  --disable-backgrounding-occluded-windows
node tests/browser-smoke.js
```

> The smoke test erases boards in the profile it connects to. Always use a throwaway `--user-data-dir`, never your everyday browser profile.

> Google Chrome 137 and later ignore `--load-extension`. Use Microsoft Edge or Chromium instead. In Edge, also pass `--disable-sync` and `--disable-features=msImplicitSignin,msEdgeSync` so the throwaway profile doesn't sign in to your Microsoft account.

### State schema (v4)

```js
{
  schemaVersion: 4,
  pages: [],           // { id, name, order, protected }
  boards: [],          // { id, pageId, name, column, columnOrder, color, icon, size, pinned, lastUsedAt, links: [], smart? }
                       // smart: { rules: [{ field, value }] } on a board that fills itself; its links stay empty
                       // link: { id, title, url, favIconUrl, note, order, createdAt, lastOpenedAt?, tags?, pdf?: { page?, pages?, zoom?, turn? }, annotations?: { highlights?, strokes?, pins? } }
  trash: [],           // { id, type: "board" | "link", value, deletedAt, ... }
  recentlyOpened: [],  // the latest 50 opened links
  moods: [],           // saved page, theme and wallpaper combinations
  vaults: [],          // encrypted pages: { id, salt, iv, cipher, iterations }
  settings: {}         // preferences and the last page used
}
```

## Roadmap

Ideas being explored for upcoming releases:

- A **session timeline** with automatic snapshots of closed windows
- **List, Tiles or Queue views** for each board
- A **theme studio** with accent colors picked automatically from the wallpaper

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening an issue or pull request, and follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

Tabora is released under the [MIT License](LICENSE).

<div align="center"><sub>Made for people with too many tabs.</sub></div>
