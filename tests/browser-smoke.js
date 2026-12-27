const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const port = Number(process.env.TABORA_DEBUG_PORT || 9333);
const screenshotPath = process.env.TABORA_SCREENSHOT || "";
const searchScreenshotPath = process.env.TABORA_SEARCH_SCREENSHOT || "";
const lightMenuScreenshotPath = process.env.TABORA_LIGHT_MENU_SCREENSHOT || "";
const lightDialogScreenshotPath = process.env.TABORA_LIGHT_DIALOG_SCREENSHOT || "";
const popupScreenshotPath = process.env.TABORA_POPUP_SCREENSHOT || "";

class CdpClient {
  constructor(url) {
    this.socket = new WebSocket(url);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.socket.addEventListener("open", resolve, { once: true });
      this.socket.addEventListener("error", reject, { once: true });
    });
    this.socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (!message.id) { this.events.push(message); return; }
      const request = this.pending.get(message.id);
      if (!request) return;
      this.pending.delete(message.id);
      if (message.error) request.reject(new Error(message.error.message));
      else request.resolve(message.result);
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    this.socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }

  async evaluate(expression, { userGesture = false } = {}) {
    if (process.env.TABORA_SMOKE_TRACE) console.error("evaluate:", expression.replace(/\s+/g, " ").slice(0, 90));
    const result = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  }

  close() { this.socket.close(); }
}

