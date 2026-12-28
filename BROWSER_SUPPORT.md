# Tabora Browser Support

Tabora uses the Manifest V3 WebExtensions platform.

## Supported Builds

| Browser | Build | Notes |
|---|---|---|
| Google Chrome | `manifest.json` | Load unpacked during development or publish to the Chrome Web Store. |
| Microsoft Edge | `manifest.json` | Uses the same Chromium package; publish separately to Microsoft Edge Add-ons. |
| Brave | `manifest.json` | Uses the same Chromium package. Load unpacked from `brave://extensions`. |
| Opera and Vivaldi | `manifest.json` | Uses the same Chromium package. |
| Firefox 128 or newer | `manifest.json` | Older versions reject the data-collection declaration that Firefox Add-ons requires, so `strict_min_version` is 128. The manifest includes Firefox MV3 signing metadata, uses Firefox's Promise-based WebExtension APIs when available, and falls back to Firefox's MV3 background-script environment. Test through `about:debugging#/runtime/this-firefox`; submit the same package to AMO for a signed install. |
| Safari | Converted package | Safari requires macOS and Xcode. Convert the project with `xcrun safari-web-extension-converter`, then build and sign the generated Safari app extension. |

## Development Checks

1. Load the same project folder as an unpacked extension in Chrome, Edge, Brave, or another Chromium browser.
2. In Firefox, use **Load Temporary Add-on** and select `manifest.json` from `about:debugging#/runtime/this-firefox`.
3. Confirm the new-tab override, toolbar popup, Quick Save shortcut, saving a current window, and optional site access all work before store submission.

## Notes

- Tabora has no account or sync backend. Each browser profile keeps a separate local workspace.
- Use a backup file to move everything to another browser or profile, and `.tabora` files for single pages and boards. Backup files work across browsers, also with a password.
- Automatic backup files need the optional `downloads` permission, asked when you turn them on. Firefox forgets its finished downloads when it closes, so old files could not be removed there later: its files are numbered (`tabora-backup-01.json`) and the newest replaces the oldest. A browser set to ask where to save each file also asks for every automatic backup.
- The optional `bookmarks`, `downloads` and website-access permissions remain optional in every supported WebExtensions build.
- The PDF reader needs the optional `file:///*` permission for local PDFs and, in Chromium browsers, "Allow access to file URLs" for the extension. Online PDFs need an optional permission for that one website. Brave has no `showOpenFilePicker`, so the reader reads a local file by path, or asks you to pick it again. Highlights, notes and drawings are stored in Tabora, not in the file; a downloaded copy can hold them. Firefox never lets an extension open a file by its path, so there the reader asks you to pick a local PDF each time and then returns to your page and notes. Older browsers, such as Firefox 128 and 140, get the pdf.js build made for them (`vendor/pdfjs/legacy/`). Tested in Brave, Chromium and Firefox 128, 140, 148 and 162 (real browsers, automated).
- Site icons come from the browser's icon cache (`favicon` permission) in Chromium browsers only. Firefox ignores that permission and shows the icon saved with the link, or a letter tile.
- "Search the web" uses `search.query`. The fallback to `search.search` is for Firefox before 111, which can no longer install Tabora.
