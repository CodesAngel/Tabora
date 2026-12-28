/* The reader's "Download a copy with your notes". Loaded after reader.js; relies on its globals. */
"use strict";

// The colours of reader.css, as RGB.
const COPY_HIGHLIGHT_COLORS = { yellow: [255, 214, 0], green: [60, 200, 110], pink: [255, 105, 180], blue: [70, 150, 255] };
const COPY_PEN_COLORS = { ink: [29, 29, 31], red: [229, 57, 59], blue: [37, 99, 235], green: [22, 163, 74] };
const COPY_NOTE_COLOR = [255, 210, 74];
const COPY_NOTE_SIZE = 16;
const COPY_CHECKED_PAGES = 25;

const copyNodes = {
  toggle: byId("copyToggle"),
  panel: byId("copyPanel"),
  kinds: [...document.querySelectorAll("[data-copy-kind]")],
  name: byId("copyName"),
  submit: byId("copySubmit"),
  status: byId("copyStatus")
};
let copyBusy = false;

// ---- What to write: pdf.js annotations in the coordinates of the PDF ----

// Rectangles of neighbouring lines overlap a little, and an overlap would be left unpainted. Cut them into pieces that do not.
function separateRects(rects) {
  const edges = [...new Set(rects.flatMap(([, y, , h]) => [y, y + h]))].sort((a, b) => a - b);
  const pieces = [];
  for (let at = 0; at + 1 < edges.length; at += 1) {
    const [top, bottom] = [edges[at], edges[at + 1]];
    const spans = rects.filter(([, y, , h]) => y <= top && y + h >= bottom).map(([x, , w]) => [x, x + w]).sort((a, b) => a[0] - b[0]);
    const joined = [];
    for (const [from, to] of spans) {
      const last = joined.at(-1);
      if (last && from <= last[1]) last[1] = Math.max(last[1], to);
      else joined.push([from, to]);
    }
    pieces.push(...joined.map(([from, to]) => [from, top, to - from, bottom - top]));
  }
  return pieces;
}

function boundsOf(points, margin = 0) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return [Math.min(...xs) - margin, Math.min(...ys) - margin, Math.max(...xs) + margin, Math.max(...ys) + margin];
}

// Notes are saved in fractions of the page width, for the page as it is in the file.
async function copyAnnotations(doc, kinds) {
  const pages = new Map();
  const pageOf = async (number) => {
    if (!pages.has(number)) {
      const viewport = (await doc.getPage(number)).getViewport({ scale: 1 });
      const point = (x, y) => viewport.convertToPdfPoint(x * viewport.width, y * viewport.width);
      const [ax, ay] = point(0, 0);
      const [bx, by] = point(1, 0);
      pages.set(number, { point, width: Math.hypot(bx - ax, by - ay), view: viewport.viewBox });
    }
    return pages.get(number);
  };
  const corners = (point, [x, y, w, h]) => [point(x, y), point(x + w, y), point(x, y + h), point(x + w, y + h)];
  const base = (page) => ({ pageIndex: page - 1, rotation: 0, structTreeParentId: null });
  // A picked file can have fewer pages than the one the notes were made in.
  const here = (item) => item.page <= doc.numPages;
  const list = [];
  if (kinds.has("highlights")) for (const item of notes.highlights.filter(here)) {
    const { point } = await pageOf(item.page);
    const quads = item.rects.map((rect) => corners(point, rect));
    list.push({
      ...base(item.page),
      annotationType: pdfjs.AnnotationEditorType.HIGHLIGHT,
      color: COPY_HIGHLIGHT_COLORS[item.color],
      opacity: 0.5,
      quadPoints: quads.flat(2),
      outlines: separateRects(item.rects).map((rect) => { const [a, b, c, d] = corners(point, rect); return [...a, ...b, ...d, ...c]; }),
      rect: boundsOf(quads.flat())
    });
  }
  if (kinds.has("strokes")) for (const item of notes.strokes.filter(here)) {
    const { point, width } = await pageOf(item.page);
    const points = [];
    for (let at = 0; at < item.points.length; at += 2) points.push(point(item.points[at], item.points[at + 1]));
    // A dot is a line to the same place.
    if (points.length === 1) points.push(points[0]);
    list.push({
      ...base(item.page),
      annotationType: pdfjs.AnnotationEditorType.INK,
      color: COPY_PEN_COLORS[item.color],
      opacity: 1,
      thickness: item.size * width,
      // Per point: two curve handles and the point itself. Without handles it is a straight line.
      paths: { lines: [points.flatMap(([x, y]) => [NaN, NaN, NaN, NaN, x, y])], points: [points.flat()] },
      rect: boundsOf(points, item.size * width)
    });
  }
  // A note becomes a small yellow square with its text as a comment.
  if (kinds.has("pins")) for (const item of notes.pins.filter((pin) => here(pin) && pin.text.trim())) {
    const { point, width, view } = await pageOf(item.page);
    const side = COPY_NOTE_SIZE / width;
    const raw = corners(point, [item.x, item.y, side, side]);
    const [left, bottom, right, top] = boundsOf(raw);
    const x = clamp(left, view[0], Math.max(view[0], view[2] - (right - left)));
    const y = clamp(bottom, view[1], Math.max(view[1], view[3] - (top - bottom)));
    const rect = [x, y, x + right - left, y + top - bottom];
    list.push({
      ...base(item.page),
      annotationType: pdfjs.AnnotationEditorType.HIGHLIGHT,
      color: COPY_NOTE_COLOR,
      opacity: 1,
      quadPoints: [rect[0], rect[3], rect[2], rect[3], rect[0], rect[1], rect[2], rect[1]],
      outlines: [[rect[0], rect[1], rect[0], rect[3], rect[2], rect[3], rect[2], rect[1]]],
      rect,
      popup: { contents: item.text.trim(), rect: [rect[2], rect[1] - 90, rect[2] + 180, rect[3]] }
    });
  }
  return list;
}