// A small valid PDF: one line of text per page, with a correct cross-reference table.
function makePdf(count, tallFrom = Infinity) {
  // Two outline entries (contents): the first page, and the last page. Their objects come after the page objects.
  const outlineRoot = 4 + count * 2;
  const objects = [null, `<</Type/Catalog/Pages 2 0 R/Outlines ${outlineRoot} 0 R>>`, `<</Type/Pages/Count ${count}/Kids[${Array.from({ length: count }, (_, index) => `${4 + index * 2} 0 R`).join(" ")}]>>`, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"];
  for (let index = 0; index < count; index += 1) {
    const content = `BT /F1 48 Tf 40 200 Td (Page ${index + 1}) Tj ET`;
    objects[4 + index * 2] = `<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 ${index >= tallFrom ? 800 : 400}]/Resources<</Font<</F1 3 0 R>>>>/Contents ${5 + index * 2} 0 R>>`;
    objects[5 + index * 2] = `<</Length ${content.length}>>\nstream\n${content}\nendstream`;
  }
  objects[outlineRoot] = `<</Type/Outlines/First ${outlineRoot + 1} 0 R/Last ${outlineRoot + 2} 0 R/Count 2>>`;
  objects[outlineRoot + 1] = `<</Title(First chapter)/Parent ${outlineRoot} 0 R/Next ${outlineRoot + 2} 0 R/Dest[4 0 R/Fit]>>`;
  objects[outlineRoot + 2] = `<</Title(Last chapter)/Parent ${outlineRoot} 0 R/Prev ${outlineRoot + 1} 0 R/Dest[${4 + (count - 1) * 2} 0 R/Fit]>>`;
  let body = "%PDF-1.4\n";
  const offsets = [];
  for (let number = 1; number < objects.length; number += 1) {
    offsets[number] = body.length;
    body += `${number} 0 obj\n${objects[number]}\nendobj\n`;
  }
  const xref = body.length;
  body += `xref\n0 ${objects.length}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}`;
  body += `trailer<</Size ${objects.length}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
}

async function waitForTargets() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
      const page = targets.find((target) => target.type === "page");
      if (page) return page;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Brave DevTools endpoint did not become ready");
}

(async () => {
  const target = await waitForTargets();
  const client = new CdpClient(target.webSocketDebuggerUrl);
  await client.connect();
  await client.send("Page.enable");
  await client.send("Runtime.enable");
  await client.send("Page.navigate", { url: "chrome://newtab" });
  // Wait until the new tab page has loaded its scripts instead of sleeping a fixed time.
  for (let attempt = 0; attempt < 100; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    const ready = await client.evaluate(`typeof getTaboraState === "function" && Boolean(document.querySelector("#featureTool"))`).catch(() => false);
    if (ready) break;
  }

  const page = await client.evaluate(`({
    title: document.title,
    url: location.href,
    tool: Boolean(document.querySelector("#featureTool")),
    horizontalOverflow: document.documentElement.scrollWidth > innerWidth
  })`);
  assert.equal(page.title, "Tabora");
  assert.match(page.url, /^chrome-extension:\/\//);
  assert.equal(page.tool, true);
  assert.equal(page.horizontalOverflow, false);

  const manifest = await client.evaluate(`chrome.runtime.getManifest()`);
  assert.equal(manifest.manifest_version, 3);
  assert.ok(!manifest.permissions.includes("alarms"));
  assert.equal(manifest.host_permissions, undefined);
  assert.ok(!manifest.permissions.includes("downloads") && manifest.optional_permissions.includes("downloads"), "saving files stays optional");
  // A backup with a password: nothing readable in it, and only the password opens it. (Saving needs a permission a person has to allow.)
  const lockedBackup = await client.evaluate(`(async () => {
    await setBackupPassword("correct horse");
    const text = await backupFileText(true);
    const value = JSON.parse(text);
    const wrong = await decryptWithPassword(value, "wrong horse").then(() => "opened", () => "refused");
    const opened = parseTaboraBackup(await decryptWithPassword(value, "correct horse"));
    await removeBackupPassword();
    const withoutKey = await backupFileText(true).then(() => "written", (error) => error.code);
    const config = await getBackupConfig();
    return { recognised: isProtectedBackup(value), readable: /"pages"|"boards"/.test(text), wrong, pages: opened.pages.length > 0, withoutKey, on: config.on, locked: config.protected };
  })()`);
  assert.deepEqual(lockedBackup, { recognised: true, readable: false, wrong: "refused", pages: true, withoutKey: "password", on: false, locked: false });
  assert.deepEqual(manifest.optional_host_permissions, ["http://*/*", "https://*/*", "file:///*"]);

  // Local PDFs: saved from a path through the real dialog, and opened at the saved page.
  const pdfPath = path.join(os.tmpdir(), "tabora-smoke-fixture.pdf");
  fs.writeFileSync(pdfPath, makePdf(5));
  const pdfUrl = `file:///${pdfPath.replace(/\\/g, "/").replace(/^\//, "")}`;
  const pdfFlow = await client.evaluate(`(async () => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const previousNewTab = (await getTaboraState()).settings.openLinksInNewTab;
    await setSetting("openLinksInNewTab", true);
    await setSetting("openPdfsInReader", false);
    await updateTaboraState((state) => { state.boards = []; });
    const board = (await addBoard(activePage().id, "PDF board")).result;
    await refresh();
    const submit = async (value, page) => {
      openLinkDialog(board.id);
      nodes.linkUrl.value = value;
      nodes.linkUrl.dispatchEvent(new Event("input"));
      const fieldShown = !nodes.linkPdfField.hidden;
      nodes.linkPdfPage.value = page;
      nodes.linkForm.requestSubmit();
      await wait(500);
      return fieldShown;
    };
    const rejectedFieldShown = await submit("C:\\\\docs\\\\notes.txt", "");
    const afterReject = { links: (await getTaboraState()).boards[0].links.length, dialogOpen: nodes.linkDialog.open };
    nodes.linkDialog.close();
    const fieldShown = await submit(${JSON.stringify(pdfPath)}, "3");
    const link = (await getTaboraState()).boards[0].links[0];
    await refresh();
    await wait(200);
    const row = document.querySelector(".bookmark-row");
    const card = { title: row.querySelector("strong").textContent, detail: row.querySelector("small").textContent, pdfIcon: Boolean(row.querySelector(".favicon.pdf-icon")) };
    row.querySelector("[data-open-link]").click();
    await wait(1500);
    await setSetting("openLinksInNewTab", previousNewTab);
    return { rejectedFieldShown, afterReject, fieldShown, link: { url: link.url, page: link.pdf?.page, title: link.title }, card };
  })()`);
  assert.equal(pdfFlow.rejectedFieldShown, false);
  assert.deepEqual(pdfFlow.afterReject, { links: 0, dialogOpen: true });
  assert.equal(pdfFlow.fieldShown, true);
  assert.equal(pdfFlow.link.url, pdfUrl);
  assert.equal(pdfFlow.link.page, 3);
  assert.equal(pdfFlow.link.title, "tabora-smoke-fixture");
  assert.deepEqual(pdfFlow.card, { title: "tabora-smoke-fixture", detail: "Local PDF · Page 3", pdfIcon: true });
  const openedTargets = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
  const openedPdf = openedTargets.find((item) => item.type === "page" && item.url.startsWith(pdfUrl));
  assert.ok(openedPdf, `no tab opened for the PDF: ${openedTargets.map((item) => item.url).join(", ")}`);
  assert.equal(openedPdf.url, `${pdfUrl}#page=3`);
  await fetch(`http://127.0.0.1:${port}/json/close/${openedPdf.id}`);
  // The PDF opened as the active tab; a background tab throttles the timers the later steps wait on.
  await client.send("Page.bringToFront");
  await new Promise((resolve) => setTimeout(resolve, 500));

  // Tabora's reader: draws the pages, saves the page you reach, and reopens there.
  const readerSetup = await client.evaluate(`(async () => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    await setSetting("openPdfsInReader", true);
    await setSetting("openLinksInNewTab", true);
    await updateTaboraState((state) => { state.boards = []; });
    const board = (await addBoard(activePage().id, "Reader board")).result;
    const link = (await addLink(board.id, { url: ${JSON.stringify(pdfPath)} })).result;
    const gone = (await addLink(board.id, { url: "C:\\\\Tabora-smoke-missing\\\\gone.pdf" })).result;
    await refresh();
    await wait(200);
    const granted = await chrome.permissions.request({ origins: ["file:///*"] });
    return { linkId: link.id, goneId: gone.id, granted };
  })()`, { userGesture: true });
  assert.equal(readerSetup.granted, true, "the file permission was not granted");

  async function attachReader(linkId) {
    const match = `reader.html?link=${linkId}`;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const list = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
      const found = list.find((item) => item.type === "page" && item.url.includes(match));
      if (found) {
        const reader = new CdpClient(found.webSocketDebuggerUrl);
        await reader.connect();
        await reader.send("Runtime.enable");
        await reader.send("Page.enable");
        // A tab opened over CDP has no size until it is brought to the front.
        await reader.send("Page.bringToFront");
        return { reader, id: found.id };
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error(`no reader tab opened for ${linkId}`);
  }
  async function waitFor(target, expression, label) {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      if (await target.evaluate(expression).catch(() => false)) return;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    const state = await target.evaluate(`({ visibility: document.visibilityState, width: document.getElementById("readerScroll")?.clientWidth, pagesShown: getComputedStyle(document.getElementById("readerPages")).visibility, top: document.getElementById("readerScroll")?.scrollTop, canvases: document.querySelectorAll(".reader-page canvas").length, selection: getSelection().toString(), layers: document.querySelectorAll(".textLayer").length, bar: document.getElementById("markBar")?.hidden, span: Boolean(document.querySelectorAll(".reader-page")[3]?.querySelector(".textLayer span")), connected: getSelection().anchorNode?.isConnected })`).catch(() => null);
    throw new Error(`timed out waiting for ${label} (reader: ${JSON.stringify(state)})`);
  }
  async function closeReader(opened) {
    opened.reader.close();
    await fetch(`http://127.0.0.1:${port}/json/close/${opened.id}`);
    await client.send("Page.bringToFront");
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  const openCard = (linkId) => client.evaluate(`document.querySelector('[data-open-link="${linkId}"]').click()`);
  const pageHasInk = `(() => { const c = document.querySelector(".reader-page canvas"); if (!c) return false; const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] < 80 && d[i + 3] > 0) return true; return false; })()`;

  // Middle-click goes through Tabora too: the reader opens and the link is recorded.
  const middlePrevented = await client.evaluate(`(async () => {
    await updateTaboraState((state) => { state.recentlyOpened = []; });
    return !document.querySelector('[data-open-link="${readerSetup.linkId}"] strong').dispatchEvent(new MouseEvent("auxclick", { button: 1, bubbles: true, cancelable: true }));
  })()`);
  assert.equal(middlePrevented, true);
  await closeReader(await attachReader(readerSetup.linkId));
  await waitFor(client, `(async () => (await getTaboraState()).recentlyOpened[0]?.linkId === "${readerSetup.linkId}")()`, "the middle-click to be recorded");

  // First read: pages draw, and moving to page 4 is saved with the page count.
  await openCard(readerSetup.linkId);
  const firstRead = await attachReader(readerSetup.linkId);
  await waitFor(firstRead.reader, pageHasInk, "the first page to draw");
  const readerInfo = await firstRead.reader.evaluate(`({ controls: !document.getElementById("readerControls").hidden, total: document.getElementById("pageTotal").textContent, pages: document.querySelectorAll(".reader-page").length, title: document.title })`);
  assert.deepEqual(readerInfo, { controls: true, total: "/ 5", pages: 5, title: "tabora-smoke-fixture · Tabora" });
  // The invisible text must cover the drawn text: "Page 1" in 48pt Helvetica is 152pt wide on a 300pt page, 40pt from the left.
  await waitFor(firstRead.reader, `Boolean(document.querySelector(".textLayer span"))`, "the text layer");
  const textBox = await firstRead.reader.evaluate(`(() => {
    const page = document.querySelector(".reader-page").getBoundingClientRect();
    const text = document.querySelector(".textLayer span").getBoundingClientRect();
    return { left: (text.left - page.left) / page.width, width: text.width / page.width, height: text.height / page.width };
  })()`);
  assert.ok(Math.abs(textBox.left - 40 / 300) < 0.01 && Math.abs(textBox.width - 152 / 300) < 0.02 && Math.abs(textBox.height - 48 / 300) < 0.02, `the text layer is off: ${JSON.stringify(textBox)}`);
  // A copy with notes: made, checked by the reader itself, and still a turned PDF with the note in it.
  const copied = await firstRead.reader.evaluate(`(async () => {
    notes.highlights.push({ id: "copy-h", page: 1, color: "yellow", rects: [[0.1, 0.4, 0.5, 0.1], [0.1, 0.48, 0.3, 0.1]], text: "" });
    notes.strokes.push({ id: "copy-s", page: 1, color: "red", size: 0.004, points: [0.1, 0.2, 0.5, 0.2] });
    notes.pins.push({ id: "copy-p", page: 1, x: 0.98, y: 0.1, text: "Remember (this) – ✓" });
    turns[1] = 1;
    try {
      const data = await makeCopy(new Set(["highlights", "strokes", "pins"]));
      const copy = await pdfjs.getDocument({ ...PDF_OPTIONS, data }).promise;
      const found = await (await copy.getPage(1)).getAnnotations();
      return { pages: copy.numPages, turned: (await copy.getPage(2)).rotate, types: found.map((item) => item.subtype).sort(), comment: found.some((item) => item.contentsObj?.str === "Remember (this) – ✓"), left: pdfDoc.annotationStorage.size };
    } finally {
      notes = { highlights: [], strokes: [], pins: [] };
      turns[1] = 0;
    }
  })()`);
  assert.equal(copied.pages, 5);
  assert.equal(copied.turned, 90);
  assert.deepEqual(copied.types.filter((type) => type !== "Popup"), ["Highlight", "Highlight", "Ink"]);
  assert.equal(copied.comment, true);
  assert.equal(copied.left, 0);
  // The engine for older browsers has to be there, and be the same version.
  const engines = await firstRead.reader.evaluate(`(async () => ({ used: pdfjs.version, legacy: (await import("./vendor/pdfjs/legacy/pdf.min.mjs")).version, worker: (await fetch("./vendor/pdfjs/legacy/pdf.worker.min.mjs")).ok }))()`);
  assert.deepEqual(engines, { used: engines.legacy, legacy: engines.used, worker: true });
  // Turning a page: the invisible text turns with it, the turn is saved, and Undo takes it back.
  const turnedText = `(() => {
    const page = document.querySelector(".reader-page").getBoundingClientRect();
    const span = document.querySelector(".reader-page .textLayer span")?.getBoundingClientRect();
    return span && page.width > page.height ? { top: (span.top - page.top) / page.height, height: span.height / page.height, right: (page.right - span.right) / page.width } : null;
  })()`;
  await firstRead.reader.evaluate(`document.getElementById("turnPage").click()`);
  await waitFor(firstRead.reader, `Boolean(${turnedText})`, "the turned page to draw");
  const turnedBox = await firstRead.reader.evaluate(turnedText);
  assert.ok(Math.abs(turnedBox.top - 40 / 300) < 0.01 && Math.abs(turnedBox.height - 152 / 300) < 0.02 && turnedBox.right > 0.3 && turnedBox.right < 0.5, `the text did not turn with the page: ${JSON.stringify(turnedBox)}`);
  await waitFor(client, `(async () => (await getTaboraState()).boards[0].links[0].pdf?.turn?.pages?.[1] === 1)()`, "the turned page to be saved");
  await firstRead.reader.evaluate(`document.getElementById("turnUndo").click()`);
  await waitFor(client, `(async () => { const { pdf } = (await getTaboraState()).boards[0].links[0]; return pdf && !pdf.turn; })()`, "the undone turn to be saved");
  await firstRead.reader.evaluate(`(() => { const input = document.getElementById("pageInput"); input.value = "4"; input.dispatchEvent(new Event("change")); })()`);
  await new Promise((resolve) => setTimeout(resolve, 1500));
  const savedProgress = await client.evaluate(`(async () => { const link = (await getTaboraState()).boards[0].links[0]; return { ...link.pdf }; })()`);
  assert.deepEqual(savedProgress, { pages: 5, page: 4 });
  await closeReader(firstRead);
  const progressCard = await client.evaluate(`(async () => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const row = document.querySelector('.bookmark-row[data-link-id="${readerSetup.linkId}"]');
    return { detail: row.querySelector("small").textContent, barWidth: row.querySelector(".pdf-progress i")?.style.width };
  })()`);
  assert.deepEqual(progressCard, { detail: "Local PDF · Page 4 of 5", barWidth: "80%" });

  // Second read: it reopens on page 4, with that page drawn.
  await openCard(readerSetup.linkId);
  const secondRead = await attachReader(readerSetup.linkId);
  await waitFor(secondRead.reader, `Boolean(document.querySelectorAll(".reader-page")[3]?.querySelector("canvas"))`, "page 4 to draw");
  const resumed = await secondRead.reader.evaluate(`({ page: document.getElementById("pageInput").value, scrolled: document.getElementById("readerScroll").scrollTop > 100 })`);
  assert.deepEqual(resumed, { page: "4", scrolled: true });
  // The pages stay hidden until they are scrolled to the saved page, then show.
  assert.deepEqual(await secondRead.reader.evaluate(`({ opening: document.getElementById("readerOpening").hidden, visibility: getComputedStyle(document.getElementById("readerPages")).visibility })`), { opening: true, visibility: "visible" });

  // Highlights: select text and pick a colour. It shows, is saved, and a click on it offers Remove.
  const savedNotes = () => client.evaluate(`(async () => { const link = (await getTaboraState()).boards[0].links[0]; return { highlights: (link.annotations?.highlights || []).map((item) => ({ page: item.page, color: item.color, text: item.text })), strokes: (link.annotations?.strokes || []).length }; })()`);
  const notesBecome = async (expected, label) => {
    let last = null;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      last = await savedNotes();
      if (JSON.stringify(last) === JSON.stringify(expected)) return;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.deepEqual(last, expected, label);
  };
  await waitFor(secondRead.reader, `document.querySelectorAll(".reader-page")[3]?.querySelectorAll(".textLayer span").length > 0`, "the page 4 text layer");
  // The page can still be redrawn right after it opens (the side panel changes the width), which clears a selection; try again.
  for (let attempt = 0; attempt < 6; attempt += 1) {
    await secondRead.reader.evaluate(`(() => { const span = document.querySelectorAll(".reader-page")[3]?.querySelector(".textLayer span"); if (!span) return; const range = document.createRange(); range.selectNodeContents(span); const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range); })()`);
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (await secondRead.reader.evaluate(`!document.getElementById("markBar").hidden`)) break;
  }
  await waitFor(secondRead.reader, `!document.getElementById("markBar").hidden`, "the highlight colour bar");
  await secondRead.reader.evaluate(`document.querySelector('[data-mark-color="green"]').click()`);
  await waitFor(secondRead.reader, `document.querySelectorAll(".reader-page")[3].querySelectorAll(".hl-green").length >= 1`, "the highlight to show");
  await notesBecome({ highlights: [{ page: 4, color: "green", text: "Page 4" }], strokes: 0 }, "the highlight was not saved");
  await secondRead.reader.evaluate(`(() => { const hl = document.querySelector(".hl-green").getBoundingClientRect(); document.querySelectorAll(".reader-page")[3].dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: hl.left + hl.width / 2, clientY: hl.top + hl.height / 2 })); })()`);
  await waitFor(secondRead.reader, `!document.getElementById("markRemove").hidden`, "the Remove button");
  await secondRead.reader.evaluate(`document.getElementById("markRemove").click()`);
  await waitFor(secondRead.reader, `document.querySelectorAll(".hl").length === 0`, "the highlight to go");
  await notesBecome({ highlights: [], strokes: 0 }, "the removed highlight was still saved");

  // Pen: draw a stroke with the mouse, erase it, then bring it back with Undo.
  await secondRead.reader.evaluate(`document.getElementById("penToggle").click()`);
  assert.deepEqual(await secondRead.reader.evaluate(`({ drawing: document.body.classList.contains("is-drawing"), bar: !document.getElementById("drawBar").hidden })`), { drawing: true, bar: true });
  const spot = await secondRead.reader.evaluate(`(() => { const page = document.querySelectorAll(".annot-surface")[3].getBoundingClientRect(); const area = document.getElementById("readerScroll").getBoundingClientRect(); const top = Math.max(page.top, area.top) + 40; const bottom = Math.min(page.bottom, area.bottom) - 40; return { x: Math.max(page.left, area.left) + 40, y: Math.round((top + bottom) / 2) }; })()`);
  const mouse = (type, x, y, buttons = 1) => secondRead.reader.send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !buttons ? "none" : "left", buttons, clickCount: 1 });
  await mouse("mousePressed", spot.x, spot.y);
  await mouse("mouseMoved", spot.x + 30, spot.y + 12);
  await mouse("mouseMoved", spot.x + 60, spot.y + 24);
  await mouse("mouseMoved", spot.x + 90, spot.y + 12);
  await mouse("mouseReleased", spot.x + 90, spot.y + 12, 0);
  await waitFor(secondRead.reader, `document.querySelectorAll(".reader-page")[3].querySelectorAll(".annot-ink path").length === 1`, "the pen stroke");
  await notesBecome({ highlights: [], strokes: 1 }, "the stroke was not saved");
  await secondRead.reader.evaluate(`document.getElementById("penEraser").click()`);
  await mouse("mousePressed", spot.x + 60, spot.y + 24);
  await mouse("mouseReleased", spot.x + 60, spot.y + 24, 0);
  await waitFor(secondRead.reader, `document.querySelectorAll(".annot-ink path").length === 0`, "the eraser to remove the stroke");
  await secondRead.reader.evaluate(`document.getElementById("penUndo").click()`);
  await waitFor(secondRead.reader, `document.querySelectorAll(".annot-ink path").length === 1`, "Undo to bring the stroke back");
  await secondRead.reader.evaluate(`document.getElementById("penDone").click()`);
  assert.equal(await secondRead.reader.evaluate(`document.body.classList.contains("is-drawing")`), false);
  await notesBecome({ highlights: [], strokes: 1 }, "the restored stroke was not saved");

  // Sticky notes: add one, type in it, see it in the Notes tab, open it from there, then delete it.
  const savedPins = () => client.evaluate(`(async () => ((await getTaboraState()).boards[0].links[0].annotations?.pins || []).map((pin) => ({ page: pin.page, text: pin.text })))()`);
  await secondRead.reader.evaluate(`document.getElementById("noteToggle").click()`);
  assert.equal(await secondRead.reader.evaluate(`document.body.classList.contains("is-noting")`), true);
  await secondRead.reader.evaluate(`(() => { const box = document.querySelectorAll(".reader-page")[3]; const r = box.getBoundingClientRect(); box.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.left + 80, clientY: r.top + 80 })); })()`);
  await waitFor(secondRead.reader, `!document.getElementById("pinEditor").hidden && document.querySelectorAll(".pin").length === 1`, "the note editor");
  await secondRead.reader.evaluate(`(() => { const text = document.getElementById("pinText"); text.value = "Check this later"; text.dispatchEvent(new Event("input", { bubbles: true })); })()`);
  for (let attempt = 0; attempt < 40 && JSON.stringify(await savedPins()) !== JSON.stringify([{ page: 4, text: "Check this later" }]); attempt += 1) await new Promise((resolve) => setTimeout(resolve, 250));
  assert.deepEqual(await savedPins(), [{ page: 4, text: "Check this later" }]);
  await secondRead.reader.evaluate(`document.getElementById("pinDone").click()`);
  await secondRead.reader.evaluate(`document.getElementById("tabNotes").click()`);
  await waitFor(secondRead.reader, `document.querySelectorAll(".note-row").length === 2`, "the Notes tab to list the note and the drawing");
  assert.match(await secondRead.reader.evaluate(`document.getElementById("notesList").textContent`), /Check this later/);
  // A tab that is not in front does not run its scroll updates.
  await secondRead.reader.send("Page.bringToFront");
  await secondRead.reader.evaluate(`document.getElementById("readerScroll").scrollTop = 0`);
  await waitFor(secondRead.reader, `document.getElementById("pageInput").value === "1"`, "the page box to show page 1");
  await secondRead.reader.evaluate(`[...document.querySelectorAll(".note-row")].find((row) => row.textContent.includes("Check this later")).querySelector(".note-open").click()`);
  await waitFor(secondRead.reader, `document.getElementById("pageInput").value === "4"`, "the note to open its page");
  await secondRead.reader.evaluate(`document.querySelector(".pin").click()`);
  await waitFor(secondRead.reader, `!document.getElementById("pinEditor").hidden`, "the note to reopen");
  await secondRead.reader.evaluate(`document.getElementById("pinDelete").click()`);
  await waitFor(secondRead.reader, `document.querySelectorAll(".pin").length === 0`, "the note to go");
  for (let attempt = 0; attempt < 40 && (await savedPins()).length; attempt += 1) await new Promise((resolve) => setTimeout(resolve, 250));
  assert.deepEqual(await savedPins(), []);
  await secondRead.reader.evaluate(`document.getElementById("tabThumbs").click()`);

  // Page previews: the current page is marked, clicking a preview goes there, and the contents tab follows an outline entry.
  await secondRead.reader.evaluate(`(() => { const toggle = document.getElementById("sidebarToggle"); if (document.getElementById("readerSidebar").hidden) toggle.click(); })()`);
  await waitFor(secondRead.reader, `document.querySelectorAll(".reader-thumb canvas").length > 0`, "page previews to draw");
  assert.equal(await secondRead.reader.evaluate(`document.querySelector(".reader-thumb.is-current")?.dataset.index`), "3");
  await secondRead.reader.evaluate(`document.querySelectorAll(".reader-thumb")[1].click()`);
  await waitFor(secondRead.reader, `document.getElementById("pageInput").value === "2"`, "the preview click to change page");
  await waitFor(secondRead.reader, `!document.getElementById("tabOutline").hidden`, "the contents tab");
  await secondRead.reader.evaluate(`document.getElementById("tabOutline").click()`);
  const outlineTitles = await secondRead.reader.evaluate(`[...document.querySelectorAll(".reader-outline-title")].map((item) => item.textContent)`);
  assert.deepEqual(outlineTitles, ["First chapter", "Last chapter"]);
  await secondRead.reader.evaluate(`[...document.querySelectorAll(".reader-outline-title")][1].click()`);
  await waitFor(secondRead.reader, `document.getElementById("pageInput").value === "5"`, "the contents entry to change page");
  await secondRead.reader.evaluate(`document.getElementById("tabThumbs").click()`);

  // Fit page shows a whole page: its height fits the reading area.
  await secondRead.reader.evaluate(`document.getElementById("fitPage").click()`);
  await new Promise((resolve) => setTimeout(resolve, 600));
  const fitted = await secondRead.reader.evaluate(`({ page: document.querySelector(".reader-page").offsetHeight, area: document.getElementById("readerScroll").clientHeight })`);
  assert.ok(fitted.page <= fitted.area, `Fit page is taller than the reading area (${fitted.page} > ${fitted.area})`);

  // Search finds text through the invisible text layer, marks it and jumps to its page.
  await waitFor(secondRead.reader, `document.querySelectorAll(".textLayer span").length > 0`, "the text layer");
  await secondRead.reader.evaluate(`(() => { document.getElementById("searchToggle").click(); const input = document.getElementById("searchInput"); input.value = "page 2"; input.dispatchEvent(new Event("input")); })()`);
  await waitFor(secondRead.reader, `document.getElementById("searchCount").textContent === "1 of 1" && Boolean(document.querySelector(".reader-page:nth-child(2) mark.selected"))`, "the search match on page 2");
  const found = await secondRead.reader.evaluate(`({ text: document.querySelector("mark.selected").textContent.toLowerCase(), page: document.getElementById("pageInput").value })`);
  assert.deepEqual(found, { text: "page 2", page: "2" });
  // The invisible text sits on top of the drawn words: "Page 2" starts at x=40 and spans y=200..235 of a 300x400 page.
  const placed = await secondRead.reader.evaluate(`(() => { const mark = document.querySelector("mark.selected").getBoundingClientRect(); const box = document.querySelector(".reader-page:nth-child(2)").getBoundingClientRect(); return { left: (mark.left - box.left) / box.width, centre: ((mark.top + mark.bottom) / 2 - box.top) / box.height }; })()`);
  assert.ok(Math.abs(placed.left - 40 / 300) < 0.05, `text layer is misplaced horizontally (${placed.left})`);
  assert.ok(placed.centre > 0.35 && placed.centre < 0.55, `text layer is misplaced vertically (${placed.centre})`);
  await secondRead.reader.evaluate(`(() => { const input = document.getElementById("searchInput"); input.value = "page"; input.dispatchEvent(new Event("input")); })()`);
  await waitFor(secondRead.reader, `document.getElementById("searchCount").textContent.endsWith("of 5")`, "five matches for 'page'");
  await secondRead.reader.evaluate(`(() => { const input = document.getElementById("searchInput"); input.value = "zzzz"; input.dispatchEvent(new Event("input")); })()`);
  await waitFor(secondRead.reader, `document.getElementById("searchCount").textContent === "No matches"`, "no matches message");
  await secondRead.reader.evaluate(`document.getElementById("searchClose").click()`);

  // Ctrl + wheel zooms the PDF and is kept from zooming the browser page.
  const wheelZoom = await secondRead.reader.evaluate(`(async () => {
    const before = document.getElementById("zoomLabel").textContent;
    const event = new WheelEvent("wheel", { ctrlKey: true, deltaY: -100, cancelable: true, bubbles: true });
    document.getElementById("readerScroll").dispatchEvent(event);
    await new Promise((resolve) => setTimeout(resolve, 300));
    return { prevented: event.defaultPrevented, changed: document.getElementById("zoomLabel").textContent !== before };
  })()`);
  assert.deepEqual(wheelZoom, { prevented: true, changed: true });
  // The spot under the pointer stays under it while zooming.
  const focus = await secondRead.reader.evaluate(`(async () => {
    const area = document.getElementById("readerScroll").getBoundingClientRect();
    const x = area.left + area.width / 2;
    const y = area.top + area.height / 2;
    const boxes = [...document.querySelectorAll(".reader-page")];
    const index = boxes.findIndex((box) => { const r = box.getBoundingClientRect(); return y >= r.top && y <= r.bottom; });
    const fractions = () => { const r = boxes[index].getBoundingClientRect(); return { fx: (x - r.left) / r.width, fy: (y - r.top) / r.height }; };
    const before = fractions();
    document.getElementById("readerScroll").dispatchEvent(new WheelEvent("wheel", { ctrlKey: true, deltaY: -150, clientX: x, clientY: y, cancelable: true, bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 400));
    const after = fractions();
    return { index, dx: Math.abs(after.fx - before.fx), dy: Math.abs(after.fy - before.fy) };
  })()`);
  assert.ok(focus.index >= 0 && focus.dx < 0.03 && focus.dy < 0.03, `zoom moved the spot under the pointer (${JSON.stringify(focus)})`);

  // A zoom you set is saved with the page; fit width clears it.
  await secondRead.reader.evaluate(`document.getElementById("zoomOut").click()`);
  await new Promise((resolve) => setTimeout(resolve, 1500));
  const zoomSaved = await client.evaluate(`(async () => (await getTaboraState()).boards[0].links[0].pdf.zoom)()`);
  assert.ok(zoomSaved >= 25 && zoomSaved < 300, `zoom was not saved (${zoomSaved})`);
  await secondRead.reader.evaluate(`document.getElementById("fitWidth").click()`);
  await new Promise((resolve) => setTimeout(resolve, 1500));
  assert.equal(await client.evaluate(`(async () => (await getTaboraState()).boards[0].links[0].pdf.zoom)()`), undefined);
  await closeReader(secondRead);

  // Opening at a saved page never shows page 1 first: watch every frame from the start of the load.
  // A long file makes the page measuring slow enough for a resize to land in the middle of it.
  const longPdfPath = path.join(os.tmpdir(), "tabora-smoke-long.pdf");
  // Pages from 100 on are twice as tall, so unmeasured pages above page 250 really do have a different height.
  fs.writeFileSync(longPdfPath, makePdf(300, 100));
  const longLinkId = await client.evaluate(`(async () => {
    const board = (await getTaboraState()).boards[0];
    return (await addLink(board.id, { url: ${JSON.stringify(longPdfPath)}, pdfPage: 250 })).result.id;
  })()`);
  const resumeTab = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" }).then((response) => response.json());
  const watcher = new CdpClient(resumeTab.webSocketDebuggerUrl);
  await watcher.connect();
  await watcher.send("Page.enable");
  await watcher.send("Runtime.enable");
  await watcher.send("Page.bringToFront");
  await watcher.send("Page.addScriptToEvaluateOnNewDocument", { source: `
    window.__frames = [];
    const watch = () => {
      const pages = document.getElementById("readerPages");
      const scroll = document.getElementById("readerScroll");
      if (pages && scroll && pages.children.length) window.__frames.push({ visible: getComputedStyle(pages).visibility === "visible", top: scroll.scrollTop, shownPage: document.getElementById("readerControls").hidden ? "" : document.getElementById("pageInput").value });
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  ` });
  await watcher.send("Page.navigate", { url: `${new URL("reader.html", page.url).href}?link=${longLinkId}` });
  await waitFor(watcher, `document.querySelectorAll(".reader-page canvas").length > 0 && document.getElementById("pageInput").value === "250"`, "the reader to open at page 250");
  await new Promise((resolve) => setTimeout(resolve, 500));
  // The rest of the file is measured in the background; the view must stay on page 250 when that changes the heights.
  await new Promise((resolve) => setTimeout(resolve, 2500));
  const stayed = await watcher.evaluate(`(() => { const area = document.getElementById("readerScroll").getBoundingClientRect(); const box = document.querySelectorAll(".reader-page")[249].getBoundingClientRect(); return { page: document.getElementById("pageInput").value, onScreen: box.top < area.bottom && box.bottom > area.top }; })()`);
  assert.deepEqual(stayed, { page: "250", onScreen: true });
  const frames = await watcher.evaluate(`window.__frames`);
  const shownAtTop = frames.filter((frame) => frame.visible && frame.top < 50);
  assert.ok(frames.length > 0, "no frames were recorded");
  assert.equal(shownAtTop.length, 0, `the first page was shown before the saved page (${shownAtTop.length} frames)`);
  const showedPageOne = frames.filter((frame) => frame.shownPage === "1");
  assert.equal(showedPageOne.length, 0, `the page box said 1 before the saved page (${showedPageOne.length} frames)`);
  watcher.close();
  await fetch(`http://127.0.0.1:${port}/json/close/${resumeTab.id}`);
  await client.send("Page.bringToFront");
  fs.rmSync(longPdfPath, { force: true });

  // A missing file asks for the file again; picking it opens it with the same saved link.
  await openCard(readerSetup.goneId);
  const missing = await attachReader(readerSetup.goneId);
  await waitFor(missing.reader, `!document.getElementById("readerPrompt").hidden && document.getElementById("promptTitle").textContent !== ""`, "the missing-file prompt");
  const prompt = await missing.reader.evaluate(`({ title: document.getElementById("promptTitle").textContent, buttons: [...document.querySelectorAll("#promptActions button")].map((button) => button.textContent) })`);
  assert.deepEqual(prompt, { title: "Could not read the file", buttons: ["Choose the file…", "Open in browser viewer"] });
  await missing.reader.send("DOM.enable");
  const documentNode = await missing.reader.send("DOM.getDocument");
  const fileInput = await missing.reader.send("DOM.querySelector", { nodeId: documentNode.root.nodeId, selector: "#fileInput" });
  await missing.reader.send("DOM.setFileInputFiles", { nodeId: fileInput.nodeId, files: [pdfPath] });
  await waitFor(missing.reader, pageHasInk, "the picked file to draw");
  assert.equal(await missing.reader.evaluate(`document.getElementById("pageTotal").textContent`), "/ 5");
  // Another file replaces the open one, as when you drop it on the reader.
  const secondPdfPath = path.join(os.tmpdir(), "tabora-smoke-second.pdf");
  fs.writeFileSync(secondPdfPath, makePdf(3));
  await missing.reader.send("DOM.setFileInputFiles", { nodeId: fileInput.nodeId, files: [secondPdfPath] });
  await waitFor(missing.reader, `document.getElementById("pageTotal").textContent === "/ 3"`, "the second file to replace the first");
  await waitFor(missing.reader, pageHasInk, "the second file to draw");
  fs.rmSync(secondPdfPath, { force: true });
  await closeReader(missing);

  // An online PDF: the reader asks for that one site, downloads the file, and saves the page you reach.
  const http = require("node:http");
  const onlinePdf = makePdf(3);
  const server = http.createServer((request, response) => {
    response.writeHead(200, { "Content-Type": "application/pdf", "Content-Length": onlinePdf.length });
    response.end(onlinePdf);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const onlineUrl = `http://127.0.0.1:${server.address().port}/online-smoke.pdf`;
  const onlineLinkId = await client.evaluate(`(async () => {
    const board = (await getTaboraState()).boards[0];
    return (await addLink(board.id, { url: ${JSON.stringify(onlineUrl)} })).result.id;
  })()`);
  await client.evaluate(`(async () => { await refresh(); await new Promise((resolve) => setTimeout(resolve, 200)); })()`);
  await openCard(onlineLinkId);
  const onlineAsk = await attachReader(onlineLinkId);
  await waitFor(onlineAsk.reader, `!document.getElementById("readerPrompt").hidden && document.getElementById("promptTitle").textContent !== ""`, "the online permission prompt");
  assert.equal(await onlineAsk.reader.evaluate(`document.getElementById("promptTitle").textContent`), "Allow Tabora to open this PDF");
  await closeReader(onlineAsk);
  // A fresh profile asks the user to allow the site, and nobody clicks it here. The rest runs when the site was already allowed.
  const onlineGranted = await client.evaluate(`Promise.race([chrome.permissions.request({ origins: ["${new URL(onlineUrl).origin}/*"] }), new Promise((resolve) => setTimeout(() => resolve(false), 4000))])`, { userGesture: true });
  if (!onlineGranted) {
    console.warn("Skipped the online PDF check: the browser is waiting for a person to allow the site.");
  } else {
    await openCard(onlineLinkId);
    const onlineRead = await attachReader(onlineLinkId);
    await waitFor(onlineRead.reader, pageHasInk, "the online PDF to draw");
    assert.equal(await onlineRead.reader.evaluate(`document.getElementById("pageTotal").textContent`), "/ 3");
    await onlineRead.reader.evaluate(`(() => { const input = document.getElementById("pageInput"); input.value = "3"; input.dispatchEvent(new Event("change")); })()`);
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const onlineSaved = await client.evaluate(`(async () => { const link = (await getTaboraState()).boards[0].links.find((item) => item.id === "${onlineLinkId}"); return { ...link.pdf }; })()`);
    assert.deepEqual(onlineSaved, { pages: 3, page: 3 });
    await closeReader(onlineRead);
  }
  server.close();

  await client.evaluate(`(async () => { await setSetting("openLinksInNewTab", false); })()`);
  fs.rmSync(pdfPath, { force: true });

  // Tags and self-filling boards, through the real dialogs.
  const tagFlow = await client.evaluate(`(async () => {
    const until = async (check) => { for (let i = 0; i < 100; i += 1) { if (check()) return; await new Promise((resolve) => setTimeout(resolve, 50)); } throw new Error("timed out: " + check); };
    await updateTaboraState((state) => { state.boards = []; });
    const board = (await addBoard(activePage().id, "Tag source")).result;
    const link = (await addLink(board.id, { title: "Tagged page", url: "https://tagged.example/" })).result;
    await addLink(board.id, { title: "Plain page", url: "https://plain.example/" });
    await refresh();
    const saved = () => appState.boards.find((item) => item.id === board.id).links.find((item) => item.id === link.id);
    openLinkDialog(board.id, saved());
    const input = document.querySelector("#linkTagInput");
    input.focus();
    input.value = "Read Later";
    input.dispatchEvent(new Event("input"));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    input.value = "typed only";
    nodes.linkForm.requestSubmit();
    await until(() => !nodes.linkDialog.open && saved().tags?.length === 2);
    openBoardDialog(null, { smart: true });
    [...document.querySelectorAll("#smartPresets button")].at(-1).click();
    const name = nodes.boardName.value;
    const matches = document.querySelector("#smartMatches").textContent;
    nodes.boardForm.requestSubmit();
    await until(() => document.querySelector(".board-card.is-smart .bookmark-row"));
    const rows = [...document.querySelectorAll(".board-card.is-smart .bookmark-row strong")].map((row) => row.textContent);
    document.querySelector(".board-card.is-smart [data-tag]").click();
    const result = {
      tags: saved().tags, name, matches, rows,
      search: nodes.globalSearch.value,
      searchOpen: !nodes.searchPanel.hidden,
      summary: nodes.searchResultsSummary.textContent,
      stored: appState.boards.find((item) => item.smart).links.length
    };
    closeSearch();
    return result;
  })()`);
  // The menu button of a link: visible without pointing at it, and it moves the link to another board.
  const linkMenu = await client.evaluate(`(async () => {
    const until = async (check) => { for (let i = 0; i < 100; i += 1) { if (check()) return; await new Promise((resolve) => setTimeout(resolve, 50)); } throw new Error("timed out: " + check); };
    const target = (await addBoard(activePage().id, "Move target")).result;
    await refresh();
    const button = document.querySelector('.board-card:not(.is-smart) [data-link-menu]');
    const result = { on: appState.settings.alwaysShowButtons, visible: button.offsetWidth > 0, others: document.querySelector("[data-delete-link]").offsetWidth };
    const linkId = button.dataset.linkMenu;
    button.click();
    result.items = [...document.querySelectorAll("#contextMenu button")].map((item) => item.textContent.trim());
    [...document.querySelectorAll("#contextMenu button")].find((item) => item.textContent.includes("Move to")).click();
    result.boards = [...document.querySelectorAll("#paletteResults strong")].map((item) => item.textContent);
    document.querySelector("#paletteResults .palette-row").click();
    await until(() => appState.boards.find((item) => item.id === target.id).links.some((link) => link.id === linkId));
    return result;
  })()`);
  assert.deepEqual(linkMenu, {
    on: true, visible: true, others: 0,
    items: ["Open in new tab", "Edit", "Edit tags", "Copy link", "Move to another board…", "Delete"],
    boards: ["Move target"]
  });
  assert.deepEqual(tagFlow.tags, ["read later", "typed only"]);
  assert.equal(tagFlow.name, "#read later");
  assert.match(tagFlow.matches, /^1 link matches now/);
  assert.deepEqual(tagFlow.rows, ["Tagged page"]);
  assert.equal(tagFlow.search, "#read later");
  assert.equal(tagFlow.searchOpen, true);
  assert.equal(tagFlow.summary, "1 link tagged #read later");
  assert.equal(tagFlow.stored, 0);

  const tour = await client.evaluate(`(async () => {
    await updateTaboraState((state) => {
      state.boards = [];
      state.settings.onboardingComplete = false;
    });
    await refresh();
    await new Promise((resolve) => setTimeout(resolve, 80));
    const card = document.querySelector("#onboardingCard");
    const initial = {
      visible: !card.hidden,
      title: document.querySelector("#onboardingTitle").textContent,
      actions: [...document.querySelectorAll("[data-onboarding-action]")].map((button) => button.textContent)
    };
    document.querySelector('[data-onboarding-action="2"]').click();
    const editorOpened = document.querySelector("#boardDialog").open;
    document.querySelector("#boardDialog").close();
    await addBoard(activePage().id, "Tour board");
    await refresh();
    await new Promise((resolve) => setTimeout(resolve, 100));
    const afterBoard = document.querySelector("#onboardingTitle").textContent;
    document.querySelector("[data-onboarding-dismiss]").click();
    await new Promise((resolve) => setTimeout(resolve, 80));
    const state = await getTaboraState();
    return { initial, editorOpened, afterBoard, complete: state.settings.onboardingComplete, closed: card.hidden };
  })()`);
  assert.equal(tour.initial.visible, true);
  assert.equal(tour.initial.title, "Bring your bookmarks in");
  assert.deepEqual(tour.initial.actions, ["Import bookmarks", "Save open tabs", "Start empty"]);
  assert.equal(tour.editorOpened, true);
  assert.equal(tour.afterBoard, "Add a useful link");
  assert.equal(tour.complete, true);
  assert.equal(tour.closed, true);

  const accessibility = await client.evaluate(`(() => {
    const dialogs = [...document.querySelectorAll("dialog")];
    const namedDialogs = dialogs.every((dialog) => {
      const labelId = dialog.getAttribute("aria-labelledby");
      return Boolean(labelId && document.getElementById(labelId)?.textContent.trim());
    });
    const trigger = document.querySelector('[data-page-options="home"]');
    trigger.click();
    const menu = document.querySelector("#contextMenu");
    const items = [...menu.querySelectorAll('[role="menuitem"]')];
    const firstLabel = document.activeElement?.textContent.trim();
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    const secondLabel = document.activeElement?.textContent.trim();
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    return {
      namedDialogs,
      menuRole: menu.getAttribute("role"),
      itemCount: items.length,
      firstLabel,
      secondLabel,
      menuClosed: menu.hidden,
      focusRestored: document.activeElement === trigger,
      expanded: trigger.getAttribute("aria-expanded")
    };
  })()`);
  assert.equal(accessibility.namedDialogs, true);
  assert.equal(accessibility.menuRole, "menu");
  assert.ok(accessibility.itemCount >= 2);
  assert.notEqual(accessibility.firstLabel, accessibility.secondLabel);
  assert.equal(accessibility.menuClosed, true);
  assert.equal(accessibility.focusRestored, true);
  assert.equal(accessibility.expanded, "false");

  const sharing = await client.evaluate(`(async () => {
    const page = activePage();
    let board = appState.boards.find((item) => item.name === "Share Test");
    if (!board) {
      const added = await addBoard(page.id, "Share Test", [{ title: "Example", url: "https://example.com" }], { column: 0, order: 0 });
      board = added.result;
      await refresh();
    }
    const toastText = () => document.querySelector("#toast .toast-copy")?.textContent || "";
    const chooseMenuItem = async (anchor, label) => {
      anchor.click();
      await new Promise((resolve) => setTimeout(resolve, 40));
      const item = [...document.querySelectorAll("#contextMenu button")].find((button) => button.textContent.trim() === label);
      if (!item) return "missing";
      item.click();
      await new Promise((resolve) => setTimeout(resolve, 140));
      return toastText();
    };
    const pageResult = await chooseMenuItem(document.querySelector('[data-page-options="home"]'), "Copy page links");
    const boardResult = await chooseMenuItem(document.querySelector('[data-board-menu="' + board.id + '"]'), "Copy board links");
    document.querySelector('[data-share-link][data-board-id="' + board.id + '"]').click();
    await new Promise((resolve) => setTimeout(resolve, 140));
    return { pageResult, boardResult, linkResult: toastText(), shareButton: Boolean(document.querySelector("[data-share-link]")) };
  })()`);
  assert.equal(sharing.pageResult, "Page links copied");
  assert.equal(sharing.boardResult, "Board links copied");
  assert.equal(sharing.linkResult, "Link copied");
  assert.equal(sharing.shareButton, true);

  const selectiveImport = await client.evaluate(`(() => {
    prepareImport([
      { name: "Bookmarks bar", links: [
        { title: "Alpha", url: "https://selective-import.test/alpha" },
        { title: "Beta", url: "https://selective-import.test/beta" }
      ] },
      { name: "Other bookmarks", links: [
        { title: "Gamma", url: "https://selective-import.test/gamma" }
      ] }
    ], { selectable: true });
    const commit = document.querySelector("#commitImport");
    const initial = {
      groups: document.querySelectorAll("[data-import-group]").length,
      selected: document.querySelectorAll("[data-import-link]:checked").length,
      disabled: commit.disabled
    };
    document.querySelector('[data-import-expand="0"]').click();
    const childList = document.querySelector("#import-group-0-links");
    document.querySelector('[data-import-link-group="0"][data-import-link="0"]').click();
    document.querySelector('[data-import-group="1"]').click();
    const firstGroup = document.querySelector('[data-import-group="0"]');
    const selected = {
      count: document.querySelectorAll("[data-import-link]:checked").length,
      disabled: commit.disabled,
      indeterminate: firstGroup.indeterminate,
      title: document.querySelector("#importPreviewTitle").textContent,
      expanded: !childList.hidden
    };
    document.querySelector("#selectAllImports").click();
    const allSelected = document.querySelectorAll("[data-import-link]:checked").length;
    document.querySelector("#clearImportSelection").click();
    const cleared = {
      count: document.querySelectorAll("[data-import-link]:checked").length,
      disabled: commit.disabled
    };
    document.querySelector("#cancelImportPreview").click();
    return { initial, selected, allSelected, cleared };
  })()`);
  assert.deepEqual(selectiveImport.initial, { groups: 2, selected: 0, disabled: true });
  assert.equal(selectiveImport.selected.count, 2);
  assert.equal(selectiveImport.selected.disabled, false);
  assert.equal(selectiveImport.selected.indeterminate, true);
  assert.match(selectiveImport.selected.title, /2 of 3 links selected in 2 boards/);
  assert.equal(selectiveImport.selected.expanded, true);
  assert.equal(selectiveImport.allSelected, 3);
  assert.deepEqual(selectiveImport.cleared, { count: 0, disabled: true });

  const search = await client.evaluate(`(async () => {
    const tool = document.querySelector("#searchTool");
    const boardCountBefore = document.querySelectorAll(".board-card").length;
    tool.click();
    await new Promise((resolve) => setTimeout(resolve, 250));
    const panel = document.querySelector("#searchPanel");
    const rect = panel.getBoundingClientRect();
    const input = document.querySelector("#globalSearch");
    const opened = {
      visible: !panel.hidden,
      active: document.body.classList.contains("search-active"),
      expanded: tool.getAttribute("aria-expanded"),
      focused: document.activeElement === input,
      width: Math.round(rect.width),
      height: Math.round(rect.height)
    };
    input.value = "Example";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 220));
    const inputRect = document.querySelector(".search-input-row").getBoundingClientRect();
    const results = document.querySelector("#searchResults");
    const resultsRect = results.getBoundingClientRect();
    opened.resultCount = document.querySelectorAll("#searchResultsList .search-result-link").length;
    opened.resultsBelowInput = resultsRect.top >= inputRect.bottom - 1;
    opened.resultsVisible = !results.hidden;
    opened.boardGridUnchanged = document.querySelectorAll(".board-card").length === boardCountBefore;
    opened.resultsBackground = getComputedStyle(results).backgroundColor;
    document.querySelector(".workspace-main").click();
    await new Promise((resolve) => setTimeout(resolve, 50));
    return { ...opened, closedOutside: panel.hidden, inactive: !document.body.classList.contains("search-active") };
  })()`);
  assert.equal(search.visible, true);
  assert.equal(search.active, true);
  assert.equal(search.expanded, "true");
  assert.equal(search.focused, true);
  assert.ok(search.width >= 500 && search.width <= 720 && search.height >= 50 && search.height <= 80);
  assert.ok(search.resultCount >= 1);
  assert.equal(search.resultsBelowInput, true);
  assert.equal(search.resultsVisible, true);
  assert.equal(search.boardGridUnchanged, true);
  assert.notEqual(search.resultsBackground, "rgba(0, 0, 0, 0)");
  assert.equal(search.closedOutside, true);
  assert.equal(search.inactive, true);

  if (searchScreenshotPath) {
    await client.evaluate(`document.querySelector("#searchTool").click()`);
    await client.evaluate(`(() => { const input = document.querySelector("#globalSearch"); input.value = "Example"; input.dispatchEvent(new Event("input", { bubbles: true })); })()`);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const screenshot = await client.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    fs.writeFileSync(searchScreenshotPath, Buffer.from(screenshot.data, "base64"));
    await client.evaluate(`document.querySelector("#searchTool").click()`);
  }

  const themes = await client.evaluate(`(async () => {
    const until = async (check) => {
      for (let attempt = 0; attempt < 60; attempt += 1) {
        const value = check();
        if (value) return value;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      throw new Error("Timed out waiting for the appearance panel");
    };
    const pick = async (selector) => (await until(() => document.querySelector(selector))).click();
    document.querySelector("#wallpaperTool").click();
    await pick('#appearancePanel [data-theme="dark"]');
    await until(() => document.querySelector('[data-wallpaper="titan-last-wall"]') && !document.body.classList.contains("light-theme"));
    const count = document.querySelectorAll("#wallpaperGrid [data-wallpaper]").length;
    await pick('[data-wallpaper="titan-last-wall"]');
    await until(() => document.body.dataset.palette === "titan");
    const darkPalette = document.body.dataset.palette;
    const darkImage = getComputedStyle(document.querySelector("#dashboardBackdrop")).backgroundImage;
    await pick('#appearancePanel [data-theme="light"]');
    await until(() => document.querySelector('[data-wallpaper="northern-oath"]') && document.body.classList.contains("light-theme"));
    await pick('[data-wallpaper="northern-oath"]');
    await until(() => document.body.dataset.palette === "northern");
    return {
      darkCount: count,
      lightCount: document.querySelectorAll("#wallpaperGrid [data-wallpaper]").length,
      darkPalette,
      darkImage,
      lightPalette: document.body.dataset.palette,
      lightImage: getComputedStyle(document.querySelector("#dashboardBackdrop")).backgroundImage
    };
  })()`);
  assert.equal(themes.darkCount, 32);
  assert.equal(themes.lightCount, 30);
  assert.equal(themes.darkPalette, "titan");
  assert.match(themes.darkImage, /titan-last-wall\.webp/);
  assert.equal(themes.lightPalette, "northern");
  assert.match(themes.lightImage, /northern-oath\.webp/);

  const lightSurfaces = await client.evaluate(`(async () => {
    const luminance = (value) => {
      const channels = value.match(/[\\d.]+/g).slice(0, 3).map(Number);
      const scale = Math.max(...channels) <= 1 ? 255 : 1;
      return (channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722) * scale;
    };
    document.querySelector("#appearancePanel").hidden = true;
    document.querySelector("[data-page-options]").click();
    await new Promise((resolve) => setTimeout(resolve, 80));
    const menu = document.querySelector("#contextMenu");
    const menuButton = menu.querySelector("button");
    const result = {
      menuBackground: luminance(getComputedStyle(menu).backgroundColor),
      menuText: luminance(getComputedStyle(menuButton).color)
    };
    document.querySelector("#addPageButton").click();
    await new Promise((resolve) => setTimeout(resolve, 80));
    const dialog = document.querySelector("#pageDialog");
    const input = document.querySelector("#pageName");
    result.dialogOpen = dialog.open;
    result.dialogBackground = luminance(getComputedStyle(dialog).backgroundColor);
    result.inputBackground = luminance(getComputedStyle(input).backgroundColor);
    result.inputText = luminance(getComputedStyle(input).color);
    dialog.close();
    return result;
  })()`);
  assert.ok(lightSurfaces.menuBackground > 180 && lightSurfaces.menuText < 120);
  assert.equal(lightSurfaces.dialogOpen, true);
  assert.ok(lightSurfaces.dialogBackground > 180);
  assert.ok(lightSurfaces.inputBackground > 180 && lightSurfaces.inputText < 120);

  if (lightMenuScreenshotPath) {
    await client.evaluate(`document.querySelector("[data-page-options]").click()`);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const screenshot = await client.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    fs.writeFileSync(lightMenuScreenshotPath, Buffer.from(screenshot.data, "base64"));
  }
  if (lightDialogScreenshotPath) {
    await client.evaluate(`document.querySelector("#addPageButton").click()`);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const screenshot = await client.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    fs.writeFileSync(lightDialogScreenshotPath, Buffer.from(screenshot.data, "base64"));
    await client.evaluate(`document.querySelector("#pageDialog").close()`);
  }

  const hub = await client.evaluate(`(async () => {
    document.querySelector("#appearancePanel").hidden = true;
    document.querySelector("#featureTool").click();
    await new Promise((resolve) => setTimeout(resolve, 500));
    const dialog = document.querySelector("#featureDialog");
    return {
      open: dialog.open,
      views: dialog.querySelectorAll("[data-feature-section]").length,
      width: Math.round(dialog.getBoundingClientRect().width),
      height: Math.round(dialog.getBoundingClientRect().height),
      clipped: dialog.scrollWidth > dialog.clientWidth
    };
  })()`);
  assert.equal(hub.open, true);
  assert.equal(hub.views, 6);
  assert.equal(hub.clipped, false);
  assert.ok(hub.width > 700 && hub.height > 500);

  // Tools overview cards open their tab; the Map is gone.
  const toolsNav = await client.evaluate(`(async () => {
    document.querySelector('[data-feature-goto="vaults"]').click();
    const vaultsActive = document.querySelector('[data-feature-section="vaults"]').classList.contains("active");
    const current = document.querySelector('[data-feature-view][aria-current="page"]')?.dataset.featureView;
    const statuses = [...document.querySelectorAll(".feature-tool-status")].map((node) => node.textContent);
    document.querySelector("#featureDialog").close();
    return { vaultsActive, current, statuses, hasMap: Boolean(document.querySelector('[data-feature-view="knowledge"], #knowledgeGraph')) };
  })()`);
  assert.equal(toolsNav.vaultsActive, true);
  assert.equal(toolsNav.current, "vaults");
  assert.equal(toolsNav.statuses.every(Boolean), true);
  assert.equal(toolsNav.hasMap, false);

  // Reversible deletes never claim they can't be undone; permanent ones do, in red.
  const confirmTones = await client.evaluate(`(async () => {
    const read = () => ({
      tone: nodes.deleteConfirmDialog.dataset.tone,
      caution: document.querySelector("#deleteConfirmCaution").hidden ? "" : document.querySelector("#deleteConfirmCaution").textContent,
      submit: document.querySelector("#deleteConfirmSubmit").textContent
    });
    const trash = requestDeleteConfirmation({ title: "Move?", prompt: "Goes to Trash." });
    const trashState = read();
    document.querySelector("#deleteConfirmCancel").click();
    const cancelled = await trash;
    const forever = requestDeleteConfirmation({ title: "Delete forever?", prompt: "Gone.", caution: "You can't undo this.", tone: "danger", submitLabel: "Delete forever" });
    const dangerState = read();
    document.querySelector("#deleteConfirmSubmit").click();
    return { trashState, cancelled, dangerState, confirmed: await forever };
  })()`);
  assert.deepEqual(confirmTones.trashState, { tone: "trash", caution: "", submit: "Move to Trash" });
  assert.equal(confirmTones.cancelled, false);
  assert.deepEqual(confirmTones.dangerState, { tone: "danger", caution: "You can't undo this.", submit: "Delete forever" });
  assert.equal(confirmTones.confirmed, true);

  // Pasted text: plain lines are skipped and counted, and the button says how many links it found.
  const paste = await client.evaluate(`(async () => {
    document.querySelector("#importTool").click();
    document.querySelector('[data-import="text"]').click();
    const pressed = document.querySelector('[data-import="text"]').getAttribute("aria-pressed");
    nodes.importText.value = ["Docs | https://paste-check.test/docs", "meeting notes for friday", "hello"].join(String.fromCharCode(10));
    nodes.importText.dispatchEvent(new Event("input"));
    const result = { pressed, status: document.querySelector("#importTextStatus").textContent, button: document.querySelector("#confirmTextImport").textContent };
    nodes.importDialog.close();
    return result;
  })()`);
  assert.equal(paste.pressed, "true");
  assert.equal(paste.status, "1 link found · 2 lines skipped (not a web address)");
  assert.equal(paste.button, "Review 1 link");

  // At phone width the tools dialog fits and its close button stays on screen.
  await client.send("Emulation.setDeviceMetricsOverride", { width: 400, height: 800, deviceScaleFactor: 1, mobile: false });
  const narrowTools = await client.evaluate(`(async () => {
    await openFeatureCenter("overview");
    await new Promise((resolve) => setTimeout(resolve, 200));
    const dialog = document.querySelector("#featureDialog").getBoundingClientRect();
    const close = document.querySelector("#featureDialog .settings-close").getBoundingClientRect();
    document.querySelector("#featureDialog").close();
    return { fits: dialog.right <= innerWidth && dialog.left >= 0, closeVisible: close.right <= innerWidth && close.top >= 0 && close.width > 0 };
  })()`);
  await client.send("Emulation.clearDeviceMetricsOverride");
  assert.deepEqual(narrowTools, { fits: true, closeVisible: true });

  const persistenceId = await client.evaluate(`(async () => {
    let board = appState.boards.find((item) => item.name === "Persistence Test");
    if (!board) {
      const added = await addBoard(activePage().id, "Persistence Test", [{ title: "Persistent Example", url: "https://example.com/persist" }]);
      board = added.result;
    }
    return board.id;
  })()`);
  await client.send("Page.reload", { ignoreCache: true });
  for (let attempt = 0; attempt < 100; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    if (await client.evaluate(`typeof getTaboraState === "function"`).catch(() => false)) break;
  }
  const persisted = await client.evaluate(`(async () => {
    const state = await getTaboraState();
    const board = state.boards.find((item) => item.id === ${JSON.stringify(persistenceId)});
    return Boolean(board && board.links.some((link) => link.url === "https://example.com/persist"));
  })()`);
  assert.equal(persisted, true);

  if (screenshotPath) {
    const screenshot = await client.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    fs.writeFileSync(screenshotPath, Buffer.from(screenshot.data, "base64"));
  }

  const discovery = await client.evaluate(`(async () => {
    const board = (await addBoard(activePage().id, "Discovery board", [{ title: "Example docs", url: "https://example.com/docs" }])).result;
    await recordLinkOpened(board.id, board.links[0].id);
    await refresh();
    await new Promise((resolve) => setTimeout(resolve, 120));
    const chips = [...document.querySelectorAll("#recentStripList .recent-chip")].map((chip) => chip.lastElementChild.textContent);
    const icon = document.querySelector(".recent-chip .favicon");
    document.querySelector("#headerSearch").click();
    nodes.globalSearch.value = "zzz-no-match";
    nodes.globalSearch.dispatchEvent(new Event("input"));
    await new Promise((resolve) => setTimeout(resolve, 220));
    const webRow = document.querySelector("[data-web-search] strong")?.textContent;
    const searchOpen = !nodes.searchPanel.hidden;
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "?", bubbles: true }));
    const shortcutsOpen = nodes.shortcutsDialog.open;
    nodes.shortcutsDialog.close();
    await deleteBoard(board.id);
    await refresh();
    return { chips, hasIcon: Boolean(icon), iconUrl: browserFaviconUrl("https://example.com/docs"), webRow, searchOpen, shortcutsOpen };
  })()`);
  assert.deepEqual(discovery.chips, ["Example docs"]);
  assert.equal(discovery.hasIcon, true);
  assert.match(discovery.iconUrl, /\/_favicon\/\?pageUrl=https%3A%2F%2Fexample\.com%2Fdocs&size=32$/);
  assert.equal(discovery.searchOpen, true);
  assert.equal(discovery.webRow, "Search the web for “zzz-no-match”");
  assert.equal(discovery.shortcutsOpen, true);

  // Search covers every page, with the current page first; tips appear one at a time and retire.
  const allPages = await client.evaluate(`(async () => {
    const here = (await addBoard(activePage().id, "Here board", [{ title: "Crosspage here", url: "https://example.com/cross-here" }])).result;
    const { result: otherPage } = await addPage("Elsewhere");
    const there = (await addBoard(otherPage.id, "There board", [{ title: "Crosspage there", url: "https://example.com/cross-there" }])).result;
    await refresh();
    openSearch();
    nodes.globalSearch.value = "crosspage";
    nodes.globalSearch.dispatchEvent(new Event("input"));
    await new Promise((resolve) => setTimeout(resolve, 220));
    const titles = [...document.querySelectorAll("#searchResultsList [data-search-open-link] strong")].map((node) => node.textContent);
    const labels = [...document.querySelectorAll("#searchResultsList [data-search-open-link] .search-result-board")].map((node) => node.textContent);
    const summary = nodes.searchResultsSummary.textContent;
    closeSearch();

    hintsAllowedThisSession = true;
    await updateTaboraState((state) => { state.settings.hintsSeen = []; state.settings.showHints = true; });
    await refresh();
    const firstHint = { hidden: nodes.hintStrip.hidden, text: nodes.hintText.textContent, action: nodes.hintAction.textContent };
    openSearch();
    closeSearch();
    const afterSearch = nodes.hintText.textContent;
    document.querySelector("#hintDismiss").click();
    const afterDismiss = nodes.hintText.textContent;
    await new Promise((resolve) => setTimeout(resolve, 300));
    const seen = (await getTaboraState()).settings.hintsSeen;
    await setSetting("showHints", false);
    await refresh();
    const hiddenWhenOff = nodes.hintStrip.hidden;
    await setSetting("showHints", true);

    await deleteBoard(here.id);
    await deleteBoard(there.id);
    await updateTaboraState((state) => { state.pages = state.pages.filter((page) => page.id !== otherPage.id); });
    await refresh();
    return { titles, labels, summary, firstHint, afterSearch, afterDismiss, seen, hiddenWhenOff };
  })()`);
  assert.deepEqual(allPages.titles, ["Crosspage here", "Crosspage there"]);
  assert.deepEqual(allPages.labels, ["Here board", "Elsewhere / There board"]);
  assert.equal(allPages.summary, "2 matching links · 1 on other pages");
  assert.equal(allPages.firstHint.hidden, false);
  assert.match(allPages.firstHint.text, /search every page/);
  assert.equal(allPages.firstHint.action, "Try it");
  assert.doesNotMatch(allPages.afterSearch, /search every page/);
  assert.notEqual(allPages.afterDismiss, allPages.afterSearch);
  assert.equal(allPages.seen.includes("search"), true);
  assert.equal(allPages.seen.length >= 2, true);
  assert.equal(allPages.hiddenWhenOff, true);

  // Command palette: real key presses, actions, bookmarks, jumping to a board on another page, and picking a board for a link.
  const press = async (key, code, keyCode, modifiers = 0) => {
    await client.send("Input.dispatchKeyEvent", { type: "rawKeyDown", key, code, windowsVirtualKeyCode: keyCode, modifiers });
    await client.send("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: keyCode, modifiers });
  };
  const pressCtrlK = () => press("k", "KeyK", 75, process.platform === "darwin" ? 4 : 2);
  const typeInPalette = async (text) => {
    await client.evaluate(`paletteNodes.input.value = ""`);
    await client.send("Input.insertText", { text });
  };
  const paletteRows = () => client.evaluate(`[...document.querySelectorAll(".palette-row")].map((row) => row.querySelector("strong").textContent)`);
  const paletteSetup = await client.evaluate(`(async () => {
    const here = (await addBoard(activePage().id, "Palette here", [{ title: "Palette docs", url: "https://example.com/palette-docs" }])).result;
    const { result: otherPage } = await addPage("Palette page");
    const there = (await addBoard(otherPage.id, "Far board")).result;
    await refresh();
    return { home: activePage().id, here: here.id, there: there.id, other: otherPage.id };
  })()`);
  await client.send("Page.bringToFront");
  await pressCtrlK();
  assert.equal(await client.evaluate(`paletteNodes.dialog.open && document.activeElement === paletteNodes.input`), true);
  assert.equal((await paletteRows()).includes("New board"), true);
  await pressCtrlK();
  assert.equal(await client.evaluate(`paletteNodes.dialog.open`), false);
  await pressCtrlK();
  await typeInPalette("vault");
  assert.equal((await paletteRows())[0], "Lock a page in a vault");
  await press("Enter", "Enter", 13);
  await waitFor(client, `!paletteNodes.dialog.open && featureNodes.dialog.open && document.querySelector('[data-feature-section="vaults"]').classList.contains("active")`, "the palette to open Vaults");
  await pressCtrlK();
  assert.equal(await client.evaluate(`paletteNodes.dialog.open`), false, "the palette must not open over another dialog");
  await client.evaluate(`featureNodes.dialog.close()`);
  await pressCtrlK();
  await typeInPalette("palette do");
  assert.deepEqual(await paletteRows(), ["Palette docs"]);
  await typeInPalette("far bo");
  await press("Enter", "Enter", 13);
  await waitFor(client, `activePage().id === "${paletteSetup.other}" && Boolean(document.querySelector('.board-card.is-revealed[data-board-id="${paletteSetup.there}"]'))`, "the palette to jump to a board");
  await pressCtrlK();
  await typeInPalette("add a link");
  await press("Enter", "Enter", 13);
  assert.equal((await paletteRows())[0], "Far board");
  await typeInPalette("palette here");
  await press("Enter", "Enter", 13);
  assert.equal(await client.evaluate(`nodes.linkDialog.open && nodes.linkBoardId.value`), paletteSetup.here);
  await client.evaluate(`nodes.linkDialog.close()`);
  await pressCtrlK();
  await typeInPalette("zzz-nothing");
  assert.deepEqual(await paletteRows(), ["Search the web for “zzz-nothing”"]);
  await client.evaluate(`(async () => {
    paletteNodes.dialog.close();
    await switchToPage(appState.pages.find((page) => page.id === "${paletteSetup.home}"));
    await deleteBoard("${paletteSetup.here}");
    await deleteBoard("${paletteSetup.there}");
    await updateTaboraState((state) => { state.pages = state.pages.filter((page) => page.id !== "${paletteSetup.other}"); });
    await refresh();
  })()`);

  // Restore points: made before an import, restored through Settings, and undone by the point saved first.
  const restoreFlow = await client.evaluate(`(async () => {
    const until = async (test) => { for (let i = 0; i < 100; i += 1) { if (await test()) return; await new Promise((resolve) => setTimeout(resolve, 50)); } throw new Error("restore flow timed out"); };
    const board = (await addBoard(activePage().id, "Restore board", [{ title: "Kept", url: "https://example.com/restore-kept" }])).result;
    await refresh();
    prepareImport([{ name: "Restore import", links: [{ title: "Imported", url: "https://example.com/restore-imported" }] }]);
    document.querySelector("#importFetchDetails").checked = false;
    document.querySelector("#commitImport").click();
    await until(async () => (await getTaboraState()).boards.some((item) => item.name === "Restore import"));
    await until(() => !document.querySelector("#commitImport").disabled || !nodes.importDialog.open);
    document.querySelector("#importFetchDetails").checked = true;
    openSettings("data");
    await until(() => document.querySelector("#restorePointList button"));
    const row = document.querySelector("#restorePointList .setting-select-row");
    const label = row.querySelector("strong").textContent;
    row.querySelector("button").click();
    await until(() => nodes.deleteConfirmDialog.open);
    document.querySelector("#deleteConfirmSubmit").click();
    await until(async () => !(await getTaboraState()).boards.some((item) => item.name === "Restore import"));
    await until(() => !nodes.settingsDialog.open);
    const kept = (await getTaboraState()).boards.some((item) => item.id === board.id);
    const newest = (await listRestorePoints())[0].reason;
    await deleteBoard(board.id);
    await refresh();
    return { label, kept, newest };
  })()`);
  assert.match(restoreFlow.label, /^Before import · Today, /);
  assert.equal(restoreFlow.kept, true);
  assert.equal(restoreFlow.newest, "restore");

  const popupUrl = new URL("popup.html", page.url).href;
  await client.send("Page.navigate", { url: popupUrl });
  // Wait until the popup has applied its theme instead of sleeping a fixed time.
  for (let attempt = 0; attempt < 50; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    const ready = await client.evaluate(`location.pathname.endsWith("popup.html") && Boolean(document.body?.dataset.palette)`).catch(() => false);
    if (ready) break;
  }
  const lightPopup = await client.evaluate(`({
    palette: document.body.dataset.palette,
    light: document.body.classList.contains("light-theme"),
    wallpaper: getComputedStyle(document.body).backgroundImage,
    font: getComputedStyle(document.body).fontFamily,
    fontLoaded: document.fonts.check('14px "Nunito Sans"'),
    horizontalOverflow: document.documentElement.scrollWidth > innerWidth
  })`);
  assert.equal(lightPopup.palette, "northern");
  assert.equal(lightPopup.light, true);
  assert.match(lightPopup.wallpaper, /northern-oath\.webp/);
  assert.match(lightPopup.font, /Nunito Sans/);
  assert.equal(lightPopup.fontLoaded, true);
  assert.equal(lightPopup.horizontalOverflow, false);
  const popupLayout = await client.evaluate(`({
    saveLabel: document.querySelector("#saveTab").textContent,
    windowRow: document.querySelector("#windowSaveLabel").textContent,
    hasOldControls: Boolean(document.querySelector("#addCurrentTab, #targetBoard"))
  })`);
  assert.match(popupLayout.saveLabel, /^Save to /);
  assert.match(popupLayout.windowRow, /^Save whole window \(\d+ tabs?\) as a board$/);
  assert.equal(popupLayout.hasOldControls, false);

  if (popupScreenshotPath) {
    const screenshot = await client.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    fs.writeFileSync(popupScreenshotPath, Buffer.from(screenshot.data, "base64"));
  }

  await client.evaluate(`(async () => {
    await setSetting("theme", "dark");
    await setSetting("wallpaper", "chrome-afterglow");
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 500));
  const darkPopup = await client.evaluate(`({
    palette: document.body.dataset.palette,
    light: document.body.classList.contains("light-theme"),
    wallpaper: getComputedStyle(document.body).backgroundImage
  })`);
  assert.equal(darkPopup.palette, "chrome");
  assert.equal(darkPopup.light, false);
  assert.match(darkPopup.wallpaper, /chrome-afterglow\.webp/);

  await client.evaluate(`(async () => {
    await setSetting("theme", "light");
    await setSetting("wallpaper", "sakura-drift");
  })()`);

  const exceptions = client.events.filter((event) => event.method === "Runtime.exceptionThrown");
  assert.equal(exceptions.length, 0, exceptions.map((event) => event.params.exceptionDetails.text).join("\n"));
  client.close();
  console.log(`browser smoke test passed (${page.url}, ${hub.width}x${hub.height})`);
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
