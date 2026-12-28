/* global TABORA_HIGHLIGHT_COLORS, TABORA_PEN_COLORS, TABORA_MAX_STROKES, TABORA_MAX_PINS, annotationChanges, updateLinkAnnotations, makeId, taboraApi, getTaboraState, setLinkPdfProgress, linkOpenUrl, isLocalPdfUrl, isPdfUrl, canOpenLocalFiles, cleanPdfPage, cleanPdfPageCount, cleanPdfZoom, pdfTurnList, pdfTurnFromList, sameValue */
"use strict";

// Tabora's own PDF reader. It draws the pages itself (pdf.js), so it knows which page you are on
// and can save it as you read. Only the page number and page count are stored, never the file.

const PDFJS_BASE = taboraApi.runtime.getURL("vendor/pdfjs/");
const PDF_OPTIONS = { wasmUrl: `${PDFJS_BASE}wasm/`, standardFontDataUrl: `${PDFJS_BASE}standard_fonts/`, isEvalSupported: false };
const FILE_ORIGIN = "file:///*";
const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4, 5];
const RENDER_MARGIN = 1600;
const MAX_FIT_WIDTH = 1000;
const MAX_CANVAS_PIXELS = 32_000_000;
const MIN_RENDER_DENSITY = 2;
const MAX_RENDER_DENSITY = 5;
const THUMB_WIDTH = 120;
const NEAR_PAGES = 4;
const PEN_SIZES = { thin: 0.0018, medium: 0.004, thick: 0.009 };
const NOTES_SAVE_DELAY_MS = 600;
const SVG_NS = "http://www.w3.org/2000/svg";
const SIDEBAR_KEY = "taboraReaderSidebar";
const SAVE_DELAY_MS = 500;
const TURN_BAR_MS = 6000;
const PAGE_TOP_OFFSET = 12;
const PAGE_LINE_OFFSET = 40;

const byId = (id) => document.getElementById(id);
const nodes = {
  title: byId("readerTitle"),
  controls: byId("readerControls"),
  prev: byId("prevPage"),
  next: byId("nextPage"),
  pageInput: byId("pageInput"),
  pageTotal: byId("pageTotal"),
  zoomOut: byId("zoomOut"),
  zoomIn: byId("zoomIn"),
  zoomLabel: byId("zoomLabel"),
  fitWidth: byId("fitWidth"),
  openInBrowser: byId("openInBrowser"),
  fitPage: byId("fitPage"),
  turnPage: byId("turnPage"),
  turnBar: byId("turnBar"),
  turnLabel: byId("turnLabel"),
  turnAll: byId("turnAll"),
  turnUndo: byId("turnUndo"),
  penToggle: byId("penToggle"),
  noteToggle: byId("noteToggle"),
  tabNotes: byId("tabNotes"),
  notesList: byId("notesList"),
  pinEditor: byId("pinEditor"),
  pinText: byId("pinText"),
  pinDelete: byId("pinDelete"),
  pinDone: byId("pinDone"),
  drawBar: byId("drawBar"),
  penEraser: byId("penEraser"),
  penUndo: byId("penUndo"),
  penDone: byId("penDone"),
  markBar: byId("markBar"),
  markRemove: byId("markRemove"),
  opening: byId("readerOpening"),
  sidebarToggle: byId("sidebarToggle"),
  sidebar: byId("readerSidebar"),
  tabThumbs: byId("tabThumbs"),
  tabOutline: byId("tabOutline"),
  thumbList: byId("thumbList"),
  outlineList: byId("outlineList"),
  searchToggle: byId("searchToggle"),
  searchBar: byId("searchBar"),
  searchInput: byId("searchInput"),
  searchCount: byId("searchCount"),
  searchPrev: byId("searchPrev"),
  searchNext: byId("searchNext"),
  searchClose: byId("searchClose"),
  scroll: byId("readerScroll"),
  pages: byId("readerPages"),
  prompt: byId("readerPrompt"),
  promptTitle: byId("promptTitle"),
  promptText: byId("promptText"),
  passwordForm: byId("passwordForm"),
  passwordInput: byId("passwordInput"),
  promptActions: byId("promptActions"),
  fileInput: byId("fileInput")
};

let pdfjs = null;
let pdfDoc = null;
// Kept only while this tab is open, to check a copy of a protected PDF.
let pdfPassword = "";
let link = null;
let settings = null;
let pageCount = 0;
let currentPage = 1;
// The page sizes as they are in the file, and how many quarter turns to the right you gave each page.
let sizes = [];
let turns = [];
let savedTurn = null;
let boxes = [];
let tops = [];
let fitMode = true;
let opening = false;
let fitKind = "width";
let thumbButtons = [];
let thumbObserver = null;
const thumbsDrawn = new Set();
let savedZoom = 0;
let scale = 1;
// While set, every layout scrolls back to this page. A tab opened in the background has no size yet,
// so the first layout can be wrong; it stays set until you scroll, press a key or click.
let restoreTarget = 0;
let settleTimer = 0;
let savedPage = 0;
let savedPages = 0;
let saveTimer = 0;
let scrollFrame = 0;
let resizeTimer = 0;

// Search: the text of each page is read once, matches are kept in page order.
const pageTexts = new Map();
const textLayers = new Map();
const matchesByPage = new Map();
let matches = [];
let matchIndex = -1;
let searchToken = 0;
let searchTimer = 0;
let revealPending = false;
const rendered = new Map();

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const fileSizeOf = (index) => sizes[index] || sizes[0];
// The size on screen, before zoom: a page on its side swaps width and height.
const sizeOf = (index) => {
  const size = fileSizeOf(index);
  return turns[index] % 2 ? { w: size.h, h: size.w } : size;
};
const turnedViewport = (page, index, zoom) => page.getViewport({ scale: zoom, rotation: (page.rotate + 90 * (turns[index] || 0)) % 360 });

// Notes are stored for the page as it is in the file, in fractions of that width, so turning a page never changes them.
// These two translate a point to and from the page on screen, in fractions of the width on screen.
function toScreen(index, x, y) {
  const turn = turns[index] || 0;
  const { w, h } = fileSizeOf(index);
  const tall = h / w;
  const [u, v] = [[x, y], [tall - y, x], [1 - x, tall - y], [y, 1 - x]][turn];
  const width = turn % 2 ? tall : 1;
  return [u / width, v / width];
}

function toFile(index, u, v) {
  const turn = turns[index] || 0;
  const { w, h } = fileSizeOf(index);
  const tall = h / w;
  const width = turn % 2 ? tall : 1;
  const [x, y] = [u * width, v * width];
  return [[x, y], [y, tall - x], [1 - x, tall - y], [1 - y, x]][turn];
}

const roundUnit = (value) => Math.round(value * 10000) / 10000;

function hidePrompt() {
  nodes.prompt.hidden = true;
  nodes.passwordForm.hidden = true;
  nodes.pages.hidden = false;
}

function showPrompt({ title, text, actions = [] }) {
  nodes.pages.hidden = true;
  nodes.controls.hidden = true;
  nodes.prompt.hidden = false;
  nodes.passwordForm.hidden = true;
  nodes.promptTitle.textContent = title;
  nodes.promptText.textContent = text;
  nodes.promptActions.replaceChildren(...actions.map((action) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = action.primary ? "reader-button reader-primary" : "reader-button reader-text-button";
    button.textContent = action.label;
    button.addEventListener("click", () => Promise.resolve(action.run()).catch((error) => console.error(error)));
    return button;
  }));
  nodes.promptActions.querySelector("button")?.focus();
}

const chooseFileAction = { label: "Choose the file…", run: () => nodes.fileInput.click() };
const browserViewerAction = { label: "Open in browser viewer", run: () => openInBrowserViewer() };

async function openInBrowserViewer() {
  if (!link) return;
  await taboraApi.tabs.create({ url: linkOpenUrl({ ...link, pdf: { ...link.pdf, page: currentPage } }), active: true });
}

function localPath() {
  try {
    return decodeURIComponent(new URL(link.url).pathname).replace(/^\/(?=[a-z]:)/i, "");
  } catch {
    return link.url;
  }
}

function fileSchemeAccessAllowed() {
  return new Promise((resolve) => {
    const api = taboraApi.extension;
    if (!api?.isAllowedFileSchemeAccess) { resolve(true); return; }
    try {
      const result = api.isAllowedFileSchemeAccess(resolve);
      if (result?.then) result.then(resolve, () => resolve(true));
    } catch {
      resolve(true);
    }
  });
}

async function readLocalFile(url) {
  const response = await fetch(url, isLocalPdfUrl(url) ? undefined : { credentials: "include" });
  if (!response.ok) throw new Error(`error ${response.status}`);
  const data = new Uint8Array(await response.arrayBuffer());
  // An address ending in ".pdf" can still be a web page: a file page, or a sign-in page in front of the file.
  const isHtml = /^(?:text\/html|application\/xhtml\+xml)\b/i.test(response.headers.get("content-type") || "");
  if (!isLocalPdfUrl(url) && isHtml && !new TextDecoder("latin1").decode(data.subarray(0, 1024)).includes("%PDF-")) throw new WebPageError();
  return data;
}

class WebPageError extends Error {}

function showWebPage() {
  // Nothing read or marked here yet: go straight to the page.
  if (!link.pdf?.pages && !link.annotations) { location.replace(link.url); return; }
  showPrompt({
    title: "This address shows a web page, not a PDF",
    text: `You may need to sign in to ${sourceHost()} first, or the file may have moved. Your place and notes are still saved.`,
    actions: [{ label: "Open the page", primary: true, run: () => taboraApi.tabs.create({ url: link.url, active: true }) }, { label: "Try again", run: () => loadFromLink() }, chooseFileAction]
  });
}

