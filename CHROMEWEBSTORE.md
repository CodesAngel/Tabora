# Chrome Web Store Listing - Tabora

> Last Updated: 2026-12-28

## Store Listing

**Extension Name**

Tabora

**Short Description**

Organize browser tabs and bookmarks into visual pages and boards on every new tab.

**Detailed Description**

Tabora replaces the new-tab page with a visual workspace for organizing browser tabs and bookmarks.

Create pages for different areas of your life, arrange links into customizable boards, selectively import complete browser bookmark folders or individual links, save the current browser window, find duplicate links, restore deleted items, and switch between original light and dark themes.

Add tags to any bookmark and find them from every page. Boards can also fill themselves, for example with unread PDFs, links you have not opened in 3 months, or everything with one tag. A menu on every link opens it in a new tab, edits it, adds tags, copies it, or moves it to another board.

Press Ctrl+K to run any action, open a bookmark or jump to a board by typing its name. Restore points, made daily and before big changes, let you go back to an earlier copy of your boards. Automatic backup files, with an optional password, keep a copy on your computer.

Read saved PDFs in a built-in reader that remembers your page and keeps your highlights, notes and drawings in your browser. Turn pages that were scanned sideways, one at a time or all at once. Download a copy of a PDF with your highlights, drawings and notes in it.

Use the toolbar popup to save the current tab or window. Open a new tab to manage pages, boards, links, wallpapers, recent activity, private local vaults, and workspace tools.

Tabora stores its workspace locally in the current browser profile. It does not require an account, sell user data, or send the saved workspace to Tabora servers. The optional link checker and link-detail fetching contact a saved or user-entered website only after the user starts the relevant save or import action and allows optional site access in Chrome. Chrome remembers that choice for future actions.

Individual pages and boards can be exported as local `.tabora` files for the user to send manually. Tabora does not upload or transmit those files.

**Category**

Productivity

**Single Purpose**

Organize browser tabs and bookmarks into visual pages and boards.

**Primary Language**

English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon | 128x128 PNG | Ready | icons/tabora-128.png |
| Screenshot 1 | 1280x800 PNG | Ready | docs/store/1-dashboard.png |
| Screenshot 2 | 1280x800 PNG | Ready | docs/store/2-command-palette.png |
| Screenshot 3 | 1280x800 PNG | Ready | docs/store/3-light-theme.png |
| Screenshot 4 | 1280x800 PNG | Ready | docs/store/4-pdf-reader.png |
| Screenshot 5 | 1280x800 PNG | Ready | docs/store/5-restore-points.png |
| Small Promo Tile | 440x280 PNG | Ready | docs/store/promo-440x280.png |

### Screenshot Notes

- Show the new-tab dashboard with several populated boards.
- Show the toolbar popup saving a tab to a board.
- Show the light theme, wallpaper selector, and workspace tools.
- Show the browser-bookmark importer with expandable folders and selected-link totals.
- Refresh theme screenshots to include Nocturne Archive or Lunar Tide in dark mode and Linen Conservatory or Opal Headlands in light mode.
- Include one screenshot showing the expanded 60-wallpaper collection and its original anime-inspired artwork without third-party titles or logos.
- Refresh the dashboard screenshot after the in-layout welcome guidance is finalized.

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `tabs` | permissions | Reads titles and addresses of tabs the user explicitly saves, creates tabs when opening saved links, and optionally closes tabs after saving a window. |
| `storage` | permissions | Stores pages, boards, links, settings, trash recovery data, and undo state locally in the browser profile. |
| `unlimitedStorage` | permissions | Lifts the default 10 MB local storage limit so large bookmark collections, trash recovery data, and undo state continue to save. No data leaves the browser. |
| `clipboardWrite` | permissions | Copies a link, board, page, or encrypted temporary room package when the user chooses a share or copy action. |
| `favicon` | permissions | Shows the icon of each saved site from the browser's local icon cache, so boards are recognizable without network requests or site access. |
| `search` | permissions | Sends the text typed in Tabora's search box to the user's default search engine, only when the user chooses "Search the web" or presses Shift+Enter. |
| `downloads` | optional_permissions | Saves automatic backup files of the user's own workspace to the Downloads folder on the schedule the user chooses, and removes the oldest backup files Tabora made itself. Requested only when the user turns on automatic backup files, and given back when they turn them off. No other downloads are read or changed. |
| `bookmarks` | optional_permissions | Imports browser bookmarks only after the user selects Browser bookmarks and approves access. |
| `file:///*` | optional_host_permissions | Lets the PDF reader read a PDF the user saved from their computer, only after the user allows it the first time they open one. The file is read in the browser, never uploaded; only the reading position, zoom, and the user's own highlights, notes and drawings are stored, locally. |
| `http://*/*`, `https://*/*` | optional_host_permissions | Checks saved links and fetches title, description, and favicon metadata during user-initiated link saves or imports only after the user allows one-time optional site access in Chrome. It also lets the PDF reader download an online PDF the user saved, one website at a time, when the user allows that website. The file is not stored; only the reading position, zoom, and the user's own highlights, notes and drawings are, locally. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** Yes. Tabora handles user-provided bookmarks and browsing-tab details locally to provide its core organization features.

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|------------|-------------------------|---------|----------------------------|
| Personally identifiable info | No | No | Not collected | No |
| Authentication info | No | No | Not collected | No |
| Personal communications | No | No | Not collected | No |
| Location | No | No | Not collected | No |
| Web history | Yes | No | Stores tab titles and addresses selected by the user | No |
| User activity | Yes | No | Stores recently opened Tabora links, when each saved link was last opened, and preferences locally | No |
| Website content | Yes | No | Stores bookmark titles, notes, tags, addresses, optional metadata, and PDF highlights, notes, drawings and reading position locally | No |

