/* global taboraApi, getTaboraState, setLinkPdfProgress, linkOpenUrl, isLocalPdfUrl, cleanPdfPage, cleanPdfPageCount */
"use strict";

// Tabora's own PDF reader. It draws the pages itself (pdf.js), so it knows which page you are on
// and can save it as you read. Only the page number and page count are stored, never the file.

const PDFJS_BASE = taboraApi.runtime.getURL("vendor/pdfjs/");
const FILE_ORIGIN = "file:///*";
const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];
const RENDER_MARGIN = 1600;
const MAX_FIT_WIDTH = 1000;
const MAX_CANVAS_PIXELS = 16_000_000;
const SAVE_DELAY_MS = 500;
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
let link = null;
let settings = null;
let pageCount = 0;
let currentPage = 1;
let sizes = [];
let boxes = [];
let tops = [];
let fitMode = true;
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
const rendered = new Map();

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const sizeOf = (index) => sizes[index] || sizes[0];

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
    return decodeURIComponent(new URL(link.url).pathname).replace(/^\//, "");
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
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not read the file (${response.status})`);
  return new Uint8Array(await response.arrayBuffer());
}

async function requestFilePermission() {
  const granted = await taboraApi.permissions.request({ origins: [FILE_ORIGIN] });
  if (granted) await loadFromLink();
}

async function showAccessPrompt() {
  const hasPermission = await taboraApi.permissions.contains({ origins: [FILE_ORIGIN] }).catch(() => false);
  const fileAccess = await fileSchemeAccessAllowed();
  if (!hasPermission) {
    showPrompt({
      title: "Allow Tabora to read this file",
      text: "Tabora needs your permission to read PDF files on this computer. The file stays on your computer; only the page you reach is saved.",
      actions: [{ label: "Allow", primary: true, run: requestFilePermission }, chooseFileAction, browserViewerAction]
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
    update(nodes.passwordInput.value);
  };
}

async function loadFromLink() {
  let data;
  try {
    data = await readLocalFile(link.url);
  } catch {
    await showAccessPrompt();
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

async function openDocument(data) {
  pdfjs ??= await import(`${PDFJS_BASE}pdf.min.mjs`);
  pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS_BASE}pdf.worker.min.mjs`;
  const task = pdfjs.getDocument({
    data,
    wasmUrl: `${PDFJS_BASE}wasm/`,
    standardFontDataUrl: `${PDFJS_BASE}standard_fonts/`,
    isEvalSupported: false
  });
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
  const previous = pdfDoc;
  pdfDoc = doc;
  previous?.destroy().catch(() => {});
  hidePrompt();
  pageCount = doc.numPages;
  const first = (await doc.getPage(1)).getViewport({ scale: 1 });
  sizes = Array.from({ length: pageCount }, () => null);
  sizes[0] = { w: first.width, h: first.height };

  boxes = Array.from({ length: pageCount }, (_, index) => {
    const box = document.createElement("div");
    box.className = "reader-page";
    const label = document.createElement("span");
    label.className = "reader-page-number";
    label.textContent = String(index + 1);
    box.append(label);
    return box;
  });
  nodes.pages.append(...boxes);

  const start = clamp(cleanPdfPage(link.pdf?.page) || 1, 1, pageCount);
  savedPage = cleanPdfPage(link.pdf?.page);
  savedPages = cleanPdfPageCount(link.pdf?.pages);
  nodes.controls.hidden = false;
  nodes.pageInput.max = String(pageCount);
  nodes.pageTotal.textContent = `/ ${pageCount}`;

  // Pages above the resume point need their real height before scrolling, or the position drifts.
  await measurePages(doc, 0, start);
  currentPage = start;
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
  const anchorIndex = clamp(currentPage - 1, 0, boxes.length - 1);
  const anchorTop = tops[anchorIndex] ?? 0;
  const anchorHeight = boxes[anchorIndex].offsetHeight || 1;
  const anchorRatio = tops.length ? (nodes.scroll.scrollTop - anchorTop) / anchorHeight : 0;

  if (fitMode) scale = clamp(Math.min(nodes.scroll.clientWidth - 32, MAX_FIT_WIDTH) / sizes[0].w, 0.3, 3);
  boxes.forEach((box, index) => {
    const size = sizeOf(index);
    box.style.width = `${Math.round(size.w * scale)}px`;
    box.style.height = `${Math.round(size.h * scale)}px`;
  });
  updateTops();
  nodes.zoomLabel.textContent = `${Math.round(scale * 100)}%`;
  if (restoreTarget) scrollToPage(restoreTarget);
  else nodes.scroll.scrollTop = tops[anchorIndex] + anchorRatio * boxes[anchorIndex].offsetHeight;
  syncRendering();
  clearTimeout(settleTimer);
  if (restoreTarget && document.visibilityState === "visible") settleTimer = setTimeout(() => { restoreTarget = 0; }, 1000);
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
  return low + 1;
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
    const base = page.getViewport({ scale: 1 });
    const density = Math.min(window.devicePixelRatio || 1, 2);
    let ratio = scale * density;
    const pixels = base.width * base.height * ratio * ratio;
    if (pixels > MAX_CANVAS_PIXELS) ratio *= Math.sqrt(MAX_CANVAS_PIXELS / pixels);
    const viewport = page.getViewport({ scale: ratio });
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
  const canvas = boxes[index]?.querySelector("canvas");
  if (canvas) { canvas.width = 0; canvas.remove(); }
}

function onScrollFrame() {
  scrollFrame = 0;
  if (!pdfDoc || !boxes.length) return;
  if (!restoreTarget) {
    const page = pageAtScroll();
    if (page !== currentPage) {
      currentPage = page;
      nodes.pageInput.value = String(page);
      scheduleSave();
    }
  }
  syncRendering();
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { void flushSave(); }, SAVE_DELAY_MS);
}

async function flushSave() {
  clearTimeout(saveTimer);
  if (!link || !pdfDoc || settings?.incognitoMode) return;
  const page = currentPage > 1 ? currentPage : 0;
  if (page === savedPage && pageCount === savedPages) return;
  savedPage = page;
  savedPages = pageCount;
  try {
    await setLinkPdfProgress(link.id, currentPage, pageCount);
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
nodes.zoomIn.addEventListener("click", () => zoomBy(1));
nodes.zoomOut.addEventListener("click", () => zoomBy(-1));
nodes.fitWidth.addEventListener("click", () => { fitMode = true; layout(); });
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
document.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === "+" || event.key === "=") zoomBy(1);
  else if (event.key === "-") zoomBy(-1);
  else if (event.key === "0") { fitMode = true; layout(); }
});
// Also fires when a background tab is first shown and gets its real size.
new ResizeObserver(() => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { if (fitMode || !tops.length) layout(); else syncRendering(); }, 100);
}).observe(nodes.scroll);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") void flushSave();
  else layout();
});
window.addEventListener("pagehide", () => { void flushSave(); });

async function start() {
  const state = await getTaboraState();
  settings = state.settings;
  document.body.classList.toggle("light-theme", settings.theme === "light");
  const linkId = new URLSearchParams(location.search).get("link") || "";
  link = state.boards.flatMap((board) => board.links).find((item) => item.id === linkId) || null;
  if (!link || !isLocalPdfUrl(link.url)) {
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
