/* The command palette (Ctrl+K). Loaded last; relies on the globals of shared.js, dashboard.js and features.js. */

const paletteNodes = {
  dialog: document.querySelector("#commandPalette"),
  input: document.querySelector("#paletteInput"),
  results: document.querySelector("#paletteResults")
};
const PALETTE_IS_MAC = /Mac|iP(?:hone|ad)/.test(navigator.platform);
const PALETTE_PLACEHOLDER = "Type an action, page, board or bookmark…";
const PALETTE_ICONS = {
  board: '<path d="M3 6h6l2 2h10v11H3z"/>',
  page: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
  link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
  window: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 8h18"/>',
  import: '<path d="M12 3v12m-4.5-4.5L12 15l4.5-4.5M4 16.5V20h16v-3.5"/>',
  export: '<path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M4 16.5V20h16v-3.5"/>',
  theme: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  organize: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="m14 17.5 2.5 2.5 4.5-5"/>',
  spark: '<path d="m12 3 2 6.5 6.5 2.5-6.5 2.5L12 21l-2-6.5L3.5 12 10 9.5z"/>',
  undo: '<path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3"/>',
  health: '<path d="M3 12h4l2.5-6 5 12 2.5-6h4"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  share: '<circle cx="17.5" cy="5.5" r="2.5"/><circle cx="6.5" cy="12" r="2.5"/><circle cx="17.5" cy="18.5" r="2.5"/><path d="m8.7 10.7 6.6-3.9M8.7 13.3l6.6 3.9"/>',
  mood: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  eye: '<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.7"/>',
  private: '<path d="M6.2 10 8 4.5h8l1.8 5.5M4 10h16"/><circle cx="7.5" cy="16" r="3.2"/><circle cx="16.5" cy="16" r="3.2"/><path d="M10.7 16h2.6"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8"/>',
  web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'
};

const clickTool = (selector) => () => document.querySelector(selector).click();

// title and when may be functions. common: listed before you type. words: other names someone may type.
const PALETTE_ACTIONS = [
  { title: "New board", icon: "board", words: "add create collection", key: "N", common: true, when: () => !organizeMode, run: () => openBoardDialog() },
  { title: "New board that fills itself", icon: "spark", words: "add create smart auto filter tag unread rules", when: () => !organizeMode, run: () => openBoardDialog(null, { smart: true }) },
  { title: "Add a link…", icon: "link", words: "new create bookmark url save pdf", common: true, when: () => appState.boards.some((board) => !board.smart), pick: true },
  { title: "Save open tabs as a board", icon: "window", words: "session window all", common: true, run: clickTool("#featureSaveSession") },
  { title: "Import bookmarks or links", icon: "import", words: "upload paste restore backup file", common: true, run: clickTool("#importTool") },
  { title: () => `Switch to ${appState.settings.theme === "light" ? "dark" : "light"} theme`, icon: "theme", words: "mode appearance color night day", common: true, run: () => clickTool(`.segmented-control [data-theme="${appState.settings.theme === "light" ? "dark" : "light"}"]`)() },
  { title: "New page", icon: "page", words: "add create tab", run: () => openPageDialog() },
  { title: () => (organizeMode ? "Finish organizing" : "Organize boards and links"), icon: "organize", words: "move drag sort select delete edit done", run: clickTool("#organizeTool") },
  { title: "Smart organize this page", icon: "spark", words: "sort topic group auto", when: () => !organizeMode, run: () => smartOrganizeCurrentPage() },
  { title: "Undo the last change", icon: "undo", words: "revert back", when: () => !organizeMode, run: () => undoLastChange({ announceEmpty: true }) },
  { title: "Check link health", detail: "finds broken links", icon: "health", words: "dead moved", run: () => openFeatureCenter("organize") },
  { title: "Lock a page in a vault", detail: "Workspace tools", icon: "lock", words: "unlock password encrypt private hide vaults", run: () => openFeatureCenter("vaults") },
  { title: "Share or join a room", detail: "Workspace tools", icon: "share", words: "rooms send encrypted package", run: () => openFeatureCenter("rooms") },
  { title: "Moods", detail: "Workspace tools", icon: "mood", words: "wallpaper theme look", run: () => openFeatureCenter("spaces") },
  { title: "Recently opened links", icon: "clock", words: "history activity", run: () => openFeatureCenter("activity") },
  { title: () => (appState.settings.privacyMode ? "Turn off privacy blur" : "Blur boards"), icon: "eye", words: "privacy hide mode show", run: clickTool("#privacyTool") },
  { title: () => (appState.settings.incognitoMode ? "Turn off private opening" : "Open links privately"), icon: "private", words: "incognito window", run: clickTool("#incognitoTool") },
  { title: "Change wallpaper", icon: "image", words: "background appearance theme picture", run: () => openAppearancePanel() },
  { title: "Open Trash", icon: "trash", words: "deleted restore recover bin", run: clickTool("#trashTool") },
  { title: "Restore points", detail: "go back to an earlier copy", icon: "clock", words: "backup history recover revert snapshot", run: () => openSettings("data") },
  { title: "Create a restore point", icon: "clock", words: "backup save snapshot", run: () => createManualRestorePoint() },
  { title: "Back up now", detail: "saves a file", icon: "export", words: "backup export data download save file", run: () => backUpNow() },
  { title: "Automatic backup files", icon: "clock", words: "schedule password settings", run: () => openSettings("data") },
  { title: "Settings", icon: "settings", words: "preferences options", run: () => openSettings() },
  { title: "PDF reader settings", icon: "settings", words: "preferences options", run: () => openSettings("reader") },
  { title: "Keyboard shortcuts", icon: "keyboard", words: "help keys", key: "?", run: () => openShortcuts() }
];