The optional broken-link checker and link-detail fetching send standard HTTP requests directly from the browser to the specific websites selected by the user. Tabora does not operate an intermediary server and does not transmit the user's workspace to Tabora or analytics services.

### Data Use Certification

- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL:** https://github.com/CodesAngel/Tabora#privacy

## Distribution

**Visibility:** Public

**Regions:** All regions

### Browser Compatibility

Tabora's Manifest V3 package is compatible with Chrome, Microsoft Edge, Brave, Opera, and Vivaldi. It includes both the Chromium service-worker and Firefox MV3 background-script declarations. The same manifest also contains Firefox signing metadata; Firefox distribution requires AMO signing and its required data-collection declaration, which states that Tabora does not transmit collected data. Safari requires conversion to a Safari Web Extension in Xcode. See `BROWSER_SUPPORT.md` for packaging and testing steps.

## Developer Info

**Publisher Name:** Mehmood Ul Haq

**Contact Email:** mehmoodulhaq1040@gmail.com

**Support URL / Email:** https://github.com/CodesAngel/Tabora/issues

**Homepage URL:** https://github.com/CodesAngel/Tabora

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 3.8.0 | 2026-12-28 | Always-visible buttons, with a menu on every link that also moves it to another board. PDF reader: turn sideways pages, one or all, with highlights and notes turning along. Download a copy of a PDF with your highlights, drawings and notes in it. Fixes: PDFs open in older browsers, a second PDF dropped on an open one shows up, and text selection on pages with a rotation in the file. No new permissions | Draft |
| 3.7.0 | 2026-12-28 | Tags on bookmarks, and boards that fill themselves by rules (unread PDFs, not opened in 3 months, added this week, by tag). Shared boards include tags. No new permissions | Draft |
| 3.6.0 | 2026-12-28 | Command palette (Ctrl+K) and restore points. Bug fixes: undo, PDF notes and vaults no longer lose data, Rooms leave out local paths and PDF notes, PDF text selection and highlights line up with the words, middle-click and Ctrl+click open links correctly, Linux and macOS PDF paths, Firefox fixes for site access and PDFs. No new permissions | Draft |
| 3.5.1 | 2026-12-09 | Settings window reorganised into five pages and styled like Workspace tools. No new permissions | Draft |
| 3.5.0 | 2026-12-09 | PDF reader notes: Notes tab, sticky notes, faster opening on late pages, zoom around the pointer with Ctrl+scroll. No new permissions | Draft |
| 3.4.0 | 2026-12-09 | PDF reader tools: page previews, table of contents, fit page, highlights, pen, Ctrl+scroll zoom, sharper pages, no page-1 flash when reopening. No new permissions | Draft |
| 3.3.0 | 2026-12-09 | PDF release: save local and online PDFs, built-in reader that remembers your page and zoom, text selection and search, save dates on links, search across pages, tips. Adds optional `file:///*` and per-site host permissions | Draft |
| 3.2.0 | 2026-11-06 | Reliability, privacy and polish release: real site icons, header search, keyboard shortcuts, current-tab-first popup, backup restore, password-protected rooms, serialized saves (no lost data), stronger vault encryption. Adds `unlimitedStorage`, `favicon` and `search` permissions | Draft |
| 3.1.0 | 2026-09-15 | Added selective bookmark importing, portable page and board sharing, expanded browser compatibility, improved link details and onboarding, and a 60-wallpaper dark/light collection | Draft |
| 3.0.2 | 2026-08-31 | Removed an unnecessary background permission and hardened service-worker startup across Chromium browsers | Draft |
| 3.0.1 | 2026-08-31 | MV3 reliability, optional site access, accessibility, consistent local typography, and theme-aware toolbar popup styling | Draft |

## Review Notes

### Known Issues / Limitations

- Uploaded wallpapers remain local to the browser profile and are not included in JSON workspace exports.
- The link checker cannot run unless the user grants optional access to saved HTTP and HTTPS addresses.

### Rejection History

None.