// ---- Turned pages: pdf.js cannot save these, so the file gets a second update with their new /Rotate ----

const latin1 = (bytes) => {
  let text = "";
  for (let at = 0; at < bytes.length; at += 32768) text += String.fromCharCode(...bytes.subarray(at, at + 32768));
  return text;
};
const latin1Bytes = (text) => Uint8Array.from(text, (char) => char.charCodeAt(0));

// The entries of a PDF dictionary written by pdf.js: [{ key, text }]. Looks past nested dictionaries, arrays and strings.
function dictionaryEntries(text) {
  const entries = [];
  let at = 2;
  const space = () => { while (/\s/.test(text[at] || "")) at += 1; };
  const name = () => { const match = /^\/[^\s/<>[\]()]*/.exec(text.slice(at, at + 300)); at += match[0].length; return match[0]; };
  const skipString = () => {
    let depth = 0;
    do {
      if (text[at] === "\\") at += 1;
      else if (text[at] === "(") depth += 1;
      else if (text[at] === ")") depth -= 1;
      at += 1;
    } while (depth && at < text.length);
  };
  for (;;) {
    space();
    if (text.startsWith(">>", at)) return { entries, end: at + 2 };
    if (text[at] !== "/") throw new Error("Unexpected PDF dictionary");
    const start = at;
    const key = name();
    space();
    if (text[at] === "/") name();
    else for (let depth = 0; ;) {
      if (at >= text.length) throw new Error("Unfinished PDF dictionary");
      if (!depth && (text[at] === "/" || text.startsWith(">>", at))) break;
      if (text[at] === "(") { skipString(); continue; }
      if (text.startsWith("<<", at)) { depth += 1; at += 2; continue; }
      if (text.startsWith(">>", at)) { depth -= 1; at += 2; continue; }
      if (text[at] === "[") depth += 1;
      else if (text[at] === "]") depth -= 1;
      at += 1;
    }
    entries.push({ key, text: text.slice(start, at).trim() });
  }
}

const withoutKeys = (dictionary, keys) => dictionaryEntries(dictionary).entries.filter(({ key }) => !keys.includes(key)).map(({ text }) => text).join(" ");