// The one permission this PDF needs: file access for local files, or the one website for online PDFs.
function sourceOrigin() {
  if (isLocalPdfUrl(link.url)) return FILE_ORIGIN;
  try {
    // Without the port: Firefox never matches a pattern that has one.
    const { protocol, hostname } = new URL(link.url);
    return `${protocol}//${hostname}/*`;
  } catch {
    return "";
  }
}

function sourceHost() {
  try {
    return new URL(link.url).hostname;
  } catch {
    return link.url;
  }
}

async function requestSourcePermission() {
  let granted = false;
  let reason = "";
  try {
    granted = await taboraApi.permissions.request({ origins: [sourceOrigin()] });
  } catch (error) {
    reason = error?.message || String(error);
  }
  if (granted) {
    await loadFromLink();
    return;
  }
  nodes.promptText.textContent = reason
    ? `The browser refused the request (${reason}). Use "Choose the file…" or open it in the browser viewer.`
    : "The permission was not granted. Use \"Choose the file…\" to pick this file, or open it in the browser viewer.";
}

async function showAccessPrompt(failure) {
  const online = !isLocalPdfUrl(link.url);
  if (!online && !canOpenLocalFiles()) {
    showPrompt({
      title: "Pick the file to read it",
      text: `Firefox does not let extensions open files by themselves, so pick this one each time: ${localPath()}. Your page, highlights and notes are saved and come back.`,
      actions: [{ ...chooseFileAction, primary: true }]
    });
    return;
  }
  const hasPermission = await taboraApi.permissions.contains({ origins: [sourceOrigin()] }).catch(() => false);
  const fileAccess = online || await fileSchemeAccessAllowed();
  if (!hasPermission) {
    showPrompt({
      title: online ? "Allow Tabora to open this PDF" : "Allow Tabora to read this file",
      text: online
        ? `Tabora needs your permission to download PDFs from ${sourceHost()} so it can show them in its reader. The file is not stored; only the page you reach is saved.`
        : "Tabora needs your permission to read PDF files on this computer. The file stays on your computer; only the page you reach is saved.",
      actions: [{ label: "Allow", primary: true, run: requestSourcePermission }, chooseFileAction, browserViewerAction]
    });
  } else if (!fileAccess) {
    showPrompt({
      title: "Turn on file access for Tabora",
      text: "In your browser's extension settings, turn on \"Allow access to file URLs\" for Tabora, then reload this tab.",
      actions: [
        { label: "Open extension settings", primary: true, run: () => taboraApi.tabs.create({ url: `chrome://extensions/?id=${taboraApi.runtime.id}` }) },
        { label: "Reload", run: () => location.reload() },
        chooseFileAction,
        browserViewerAction
      ]
    });
  } else if (online) {
    showPrompt({
      title: "Could not download the PDF",
      text: `${link.url} could not be downloaded${failure ? ` (${failure})` : ""}. The site may be offline, the link may have changed, or it may need a sign-in.`,
      actions: [{ label: "Try again", primary: true, run: () => loadFromLink() }, chooseFileAction, browserViewerAction]
    });
  } else {
    showPrompt({
      title: "Could not read the file",
      text: `${localPath()} could not be read. It may have been moved, renamed or deleted. You can pick the file again.`,
      actions: [{ ...chooseFileAction, primary: true }, browserViewerAction]
    });
  }
}

function askPassword(update, reason) {
  nodes.pages.hidden = true;
  nodes.controls.hidden = true;
  nodes.prompt.hidden = false;
  nodes.promptTitle.textContent = "This PDF is password protected";
  nodes.promptText.textContent = reason === pdfjs.PasswordResponses.INCORRECT_PASSWORD ? "That password was not correct. Try again." : "Enter the password to open it.";
  nodes.promptActions.replaceChildren();
  nodes.passwordForm.hidden = false;
  nodes.passwordInput.value = "";
  nodes.passwordInput.focus();
  nodes.passwordForm.onsubmit = (event) => {
    event.preventDefault();
    nodes.passwordForm.hidden = true;
    pdfPassword = nodes.passwordInput.value;
    update(pdfPassword);
  };
}

async function loadFromLink() {
  let data;
  try {
    data = await readLocalFile(link.url);
  } catch (error) {
    if (error instanceof WebPageError) { showWebPage(); return; }
    await showAccessPrompt(error?.message);
    return;
  }
  await openDocument(data);
}

async function openFile(file) {
  if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
    showPrompt({ title: "That is not a PDF", text: `${file.name} is not a PDF file.`, actions: [{ ...chooseFileAction, primary: true }, browserViewerAction] });
    return;
  }
  await openDocument(new Uint8Array(await file.arrayBuffer()));
}

// pdf.js relies on features that older browsers, such as Firefox 140, do not have. Without them its worker can fail
// without an answer, so check first. Its "legacy" build is larger and brings these features along.
function hasModernFeatures() {
  return [
    Map.prototype.getOrInsertComputed, WeakMap.prototype.getOrInsertComputed, Math.sumPrecise, Promise.try, Promise.withResolvers,
    Uint8Array.prototype.toHex, Uint8Array.prototype.toBase64, Uint8Array.fromBase64, URL.parse, AbortSignal.any, globalThis.Iterator
  ].every((feature) => typeof feature === "function");
}

async function loadPdfEngine() {
  const base = hasModernFeatures() ? PDFJS_BASE : `${PDFJS_BASE}legacy/`;
  const engine = await import(`${base}pdf.min.mjs`);
  engine.GlobalWorkerOptions.workerSrc = `${base}pdf.worker.min.mjs`;
  return engine;
}

function showEngineProblem() {
  // Firefox does not let an extension open a local file, so that button would do nothing there.
  const canOpenViewer = !isLocalPdfUrl(link.url) || canOpenLocalFiles();
  showPrompt({
    title: "This browser is too old for Tabora's PDF reader",
    text: canOpenViewer
      ? "Update your browser to read PDFs here. Until then, open the PDF in the browser's own viewer. Your page and notes are still saved."
      : `Update your browser to read PDFs here. Until then, open the file from your computer: ${localPath()}. Your page and notes are still saved.`,
    actions: canOpenViewer ? [{ ...browserViewerAction, primary: true }] : []
  });
}

async function openDocument(data) {
  try {
    pdfjs ??= await loadPdfEngine();
  } catch (error) {
    console.error("Could not start pdf.js", error);
    showEngineProblem();
    return;
  }
  pdfPassword = "";
  const task = pdfjs.getDocument({ ...PDF_OPTIONS, data });
  task.onPassword = askPassword;
  let doc;
  try {
    doc = await task.promise;
  } catch (error) {
    console.error("Could not open the PDF", error);
    showPrompt({
      title: error?.name === "InvalidPDFException" ? "This file is not a valid PDF" : "Could not open this PDF",
      text: "The file may be damaged. You can pick it again, or open it in the browser's own viewer.",
      actions: [{ ...chooseFileAction, primary: true }, browserViewerAction]
    });
    return;
  }

  clearPages();
  resetSearch();
  const previous = pdfDoc;
  pdfDoc = doc;
  previous?.loadingTask.destroy().catch(() => {});
  hidePrompt();
  pageCount = doc.numPages;
  const first = (await doc.getPage(1)).getViewport({ scale: 1 });
  sizes = Array.from({ length: pageCount }, () => null);
  sizes[0] = { w: first.width, h: first.height };
  savedTurn = link.pdf?.turn || null;
  turns = pdfTurnList(savedTurn, pageCount);
  hideTurnBar();

  boxes = Array.from({ length: pageCount }, (_, index) => {
    const box = document.createElement("div");
    box.className = "reader-page";
    const label = document.createElement("span");
    label.className = "reader-page-number";
    label.textContent = String(index + 1);
    box.append(label, ...createPageNotes(index));
    return box;
  });
  nodes.pages.append(...boxes);
  notes = { highlights: [], strokes: [], pins: [] };
  undoStack.length = 0;
  setDrawMode(false);
  hideMarkBar();
  loadNotes();

  const start = clamp(cleanPdfPage(link.pdf?.page) || 1, 1, pageCount);
  savedPage = cleanPdfPage(link.pdf?.page);
  savedPages = cleanPdfPageCount(link.pdf?.pages);
  savedZoom = cleanPdfZoom(link.pdf?.zoom);
  if (savedZoom) { fitMode = false; scale = savedZoom / 100; }
  nodes.controls.hidden = false;
  nodes.pageInput.max = String(pageCount);
  nodes.pageTotal.textContent = `/ ${pageCount}`;
  // Show the saved page number and the matching preview straight away, not page 1 until the pages are measured.
  currentPage = start;
  nodes.pageInput.value = String(start);
  buildThumbs();
  setSidebar(sidebarWanted());
  markThumb();
  void loadOutline(doc);

  // Keep the pages out of sight until they are scrolled to the saved page, so page 1 never flashes first.
  if (start > 1) {
    nodes.pages.style.visibility = "hidden";
    nodes.opening.textContent = `Opening at page ${start}…`;
    nodes.opening.hidden = false;
    opening = true;
  }
  // Measure only the pages around the saved one before showing it. Pages not measured yet count as the size of page 1,
  // and the rest are measured in the background; if any differ, the view is kept on your page.
  try {
    await measurePages(doc, Math.max(0, start - 1 - NEAR_PAGES), Math.min(pageCount, start + NEAR_PAGES));
  } finally {
    opening = false;
  }
  currentPage = start;
  markThumb();
  restoreTarget = start > 1 ? start : 0;
  nodes.pageInput.value = String(start);
  layout();
  scheduleSave();
  void measurePages(doc, 0, pageCount).then((changed) => { if (changed && doc === pdfDoc) layout(); });
}

