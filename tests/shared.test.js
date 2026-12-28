const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const storage = {};
let storageDelayMs = 0;
const pause = () => (storageDelayMs ? new Promise((resolve) => setTimeout(resolve, storageDelayMs)) : Promise.resolve());
const chrome = {
  runtime: { getURL: (path) => `chrome-extension://test/${path}` },
  storage: {
    local: {
      async get(keys) {
        await pause();
        const list = Array.isArray(keys) ? keys : [keys];
        return Object.fromEntries(list.filter((key) => key in storage).map((key) => [key, structuredClone(storage[key])]));
      },
      async set(values) { await pause(); Object.assign(storage, structuredClone(values)); },
      async remove(keys) { for (const key of [keys].flat()) delete storage[key]; }
    }
  }
};

// Node 22 has no Web Locks; this FIFO stand-in has the same request(name, task) contract.
const lockQueues = new Map();
const navigator = {
  locks: {
    request(name, task) {
      const previous = lockQueues.get(name) || Promise.resolve();
      const run = previous.then(() => task());
      lockQueues.set(name, run.catch(() => {}));
      return run;
    }
  }
};

const context = vm.createContext({ chrome, navigator, console, structuredClone, URL, setTimeout, clearTimeout });
const source = `${fs.readFileSync("shared.js", "utf8")}
globalThis.tabora = { createDefaultState, getTaboraState, saveTaboraState, addBoard, addLink, updateLink, customizeBoard, deleteBoard, undoLastAction, createTaboraBoardPackage, createTaboraPagePackage, parseTaboraPackage, importTaboraPackage, addPage, ensureQuickSaveBoard, revertOrganizeChanges, parseTaboraBackup, restoreTaboraBackup, importLinkGroups, deleteLink, restoreTrashItem, deleteTrashItem, safeFavIconUrl, normalizeState, TABORA_TRASH_RETENTION_MS, categorizeLink, formatRelativeTime, timestampFromId, normalizeUrl, linkOpenUrl, defaultLinkTitle, getDomain, setLinkPdfProgress, linkSubtitle, pdfProgressPercent, cleanPdfInfo, cleanAnnotations, annotationChanges, updateLinkAnnotations, moveLink, deletePage, setSetting, saveCurrentWindowAsBoard, recordLinkOpened, createRestorePoint, ensureDailyRestorePoint, listRestorePoints, restoreFromPoint, removeLockedPageFromRestorePoints, updateTaboraState, cleanTags, cleanSmart, allTags, boardLinkEntries, recordLinksOpened, boardMatches, cleanPdfTurn, pdfTurnList, pdfTurnFromList };`;
vm.runInContext(source, context);