// data: the file pdf.js just wrote, with every turned page written again after originalLength.
function writeTurnedPages(data, originalLength, turned) {
  const update = latin1(data.subarray(originalLength));
  const previous = Number(/startxref\s+(\d+)\s+%%EOF\s*$/.exec(update)?.[1]);
  if (!(previous >= originalLength)) throw new Error("The end of the PDF was not found");
  let added = "\n";
  const offsets = [];
  for (const { num, gen, rotate } of turned) {
    const start = `\n${update}`.lastIndexOf(`\n${num} ${gen} obj\n<<`);
    if (start < 0) throw new Error("A turned page was not written");
    const dictionary = update.slice(update.indexOf("<<", start));
    offsets.push({ num, gen, offset: data.length + added.length });
    added += `${num} ${gen} obj\n<</Rotate ${rotate} ${withoutKeys(dictionary, ["/Rotate"])}>>\nendobj\n`;
  }
  offsets.sort((a, b) => a.num - b.num);

  // Same kind of index as the file already has: a table, or a stream.
  const index = update.slice(previous - originalLength);
  const start = data.length + added.length;
  if (index.startsWith("xref")) {
    const trailer = index.slice(index.lastIndexOf("trailer\n<<") + 8);
    added += "xref\n";
    for (const { num, gen, offset } of offsets) added += `${num} 1\n${String(offset).padStart(10, "0")} ${String(gen).padStart(5, "0")} n\r\n`;
    added += `trailer\n<<${withoutKeys(trailer, ["/Prev"])} /Prev ${previous}>>\n`;
  } else {
    const dictionary = index.slice(index.indexOf("<<"));
    const size = Number(/^\/Size\s+(\d+)$/.exec(dictionaryEntries(dictionary).entries.find(({ key }) => key === "/Size")?.text)?.[1]);
    if (!size) throw new Error("The index of the PDF was not found");
    const rows = [...offsets, { num: size, gen: 0, offset: start }]
      .map(({ gen, offset }) => String.fromCharCode(1, ...[24, 16, 8, 0].map((shift) => (offset >>> shift) & 255), gen >> 8, gen & 255)).join("");
    const kept = withoutKeys(dictionary, ["/Prev", "/Size", "/Index", "/W", "/Length", "/Filter", "/DecodeParms"]);
    added += `${size} 0 obj\n<<${kept} /Prev ${previous} /Size ${size + 1} /Index [${offsets.map(({ num }) => `${num} 1`).join(" ")} ${size} 1] /W [1 4 2] /Length ${rows.length}>> stream\n${rows}\nendstream\nendobj\n`;
  }
  added += `startxref\n${start}\n%%EOF\n`;
  const result = new Uint8Array(data.length + added.length);
  result.set(data);
  result.set(latin1Bytes(added), data.length);
  return result;
}

// ---- Making and checking the copy ----

async function makeCopy(kinds) {
  const doc = pdfDoc;
  const list = await copyAnnotations(doc, kinds);
  const turned = [];
  for (const [index, turn] of turns.entries()) {
    if (!turn) continue;
    const page = await doc.getPage(index + 1);
    turned.push({ page: index + 1, num: page.ref.num, gen: page.ref.gen, rotate: (page.rotate + 90 * turn) % 360 });
    // Has pdf.js write this page again even when there is nothing new on it.
    list.push({ annotationType: pdfjs.AnnotationEditorType.HIGHLIGHT, deleted: true, id: "tabora", pageIndex: index });
  }
  const keys = list.map((_, index) => `pdfjs_internal_editor_tabora_${index}`);
  let data;
  try {
    list.forEach((item, index) => doc.annotationStorage.setValue(keys[index], item));
    data = await doc.saveDocument();
  } finally {
    // The open PDF must not keep them: the reader draws its own.
    for (const key of keys) doc.annotationStorage.remove(key);
  }
  if (turned.length) data = writeTurnedPages(data, (await doc.getDownloadInfo()).length, turned);
  await checkCopy(doc, data, list.filter((item) => !item.deleted), turned);
  return data;
}

// Opens the copy like any other PDF. Throws when something is missing, so a broken file is never handed out.
async function checkCopy(doc, data, added, turned) {
  const task = pdfjs.getDocument({ ...PDF_OPTIONS, data: data.slice(), password: pdfPassword });
  try {
    const copy = await task.promise;
    if (copy.numPages !== doc.numPages) throw new Error("The copy has a different number of pages");
    const turnedPages = new Map(turned.map(({ page, rotate }) => [page, rotate]));
    const counts = new Map();
    for (const { pageIndex } of added) counts.set(pageIndex + 1, (counts.get(pageIndex + 1) || 0) + 1);
    for (const number of [...new Set([...counts.keys(), ...turnedPages.keys(), 1])].slice(0, COPY_CHECKED_PAGES)) {
      const [before, after] = await Promise.all([doc.getPage(number), copy.getPage(number)]);
      if (after.rotate !== (turnedPages.get(number) ?? before.rotate)) throw new Error(`Page ${number} is not turned in the copy`);
      const [old, now] = await Promise.all([before.getAnnotations(), after.getAnnotations()]);
      if (now.length < old.length + (counts.get(number) || 0)) throw new Error(`Page ${number} misses notes in the copy`);
    }
  } finally {
    await task.destroy().catch(() => {});
  }
}