function clearPages() {
  for (const index of [...rendered.keys()]) unrender(index);
  nodes.pages.replaceChildren();
  boxes = [];
  tops = [];
}

async function measurePages(doc, from, to) {
  let changed = false;
  for (let index = from; index < to; index += 1) {
    if (doc !== pdfDoc && pdfDoc) return changed;
    if (sizes[index]) continue;
    const viewport = (await doc.getPage(index + 1)).getViewport({ scale: 1 });
    sizes[index] = { w: viewport.width, h: viewport.height };
    if (Math.abs(viewport.height - sizes[0].h) > 1 || Math.abs(viewport.width - sizes[0].w) > 1) changed = true;
    if (index % 50 === 49) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return changed;
}

function updateTops() {
  tops = boxes.map((box) => box.offsetTop);
}

// Resizes every page box for the current zoom and keeps the page you are on in place.
function layout() {
  // A hidden tab has no width; wait for the resize or visibility event that comes when it is shown.
  if (!boxes.length || nodes.scroll.clientWidth < 100) return;
  // While opening at a saved page, a resize must not lay out (or reveal) the pages at page 1.
  if (opening) return;
  const anchorIndex = clamp(currentPage - 1, 0, boxes.length - 1);
  const anchorTop = tops[anchorIndex] ?? 0;
  const anchorHeight = boxes[anchorIndex].offsetHeight || 1;
  const anchorRatio = tops.length ? (nodes.scroll.scrollTop - anchorTop) / anchorHeight : 0;

  if (fitMode) {
    let fitted = Math.min(nodes.scroll.clientWidth - 32, MAX_FIT_WIDTH) / sizeOf(0).w;
    // "Fit page" also has to fit the height, so a whole page is on screen.
    if (fitKind === "page") fitted = Math.min(fitted, (nodes.scroll.clientHeight - 70) / sizeOf(0).h);
    scale = clamp(fitted, 0.3, 3);
  }
  boxes.forEach((box, index) => {
    const size = sizeOf(index);
    box.style.width = `${Math.round(size.w * scale)}px`;
    box.style.height = `${Math.round(size.h * scale)}px`;
    box.style.setProperty("--w", box.style.width);
    placeNoteLayers(index);
  });
  updateTops();
  nodes.zoomLabel.textContent = `${Math.round(scale * 100)}%`;
  if (restoreTarget) scrollToPage(restoreTarget);
  else nodes.scroll.scrollTop = tops[anchorIndex] + anchorRatio * boxes[anchorIndex].offsetHeight;
  revealPages();
  syncRendering();
  clearTimeout(settleTimer);
  if (restoreTarget && document.visibilityState === "visible") settleTimer = setTimeout(() => { restoreTarget = 0; }, 1000);
}

function revealPages() {
  nodes.pages.style.visibility = "";
  nodes.opening.hidden = true;
}

function goToPage(page) {
  restoreTarget = 0;
  scrollToPage(page);
}

function scrollToPage(page) {
  const index = clamp(page - 1, 0, boxes.length - 1);
  nodes.scroll.scrollTop = index === 0 ? 0 : Math.max(0, tops[index] - PAGE_TOP_OFFSET);
}

function pageAtScroll() {
  const line = nodes.scroll.scrollTop + PAGE_LINE_OFFSET;
  let low = 0;
  let high = tops.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (tops[middle] <= line) low = middle;
    else high = middle - 1;
  }
  // The page you are on is the one with the most of it on screen (a tie goes to the earlier page).
  const viewTop = nodes.scroll.scrollTop;
  const viewBottom = viewTop + nodes.scroll.clientHeight;
  let best = low;
  let bestVisible = 0;
  for (let index = Math.max(0, low - 1); index < tops.length && tops[index] < viewBottom; index += 1) {
    const visible = Math.min(viewBottom, tops[index] + boxes[index].offsetHeight) - Math.max(viewTop, tops[index]);
    if (visible > bestVisible + 1) { best = index; bestVisible = visible; }
  }
  return best + 1;
}

function syncRendering() {
  if (!pdfDoc || !boxes.length) return;
  const top = nodes.scroll.scrollTop - RENDER_MARGIN;
  const bottom = nodes.scroll.scrollTop + nodes.scroll.clientHeight + RENDER_MARGIN;
  boxes.forEach((box, index) => {
    const visible = tops[index] + box.offsetHeight >= top && tops[index] <= bottom;
    if (visible) void renderPage(index);
    else if (rendered.has(index)) unrender(index);
  });
}

async function renderPage(index) {
  const existing = rendered.get(index);
  if (existing && existing.scale === scale) return;
  if (existing) unrender(index);
  const entry = { scale, task: null, cancelled: false };
  rendered.set(index, entry);
  try {
    const page = await pdfDoc.getPage(index + 1);
    if (entry.cancelled) return;
    const base = turnedViewport(page, index, 1);
    // Draw at the real screen resolution (the browser's zoom raises it), and at least twice the size when the page is small on screen.
    const screen = window.devicePixelRatio || 1;
    const density = clamp(scale < 2 ? Math.max(screen, MIN_RENDER_DENSITY) : screen, 1, MAX_RENDER_DENSITY);
    let ratio = scale * density;
    const pixels = base.width * base.height * ratio * ratio;
    if (pixels > MAX_CANVAS_PIXELS) ratio *= Math.sqrt(MAX_CANVAS_PIXELS / pixels);
    const viewport = turnedViewport(page, index, ratio);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    canvas.style.width = `${Math.round(base.width * scale)}px`;
    canvas.style.height = `${Math.round(base.height * scale)}px`;
    entry.task = page.render({ canvas, viewport });
    await entry.task.promise;
    if (entry.cancelled) { canvas.width = 0; return; }
    boxes[index]?.querySelector("canvas")?.remove();
    boxes[index]?.prepend(canvas);
    void addTextLayer(page, index, entry);
  } catch (error) {
    if (error?.name !== "RenderingCancelledException") console.error("Could not draw page", index + 1, error);
    if (rendered.get(index) === entry) rendered.delete(index);
  }
}

function unrender(index) {
  const entry = rendered.get(index);
  if (entry) {
    entry.cancelled = true;
    entry.task?.cancel();
    rendered.delete(index);
  }
  textLayers.delete(index);
  boxes[index]?.querySelector(".textLayer")?.remove();
  const canvas = boxes[index]?.querySelector("canvas");
  if (canvas) { canvas.width = 0; canvas.remove(); }
}

async function addTextLayer(page, index, entry) {
  try {
    const container = document.createElement("div");
    container.className = "textLayer";
    container.style.setProperty("--scale-factor", String(entry.scale));
    const layer = new pdfjs.TextLayer({
      textContentSource: page.streamTextContent(),
      container,
      viewport: turnedViewport(page, index, entry.scale)
    });
    await layer.render();
    if (entry.cancelled) return;
    boxes[index]?.querySelector(".textLayer")?.remove();
    boxes[index]?.append(container);
    textLayers.set(index, { container, strs: layer.textContentItemsStr, divs: layer.textDivs, touched: new Set() });
    applyHighlights(index);
  } catch (error) {
    if (!entry.cancelled) console.error("Could not add the text layer for page", index + 1, error);
  }
}

// ---- Search ----

async function pageStrings(index) {
  if (pageTexts.has(index)) return pageTexts.get(index);
  const page = await pdfDoc.getPage(index + 1);
  const content = await page.getTextContent();
  const strs = content.items.filter((item) => typeof item.str === "string").map((item) => item.str);
  pageTexts.set(index, strs);
  return strs;
}

function findInPage(strs, needle) {
  const found = [];
  let text = "";
  for (const part of strs) text += part;
  const haystack = text.toLowerCase();
  let at = haystack.indexOf(needle);
  while (at !== -1) {
    found.push({ at, end: at + needle.length });
    at = haystack.indexOf(needle, at + needle.length);
  }
  return found;
}

// Wraps the matched part of each text piece in <mark>; the current match is darker.
function applyHighlights(index) {
  const layer = textLayers.get(index);
  if (!layer || layer.divs.length !== layer.strs.length) return;
  for (const div of layer.touched) {
    const at = layer.divs.indexOf(div);
    if (at >= 0) div.textContent = layer.strs[at];
  }
  layer.touched.clear();
  const list = matchesByPage.get(index);
  if (list?.length) {
    const starts = [];
    let length = 0;
    for (const part of layer.strs) { starts.push(length); length += part.length; }
    const ranges = new Map();
    for (const match of list) {
      for (let item = 0; item < layer.strs.length; item += 1) {
        const from = Math.max(match.at, starts[item]);
        const to = Math.min(match.end, starts[item] + layer.strs[item].length);
        if (to > from) {
          if (!ranges.has(item)) ranges.set(item, []);
          ranges.get(item).push({ from: from - starts[item], to: to - starts[item], current: match.id === matchIndex });
        }
        if (starts[item] >= match.end) break;
      }
    }
    for (const [item, parts] of ranges) {
      const div = layer.divs[item];
      const text = layer.strs[item];
      const pieces = [];
      let cursor = 0;
      for (const part of parts) {
        if (part.from > cursor) pieces.push(document.createTextNode(text.slice(cursor, part.from)));
        const mark = document.createElement("mark");
        if (part.current) mark.className = "selected";
        mark.textContent = text.slice(part.from, part.to);
        pieces.push(mark);
        cursor = part.to;
      }
      if (cursor < text.length) pieces.push(document.createTextNode(text.slice(cursor)));
      div.replaceChildren(...pieces);
      layer.touched.add(div);
    }
  }
  if (revealPending && matches[matchIndex]?.page === index) {
    const mark = layer.container.querySelector("mark.selected");
    if (mark) { revealPending = false; mark.scrollIntoView({ block: "center", inline: "nearest" }); }
  }
}