let paletteItems = [];
let paletteIndex = 0;
// While you choose a board: { label, placeholder, boards, run(board), fromPalette? }.
let palettePicking = null;

const paletteWords = (text) => String(text || "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

// Every typed word must be somewhere in the texts. Lower is better; -1 is no match.
function paletteRank(query, title, others = [], { wordStartsOnly = false } = {}) {
  const name = String(title || "").toLowerCase();
  const terms = query.split(/\s+/);
  const texts = [name, ...others.map((text) => String(text || "").toLowerCase())];
  const starts = wordStartsOnly ? texts.flatMap(paletteWords) : [];
  const found = (term) => (wordStartsOnly ? starts.some((word) => word.startsWith(term)) : texts.some((text) => text.includes(term)));
  if (!terms.every(found)) return -1;
  if (name.startsWith(query)) return 0;
  if (paletteWords(name).some((word) => word.startsWith(terms[0]))) return 1;
  return name.includes(terms[0]) ? 2 : 3;
}

function bestPaletteMatches(entries, limit) {
  return entries.filter((entry) => entry.rank >= 0).sort((a, b) => a.rank - b.rank).slice(0, limit).map((entry) => entry.item);
}

function paletteActionItem(action) {
  return {
    title: typeof action.title === "function" ? action.title() : action.title,
    detail: action.detail,
    icon: action.icon,
    key: action.key,
    keepOpen: action.pick,
    run: action.pick ? startPaletteBoardPick : action.run
  };
}

function paletteLinkItem(board, link) {
  const page = appState.pages.find((item) => item.id === board.pageId);
  return { title: link.title || getDomain(link.url), detail: linkSubtitle(link), link, place: `${page?.name || "Home"} / ${board.name}`, personal: true, run: (event) => openSingleLink(link, event) };
}

function paletteBoardItem(board, run) {
  const page = appState.pages.find((item) => item.id === board.pageId);
  return { title: board.name, detail: countLabel(boardLinkEntries(appState, board).length, "link"), icon: "board", place: page?.name || "Home", personal: true, run };
}

// The current page comes first, as in search.
function paletteBoards() {
  const current = activePage();
  return [current, ...ordered(appState.pages).filter((page) => page.id !== current.id)].flatMap((page) => boardsOnPage(page.id));
}

function paletteGroups(text) {
  const query = text.trim().toLowerCase().replace(/\s+/g, " ");
  if (palettePicking) {
    const run = (board) => () => palettePicking.run(board);
    const boards = palettePicking.boards.map((board) => ({ rank: query ? paletteRank(query, board.name) : 0, item: paletteBoardItem(board, run(board)) }));
    return [[palettePicking.label, bestPaletteMatches(boards, 50)]];
  }
  const actions = PALETTE_ACTIONS.filter((action) => action.when?.() ?? true);
  if (!query) {
    const recent = (appState.settings.showRecentlyOpened ? appState.recentlyOpened : []).flatMap((entry) => {
      const board = appState.boards.find((item) => item.id === entry.boardId);
      const link = board?.links.find((item) => item.id === entry.linkId);
      return link ? [paletteLinkItem(board, link)] : [];
    });
    return [["Recently opened", recent.slice(0, 3)], ["Actions", actions.filter((action) => action.common).map(paletteActionItem)]];
  }
  const boards = paletteBoards();
  const pages = ordered(appState.pages);
  return [
    ["Actions", bestPaletteMatches(actions.map((action) => {
      const item = paletteActionItem(action);
      return { rank: paletteRank(query, item.title, [action.words, action.detail], { wordStartsOnly: true }), item };
    }), 6)],
    ["Pages", bestPaletteMatches(pages.map((page) => ({
      rank: paletteRank(query, page.name),
      item: { title: page.name, icon: "page", detail: countLabel(boardsOnPage(page.id).length, "board"), personal: true, run: () => switchToPage(page) }
    })), 4)],
    ["Boards", bestPaletteMatches(boards.map((board) => ({ rank: paletteRank(query, board.name), item: paletteBoardItem(board, () => revealBoard(board)) })), 5)],
    ["Bookmarks", bestPaletteMatches(boards.flatMap((board) => ordered(board.links).map((link) => ({ rank: paletteRank(query, link.title, [link.url, link.note, ...(link.tags || []).map((tag) => `#${tag}`)]), board, link })))
      .map(({ rank, board, link }) => ({ rank, item: { board, link } })), 20).map(({ board, link }) => paletteLinkItem(board, link))]
  ];
}

async function revealBoard(board) {
  await switchToPage(appState.pages.find((page) => page.id === board.pageId));
  const card = nodes.boardGrid.querySelector(`.board-card[data-board-id="${CSS.escape(board.id)}"]`);
  if (!card) return;
  card.scrollIntoView({ block: "center", behavior: "smooth" });
  card.classList.add("is-revealed");
  setTimeout(() => card.classList.remove("is-revealed"), 2600);
}

function paletteTitle(title, query) {
  const strong = document.createElement("strong");
  const start = query ? title.toLowerCase().indexOf(query) : -1;
  if (start < 0) { strong.textContent = title; return strong; }
  const mark = document.createElement("mark");
  mark.textContent = title.slice(start, start + query.length);
  strong.append(title.slice(0, start), mark, title.slice(start + query.length));
  return strong;
}

function paletteRow(item, index, query) {
  const row = document.createElement("div");
  row.id = `paletteItem${index}`;
  row.className = "palette-row";
  row.classList.toggle("is-personal", Boolean(item.personal));
  row.setAttribute("role", "option");
  row.dataset.index = index;
  if (item.link) row.append(faviconNode(item.link));
  else row.innerHTML = `<svg class="palette-icon" viewBox="0 0 24 24" aria-hidden="true">${PALETTE_ICONS[item.icon]}</svg>`;
  const copy = document.createElement("span");
  copy.className = "palette-copy";
  copy.append(paletteTitle(item.title, query));
  if (item.detail) {
    const detail = document.createElement("small");
    detail.textContent = item.detail;
    copy.append(detail);
  }
  row.append(copy);
  if (item.key || item.place) {
    const end = document.createElement(item.key ? "kbd" : "span");
    end.className = item.key ? "" : "palette-place";
    end.textContent = item.key || item.place;
    row.append(end);
  }
  return row;
}

function selectPaletteItem(index, { scroll = true } = {}) {
  const rows = [...paletteNodes.results.querySelectorAll(".palette-row")];
  paletteIndex = rows.length ? (index + rows.length) % rows.length : 0;
  rows.forEach((row, position) => row.setAttribute("aria-selected", String(position === paletteIndex)));
  const selected = rows[paletteIndex];
  if (selected) paletteNodes.input.setAttribute("aria-activedescendant", selected.id);
  else paletteNodes.input.removeAttribute("aria-activedescendant");
  // The first row also brings its heading back into view.
  if (scroll && paletteIndex === 0) paletteNodes.results.scrollTop = 0;
  else if (scroll) selected?.scrollIntoView({ block: "nearest" });
}

function renderPalette() {
  const text = paletteNodes.input.value;
  const query = text.trim().toLowerCase();
  let groups = paletteGroups(text).filter(([, items]) => items.length);
  if (!groups.length && !palettePicking) {
    groups = [["Nothing in Tabora matches", [{ title: `Search the web for “${text.trim()}”`, icon: "web", run: () => searchTheWeb(text) }]]];
  }
  paletteItems = [];
  paletteNodes.results.replaceChildren(...groups.map(([label, items], groupIndex) => {
    const group = document.createElement("div");
    group.className = "palette-group";
    group.setAttribute("role", "group");
    const heading = document.createElement("h3");
    heading.id = `paletteGroup${groupIndex}`;
    heading.textContent = label;
    group.setAttribute("aria-labelledby", heading.id);
    group.append(heading, ...items.map((item) => paletteRow(item, paletteItems.push(item) - 1, query)));
    return group;
  }));
  if (!groups.length) {
    const empty = document.createElement("p");
    empty.className = "palette-empty";
    empty.textContent = "No board with that name.";
    paletteNodes.results.append(empty);
  }
  selectPaletteItem(0);
}

function setPalettePicking(picking = null) {
  palettePicking = picking;
  paletteNodes.input.value = "";
  paletteNodes.input.placeholder = picking ? picking.placeholder : PALETTE_PLACEHOLDER;
  renderPalette();
}

function startPaletteBoardPick() {
  const boards = paletteBoards().filter((board) => !board.smart);
  if (boards.length > 1) {
    setPalettePicking({ label: "Add a link to", placeholder: "Which board?", boards, run: (board) => openLinkDialog(board.id), fromPalette: true });
    return;
  }
  paletteNodes.dialog.close();
  openLinkDialog(boards[0].id);
}

function openPalette(picking = null) {
  if (!picking) markHintSeen("palette");
  closeSearch();
  closeAppearancePanel();
  hideContextMenu();
  paletteNodes.dialog.showModal();
  setPalettePicking(picking);
  paletteNodes.input.focus();
}

function openPaletteToMoveLink(from, link) {
  openPalette({
    label: "Move to",
    placeholder: `Move “${link.title.length > 40 ? `${link.title.slice(0, 40)}…` : link.title}” to which board?`,
    boards: paletteBoards().filter((board) => !board.smart && board.id !== from.id),
    run: async (board) => {
      await moveLink(link.id, from.id, board.id);
      await refresh(`Moved to ${board.name}`);
    }
  });
}

function runPaletteItem(index, event) {
  const item = paletteItems[index];
  if (!item) return;
  if (!item.keepOpen) paletteNodes.dialog.close();
  Promise.resolve(item.run(event)).catch((error) => {
    console.error("Tabora palette action failed", error);
    showToast("That did not work. Try again.", "warning");
  });
}

document.querySelectorAll("[data-palette-modifier]").forEach((key) => { if (PALETTE_IS_MAC) key.textContent = "⌘"; });

document.addEventListener("keydown", (event) => {
  const modifier = PALETTE_IS_MAC ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
  if (!modifier || event.altKey || event.shiftKey || event.key.toLowerCase() !== "k") return;
  const { dialog } = paletteNodes;
  // Another dialog is open: leave it alone.
  if (!dialog.open && document.querySelector("dialog[open]")) return;
  event.preventDefault();
  if (event.repeat) return;
  if (dialog.open) dialog.close();
  else openPalette();
});

paletteNodes.input.addEventListener("input", renderPalette);
paletteNodes.input.addEventListener("keydown", (event) => {
  if (event.isComposing) return;
  if (event.key === "ArrowDown") { event.preventDefault(); selectPaletteItem(paletteIndex + 1); }
  else if (event.key === "ArrowUp") { event.preventDefault(); selectPaletteItem(paletteIndex - 1); }
  else if (event.key === "Enter") { event.preventDefault(); if (!event.repeat) runPaletteItem(paletteIndex, event); }
  else if (event.key === "Backspace" && palettePicking?.fromPalette && !paletteNodes.input.value) { event.preventDefault(); setPalettePicking(); }
});

const paletteRowIndex = (event) => Number(event.target.closest(".palette-row")?.dataset.index ?? -1);
// Keep the typing cursor in the box when a row is pressed.
paletteNodes.results.addEventListener("mousedown", (event) => event.preventDefault());
paletteNodes.results.addEventListener("pointermove", (event) => {
  const index = paletteRowIndex(event);
  if (index >= 0 && index !== paletteIndex) selectPaletteItem(index, { scroll: false });
});
// The page closes open panels on any outside click, which would close the one an action just opened.
paletteNodes.dialog.addEventListener("click", (event) => {
  event.stopPropagation();
  runPaletteItem(paletteRowIndex(event), event);
});
paletteNodes.results.addEventListener("auxclick", (event) => {
  const index = paletteRowIndex(event);
  if (event.button === 1 && paletteItems[index]?.link) runPaletteItem(index, event);
});