(async () => {
  const api = context.tabora;
  const initial = await api.getTaboraState();
  assert.equal(initial.schemaVersion, 4);
  assert.equal(initial.recentlyOpened.length, 0);
  assert.equal(initial.settings.onboardingComplete, false);

  const created = await api.addBoard("home", "Research", [], { column: 3, order: 8 });
  const boardId = created.result.id;
  assert.equal((await api.getTaboraState()).settings.onboardingComplete, false);
  assert.equal(created.result.column, 0);
  assert.equal(created.result.columnOrder, 0);
  await api.customizeBoard(boardId, { color: "blue", icon: "book", size: "large", pinned: true });
  let state = await api.getTaboraState();
  assert.equal(state.boards[0].color, "blue");
  assert.equal(state.boards[0].pinned, true);

  const first = await api.addLink(boardId, { title: "Example", url: "https://example.com" });
  assert.equal(first.result.title, "Example");
  const duplicate = await api.addLink(boardId, { title: "Duplicate", url: "https://example.com/" });
  assert.equal(duplicate.result.duplicate, true);
  state = await api.getTaboraState();
  assert.equal(state.boards[0].links.length, 1);
  await api.updateLink(boardId, first.result.id, { title: "Example", url: "https://example.com", note: "", favIconUrl: "https://example.com/favicon.ico" });
  state = await api.getTaboraState();
  assert.equal(state.boards[0].links[0].favIconUrl, "https://example.com/favicon.ico");

  const boardPackage = api.createTaboraBoardPackage(state.boards[0]);
  assert.equal(boardPackage.type, "board");
  assert.equal(boardPackage.board.links[0].id, undefined);
  const importedBoard = await api.importTaboraPackage(boardPackage, "home");
  state = await api.getTaboraState();
  assert.equal(importedBoard.result.boardCount, 1);
  assert.equal(state.boards.length, 2);
  assert.notEqual(state.boards[0].id, state.boards[1].id);
  assert.notEqual(state.boards[0].links[0].id, state.boards[1].links[0].id);
  assert.equal(state.boards[1].color, "blue");
  assert.equal(state.boards[1].size, "large");
  assert.equal(state.boards[1].links[0].url, "https://example.com/");

  const pagePackage = api.createTaboraPagePackage({ name: "Shared Research" }, [state.boards[0]]);
  const importedPage = await api.importTaboraPackage(pagePackage, "home");
  state = await api.getTaboraState();
  assert.equal(importedPage.result.type, "page");
  assert.ok(state.pages.some((page) => page.name === "Shared Research"));
  assert.throws(() => api.parseTaboraPackage({ type: "board" }), /Unsupported Tabora package/);

  await api.deleteBoard(boardId);
  state = await api.getTaboraState();
  assert.equal(state.boards.length, 2);
  assert.equal(state.trash.length, 1);
  assert.equal(await api.undoLastAction(), "Board deletion");
  state = await api.getTaboraState();
  assert.equal(state.boards.length, 3);
  assert.equal(state.trash.length, 0);

  // Quick Save adopts a legacy board by name, then keeps finding it after a rename.
  const legacy = await api.addBoard("home", "Quick Saves");
  const adopted = await api.ensureQuickSaveBoard("home");
  assert.equal(adopted.result.id, legacy.result.id);
  await api.customizeBoard(legacy.result.id, { name: "Inbox" });
  const renamed = await api.ensureQuickSaveBoard("home");
  assert.equal(renamed.result.id, legacy.result.id);
  assert.equal(renamed.result.name, "Inbox");

  // Cancelling organize mode reverts its moves and deletions but keeps links saved elsewhere.
  state = await api.getTaboraState();
  const [boardA, boardB] = state.boards;
  const snapshot = structuredClone(state);
  const movedLink = boardA.links[0];
  boardA.links = [];
  boardB.links.push(movedLink);
  const deletedLink = boardB.links[0];
  boardB.links = boardB.links.filter((link) => link.id !== deletedLink.id);
  state.trash.unshift({ type: "link", value: structuredClone(deletedLink), deletedAt: Date.now() });
  boardA.links.push({ id: "link-external", title: "Saved elsewhere", url: "https://example.org/", order: 0 });
  api.revertOrganizeChanges(state, snapshot, new Set([deletedLink.id]));
  assert.deepEqual([...boardA.links.map((link) => link.id)], [movedLink.id, "link-external"]);
  assert.deepEqual([...boardB.links.map((link) => link.id)], [...snapshot.boards[1].links.map((link) => link.id)]);
  assert.equal(state.trash.some((entry) => entry.value?.id === deletedLink.id), false);

  // Backups round-trip, drop unsafe links, and strip settings that are no longer stored.
  const exported = structuredClone(await api.getTaboraState());
  exported.settings.organizeMode = true;
  exported.settings.language = "en";
  exported.boards[0].links.push({ id: "bad", title: "Bad", url: "javascript:alert(1)" });
  await api.addPage("Temporary");
  const restored = await api.restoreTaboraBackup(exported);
  state = await api.getTaboraState();
  assert.equal(restored.result.boardCount, exported.boards.length);
  assert.equal(state.pages.some((page) => page.name === "Temporary"), false);
  assert.equal(state.boards[0].links.some((link) => link.id === "bad"), false);
  assert.equal("organizeMode" in state.settings, false);
  assert.equal("language" in state.settings, false);
  assert.throws(() => api.parseTaboraBackup({ boards: [] }), /Unsupported Tabora backup/);
  assert.equal(await api.undoLastAction(), "Backup restore");
  assert.ok((await api.getTaboraState()).pages.some((page) => page.name === "Temporary"));

  // Concurrent writers (popup, background, several tabs) must not overwrite each other.
  const concurrentBoard = (await api.addBoard("home", "Concurrent")).result;
  storageDelayMs = 2;
  await Promise.all(Array.from({ length: 12 }, (_, index) => api.addLink(concurrentBoard.id, { url: `https://concurrent.test/${index}` })));
  storageDelayMs = 0;
  state = await api.getTaboraState();
  assert.equal(state.boards.find((board) => board.id === concurrentBoard.id).links.length, 12);

  // Imports and new boards skip links already saved on any page, and drop boards left empty.
  const deduped = await api.addBoard("home", "Dedupe", [
    { url: "https://concurrent.test/0" },
    { url: "https://fresh.test/a" },
    { url: "https://FRESH.test/a" }
  ], null, { color: "rose", icon: "code", pinned: true });
  assert.deepEqual([...deduped.result.links.map((link) => link.url)], ["https://fresh.test/a"]);
  assert.equal(deduped.result.color, "rose");
  assert.equal(deduped.result.pinned, true);
  const boardCountBeforeImport = (await api.getTaboraState()).boards.length;
  const imported = await api.importLinkGroups("home", [
    { name: "All duplicates", links: [{ url: "https://fresh.test/a" }] },
    { name: "New links", links: [{ url: "https://fresh.test/b" }, { url: "https://fresh.test/c" }] }
  ]);
  assert.equal(imported.result.boardCount, 1);
  assert.equal(imported.result.linkCount, 2);
  assert.equal((await api.getTaboraState()).boards.length, boardCountBeforeImport + 1);
  assert.equal(await api.undoLastAction(), "Link import");
  assert.equal((await api.getTaboraState()).boards.length, boardCountBeforeImport);

  // Trash entries are addressed by id, legacy entries get a stable id, and expired ones are dropped.
  const freshLink = deduped.result.links[0];
  await api.deleteLink(deduped.result.id, freshLink.id);
  state = await api.getTaboraState();
  const trashId = state.trash[0].id;
  assert.match(trashId, /^trash-/);
  const restoredItem = await api.restoreTrashItem(trashId);
  assert.equal(restoredItem.result.value.id, freshLink.id);
  assert.equal((await api.restoreTrashItem(trashId)).result, null);
  const legacyTrash = api.normalizeState({ pages: [{ id: "home", name: "Home" }], boards: [], trash: [
    { type: "link", value: { id: "old-link" }, deletedAt: Date.now() },
    { type: "link", value: { id: "expired" }, deletedAt: Date.now() - api.TABORA_TRASH_RETENTION_MS - 1000 }
  ] });
  assert.equal(legacyTrash.trash.length, 1);
  assert.equal(legacyTrash.trash[0].id, api.normalizeState({ pages: [{ id: "home", name: "Home" }], boards: [], trash: [{ type: "link", value: { id: "old-link" }, deletedAt: legacyTrash.trash[0].deletedAt }] }).trash[0].id);

  // Favicons: only web URLs and small raster data URIs survive.
  assert.equal(api.safeFavIconUrl("https://example.com/icon.png"), "https://example.com/icon.png");
  assert.equal(api.safeFavIconUrl("data:image/png;base64,AAAA"), "data:image/png;base64,AAAA");
  assert.equal(api.safeFavIconUrl("javascript:alert(1)"), "");
  assert.equal(api.safeFavIconUrl("data:text/html;base64,AAAA"), "");
  assert.equal(api.safeFavIconUrl(`data:image/png;base64,${"A".repeat(5000)}`), "");

  // Shared packages are capped per board.
  const huge = api.createTaboraBoardPackage({ name: "Huge", links: [] });
  huge.board.links = Array.from({ length: 2001 }, (_, index) => ({ url: `https://huge.test/${index}` }));
  assert.throws(() => api.parseTaboraPackage(huge), /Too many shared links/);

  // Smart Organize: hostnames decide first, keywords only match whole words.
  const category = (url, title = "", note = "") => api.categorizeLink({ url, title, note });
  assert.equal(category("https://www.dropbox.com/home"), "Productivity");
  assert.equal(category("https://docs.google.com/document/d/1"), "Productivity");
  assert.equal(category("https://x.com/someone"), "Social");
  assert.equal(category("https://netflix.com/title/1"), "Videos");
  assert.equal(category("https://gist.github.com/a"), "Development");
  assert.equal(category("https://example.com/", "Barcode scanner tips"), "Other");
  assert.equal(category("https://example.com/", "How to restore a backup"), "Other");
  assert.equal(category("https://example.com/", "Python API documentation"), "Development");
  assert.equal(category("https://example.com/", "Weekly news roundup"), "Reading");
  assert.equal(category("not a url", "Store hours"), "Shopping");

  // Links record when they were saved; older links recover the time from their id.
  const datedBoard = (await api.addBoard("home", "Dated")).result;
  const before = Date.now();
  const { result: datedLink } = await api.addLink(datedBoard.id, { url: "https://dated.test/" });
  assert.ok(datedLink.createdAt >= before && datedLink.createdAt <= Date.now());
  const undated = api.normalizeState({
    pages: [{ id: "home", name: "Home" }],
    boards: [{ id: "b", pageId: "home", name: "Old", links: [
      { id: "link-1700000000000-abc", url: "https://old.test/" },
      { id: "link-3-1700000000000-abc", url: "https://v1.test/" },
      { id: "custom", url: "https://custom.test/" },
      { id: "link-1700000000000-abc", url: "https://bad.test/", createdAt: "yesterday" }
    ] }]
  });
  assert.deepEqual(undated.boards[0].links.map((link) => link.createdAt), [1700000000000, 1700000000000, undefined, 1700000000000]);
  assert.equal(api.timestampFromId("link-99999999999999-x"), 0);
  const now = Date.UTC(2026, 10, 25, 12);
  assert.equal(api.formatRelativeTime(now - 10_000, now), "just now");
  assert.equal(api.formatRelativeTime(now - 60_000, now), "1 minute ago");
  assert.equal(api.formatRelativeTime(now - 3 * 3_600_000, now), "3 hours ago");
  assert.equal(api.formatRelativeTime(now - 30 * 3_600_000, now), "yesterday");
  assert.equal(api.formatRelativeTime(now - 5 * 86_400_000, now), "5 days ago");
  assert.match(api.formatRelativeTime(now - 60 * 86_400_000, now), /^on /);
  assert.equal(api.formatRelativeTime(undefined, now), "");

  // Plain text is never turned into a link.
  const url = api.normalizeUrl;
  assert.equal(url("example.com/docs"), "https://example.com/docs");
  assert.equal(url("https://example.com"), "https://example.com/");
  assert.equal(url("localhost:3000/app"), "https://localhost:3000/app");
  assert.equal(url("http://intranet/wiki"), "http://intranet/wiki");
  assert.equal(url("192.168.1.10"), "https://192.168.1.10/");
  assert.equal(url("hello"), "");
  assert.equal(url("meeting notes for friday"), "");
  assert.equal(url("https://not a url"), "");
  assert.equal(url("javascript:alert(1)"), "");
  assert.equal(url("mailto:a@example.com"), "");

  // Only PDF files can be saved from this computer.
  assert.equal(url("C:\\docs\\book.pdf"), "file:///C:/docs/book.pdf");
  assert.equal(url("c:/docs/Book.PDF"), "file:///C:/docs/Book.PDF");
  assert.equal(url('"C:\\My Docs\\a b#1.pdf"'), "file:///C:/My%20Docs/a%20b%231.pdf");
  assert.equal(url("C:\\docs\\książka.pdf"), "file:///C:/docs/ksi%C4%85%C5%BCka.pdf");
  assert.equal(url("\\\\server\\share\\a.pdf"), "file://server/share/a.pdf");
  assert.equal(url("file:///C:/docs/a.pdf#page=4"), "file:///C:/docs/a.pdf");
  assert.equal(url("file:///c:/docs/a.pdf"), "file:///C:/docs/a.pdf");
  assert.equal(url("/home/me/a.pdf"), "file:///home/me/a.pdf");
  assert.equal(url("'/Users/me/My Docs/50% b#1.pdf'"), "file:///Users/me/My%20Docs/50%25%20b%231.pdf");
  assert.equal(url("/home/me/notes.txt"), "");
  assert.equal(url("/home/me/a\\b.pdf"), "");
  assert.equal(url("~/a.pdf"), "");
  assert.equal(url("//example.com/a.pdf"), "https://example.com/a.pdf");
  assert.equal(url("C:\\docs\\notes.txt"), "");
  assert.equal(url("C:\\docs\\"), "");
  assert.equal(url("C:\\docs\\.pdf"), "");
  assert.equal(url("C:\\docs\\a.pdf.exe"), "");
  assert.equal(url("file:///C:/docs/a.html"), "");
  assert.equal(url("file:///C:/docs%2Fa.pdf"), "");
  assert.equal(url("\\\\server\\a.pdf"), "");
  assert.equal(url("docs\\a.pdf"), "");
  assert.equal(url("https://example.com/a.pdf"), "https://example.com/a.pdf");
  assert.equal(api.getDomain("file:///C:/docs/a.pdf"), "Local PDF");
  assert.equal(api.defaultLinkTitle("file:///C:/docs/My%20Book.pdf"), "My Book");

  // A saved PDF keeps its page, opens at it, and a bad page is dropped.
  const pdfBoard = (await api.addBoard("home", "PDFs")).result;
  const pdfLink = (await api.addLink(pdfBoard.id, { url: "C:\\docs\\book.pdf", pdfPage: "42" })).result;
  assert.equal(pdfLink.title, "book");
  assert.deepEqual({ ...pdfLink.pdf }, { page: 42 });
  assert.equal(api.linkOpenUrl(pdfLink), "file:///C:/docs/book.pdf#page=42");
  assert.equal((await api.addLink(pdfBoard.id, { url: "C:\\docs\\notes.txt" })).result, null);
  await api.updateLink(pdfBoard.id, pdfLink.id, { title: "book", url: pdfLink.url, note: "", pdfPage: "1" });
  let pdfState = await api.getTaboraState();
  let savedPdf = pdfState.boards.find((board) => board.id === pdfBoard.id).links.find((link) => link.id === pdfLink.id);
  assert.equal(savedPdf.pdf, undefined);
  assert.equal(api.linkOpenUrl(savedPdf), "file:///C:/docs/book.pdf");
  await api.updateLink(pdfBoard.id, pdfLink.id, { title: "book", url: "https://example.com/page", note: "", pdfPage: "9" });
  pdfState = await api.getTaboraState();
  savedPdf = pdfState.boards.find((board) => board.id === pdfBoard.id).links.find((link) => link.id === pdfLink.id);
  assert.equal(savedPdf.pdf, undefined);

  // The reader saves where you stopped and how long the file is.
  assert.deepEqual({ ...api.cleanPdfInfo("42", "300") }, { pages: 300, page: 42 });
  assert.deepEqual({ ...api.cleanPdfInfo("1", "300") }, { pages: 300 });
  assert.deepEqual({ ...api.cleanPdfInfo("400", "300") }, { pages: 300 });
  assert.equal(api.cleanPdfInfo("abc", "x"), null);
  const readerLink = (await api.addLink(pdfBoard.id, { url: "C:\\docs\\reader.pdf" })).result;
  await api.setLinkPdfProgress(readerLink.id, 42, 300);
  let readerState = (await api.getTaboraState()).boards.find((board) => board.id === pdfBoard.id).links.find((link) => link.id === readerLink.id);
  assert.deepEqual({ ...readerState.pdf }, { pages: 300, page: 42 });
  assert.equal(api.pdfProgressPercent(readerState), 14);
  assert.equal(api.linkSubtitle(readerState), "Local PDF · Page 42 of 300");
  assert.equal(api.linkOpenUrl(readerState, true), `chrome-extension://test/reader.html?link=${readerLink.id}`);
  assert.equal(api.linkOpenUrl(readerState, false), "file:///C:/docs/reader.pdf#page=42");
  await api.setLinkPdfProgress(readerLink.id, 1, 300);
  readerState = (await api.getTaboraState()).boards.find((board) => board.id === pdfBoard.id).links.find((link) => link.id === readerLink.id);
  assert.deepEqual({ ...readerState.pdf }, { pages: 300 });
  assert.equal(api.linkSubtitle(readerState), "Local PDF · 300 pages");
  assert.equal(api.linkOpenUrl(readerState, false), "file:///C:/docs/reader.pdf");

  // Highlights and pen strokes: bad entries are dropped, good ones survive saving and a restore.
  assert.equal(api.cleanAnnotations(null), null);
  assert.equal(api.cleanAnnotations({ highlights: [{ page: 2, color: "purple", rects: [[0.1, 0.1, 0.2, 0.02]] }] }), null);
  assert.equal(api.cleanAnnotations({ strokes: [{ page: 2, color: "red", size: 0.004, points: [0.1] }] }), null);
  const notes = api.cleanAnnotations({
    highlights: [{ id: "h1", page: 2, color: "yellow", text: "  some   words ", rects: [[0.1, 0.1, 0.2, 0.02], [0.1, 0.12, -1, 0.02], "x"] }, { page: 0, color: "yellow", rects: [[0, 0, 1, 1]] }],
    strokes: [{ id: "s1", page: 3, color: "red", size: 0.004, points: [0.1, 0.2, 0.3, 0.4] }]
  });
  assert.deepEqual(JSON.parse(JSON.stringify(notes)), {
    highlights: [{ id: "h1", page: 2, color: "yellow", rects: [[0.1, 0.1, 0.2, 0.02]], text: "some words" }],
    strokes: [{ id: "s1", page: 3, color: "red", size: 0.004, points: [0.1, 0.2, 0.3, 0.4] }]
  });
  const withPin = api.cleanAnnotations({ pins: [{ id: "p1", page: 5, x: 0.4, y: 0.6, text: "  remember this \n line two " }, { page: 5, x: 0.4, y: 0.6, text: "   " }, { page: 0, x: 0.1, y: 0.1, text: "bad page" }] });
  assert.deepEqual(JSON.parse(JSON.stringify(withPin)), { pins: [{ id: "p1", page: 5, x: 0.4, y: 0.6, text: "remember this \n line two" }] });
  await api.updateLinkAnnotations(readerLink.id, api.annotationChanges(null, notes));
  readerState = (await api.getTaboraState()).boards.find((board) => board.id === pdfBoard.id).links.find((link) => link.id === readerLink.id);
  assert.equal(readerState.annotations.highlights.length, 1);
  assert.equal(readerState.annotations.strokes[0].page, 3);
  // Two tabs start from the same notes; each one's additions and removals are kept.
  const pin = (id) => ({ id, page: 1, x: 0.1, y: 0.1, text: id });
  await api.updateLinkAnnotations(readerLink.id, api.annotationChanges(notes, { ...notes, pins: [pin("tab1")] }));
  await api.updateLinkAnnotations(readerLink.id, api.annotationChanges(notes, { highlights: notes.highlights, pins: [pin("tab2")] }));
  readerState = (await api.getTaboraState()).boards.find((board) => board.id === pdfBoard.id).links.find((link) => link.id === readerLink.id);
  assert.deepEqual([...readerState.annotations.pins.map((item) => item.id)], ["tab1", "tab2"]);
  assert.equal(readerState.annotations.strokes, undefined);
  assert.equal(readerState.annotations.highlights.length, 1);
  assert.equal(api.annotationChanges(notes, structuredClone(notes)), null);
  await api.updateLinkAnnotations(readerLink.id, api.annotationChanges(readerState.annotations, null));
  readerState = (await api.getTaboraState()).boards.find((board) => board.id === pdfBoard.id).links.find((link) => link.id === readerLink.id);
  assert.equal(readerState.annotations, undefined);

  // A zoom you set by hand is kept with the page; zero means "fit width" and is not stored.
  assert.deepEqual({ ...api.cleanPdfInfo("5", "10", "150") }, { pages: 10, page: 5, zoom: 150 });
  assert.deepEqual({ ...api.cleanPdfInfo("5", "10", "9999") }, { pages: 10, page: 5 });
  assert.deepEqual({ ...api.cleanPdfInfo("5", "10", "0") }, { pages: 10, page: 5 });
  await api.setLinkPdfProgress(readerLink.id, 7, 300, 175);
  readerState = (await api.getTaboraState()).boards.find((board) => board.id === pdfBoard.id).links.find((link) => link.id === readerLink.id);
  assert.deepEqual({ ...readerState.pdf }, { pages: 300, page: 7, zoom: 175 });
  await api.updateLink(pdfBoard.id, readerLink.id, { title: "Renamed" });
  readerState = (await api.getTaboraState()).boards.find((board) => board.id === pdfBoard.id).links.find((link) => link.id === readerLink.id);
  assert.equal(readerState.pdf.zoom, 175);
  // An online PDF opens in the browser's viewer even with the reader on.
  assert.equal(api.linkOpenUrl({ id: "x", url: "https://example.com/a.pdf", pdf: { page: 5 } }, false), "https://example.com/a.pdf#page=5");
  assert.equal(api.linkOpenUrl({ id: "x", url: "https://example.com/a.pdf", pdf: { page: 5 } }, true), "chrome-extension://test/reader.html?link=x");
  assert.equal(api.linkOpenUrl({ id: "x", url: "https://example.com/page.html" }, true), "https://example.com/page.html");
  // Pages about a PDF are web pages, unless the reader was already used for that link.
  for (const pageUrl of ["https://github.com/a/b/blob/main/c.pdf", "https://gitlab.com/a/b/-/blob/main/c.pdf", "https://bitbucket.org/a/b/src/main/c.pdf", "https://en.wikipedia.org/wiki/File:C.pdf"]) {
    assert.equal(api.linkOpenUrl({ id: "x", url: pageUrl, pdf: { page: 5 } }, true), pageUrl);
    assert.equal(api.linkOpenUrl({ id: "x", url: pageUrl, pdf: { pages: 9 } }, true), "chrome-extension://test/reader.html?link=x");
  }
  assert.equal(api.linkOpenUrl({ id: "x", url: "https://github.com/a/b/raw/main/c.pdf" }, true), "chrome-extension://test/reader.html?link=x");

  // Local paths never go into a shared package.
  await api.addLink(pdfBoard.id, { url: "C:\\docs\\private.pdf" });
  await api.addLink(pdfBoard.id, { url: "https://example.com/public" });
  const sharedBoard = (await api.getTaboraState()).boards.find((board) => board.id === pdfBoard.id);
  assert.ok(!JSON.stringify(api.createTaboraBoardPackage(sharedBoard)).includes("file:"));

  // Titles keep 240 characters; a new address clears the old health check.
  const longTitle = (await api.addLink(pdfBoard.id, { url: "https://long-title.com", title: "x".repeat(300) })).result;
  assert.equal(longTitle.title.length, 240);
  const longTitleNow = async () => (await api.getTaboraState()).boards.flatMap((board) => board.links).find((link) => link.id === longTitle.id);
  storage.taboraV2.boards.flatMap((board) => board.links).find((link) => link.id === longTitle.id).health = { status: "redirected", checkedAt: Date.now() };
  await api.updateLink(pdfBoard.id, longTitle.id, { title: "Same address", url: "https://long-title.com" });
  assert.equal((await longTitleNow()).health.status, "redirected");
  await api.updateLink(pdfBoard.id, longTitle.id, { title: "New address", url: "https://long-title.org" });
  assert.equal((await longTitleNow()).health, null);

  // Closing saved tabs never empties the window.
  const tabCalls = [];
  chrome.tabs = {
    query: async () => [{ id: 1, windowId: 7, url: "https://tab-one.com", title: "One" }, { id: 2, windowId: 7, url: "https://tab-two.com", title: "Two" }],
    create: async (options) => { tabCalls.push(["create", options.windowId, options.active]); },
    remove: async (ids) => { tabCalls.push(["remove", ...ids]); }
  };
  await api.setSetting("closeTabsAfterSaveAll", true);
  await api.saveCurrentWindowAsBoard("home", "Window");
  assert.deepEqual(tabCalls, [["create", 7, false], ["remove", 1, 2]]);
  tabCalls.length = 0;
  chrome.tabs.query = async () => [{ id: 3, windowId: 7, url: "https://tab-three.com", title: "Three" }, { id: 4, windowId: 7, url: "chrome://settings" }];
  await api.saveCurrentWindowAsBoard("home", "Window");
  assert.deepEqual(tabCalls, [["remove", 3]]);
  await api.setSetting("closeTabsAfterSaveAll", false);

  // Undo takes back one action and keeps everything saved after it.
  const plain = (value) => JSON.parse(JSON.stringify(value));
  const boardNow = async (id) => (await api.getTaboraState()).boards.find((board) => board.id === id);
  const keep = (await api.addBoard("home", "Undo keep")).result;
  const gone = (await api.addBoard("home", "Undo gone", [{ url: "https://undo-gone.com" }])).result;
  const beforeDelete = plain(await api.getTaboraState());
  await api.deleteBoard(gone.id);
  assert.equal(await api.undoLastAction(), "Board deletion");
  assert.deepEqual(plain((await api.getTaboraState()).trash), beforeDelete.trash);
  assert.deepEqual(plain(await boardNow(gone.id)), beforeDelete.boards.find((board) => board.id === gone.id));
  await api.deleteBoard(gone.id);
  const later = (await api.addLink(keep.id, { url: "https://undo-later.com" })).result;
  await api.setSetting("compactMode", false);
  await api.undoLastAction();
  assert.equal((await boardNow(gone.id)).links.length, 1);
  assert.equal((await boardNow(keep.id)).links[0].id, later.id);
  assert.equal((await api.getTaboraState()).settings.compactMode, false);

  // A moved link goes back, with an edit made after the move.
  await api.moveLink(later.id, keep.id, gone.id);
  await api.updateLink(gone.id, later.id, { title: "Edited later" });
  await api.undoLastAction();
  assert.equal((await boardNow(keep.id)).links[0].title, "Edited later");
  assert.equal((await boardNow(gone.id)).links.length, 1);

  // An imported board that got a new link stays, without the imported links.
  await api.importLinkGroups("home", [{ name: "Undo import", links: [{ url: "https://undo-import.com" }] }]);
  const undoImportBoard = (await api.getTaboraState()).boards.find((board) => board.name === "Undo import");
  await api.addLink(undoImportBoard.id, { url: "https://undo-added.com" });
  await api.undoLastAction();
  assert.deepEqual(plain((await boardNow(undoImportBoard.id)).links.map((link) => link.url)), ["https://undo-added.com/"]);

  // A deleted bookmark whose board is gone too stays in Trash instead of vanishing.
  await api.deleteLink(keep.id, later.id);
  storage.taboraV2.boards = storage.taboraV2.boards.filter((board) => board.id !== keep.id);
  await api.undoLastAction();
  assert.ok((await api.getTaboraState()).trash.some((item) => item.value.id === later.id));

  // A deleted page comes back with its boards.
  const undoPage = (await api.addPage("Undo page")).result;
  const undoPageBoard = (await api.addBoard(undoPage.id, "On page", [{ url: "https://undo-page.com" }])).result;
  await api.deletePage(undoPage.id);
  await api.undoLastAction();
  assert.equal((await boardNow(undoPageBoard.id)).pageId, undoPage.id);
  assert.equal((await boardNow(undoPageBoard.id)).links.length, 1);
  assert.ok(!(await api.getTaboraState()).trash.some((item) => item.value.id === undoPageBoard.id));

  // Snapshots written by older versions hold a whole state and are ignored.
  storage.taboraUndo = { label: "Old", state: api.createDefaultState() };
  assert.equal(await api.undoLastAction(), null);

  // Restore points: one a day, only when something changed, and the last 10 are kept.
  await api.saveTaboraState(api.createDefaultState());
  assert.equal(await api.ensureDailyRestorePoint(new Date(2026, 0, 1)), null);
  const rpBoard = (await api.addBoard("home", "First", [{ url: "https://rp-one.com" }])).result;
  assert.equal((await Promise.all([api.ensureDailyRestorePoint(new Date(2026, 0, 1)), api.ensureDailyRestorePoint(new Date(2026, 0, 1))])).filter(Boolean).length, 1);
  assert.equal(await api.ensureDailyRestorePoint(new Date(2026, 0, 2)), null);
  assert.equal(await api.createRestorePoint(), null);
  const firstPoint = (await api.listRestorePoints())[0];
  assert.deepEqual([firstPoint.reason, firstPoint.pages, firstPoint.boards, firstPoint.links], ["daily", 1, 1, 1]);

  // Going back keeps preferences, saves the current state first and can be undone.
  await api.addLink(rpBoard.id, { url: "https://rp-two.com" });
  await api.setSetting("theme", "light");
  assert.equal((await api.restoreFromPoint(firstPoint.id)).links, 1);
  assert.equal((await api.getTaboraState()).settings.theme, "light");
  assert.equal((await api.listRestorePoints())[0].reason, "restore");
  assert.equal((await api.listRestorePoints())[0].links, 2);
  assert.equal(await api.undoLastAction(), "Restore");
  assert.equal((await boardNow(rpBoard.id)).links.length, 2);
  assert.equal(await api.restoreFromPoint("missing"), null);

  // Locking a page takes it out of older points, wherever its boards and links were then.
  const secretPage = (await api.addPage("Secret page")).result;
  const secretBoard = (await api.addBoard("home", "Secret board", [{ url: "https://secret-link.com" }])).result;
  await api.recordLinkOpened(secretBoard.id, secretBoard.links[0].id);
  await api.createRestorePoint();
  await api.updateTaboraState((state) => { state.boards.find((board) => board.id === secretBoard.id).pageId = secretPage.id; });
  await api.createRestorePoint();
  const lockSecret = (vaultId) => api.updateTaboraState(async (state) => {
    const boards = state.boards.filter((board) => board.pageId === secretPage.id);
    await api.removeLockedPageFromRestorePoints(secretPage.id, boards);
    state.pages = state.pages.filter((page) => page.id !== secretPage.id);
    state.boards = state.boards.filter((board) => board.pageId !== secretPage.id);
    state.recentlyOpened = [];
    state.vaults = [{ id: vaultId, pageId: secretPage.id, data: "encrypted" }];
    return { page: structuredClone(secretPage), boards };
  });
  const { result: unlocked } = await lockSecret("vault-1");
  const pointText = () => JSON.stringify(Object.entries(storage).filter(([key]) => key.startsWith("taboraRestore")));
  assert.doesNotMatch(pointText(), /secret/i);

  // A restore never loses a vault, and never keeps two vaults of one page.
  await api.createRestorePoint();
  const lockedPoint = (await api.listRestorePoints())[0];
  const olderPoint = (await api.listRestorePoints())[1];
  await api.restoreFromPoint(olderPoint.id);
  assert.deepEqual(plain((await api.getTaboraState()).vaults.map((vault) => vault.id)), ["vault-1"]);
  const unlock = () => api.updateTaboraState((state) => { state.vaults = []; state.pages.push(structuredClone(unlocked.page)); state.boards.push(...structuredClone(unlocked.boards)); });
  await unlock();
  // Unlocked again: going back to a point it was taken out of keeps the page.
  await api.restoreFromPoint(olderPoint.id);
  assert.ok((await api.getTaboraState()).pages.some((page) => page.id === secretPage.id));
  assert.equal((await boardNow(secretBoard.id)).links.length, 1);
  await lockSecret("vault-2");
  await api.restoreFromPoint(lockedPoint.id);
  assert.deepEqual(plain((await api.getTaboraState()).vaults.map((vault) => vault.id)), ["vault-2"]);

  for (let count = 0; count < 12; count += 1) {
    await api.addLink(rpBoard.id, { url: `https://rp-many.com/${count}` });
    await api.createRestorePoint();
  }
  assert.equal((await api.listRestorePoints()).length, 10);
  assert.equal(Object.keys(storage).filter((key) => key.startsWith("taboraRestorePoint:")).length, 10);

  // Turned PDF pages.
  assert.equal(api.cleanPdfTurn({ all: 4, pages: { 0: 1, "-1": 1, x: 1, 3: 9, 5: "1" } }), null);
  assert.deepEqual(plain(api.cleanPdfTurn({ all: 1, pages: { 2: 1, 3: 0, 4: 2 } })), { all: 1, pages: { 3: 0, 4: 2 } });
  assert.deepEqual(plain(api.pdfTurnList({ all: 1, pages: { 2: 0, 99: 3 } }, 3)), [1, 0, 1]);
  assert.deepEqual(plain(api.pdfTurnFromList([0, 0, 3, 0])), { pages: { 3: 3 } });
  assert.deepEqual(plain(api.pdfTurnFromList(Array(600).fill(1))), { all: 1 });
  assert.equal(api.pdfTurnFromList([0, 0]), null);
  for (const list of [[1, 2, 3, 0], [2, 2, 0], [1]]) assert.deepEqual(plain(api.pdfTurnList(api.pdfTurnFromList(list), list.length)), list);
  const turnBoard = (await api.addBoard("home", "Turned")).result;
  const turnLink = (await api.addLink(turnBoard.id, { url: "https://turn.example/scan.pdf" })).result;
  const turnNow = async () => plain((await boardNow(turnBoard.id)).links[0].pdf.turn ?? null);
  await api.setLinkPdfProgress(turnLink.id, 2, 9, 0, { pages: { 2: 1 } });
  await api.setLinkPdfProgress(turnLink.id, 5, 9, 150);
  assert.deepEqual(await turnNow(), { pages: { 2: 1 } }, "saving only the page keeps the turned pages");
  await api.updateLink(turnBoard.id, turnLink.id, { url: turnLink.url, title: "Scan", pdfPage: 3 });
  assert.deepEqual(await turnNow(), { pages: { 2: 1 } }, "editing the link keeps the turned pages");
  await api.setLinkPdfProgress(turnLink.id, 5, 9, 150, null);
  assert.equal(await turnNow(), null);

  // Tags are cleaned the same way everywhere.
  assert.deepEqual(plain(api.cleanTags(["#Design", " design ", "Read   Later", "", 5, "a,b"])), ["design", "read later", "a b"]);
  assert.equal(api.cleanTags(Array.from({ length: 50 }, (_, index) => `t${index}`)).length, 20);
  const DAY = 86_400_000;
  const tagBoard = (await api.addBoard("home", "Tagged")).result;
  const tagged = (await api.addLink(tagBoard.id, { url: "https://tags.example/a", tags: ["#Design", "free"] })).result;
  const bookLink = (await api.addLink(tagBoard.id, { url: "https://tags.example/book.pdf", tags: ["design"] })).result;
  assert.deepEqual(plain(tagged.tags), ["design", "free"]);
  await api.updateLink(tagBoard.id, tagged.id, { url: tagged.url, title: "A" });
  assert.deepEqual(plain((await boardNow(tagBoard.id)).links[0].tags), ["design", "free"], "an edit without tags keeps them");
  assert.ok(api.boardMatches(await boardNow(tagBoard.id), "#free"));
  assert.equal(api.allTags(await api.getTaboraState()).find((item) => item.tag === "design").count, 2);

  // Boards that fill themselves.
  assert.equal(api.cleanSmart({ rules: [{ field: "kind", value: "nope" }, { field: "constructor", value: "x" }, { field: "tag", value: "#" }, null] }), null);
  assert.equal(api.cleanSmart({ rules: "x" }), null);
  const smartBoard = async (name, rules) => (await api.addBoard("home", name, [], null, { smart: { rules } })).result;
  const idsOn = async (board, now) => { const state = await api.getTaboraState(); return plain(api.boardLinkEntries(state, state.boards.find((item) => item.id === board.id), now).map((entry) => entry.link.id)); };
  const byTag = await smartBoard("By tag", [{ field: "tag", value: "design" }]);
  assert.deepEqual(await idsOn(byTag), [tagged.id, bookLink.id]);
  const unread = await smartBoard("Unread", [{ field: "reading", value: "unfinished" }, { field: "tag", value: "design" }]);
  assert.deepEqual(await idsOn(unread), [bookLink.id]);
  await api.setLinkPdfProgress(bookLink.id, 9, 10);
  assert.deepEqual(await idsOn(unread), [bookLink.id]);
  await api.setLinkPdfProgress(bookLink.id, 10, 10);
  assert.deepEqual(await idsOn(unread), [], "a PDF read to its last page is finished");
  await api.setLinkPdfProgress(bookLink.id, 1, 1);
  assert.deepEqual(await idsOn(unread), [], "a one-page PDF is finished once opened");

  const forgotten = await smartBoard("Forgotten", [{ field: "opened", value: "90" }, { field: "tag", value: "design" }]);
  assert.deepEqual(await idsOn(forgotten), []);
  assert.deepEqual(await idsOn(forgotten, Date.now() + 91 * DAY), [tagged.id, bookLink.id]);
  await api.updateTaboraState((state) => {
    for (const link of state.boards.find((board) => board.id === tagBoard.id).links) link.createdAt = Date.now() - 200 * DAY;
    state.boards.find((board) => board.id === tagBoard.id).links[1].lastOpenedAt = Date.now() - 100 * DAY;
  });
  assert.deepEqual(await idsOn(forgotten), [tagged.id, bookLink.id], "the longest forgotten comes first");
  await api.recordLinkOpened(tagBoard.id, tagged.id);
  assert.deepEqual(await idsOn(forgotten), [bookLink.id]);
  await api.recordLinksOpened([bookLink.id]);
  assert.deepEqual(await idsOn(forgotten), []);
  // Visits known only from the Recently opened list of an older version count too.
  const older = api.createDefaultState();
  older.boards = [{ id: "b", pageId: "home", name: "B", links: [{ id: "l", url: "https://old.example" }] }];
  older.recentlyOpened = [{ linkId: "l", boardId: "b", openedAt: Date.now() - DAY }];
  assert.equal(api.normalizeState(older).boards[0].links[0].lastOpenedAt, older.recentlyOpened[0].openedAt);

  // Nothing is ever saved into a self-filling board, and no link is lost if one holds some anyway.
  assert.equal((await api.addLink(byTag.id, { url: "https://tags.example/no" })).result, null);
  await api.moveLink(tagged.id, tagBoard.id, byTag.id);
  assert.equal((await boardNow(tagBoard.id)).links.length, 2);
  const mixed = api.createDefaultState();
  mixed.boards = [{ id: "m", pageId: "home", name: "M", smart: { rules: [{ field: "kind", value: "pdf" }] }, links: [{ id: "x", url: "https://keep.example" }] }];
  assert.equal(api.normalizeState(mixed).boards[0].smart, undefined);
  assert.equal(mixed.boards[0].links.length, 1);
  await api.customizeBoard(tagBoard.id, { smart: { rules: [{ field: "kind", value: "pdf" }] } });
  assert.equal((await boardNow(tagBoard.id)).smart, undefined);

  // Changing rules, deleting and undoing.
  await api.customizeBoard(byTag.id, { smart: { rules: [{ field: "tag", value: "free" }] } });
  assert.deepEqual(await idsOn(byTag), [tagged.id]);
  await api.undoLastAction();
  assert.deepEqual(await idsOn(byTag), [tagged.id, bookLink.id]);
  await api.deleteBoard(byTag.id);
  assert.equal((await boardNow(tagBoard.id)).links.length, 2);
  await api.restoreTrashItem((await api.getTaboraState()).trash[0].id);
  assert.deepEqual(await idsOn(byTag), [tagged.id, bookLink.id]);

  // Shared files and backups keep tags and rules.
  const sharedState = await api.getTaboraState();
  const sharedPage = api.parseTaboraPackage(plain(api.createTaboraPagePackage(sharedState.pages[0], sharedState.boards.filter((board) => [tagBoard.id, byTag.id].includes(board.id)))));
  assert.deepEqual(plain(sharedPage.boards.find((board) => board.name === "Tagged").links[0].tags), ["design", "free"]);
  assert.deepEqual(plain(sharedPage.boards.find((board) => board.name === "By tag").smart), { rules: [{ field: "tag", value: "design" }] });
  const importedSmartPage = (await api.importTaboraPackage(plain(api.createTaboraPagePackage(sharedState.pages[0], [await boardNow(byTag.id)])), "home")).result.page;
  assert.ok((await api.getTaboraState()).boards.find((board) => board.pageId === importedSmartPage.id).smart);
  const backup = api.parseTaboraBackup(plain(await api.getTaboraState()));
  assert.ok(backup.boards.find((board) => board.id === byTag.id).smart);
  assert.deepEqual(plain(backup.boards.find((board) => board.id === tagBoard.id).links[0].tags), ["design", "free"]);

  console.log("shared state tests passed");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