function refreshHighlights() {
  for (const index of textLayers.keys()) applyHighlights(index);
}

function updateSearchCount(extra = "") {
  nodes.searchCount.textContent = extra || (matches.length ? `${matchIndex + 1} of ${matches.length}` : "");
}

function selectMatch(id) {
  if (!matches.length) return;
  const previous = matches[matchIndex]?.page;
  matchIndex = (id + matches.length) % matches.length;
  const target = matches[matchIndex].page;
  updateSearchCount();
  restoreTarget = 0;
  revealPending = true;
  if (previous !== undefined && previous !== target) applyHighlights(previous);
  if (textLayers.has(target)) applyHighlights(target);
  if (revealPending) scrollToPage(target + 1);
}

async function runSearch() {
  const query = nodes.searchInput.value.trim().toLowerCase();
  const token = ++searchToken;
  matches = [];
  matchIndex = -1;
  matchesByPage.clear();
  refreshHighlights();
  updateSearchCount();
  if (!query || !pdfDoc) return;
  let characters = 0;
  for (let index = 0; index < pageCount; index += 1) {
    const strs = await pageStrings(index);
    if (token !== searchToken) return;
    for (const part of strs) characters += part.length;
    const found = findInPage(strs, query);
    if (found.length) {
      matchesByPage.set(index, found.map((match) => ({ ...match, id: matches.length + found.indexOf(match) })));
      for (const match of matchesByPage.get(index)) matches.push({ ...match, page: index });
    }
    if (index % 10 === 9) updateSearchCount(`Searching… ${index + 1} of ${pageCount}`);
  }
  if (token !== searchToken) return;
  if (!matches.length) {
    updateSearchCount(characters ? "No matches" : "This PDF has no text to search");
    return;
  }
  const first = matches.findIndex((match) => match.page >= currentPage - 1);
  selectMatch(first >= 0 ? first : 0);
}

function openSearch() {
  if (!pdfDoc) return;
  nodes.searchBar.hidden = false;
  nodes.searchInput.focus();
  nodes.searchInput.select();
}

function closeSearch() {
  nodes.searchBar.hidden = true;
  searchToken += 1;
  matches = [];
  matchIndex = -1;
  matchesByPage.clear();
  refreshHighlights();
  updateSearchCount();
}

function resetSearch() {
  pageTexts.clear();
  textLayers.clear();
  closeSearch();
  nodes.searchInput.value = "";
}

function onScrollFrame() {
  scrollFrame = 0;
  if (!pdfDoc || !boxes.length || opening) return;
  if (!restoreTarget) {
    const page = pageAtScroll();
    if (page !== currentPage) {
      currentPage = page;
      nodes.pageInput.value = String(page);
      markThumb();
      scheduleSave();
    }
  }
  syncRendering();
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { void flushSave(); }, SAVE_DELAY_MS);
}

const canSave = () => Boolean(link && pdfDoc) && !settings?.incognitoMode;

function unsavedProgress() {
  const page = currentPage > 1 ? currentPage : 0;
  const zoom = fitMode ? 0 : cleanPdfZoom(scale * 100);
  const turn = pdfTurnFromList(turns);
  // Only sent when it changed here, so another tab with the same PDF does not undo it.
  const turned = !sameValue(turn, savedTurn);
  return page === savedPage && pageCount === savedPages && zoom === savedZoom && !turned ? null : { page, pages: pageCount, zoom, ...(turned ? { turn } : {}) };
}

function markProgressSaved({ page, pages, zoom, turn }) {
  if (turn !== undefined) savedTurn = turn;
  savedPage = page;
  savedPages = pages;
  savedZoom = zoom;
}

// Closing the tab stops its own storage writes halfway, so the background worker finishes them.
async function saveWhenHidden() {
  if (!canSave()) return;
  clearTimeout(saveTimer);
  clearTimeout(notesTimer);
  const sent = structuredClone(notes);
  const changes = annotationChanges(link.annotations, sent);
  const progress = unsavedProgress();
  if (!changes && !progress) return;
  try {
    const response = await taboraApi.runtime.sendMessage({ type: "tabora:save-reader-work", linkId: link.id, changes, progress });
    if (!response?.saved) throw new Error("The background worker did not save");
    link.annotations = sent;
    if (progress) markProgressSaved(progress);
  } catch {
    await Promise.all([flushNotes(), flushSave()]);
  }
}

async function flushSave() {
  clearTimeout(saveTimer);
  if (!canSave()) return;
  const progress = unsavedProgress();
  if (!progress) return;
  try {
    await setLinkPdfProgress(link.id, progress.page, progress.pages, progress.zoom, progress.turn);
    markProgressSaved(progress);
  } catch (error) {
    console.error("Could not save the reading position", error);
  }
}

function zoomBy(direction) {
  const next = direction > 0
    ? ZOOM_STEPS.find((step) => step > scale + 0.01) || ZOOM_STEPS.at(-1)
    : [...ZOOM_STEPS].reverse().find((step) => step < scale - 0.01) || ZOOM_STEPS[0];
  fitMode = false;
  scale = next;
  layout();
  scheduleSave();
}

function fitToWidth() {
  fitMode = true;
  fitKind = "width";
  layout();
  scheduleSave();
}

function fitToPage() {
  fitMode = true;
  fitKind = "page";
  layout();
  scheduleSave();
}

// ---- Turning pages ----

// What the small bar is about: the page, how often it was turned, and the turns before each step, for Undo.
let turning = null;
let turnTimer = 0;

function applyTurns(next) {
  const changed = turns.flatMap((turn, index) => (turn === next[index] ? [] : [index]));
  if (!changed.length) return;
  turns = next;
  getSelection().removeAllRanges();
  hideMarkBar();
  closePinEditor();
  for (const index of changed) {
    unrender(index);
    redrawNotes(index);
    const drawn = thumbsDrawn.has(index);
    dropThumb(index);
    const image = thumbButtons[index]?.firstElementChild;
    if (image) image.style.aspectRatio = `${sizeOf(index).w} / ${sizeOf(index).h}`;
    if (drawn) void renderThumb(index);
  }
  layout();
  goToPage(turning?.page || currentPage);
  scheduleSave();
}

function showTurnBar(text, { all = false } = {}) {
  nodes.turnLabel.textContent = text;
  nodes.turnAll.hidden = !all || pageCount < 2;
  nodes.turnBar.hidden = false;
  placeTurnBar();
  hideTurnBarLater();
}

// In the middle of the pages, but always whole on screen.
function placeTurnBar() {
  if (nodes.turnBar.hidden) return;
  const half = nodes.turnBar.offsetWidth / 2 + 8;
  const middle = nodes.scroll.getBoundingClientRect().left + nodes.scroll.clientWidth / 2;
  nodes.turnBar.style.left = `${Math.max(half, Math.min(window.innerWidth - half, middle))}px`;
}

function hideTurnBar() {
  clearTimeout(turnTimer);
  nodes.turnBar.hidden = true;
  turning = null;
}

function hideTurnBarLater() {
  clearTimeout(turnTimer);
  turnTimer = setTimeout(hideTurnBar, TURN_BAR_MS);
}

// One quarter to the right. While the bar is up, more clicks keep turning the same page,
// even when another page now fills more of the screen.
function turnPage() {
  if (!pdfDoc || !boxes.length || opening || drawing) return;
  if (!turning?.count) turning = { page: currentPage, count: 0, steps: [] };
  turning.steps.push({ turns, count: turning.count });
  turning.count += 1;
  const index = turning.page - 1;
  applyTurns(turns.map((turn, at) => (at === index ? (turn + 1) % 4 : turn)));
  showTurnBar(`Page ${turning.page} turned`, { all: true });
}

// Every other page gets the turns this one just got.
function turnAllPages() {
  if (!turning?.count) return;
  const { page, count, steps } = turning;
  steps.push({ turns, count });
  turning.count = 0;
  applyTurns(turns.map((turn, at) => (at === page - 1 ? turn : (turn + count) % 4)));
  showTurnBar("All pages turned");
}

function undoTurn() {
  const step = turning?.steps.pop();
  if (!step) return;
  turning.count = step.count;
  applyTurns(step.turns);
  if (turning.steps.length) showTurnBar(`Page ${turning.page} turned`, { all: true });
  else hideTurnBar();
}

nodes.turnPage.addEventListener("click", turnPage);
nodes.turnAll.addEventListener("click", turnAllPages);
nodes.turnUndo.addEventListener("click", undoTurn);
// The bar stays while you point at it or have it focused.
nodes.turnBar.addEventListener("pointerenter", () => clearTimeout(turnTimer));
nodes.turnBar.addEventListener("focusin", () => clearTimeout(turnTimer));
nodes.turnBar.addEventListener("pointerleave", hideTurnBarLater);
nodes.turnBar.addEventListener("focusout", hideTurnBarLater);
// Moving on in the PDF ends it, so the next turn is for the page you are then on.
for (const type of ["wheel", "pointerdown", "touchstart", "keydown"]) {
  document.addEventListener(type, (event) => {
    if (!turning || event.target.closest?.("#turnBar, #turnPage")) return;
    if (type === "keydown" && ["r", "Shift", "Control", "Alt", "Meta", "Tab"].includes(event.key.length === 1 ? event.key.toLowerCase() : event.key)) return;
    hideTurnBar();
  }, { passive: true, capture: true });
}