function copyFileName(value) {
  const name = String(value || "").replace(/\.pdf\s*$/i, "").replace(/[\p{Cc}\\/:*?"<>|]+/gu, " ").replace(/\s+/g, " ").replace(/^[\s.]+|[\s.]+$/g, "").slice(0, 150).trim();
  return `${name || "PDF"}.pdf`;
}

function downloadCopy(data, name) {
  const url = URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// ---- The small window ----

const chosenKinds = () => new Set(copyNodes.kinds.filter((box) => box.checked && !box.disabled).map((box) => box.dataset.copyKind));

function updateCopyPanel() {
  const hasTurns = turns.some(Boolean);
  const nothing = !hasTurns && copyNodes.kinds.every((box) => box.disabled);
  copyNodes.submit.disabled = copyBusy || (!hasTurns && !chosenKinds().size);
  copyNodes.submit.textContent = copyBusy ? "Making the copy…" : "Download";
  if (copyBusy) return;
  copyNodes.status.classList.remove("is-problem");
  copyNodes.status.textContent = nothing
    ? "This PDF has no highlights, drawings or notes yet."
    : `Your own PDF does not change.${hasTurns ? " Pages you turned stay turned in the copy." : ""}`;
}

function openCopyPanel() {
  if (!pdfDoc) return;
  closePinEditor();
  hideMarkBar();
  const counts = { highlights: notes.highlights.length, strokes: notes.strokes.length, pins: notes.pins.filter((pin) => pin.text.trim()).length };
  for (const box of copyNodes.kinds) {
    const count = counts[box.dataset.copyKind];
    box.disabled = !count;
    box.checked = count > 0;
    box.parentElement.querySelector("small").textContent = box.dataset.copyKind === "pins" && count ? `${count} · as comments` : String(count);
  }
  copyNodes.name.value = copyFileName(`${String(link.title || "PDF").replace(/\.pdf\s*$/i, "")} (with notes)`);
  copyNodes.panel.hidden = false;
  copyNodes.toggle.setAttribute("aria-expanded", "true");
  updateCopyPanel();
  (copyNodes.submit.disabled ? copyNodes.name : copyNodes.submit).focus();
}

function closeCopyPanel({ restoreFocus = false } = {}) {
  if (copyNodes.panel.hidden) return;
  copyNodes.panel.hidden = true;
  copyNodes.toggle.setAttribute("aria-expanded", "false");
  if (restoreFocus) copyNodes.toggle.focus();
}

copyNodes.toggle.addEventListener("click", () => { if (copyNodes.panel.hidden) openCopyPanel(); else closeCopyPanel(); });
copyNodes.kinds.forEach((box) => box.addEventListener("change", updateCopyPanel));
copyNodes.panel.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  event.stopPropagation();
  closeCopyPanel({ restoreFocus: true });
});
document.addEventListener("pointerdown", (event) => {
  if (!event.target.closest("#copyPanel, #copyToggle")) closeCopyPanel();
}, { capture: true });
copyNodes.panel.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (copyBusy || copyNodes.submit.disabled) return;
  copyBusy = true;
  updateCopyPanel();
  let failed = false;
  try {
    const data = await makeCopy(chosenKinds());
    downloadCopy(data, copyFileName(copyNodes.name.value));
  } catch (error) {
    console.error("Could not make a copy with notes", error);
    failed = true;
  }
  copyBusy = false;
  updateCopyPanel();
  if (failed) {
    copyNodes.status.classList.add("is-problem");
    copyNodes.status.textContent = "Tabora cannot make a copy of this PDF. Your notes are still saved here.";
  } else closeCopyPanel({ restoreFocus: true });
});