// ---- Page previews and contents ----

function buildThumbs() {
  thumbObserver?.disconnect();
  thumbsDrawn.clear();
  thumbButtons = Array.from({ length: pageCount }, (_, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "reader-thumb";
    button.dataset.index = String(index);
    button.setAttribute("aria-label", `Go to page ${index + 1}`);
    const image = document.createElement("span");
    image.className = "reader-thumb-image";
    const size = sizeOf(index);
    image.style.aspectRatio = `${size.w} / ${size.h}`;
    const label = document.createElement("span");
    label.textContent = String(index + 1);
    button.append(image, label);
    button.addEventListener("click", () => goToPage(index + 1));
    return button;
  });
  nodes.thumbList.replaceChildren(...thumbButtons);
  // Only previews near the visible part of the list are drawn; the others are dropped to save memory.
  thumbObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const index = Number(entry.target.dataset.index);
      if (entry.isIntersecting) void renderThumb(index);
      else dropThumb(index);
    }
  }, { root: nodes.thumbList, rootMargin: "500px 0px" });
  thumbButtons.forEach((button) => thumbObserver.observe(button));
}

async function renderThumb(index) {
  const doc = pdfDoc;
  if (!doc || thumbsDrawn.has(index)) return;
  thumbsDrawn.add(index);
  const turn = turns[index];
  try {
    const page = await doc.getPage(index + 1);
    if (doc !== pdfDoc || !thumbsDrawn.has(index) || turns[index] !== turn) return;
    const base = turnedViewport(page, index, 1);
    const viewport = turnedViewport(page, index, (THUMB_WIDTH / base.width) * clamp(window.devicePixelRatio || 1, 1, 2));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    await page.render({ canvas, viewport }).promise;
    const image = thumbButtons[index]?.firstElementChild;
    if (doc !== pdfDoc || !image || !thumbsDrawn.has(index) || turns[index] !== turn) return;
    image.style.aspectRatio = `${base.width} / ${base.height}`;
    image.replaceChildren(canvas);
  } catch (error) {
    thumbsDrawn.delete(index);
    if (error?.name !== "RenderingCancelledException") console.error("Could not draw the preview for page", index + 1, error);
  }
}

function dropThumb(index) {
  if (!thumbsDrawn.delete(index)) return;
  thumbButtons[index]?.firstElementChild?.replaceChildren();
}

function markThumb() {
  for (const button of thumbButtons) {
    const current = Number(button.dataset.index) === currentPage - 1;
    if (button.classList.contains("is-current") !== current) {
      button.classList.toggle("is-current", current);
      if (current) button.setAttribute("aria-current", "page"); else button.removeAttribute("aria-current");
      if (current && !nodes.sidebar.hidden && !nodes.thumbList.hidden) button.scrollIntoView({ block: "nearest" });
    }
  }
}

function setSidebarTab(name) {
  const tab = name === "outline" && !nodes.tabOutline.hidden ? "outline" : name === "notes" ? "notes" : "thumbs";
  nodes.thumbList.hidden = tab !== "thumbs";
  nodes.outlineList.hidden = tab !== "outline";
  nodes.notesList.hidden = tab !== "notes";
  for (const [button, key] of [[nodes.tabThumbs, "thumbs"], [nodes.tabOutline, "outline"], [nodes.tabNotes, "notes"]]) {
    button.classList.toggle("is-active", tab === key);
    button.setAttribute("aria-selected", String(tab === key));
  }
  if (tab === "thumbs") markThumb();
  if (tab === "notes") renderNotesList();
}

function setSidebar(open) {
  nodes.sidebar.hidden = !open;
  nodes.sidebarToggle.setAttribute("aria-pressed", String(open));
  try { localStorage.setItem(SIDEBAR_KEY, open ? "1" : "0"); } catch { /* the choice just is not remembered */ }
  if (open) markThumb();
}

function sidebarWanted() {
  try {
    const stored = localStorage.getItem(SIDEBAR_KEY);
    if (stored) return stored === "1";
  } catch { /* fall through to the default */ }
  return window.innerWidth >= 1000;
}

async function destinationPage(destination) {
  let explicit = destination;
  if (typeof destination === "string") explicit = await pdfDoc.getDestination(destination);
  if (!Array.isArray(explicit) || explicit[0] == null) return 0;
  const target = explicit[0];
  if (Number.isInteger(target)) return target + 1;
  return (await pdfDoc.getPageIndex(target)) + 1;
}

function buildOutline(items) {
  const list = document.createElement("ul");
  for (const item of items) {
    const entry = document.createElement("li");
    const row = document.createElement("div");
    row.className = "reader-outline-row";
    const children = item.items?.length ? buildOutline(item.items) : null;
    if (children) {
      children.hidden = true;
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "reader-outline-toggle";
      toggle.textContent = "\u25B8";
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", `Show sections of ${item.title}`);
      toggle.addEventListener("click", () => {
        children.hidden = !children.hidden;
        toggle.textContent = children.hidden ? "\u25B8" : "\u25BE";
        toggle.setAttribute("aria-expanded", String(!children.hidden));
      });
      row.append(toggle);
    } else {
      const spacer = document.createElement("span");
      spacer.className = "reader-outline-spacer";
      row.append(spacer);
    }
    const title = document.createElement("button");
    title.type = "button";
    title.className = "reader-outline-title";
    title.textContent = item.title || "Untitled";
    if (item.dest) {
      title.addEventListener("click", () => {
        void destinationPage(item.dest).then((page) => { if (page) goToPage(clamp(page, 1, pageCount)); }).catch((error) => console.error("Could not follow the contents entry", error));
      });
    } else {
      title.disabled = true;
    }
    row.append(title);
    entry.append(row);
    if (children) entry.append(children);
    list.append(entry);
  }
  return list;
}

async function loadOutline(doc) {
  nodes.outlineList.replaceChildren();
  nodes.tabOutline.hidden = true;
  setSidebarTab("thumbs");
  let outline = null;
  try { outline = await doc.getOutline(); } catch { /* a damaged outline is the same as none */ }
  if (doc !== pdfDoc || !outline?.length) return;
  const list = buildOutline(outline);
  // Show the first level of sections; deeper ones open on demand.
  nodes.outlineList.append(list);
  nodes.tabOutline.hidden = false;
}

nodes.scroll.addEventListener("scroll", () => { if (!scrollFrame) scrollFrame = requestAnimationFrame(onScrollFrame); }, { passive: true });
nodes.prev.addEventListener("click", () => goToPage(Math.max(1, currentPage - 1)));
nodes.next.addEventListener("click", () => goToPage(Math.min(pageCount, currentPage + 1)));
nodes.pageInput.addEventListener("change", () => {
  const page = clamp(Math.floor(Number(nodes.pageInput.value)) || 1, 1, pageCount || 1);
  nodes.pageInput.value = String(page);
  goToPage(page);
});
// Any scrolling or key press by you ends the automatic return to the saved page.
for (const type of ["wheel", "keydown", "pointerdown", "touchstart"]) {
  document.addEventListener(type, () => { restoreTarget = 0; }, { passive: true, capture: true });
}
nodes.searchToggle.addEventListener("click", () => { if (nodes.searchBar.hidden) openSearch(); else closeSearch(); });
nodes.searchClose.addEventListener("click", closeSearch);
nodes.searchNext.addEventListener("click", () => selectMatch(matchIndex + 1));
nodes.searchPrev.addEventListener("click", () => selectMatch(matchIndex - 1));
nodes.searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { searchTimer = 0; void runSearch(); }, 250);
});
nodes.searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    if (searchTimer) { clearTimeout(searchTimer); searchTimer = 0; void runSearch(); return; }
    selectMatch(matchIndex + (event.shiftKey ? -1 : 1));
  } else if (event.key === "Escape") closeSearch();
});
document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "f" && pdfDoc) {
    event.preventDefault();
    openSearch();
  }
});
nodes.zoomIn.addEventListener("click", () => zoomBy(1));
nodes.zoomOut.addEventListener("click", () => zoomBy(-1));
nodes.fitWidth.addEventListener("click", fitToWidth);
nodes.fitPage.addEventListener("click", fitToPage);
nodes.sidebarToggle.addEventListener("click", () => setSidebar(nodes.sidebar.hidden));
nodes.tabThumbs.addEventListener("click", () => setSidebarTab("thumbs"));
nodes.tabOutline.addEventListener("click", () => setSidebarTab("outline"));
nodes.tabNotes.addEventListener("click", () => setSidebarTab("notes"));
nodes.openInBrowser.addEventListener("click", () => { void openInBrowserViewer(); });
nodes.fileInput.addEventListener("change", () => {
  const file = nodes.fileInput.files?.[0];
  nodes.fileInput.value = "";
  if (file) void openFile(file);
});
nodes.scroll.addEventListener("dragover", (event) => { event.preventDefault(); nodes.scroll.classList.add("is-drop"); });
nodes.scroll.addEventListener("dragleave", () => nodes.scroll.classList.remove("is-drop"));
nodes.scroll.addEventListener("drop", (event) => {
  event.preventDefault();
  nodes.scroll.classList.remove("is-drop");
  const file = event.dataTransfer?.files?.[0];
  if (file && link) void openFile(file);
});
// ---- Highlights and pen ----

let notes = { highlights: [], strokes: [], pins: [] };
let notesTimer = 0;
let drawMode = false;
let eraser = false;
let penColor = "ink";
let penSize = "medium";
let drawing = null;
let markTarget = null;
let selectionTimer = 0;
const undoStack = [];
const pageNotes = [];

function createPageNotes(index) {
  const marks = document.createElement("div");
  marks.className = "annot-marks";
  const ink = document.createElementNS(SVG_NS, "svg");
  ink.setAttribute("class", "annot-ink");
  ink.setAttribute("viewBox", "0 0 1 1.4");
  ink.setAttribute("aria-hidden", "true");
  const surface = document.createElement("div");
  surface.className = "annot-surface";
  const pins = document.createElement("div");
  pins.className = "annot-pins";
  pageNotes[index] = { marks, ink, pins, surface };
  return [marks, ink, pins, surface];
}

// Highlights and drawings are laid out for the page as it is in the file, and the whole layer is turned with the page.
function placeNoteLayers(index) {
  const layer = pageNotes[index];
  if (!layer) return;
  const size = fileSizeOf(index);
  const width = Math.round(size.w * scale);
  const height = Math.round(size.h * scale);
  const transform = ["", `translate(${height}px, 0) rotate(90deg)`, `translate(${width}px, ${height}px) rotate(180deg)`, `translate(0, ${width}px) rotate(270deg)`][turns[index] || 0];
  for (const node of [layer.marks, layer.ink]) {
    node.style.width = `${width}px`;
    node.style.height = `${height}px`;
    node.style.transform = transform;
  }
  layer.marks.style.setProperty("--w", `${width}px`);
  layer.ink.setAttribute("viewBox", `0 0 1 ${size.h / size.w}`);
}

function loadNotes() {
  const saved = link?.annotations;
  notes = {
    highlights: Array.isArray(saved?.highlights) ? structuredClone(saved.highlights) : [],
    strokes: Array.isArray(saved?.strokes) ? structuredClone(saved.strokes) : [],
    pins: Array.isArray(saved?.pins) ? structuredClone(saved.pins) : []
  };
  boxes.forEach((_, index) => redrawNotes(index));
}

function strokePath(points) {
  let path = `M${points[0]} ${points[1]}`;
  if (points.length === 2) return `${path}L${points[0]} ${points[1]}`;
  for (let index = 2; index < points.length; index += 2) path += `L${points[index]} ${points[index + 1]}`;
  return path;
}

function inkPath(stroke) {
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("class", `ink-${stroke.color}`);
  path.setAttribute("stroke-width", String(stroke.size));
  path.setAttribute("d", strokePath(stroke.points));
  path.dataset.id = stroke.id;
  return path;
}

function redrawNotes(index) {
  const layer = pageNotes[index];
  if (!layer) return;
  const page = index + 1;
  layer.marks.replaceChildren(...notes.highlights.filter((item) => item.page === page).flatMap((item) => item.rects.map(([x, y, w, h]) => {
    const rect = document.createElement("div");
    rect.className = `hl hl-${item.color}`;
    rect.style.cssText = `left: calc(var(--w) * ${x}); top: calc(var(--w) * ${y}); width: calc(var(--w) * ${w}); height: calc(var(--w) * ${h});`;
    return rect;
  })));
  layer.ink.replaceChildren(...notes.strokes.filter((item) => item.page === page).map(inkPath));
  layer.pins.replaceChildren(...notes.pins.filter((item) => item.page === page).map(pinButton));
  queueNotesList();
}

function pinButton(pin) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "pin";
  button.dataset.id = pin.id;
  // A note stays upright; keep it on the page when its corner lands on an edge.
  const [x, y] = toScreen(pin.page - 1, pin.x, pin.y);
  const size = sizeOf(pin.page - 1);
  button.style.cssText = `left: calc(var(--w) * ${clamp(x, 0, 0.97)}); top: calc(var(--w) * ${clamp(y, 0, Math.max(0, size.h / size.w - 0.03))});`;
  button.title = pin.text.slice(0, 120);
  button.setAttribute("aria-label", `Note: ${pin.text.slice(0, 60)}`);
  button.addEventListener("click", (event) => { event.stopPropagation(); openPinEditor(pin, button); });
  return button;
}

function scheduleNotesSave() {
  clearTimeout(notesTimer);
  notesTimer = setTimeout(() => { void flushNotes(); }, NOTES_SAVE_DELAY_MS);
}

async function flushNotes() {
  clearTimeout(notesTimer);
  if (!canSave()) return;
  const sent = structuredClone(notes);
  const changes = annotationChanges(link.annotations, sent);
  if (!changes) return;
  try {
    await updateLinkAnnotations(link.id, changes);
    // link.annotations is what this tab knows is saved. It moves on only now, so a cut-off save is sent again.
    link.annotations = sent;
  } catch (error) {
    console.error("Could not save the highlights and drawings", error);
  }
}

function pushUndo(action) {
  undoStack.push(action);
  if (undoStack.length > 100) undoStack.shift();
}

function undoNote() {
  const action = undoStack.pop();
  if (!action) return;
  const pages = new Set();
  const take = (list, ids) => {
    for (const item of list.filter((entry) => ids.includes(entry.id))) pages.add(item.page);
    return list.filter((entry) => !ids.includes(entry.id));
  };
  if (action.type === "addHighlights") notes.highlights = take(notes.highlights, action.ids);
  else if (action.type === "addStroke") notes.strokes = take(notes.strokes, [action.id]);
  else if (action.type === "removeHighlight") { notes.highlights.push(action.item); pages.add(action.item.page); }
  else if (action.type === "addPin") notes.pins = take(notes.pins, [action.id]);
  else if (action.type === "removePin") { notes.pins.push(action.item); pages.add(action.item.page); }
  else if (action.type === "removeStrokes") { notes.strokes.push(...action.items); action.items.forEach((item) => pages.add(item.page)); }
  else if (action.type === "recolor") {
    const item = notes.highlights.find((entry) => entry.id === action.id);
    if (item) { item.color = action.from; pages.add(item.page); }
  }
  pages.forEach((page) => redrawNotes(page - 1));
  hideMarkBar();
  closePinEditor(true);
  scheduleNotesSave();
}

// -- Highlights: select text, pick a colour --

function inTextLayer(node) {
  return Boolean((node?.nodeType === 1 ? node : node?.parentElement)?.closest?.(".textLayer"));
}

// The selected text as small rectangles per page, in fractions of the page width.
function selectionByPage() {
  const selection = getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount || !inTextLayer(selection.anchorNode) || !inTextLayer(selection.focusNode)) return null;
  const range = selection.getRangeAt(0);
  const all = Array.from(range.getClientRects()).filter((rect) => rect.width > 1 && rect.height > 1);
  const byPage = new Map();
  for (const index of textLayers.keys()) {
    const box = boxes[index].getBoundingClientRect();
    const mine = all.filter((rect) => {
      const centreX = rect.left + rect.width / 2;
      const centreY = rect.top + rect.height / 2;
      const whole = rect.width >= box.width * 0.95 && rect.height >= box.height * 0.9;
      return !whole && centreX >= box.left && centreX <= box.right && centreY >= box.top && centreY <= box.bottom;
    });
    // Elements and their text report the same box; keep one of each.
    const unique = mine.filter((rect, at) => !mine.some((other, otherAt) => otherAt !== at
      && other.left <= rect.left + 0.5 && other.right >= rect.right - 0.5 && other.top <= rect.top + 0.5 && other.bottom >= rect.bottom - 0.5
      && (other.width > rect.width + 0.5 || other.height > rect.height + 0.5 || otherAt < at)));
    if (unique.length) byPage.set(index + 1, unique.map((rect) => {
      const [ax, ay] = toFile(index, (rect.left - box.left) / box.width, (rect.top - box.top) / box.width);
      const [bx, by] = toFile(index, (rect.right - box.left) / box.width, (rect.bottom - box.top) / box.width);
      return [Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay)];
    }));
  }
  return byPage.size ? { byPage, text: selection.toString(), last: all.at(-1) } : null;
}

function placeMarkBar(x, y) {
  nodes.markBar.hidden = false;
  const width = nodes.markBar.offsetWidth;
  nodes.markBar.style.left = `${clamp(x - width / 2, 8, window.innerWidth - width - 8)}px`;
  nodes.markBar.style.top = `${Math.max(64, y - 46)}px`;
}

function hideMarkBar() {
  nodes.markBar.hidden = true;
  nodes.markRemove.hidden = true;
  markTarget = null;
}

function onSelectionChange() {
  clearTimeout(selectionTimer);
  selectionTimer = setTimeout(() => {
    if (drawMode) return;
    const picked = selectionByPage();
    if (!picked) { if (!markTarget) hideMarkBar(); return; }
    markTarget = null;
    nodes.markRemove.hidden = true;
    placeMarkBar(picked.last.left + picked.last.width / 2, picked.last.top);
  }, 140);
}

function addHighlight(color) {
  const picked = selectionByPage();
  if (!picked) return;
  const added = [];
  let text = picked.text;
  for (const [page, rects] of picked.byPage) {
    const item = { id: makeId("h"), page, color, rects, text };
    text = "";
    notes.highlights.push(item);
    added.push(item);
    redrawNotes(page - 1);
  }
  pushUndo({ type: "addHighlights", ids: added.map((item) => item.id) });
  getSelection().removeAllRanges();
  hideMarkBar();
  scheduleNotesSave();
}

function highlightAt(box, clientX, clientY) {
  const index = boxes.indexOf(box);
  if (index < 0) return null;
  const rect = box.getBoundingClientRect();
  const [x, y] = toFile(index, (clientX - rect.left) / rect.width, (clientY - rect.top) / rect.width);
  return notes.highlights.find((item) => item.page === index + 1 && item.rects.some(([rx, ry, rw, rh]) => x >= rx && x <= rx + rw && y >= ry && y <= ry + rh)) || null;
}

nodes.markBar.addEventListener("mousedown", (event) => event.preventDefault());
nodes.markBar.addEventListener("click", (event) => {
  const colorButton = event.target.closest("[data-mark-color]");
  if (colorButton) {
    const color = colorButton.dataset.markColor;
    if (markTarget) {
      if (markTarget.color !== color) {
        pushUndo({ type: "recolor", id: markTarget.id, from: markTarget.color });
        markTarget.color = color;
        redrawNotes(markTarget.page - 1);
        scheduleNotesSave();
      }
      hideMarkBar();
    } else {
      addHighlight(color);
    }
  } else if (event.target.closest("#markRemove") && markTarget) {
    notes.highlights = notes.highlights.filter((item) => item !== markTarget);
    pushUndo({ type: "removeHighlight", item: markTarget });
    redrawNotes(markTarget.page - 1);
    hideMarkBar();
    scheduleNotesSave();
  }
});
document.addEventListener("selectionchange", onSelectionChange);
// A click on an existing highlight offers to recolour or remove it.
nodes.pages.addEventListener("click", (event) => {
  if (noteMode && getSelection().isCollapsed) { placePin(event); return; }
  if (drawMode || !getSelection().isCollapsed) return;
  const box = event.target.closest?.(".reader-page");
  const found = box ? highlightAt(box, event.clientX, event.clientY) : null;
  if (!found) return;
  markTarget = found;
  nodes.markRemove.hidden = false;
  placeMarkBar(event.clientX, event.clientY);
});
document.addEventListener("pointerdown", (event) => {
  if (!nodes.markBar.hidden && !event.target.closest("#markBar")) hideMarkBar();
  if (!nodes.pinEditor.hidden && !event.target.closest("#pinEditor, .pin")) closePinEditor();
}, { capture: true });

// -- Pen --

function setDrawMode(on) {
  if (on) setNoteMode(false);
  drawMode = on;
  document.body.classList.toggle("is-drawing", on);
  nodes.drawBar.hidden = !on;
  nodes.penToggle.setAttribute("aria-pressed", String(on));
  if (on) { hideMarkBar(); getSelection().removeAllRanges(); }
  else { eraser = false; document.body.classList.remove("is-erasing"); nodes.penEraser.setAttribute("aria-pressed", "false"); }
}

function setEraser(on) {
  eraser = on;
  document.body.classList.toggle("is-erasing", on);
  nodes.penEraser.setAttribute("aria-pressed", String(on));
}

function pagePoint(event, rect, index) {
  const x = clamp((event.clientX - rect.left) / rect.width, 0, 1);
  const y = clamp((event.clientY - rect.top) / rect.width, 0, rect.height / rect.width);
  return toFile(index, x, y).map(roundUnit);
}

function strokeNear(stroke, x, y, reach) {
  const points = stroke.points;
  for (let index = 0; index < points.length; index += 2) {
    const ax = points[index];
    const ay = points[index + 1];
    const bx = points[index + 2] ?? ax;
    const by = points[index + 3] ?? ay;
    const dx = bx - ax;
    const dy = by - ay;
    const length = dx * dx + dy * dy;
    const along = length ? clamp(((x - ax) * dx + (y - ay) * dy) / length, 0, 1) : 0;
    if (Math.hypot(x - (ax + along * dx), y - (ay + along * dy)) <= reach) return true;
  }
  return false;
}

function eraseAt(event) {
  const [x, y] = pagePoint(event, drawing.rect, drawing.index);
  const hit = notes.strokes.filter((stroke) => stroke.page === drawing.index + 1 && strokeNear(stroke, x, y, Math.max(0.012, stroke.size * 1.5)));
  if (!hit.length) return;
  notes.strokes = notes.strokes.filter((stroke) => !hit.includes(stroke));
  drawing.erased.push(...hit);
  redrawNotes(drawing.index);
}

nodes.pages.addEventListener("pointerdown", (event) => {
  if (!drawMode || event.button !== 0) return;
  const surface = event.target.closest?.(".annot-surface");
  if (!surface) return;
  const box = surface.parentElement;
  const index = boxes.indexOf(box);
  if (index < 0) return;
  event.preventDefault();
  try { surface.setPointerCapture(event.pointerId); } catch { /* the stroke still follows the pointer over the page */ }
  const rect = box.getBoundingClientRect();
  drawing = { index, rect, pointerId: event.pointerId, erasing: eraser, erased: [], stroke: null, path: null };
  if (drawing.erasing) { eraseAt(event); return; }
  if (notes.strokes.length >= TABORA_MAX_STROKES) { drawing = null; return; }
  const [x, y] = pagePoint(event, rect, index);
  drawing.stroke = { id: makeId("s"), page: index + 1, color: penColor, size: PEN_SIZES[penSize], points: [x, y] };
  drawing.path = inkPath(drawing.stroke);
  pageNotes[index].ink.append(drawing.path);
});
nodes.pages.addEventListener("pointermove", (event) => {
  if (!drawing || event.pointerId !== drawing.pointerId) return;
  if (drawing.erasing) { eraseAt(event); return; }
  const points = drawing.stroke.points;
  const [x, y] = pagePoint(event, drawing.rect, drawing.index);
  if (Math.hypot(x - points.at(-2), y - points.at(-1)) < 0.0015 || points.length >= 3900 * 2) return;
  points.push(x, y);
  drawing.path.setAttribute("d", strokePath(points));
});
const endStroke = (event) => {
  if (!drawing || event.pointerId !== drawing.pointerId) return;
  // The mode this drag started in: Esc may have left the eraser since.
  if (drawing.erasing) {
    if (drawing.erased.length) { pushUndo({ type: "removeStrokes", items: drawing.erased }); scheduleNotesSave(); }
  } else {
    notes.strokes.push(drawing.stroke);
    pushUndo({ type: "addStroke", id: drawing.stroke.id });
    scheduleNotesSave();
  }
  drawing = null;
};
nodes.pages.addEventListener("pointerup", endStroke);
nodes.pages.addEventListener("pointercancel", endStroke);

nodes.penToggle.addEventListener("click", () => setDrawMode(!drawMode));
nodes.penDone.addEventListener("click", () => setDrawMode(false));
nodes.penUndo.addEventListener("click", undoNote);
nodes.penEraser.addEventListener("click", () => setEraser(!eraser));
nodes.drawBar.addEventListener("click", (event) => {
  const color = event.target.closest("[data-pen-color]");
  const size = event.target.closest("[data-pen-size]");
  if (color && TABORA_PEN_COLORS.includes(color.dataset.penColor)) {
    penColor = color.dataset.penColor;
    setEraser(false);
    nodes.drawBar.querySelectorAll("[data-pen-color]").forEach((button) => button.classList.toggle("is-active", button === color));
  } else if (size && PEN_SIZES[size.dataset.penSize]) {
    penSize = size.dataset.penSize;
    setEraser(false);
    nodes.drawBar.querySelectorAll("[data-pen-size]").forEach((button) => button.classList.toggle("is-active", button === size));
  }
});
document.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement) return;
  if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "z" && pdfDoc && !(event.target instanceof HTMLTextAreaElement)) { event.preventDefault(); undoNote(); }
  if (event.key === "Escape") { if (drawMode) setDrawMode(false); else if (noteMode) setNoteMode(false); else hideMarkBar(); }
});

// -- Sticky notes --

let noteMode = false;
let pinTarget = null;
let notesListFrame = 0;

function setNoteMode(on) {
  if (on) setDrawMode(false);
  noteMode = on;
  document.body.classList.toggle("is-noting", on);
  nodes.noteToggle.setAttribute("aria-pressed", String(on));
  if (on) { hideMarkBar(); getSelection().removeAllRanges(); }
}

function placePin(event) {
  const box = event.target.closest?.(".reader-page");
  const index = boxes.indexOf(box);
  if (index < 0 || notes.pins.length >= TABORA_MAX_PINS) return;
  const rect = box.getBoundingClientRect();
  const [x, y] = toFile(index,
    clamp((event.clientX - rect.left) / rect.width, 0, 0.97),
    clamp((event.clientY - rect.top) / rect.width, 0, rect.height / rect.width - 0.03)).map(roundUnit);
  const pin = { id: makeId("p"), page: index + 1, x, y, text: "" };
  notes.pins.push(pin);
  pushUndo({ type: "addPin", id: pin.id });
  redrawNotes(index);
  setNoteMode(false);
  openPinEditor(pin, pageNotes[index].pins.querySelector(`[data-id="${pin.id}"]`));
}

function openPinEditor(pin, anchor) {
  if (pinTarget && pinTarget !== pin) closePinEditor();
  pinTarget = pin;
  hideMarkBar();
  nodes.pinText.value = pin.text;
  nodes.pinEditor.hidden = false;
  const rect = anchor?.getBoundingClientRect() || { left: 200, right: 224, top: 200 };
  const width = nodes.pinEditor.offsetWidth;
  nodes.pinEditor.style.left = `${clamp(rect.right + 8, 8, window.innerWidth - width - 8)}px`;
  nodes.pinEditor.style.top = `${clamp(rect.top - 8, 64, Math.max(64, window.innerHeight - nodes.pinEditor.offsetHeight - 8))}px`;
  nodes.pinText.focus();
}

// An empty note is not kept. "discard" is used when the note itself was just undone.
function closePinEditor(discard = false) {
  const pin = pinTarget;
  pinTarget = null;
  nodes.pinEditor.hidden = true;
  if (!pin || discard) return;
  if (!pin.text.trim() && notes.pins.includes(pin)) {
    notes.pins = notes.pins.filter((item) => item !== pin);
    redrawNotes(pin.page - 1);
    scheduleNotesSave();
  }
}

function deletePin(pin) {
  notes.pins = notes.pins.filter((item) => item !== pin);
  pushUndo({ type: "removePin", item: pin });
  redrawNotes(pin.page - 1);
  scheduleNotesSave();
}

nodes.noteToggle.addEventListener("click", () => setNoteMode(!noteMode));
nodes.pinText.addEventListener("input", () => {
  if (!pinTarget) return;
  pinTarget.text = nodes.pinText.value;
  const button = pageNotes[pinTarget.page - 1]?.pins.querySelector(`[data-id="${pinTarget.id}"]`);
  if (button) { button.title = pinTarget.text.slice(0, 120); button.setAttribute("aria-label", `Note: ${pinTarget.text.slice(0, 60)}`); }
  scheduleNotesSave();
  queueNotesList();
});
nodes.pinDone.addEventListener("click", () => closePinEditor());
nodes.pinDelete.addEventListener("click", () => {
  const pin = pinTarget;
  pinTarget = null;
  nodes.pinEditor.hidden = true;
  if (pin && notes.pins.includes(pin)) deletePin(pin);
});
nodes.pinEditor.addEventListener("keydown", (event) => { if (event.key === "Escape") { event.stopPropagation(); closePinEditor(); } });

// -- The Notes tab: highlights, notes and drawings in page order --

function queueNotesList() {
  if (notesListFrame || nodes.notesList.hidden) return;
  notesListFrame = requestAnimationFrame(() => { notesListFrame = 0; renderNotesList(); });
}

function noteRow(entry) {
  const row = document.createElement("div");
  row.className = "note-row";
  const open = document.createElement("button");
  open.type = "button";
  open.className = "note-open";
  const dot = document.createElement("span");
  const text = document.createElement("span");
  text.className = "note-text";
  const label = document.createElement("span");
  const meta = document.createElement("small");
  meta.textContent = `Page ${entry.page}`;
  if (entry.kind === "highlight") {
    dot.className = `note-dot dot-${entry.item.color}`;
    label.textContent = entry.item.text || "Highlight";
  } else if (entry.kind === "pin") {
    dot.className = "note-dot dot-pin";
    label.textContent = entry.item.text;
  } else {
    dot.className = "note-dot dot-pen";
    label.textContent = entry.list.length === 1 ? "Drawing" : `Drawing (${entry.list.length} strokes)`;
  }
  text.append(label, meta);
  open.append(dot, text);
  open.addEventListener("click", () => {
    restoreTarget = 0;
    scrollToPage(entry.page);
    const box = boxes[entry.page - 1];
    nodes.scroll.scrollTop = Math.max(0, tops[entry.page - 1] + entry.y * box.offsetWidth - nodes.scroll.clientHeight / 3);
  });
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "note-remove";
  remove.textContent = "\u00D7";
  remove.setAttribute("aria-label", "Remove");
  remove.title = "Remove (Ctrl+Z brings it back)";
  remove.addEventListener("click", () => {
    if (entry.kind === "highlight") {
      notes.highlights = notes.highlights.filter((item) => item !== entry.item);
      pushUndo({ type: "removeHighlight", item: entry.item });
      redrawNotes(entry.page - 1);
      scheduleNotesSave();
    } else if (entry.kind === "pin") {
      if (pinTarget === entry.item) { pinTarget = null; nodes.pinEditor.hidden = true; }
      deletePin(entry.item);
    } else {
      notes.strokes = notes.strokes.filter((item) => !entry.list.includes(item));
      pushUndo({ type: "removeStrokes", items: entry.list });
      redrawNotes(entry.page - 1);
      scheduleNotesSave();
    }
  });
  row.append(open, remove);
  return row;
}

function renderNotesList() {
  const entries = [];
  // How far down the page on screen a point is.
  const down = (page, x, y) => toScreen(page - 1, x, y)[1];
  for (const item of notes.highlights) {
    const [x, y, w, h] = item.rects[0];
    entries.push({ kind: "highlight", page: item.page, y: Math.min(down(item.page, x, y), down(item.page, x + w, y + h)), item });
  }
  for (const item of notes.pins) entries.push({ kind: "pin", page: item.page, y: down(item.page, item.x, item.y), item });
  const drawn = new Map();
  for (const stroke of notes.strokes) drawn.set(stroke.page, [...(drawn.get(stroke.page) || []), stroke]);
  for (const [page, list] of drawn) entries.push({ kind: "drawing", page, y: Math.min(...list.map((stroke) => down(page, stroke.points[0], stroke.points[1]))), list });
  entries.sort((a, b) => a.page - b.page || a.y - b.y);
  if (!entries.length) {
    const hint = document.createElement("p");
    hint.className = "notes-empty";
    hint.textContent = "Highlights, notes and drawings you add appear here. Select text to highlight it, or use the note and pen buttons.";
    nodes.notesList.replaceChildren(hint);
    return;
  }
  nodes.notesList.replaceChildren(...entries.map(noteRow));
}

// Ctrl + wheel (also a trackpad pinch) and Ctrl + / Ctrl - zoom the PDF, not the browser page.
let wheelFactor = 1;
let wheelFrame = 0;
let wheelPoint = { x: 0, y: 0 };

// The page position under the pointer, so zooming can keep that spot under it.
function zoomFocus(clientX, clientY) {
  const area = nodes.scroll.getBoundingClientRect();
  const offsetX = clientX - area.left;
  const offsetY = clientY - area.top;
  const contentY = nodes.scroll.scrollTop + offsetY;
  let index = 0;
  for (let at = 0; at < tops.length && tops[at] <= contentY; at += 1) index = at;
  const box = boxes[index];
  return { index, offsetX, offsetY, fromTop: (contentY - tops[index]) / (box.offsetHeight || 1), fromLeft: (nodes.scroll.scrollLeft + offsetX - box.offsetLeft) / (box.offsetWidth || 1) };
}

function restoreZoomFocus(focus) {
  const box = boxes[focus.index];
  nodes.scroll.scrollTop = tops[focus.index] + focus.fromTop * box.offsetHeight - focus.offsetY;
  nodes.scroll.scrollLeft = box.offsetLeft + focus.fromLeft * box.offsetWidth - focus.offsetX;
}
const ctrlZoomOn = () => Boolean(pdfDoc) && settings?.readerCtrlWheelZoom !== false;
document.addEventListener("wheel", (event) => {
  if (!event.ctrlKey || !ctrlZoomOn()) return;
  event.preventDefault();
  wheelPoint = { x: event.clientX, y: event.clientY };
  wheelFactor *= Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.05 : 0.002));
  if (wheelFrame) return;
  wheelFrame = requestAnimationFrame(() => {
    wheelFrame = 0;
    const next = clamp(scale * wheelFactor, 0.25, 5);
    wheelFactor = 1;
    if (Math.abs(next - scale) < 0.001 || !boxes.length) return;
    const focus = zoomFocus(wheelPoint.x, wheelPoint.y);
    fitMode = false;
    scale = next;
    layout();
    restoreZoomFocus(focus);
    scheduleSave();
  });
}, { passive: false });
document.addEventListener("keydown", (event) => {
  if (!(event.ctrlKey || event.metaKey) || event.altKey || !ctrlZoomOn()) return;
  if (event.key === "+" || event.key === "=") { event.preventDefault(); zoomBy(1); }
  else if (event.key === "-") { event.preventDefault(); zoomBy(-1); }
  else if (event.key === "0") { event.preventDefault(); fitToWidth(); }
});
document.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === "+" || event.key === "=") zoomBy(1);
  else if (event.key === "-") zoomBy(-1);
  else if (event.key === "0") fitToWidth();
  else if (event.key.toLowerCase() === "r" && !event.shiftKey && !event.repeat) turnPage();
});
// Also fires when a background tab is first shown and gets its real size.
new ResizeObserver(() => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { placeTurnBar(); if (fitMode || !tops.length) layout(); else syncRendering(); }, 100);
}).observe(nodes.scroll);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") void saveWhenHidden();
  else layout();
});
window.addEventListener("pagehide", () => { void saveWhenHidden(); });

async function start() {
  const state = await getTaboraState();
  settings = state.settings;
  document.body.classList.toggle("light-theme", settings.theme === "light");
  const linkId = new URLSearchParams(location.search).get("link") || "";
  link = state.boards.flatMap((board) => board.links).find((item) => item.id === linkId) || null;
  if (!link || !isPdfUrl(link.url)) {
    showPrompt({
      title: "This PDF is not saved in Tabora",
      text: "The link may have been deleted. Open Tabora and open the PDF from your boards.",
      actions: [{ label: "Open Tabora", primary: true, run: () => { location.href = taboraApi.runtime.getURL("dashboard.html"); } }]
    });
    return;
  }
  nodes.title.textContent = link.title;
  document.title = `${link.title} · Tabora`;
  await loadFromLink();
}

start().catch((error) => {
  console.error("Tabora Reader could not start", error);
  showPrompt({ title: "Tabora Reader could not start", text: String(error?.message || error), actions: [] });
});
