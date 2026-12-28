var extensionApi = globalThis.browser ?? globalThis.chrome;

const nodes = {
  pageTabs: document.querySelector("#pageTabs"),
  pageDialog: document.querySelector("#pageDialog"),
  pageForm: document.querySelector("#pageForm"),
  pageName: document.querySelector("#pageName"),
  pageDialogTitle: document.querySelector("#pageDialogTitle"),
  pageSubmitButton: document.querySelector("#pageSubmitButton"),
  editingPageId: document.querySelector("#editingPageId"),
  searchPanel: document.querySelector("#searchPanel"),
  globalSearch: document.querySelector("#globalSearch"),
  searchResults: document.querySelector("#searchResults"),
  searchResultsList: document.querySelector("#searchResultsList"),
  searchResultsSummary: document.querySelector("#searchResultsSummary"),
  boardGrid: document.querySelector("#boardGrid"),
  contextMenu: document.querySelector("#contextMenu"),
  boardDialog: document.querySelector("#boardDialog"),
  boardForm: document.querySelector("#boardForm"),
  boardName: document.querySelector("#boardName"),
  boardIcon: document.querySelector("#boardIcon"),
  boardColor: document.querySelector("#boardColor"),
  boardSize: document.querySelector("#boardSize"),
  boardPinned: document.querySelector("#boardPinned"),
  editingBoardId: document.querySelector("#editingBoardId"),
  linkDialog: document.querySelector("#linkDialog"),
  linkForm: document.querySelector("#linkForm"),
  linkTitle: document.querySelector("#linkTitle"),
  linkUrl: document.querySelector("#linkUrl"),
  linkNote: document.querySelector("#linkNote"),
  linkPdfField: document.querySelector("#linkPdfField"),
  linkPdfPage: document.querySelector("#linkPdfPage"),
  fetchLinkDetails: document.querySelector("#fetchLinkDetails"),
  linkFetchStatus: document.querySelector("#linkFetchStatus"),
  linkBoardId: document.querySelector("#linkBoardId"),
  editingLinkId: document.querySelector("#editingLinkId"),
  deleteConfirmDialog: document.querySelector("#deleteConfirmDialog"),
  importDialog: document.querySelector("#importDialog"),
  textImportPanel: document.querySelector("#textImportPanel"),
  importText: document.querySelector("#importText"),
  importPreview: document.querySelector("#importPreview"),
  trashDialog: document.querySelector("#trashDialog"),
  trashList: document.querySelector("#trashList"),
  appearancePanel: document.querySelector("#appearancePanel"),
  settingsDialog: document.querySelector("#settingsDialog"),
  onboardingCard: document.querySelector("#onboardingCard"),
  onboardingProgress: document.querySelector("#onboardingProgress"),
  onboardingTitle: document.querySelector("#onboardingTitle"),
  onboardingDescription: document.querySelector("#onboardingDescription"),
  onboardingActions: document.querySelector("#onboardingActions"),
  shortcutsDialog: document.querySelector("#shortcutsDialog"),
  hintStrip: document.querySelector("#hintStrip"),
  hintText: document.querySelector("#hintText"),
  hintAction: document.querySelector("#hintAction"),
  recentStrip: document.querySelector("#recentStrip"),
  recentStripList: document.querySelector("#recentStripList"),
  toast: document.querySelector("#toast")
};

let appState = createDefaultState();
// Each new tab keeps its own page and organize session; storage only remembers the last page used.
let currentPageId = "";
let organizeMode = false;
const organizeDeletedLinkIds = new Set();
let draggedItem = null;
let customWallpaperUrl = "";
const wallpaperPreviewUrls = new Map();
let toastTimer = null;
let pendingImportGroups = [];
let pendingTaboraPackage = null;
let selectiveBookmarkImport = false;
let pendingImportSkippedCount = 0;
const selectedImportUrls = new Set();
const expandedImportGroups = new Set();
let boardInsertionPlacement = { column: 0, order: 0 };
let organizeSnapshot = null;
let organizeDropTarget = null;
const selectedOrganizeLinks = new Set();
let deleteConfirmationResolve = null;
let contextMenuTrigger = null;
let appliedAppearanceKey = "";
let searchRenderTimer = null;
let organizeDragFrame = null;
let pendingOrganizePointer = null;
let refreshTimer = null;
let refreshChain = Promise.resolve();
let pendingRefreshState = null;
let pendingRefreshAppearance = false;
let pendingRefreshMessage = "";
let pendingRefreshWaiters = [];
const boardCardCache = new Map();
let dialogLinkMetadata = null;

// Switchers get to a useful dashboard fastest by importing, so that comes first.
const ONBOARDING_STEPS = [
  {
    progress: "Getting started · 1 of 2",
    title: "Bring your bookmarks in",
    description: "Pick the folders you want; each becomes a board. Nothing is changed in your browser.",
    actions: [
      { label: "Import bookmarks", primary: true, run: () => startImport("bookmarks") },
      { label: "Save open tabs", run: () => startImport("window") },
      { label: "Start empty", run: () => openBoardDialog() }
    ],
    dismissLabel: "Skip for now"
  },
  {
    progress: "Getting started · 2 of 2",
    title: "Add a useful link",
    description: "Save a website, note, or resource to the board you just created.",
    actions: [{
      label: "Add link",
      primary: true,
      run: () => {
        const board = activeBoards()[0];
        if (board) openLinkDialog(board.id);
      }
    }],
    dismissLabel: "Skip for now"
  },
  {
    progress: "All set",
    title: "Your workspace is ready",
    description: "Press / to search your bookmarks or the web, Alt+1–9 to switch pages, and ? to see every shortcut.",
    actions: [{ label: "Show shortcuts", primary: true, run: () => openShortcuts() }],
    dismissLabel: "Done"
  }
];

const ORGANIZE_TOOL_ICON = '<svg class="rail-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="6" height="6" rx="1"></rect><rect x="14" y="3" width="6" height="6" rx="1"></rect><rect x="3" y="14" width="6" height="6" rx="1"></rect><path d="m13.5 17 2.2 2.2 4.8-5"></path></svg>';
const ORGANIZE_DONE_ICON = '<svg class="rail-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"></path></svg>';
const PRIVACY_VISIBLE_ICON = '<svg class="rail-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"></path><circle cx="12" cy="12" r="2.7"></circle></svg>';
const PRIVACY_HIDDEN_ICON = '<svg class="rail-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"></path><path d="M10.6 6.2A10.8 10.8 0 0 1 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-2.1 2.8M6.3 6.3C3.9 8 2.5 12 2.5 12s3.5 6 9.5 6c1.5 0 2.8-.4 4-1"></path><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"></path></svg>';

const PAGE_MENU_ICONS = {
  rename: '<svg class="menu-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l11-11-4-4L4 16v4Z"></path><path d="m13.5 6.5 4 4"></path></svg>',
  share: '<svg class="menu-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.5"></circle><circle cx="6" cy="12" r="2.5"></circle><circle cx="18" cy="19" r="2.5"></circle><path d="m8.3 10.9 7.4-4.4M8.3 13.1l7.4 4.4"></path></svg>',
  delete: '<svg class="menu-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"></path></svg>'
};

const BOARD_MENU_ICONS = {
  open: '<svg class="menu-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4 11 13"></path><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"></path></svg>',
  add: '<svg class="menu-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a4.5 4.5 0 0 0 6.4.1l2-2a4.5 4.5 0 0 0-6.3-6.4l-1.2 1.2"></path><path d="M14 11a4.5 4.5 0 0 0-6.4-.1l-2 2a4.5 4.5 0 0 0 6.3 6.4l1.2-1.2M19 16v5M16.5 18.5h5"></path></svg>',
  move: '<svg class="menu-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5"></path></svg>'
};

const BOARD_ICONS = {
  folder: '<svg viewBox="0 0 24 24"><path d="M3 6h7l2 2h9v11H3V6Z"></path></svg>',
  briefcase: '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="13" rx="2"></rect><path d="M8 7V4h8v3M3 12h18"></path></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M4 4h6a3 3 0 0 1 3 3v13a3 3 0 0 0-3-3H4V4Z"></path><path d="M20 4h-4a3 3 0 0 0-3 3v13a3 3 0 0 1 3-3h4V4Z"></path></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z"></path></svg>',
  code: '<svg viewBox="0 0 24 24"><path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"></path></svg>',
  spark: '<svg viewBox="0 0 24 24"><path d="m12 3 2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Z"></path></svg>'
};

async function init() {
  // Older versions kept a full extra copy of the state after every import; it was never read.
  void extensionApi.storage.local.remove("taboraLastImportBackup").catch(() => {});
  appState = await getTaboraState();
  hintsAllowedThisSession = appState.settings.onboardingComplete;
  const requestedPageId = new URLSearchParams(location.search).get("page");
  currentPageId = appState.pages.some((page) => page.id === requestedPageId) ? requestedPageId : appState.settings.activePageId;
  await applyAppearance();
  render();
  revealRequestedLink();
  void ensureDailyRestorePoint().catch((error) => console.error("Tabora could not make today's restore point", error));
}

function activePage() {
  return appState.pages.find((page) => page.id === currentPageId) || appState.pages[0];
}

function setCurrentPage(pageId) {
  if (pageId) currentPageId = pageId;
  boardInsertionPlacement = { column: 0, order: 0 };
}

function boardsOnPage(pageId) {
  return ordered(appState.boards.filter((board) => board.pageId === pageId))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (a.order || 0) - (b.order || 0));
}

function activeBoards() {
  return boardsOnPage(activePage().id);
}

function render() {
  renderPages();
  renderBoards();
  renderSearchResults();
  renderToolState();
  renderOnboarding();
  renderHintStrip();
  renderRecentStrip();
}

function renderPages() {
  nodes.pageTabs.innerHTML = "";
  for (const page of ordered(appState.pages)) {
    const item = document.createElement("div");
    item.className = "page-tab-item";
    item.classList.toggle("active", page.id === activePage().id);
    const button = document.createElement("button");
    button.className = "page-tab";
    button.dataset.pageId = page.id;
    button.textContent = page.name;
    const options = document.createElement("button");
    options.className = "page-options-button";
    options.dataset.pageOptions = page.id;
    options.title = `${page.name} options`;
    options.setAttribute("aria-label", `${page.name} options`);
    options.setAttribute("aria-haspopup", "menu");
    options.setAttribute("aria-controls", "contextMenu");
    options.setAttribute("aria-expanded", "false");
    options.innerHTML = '<svg class="page-chevron-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 10 4 4 4-4"></path></svg>';
    item.append(button, options);
    nodes.pageTabs.append(item);
  }
}

function renderBoards() {
  const boards = activeBoards();
  nodes.boardGrid.querySelector(".search-empty")?.remove();
  nodes.boardGrid.querySelector(".add-board-tile")?.remove();
  nodes.boardGrid.querySelector(".organize-drop-indicator")?.remove();
  // A save in the background also renders; keep a board name you are typing until you leave the page.
  const boardForm = nodes.boardGrid.querySelector(".inline-board-form");
  if (boardForm && (organizeMode || boardForm.dataset.pageId !== activePage().id)) boardForm.remove();
  const columns = Array.from({ length: TABORA_BOARD_COLUMNS }, (_, columnIndex) => {
    let column = nodes.boardGrid.querySelector(`[data-board-column="${columnIndex}"]`);
    if (!column) {
      column = document.createElement("div");
      column.className = "board-column";
      column.dataset.boardColumn = String(columnIndex);
      nodes.boardGrid.append(column);
    }
    column.hidden = false;
    return column;
  });
  for (let columnIndex = 0; columnIndex < columns.length; columnIndex += 1) {
    const cards = boards
      .filter((board) => board.column === columnIndex)
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (a.columnOrder || 0) - (b.columnOrder || 0))
      .map((board) => {
        const shown = board.smart ? smartCardContent(board) : null;
        const signature = JSON.stringify([board, shown, appState.settings.showBookmarkDescriptions, organizeMode]);
        const cached = boardCardCache.get(board.id);
        if (cached?.signature === signature) return cached.card;
        const card = createBoardCard(board, shown);
        boardCardCache.set(board.id, { card, signature });
        return card;
      });
    // Putting back the same cards would take the focus from a link you are typing in one of them.
    const shown = columns[columnIndex].children;
    if (shown.length !== cards.length || cards.some((card, index) => card !== shown[index])) columns[columnIndex].replaceChildren(...cards);
  }
  nodes.boardGrid.append(createAddBoardTile());

  const currentBoardIds = new Set(appState.boards.map((board) => board.id));
  for (const boardId of boardCardCache.keys()) {
    if (!currentBoardIds.has(boardId)) boardCardCache.delete(boardId);
  }
}

function createAddBoardTile() {
    const addTile = document.createElement("button");
    addTile.className = "add-board-tile";
    addTile.dataset.addBoard = "true";
    addTile.innerHTML = '<span class="add-circle" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 7v10M7 12h10"></path></svg></span><strong>Add Board</strong>';
    return addTile;
}

// smart: what a self-filling board shows, from smartCardContent().
function createBoardCard(board, smart = null) {
  const card = document.createElement("article");
  card.className = "board-card";
  card.classList.add(`board-size-${board.size || "medium"}`, `board-color-${board.color || "green"}`);
  card.classList.toggle("pinned", Boolean(board.pinned));
  card.dataset.boardId = board.id;
  card.dataset.column = String(board.column);
  card.dataset.columnOrder = String(board.columnOrder);
  card.draggable = organizeMode;

  const header = document.createElement("header");
  header.className = "board-header";
  header.innerHTML = `
    <div class="board-title"><svg class="drag-grip" viewBox="0 0 18 18" aria-hidden="true"><circle cx="5" cy="4" r="1"></circle><circle cx="13" cy="4" r="1"></circle><circle cx="5" cy="9" r="1"></circle><circle cx="13" cy="9" r="1"></circle><circle cx="5" cy="14" r="1"></circle><circle cx="13" cy="14" r="1"></circle></svg><span class="board-symbol">${BOARD_ICONS[board.icon] || BOARD_ICONS.folder}</span><h2></h2><span class="board-pin" aria-label="Pinned">${board.pinned ? "Pinned" : ""}</span></div>
    <div class="board-actions">
      <button class="board-icon-button" data-add-link title="Add link" aria-label="Add link"><svg class="board-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a4.5 4.5 0 0 0 6.4.1l2-2a4.5 4.5 0 0 0-6.3-6.4l-1.2 1.2"></path><path d="M14 11a4.5 4.5 0 0 0-6.4-.1l-2 2a4.5 4.5 0 0 0 6.3 6.4l1.2-1.2"></path><path class="icon-accent" d="M19 16v5M16.5 18.5h5"></path></svg></button>
      <button class="board-icon-button" data-board-menu title="Board options" aria-label="Board options" aria-haspopup="menu" aria-controls="contextMenu" aria-expanded="false"><svg class="board-action-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1"></circle><circle cx="12" cy="12" r="1"></circle><circle cx="12" cy="19" r="1"></circle></svg></button>
    </div>`;
  setText(header, "h2", board.name);
  header.querySelector("[data-add-link]").dataset.addLink = board.id;
  header.querySelector("[data-board-menu]").dataset.boardMenu = board.id;
  if (smart) {
    card.classList.add("is-smart");
    header.querySelector("[data-add-link]").remove();
    header.querySelector("h2").title = board.name;
    header.querySelector("h2").after(smartBoardMark(board));
  }
  card.append(header);

  const list = document.createElement("div");
  list.className = "board-links";
  list.dataset.dropBoard = board.id;
  const links = ordered(board.links);

  if (!links.length && !smart) {
    card.classList.add("empty-board");
    const empty = document.createElement("button");
    empty.className = "empty-board-link";
    empty.dataset.addLink = board.id;
    empty.textContent = "Add your first link";
    list.append(empty);
  }

  if (smart) fillSmartList(list, board, smart);
  for (const link of links) list.append(createLinkRow(board, link));
  card.append(list);

  const footer = document.createElement("footer");
  footer.className = "board-footer";
  footer.innerHTML = `<span>${countLabel(smart ? smart.total : board.links.length, "link")}</span><button data-open-board>Open all</button>`;
  footer.querySelector("[data-open-board]").dataset.openBoard = board.id;
  card.append(footer);
  return card;
}

// subtitle replaces the address line; a self-filling board uses it to say why a link is there.
function createLinkRow(board, link, subtitle = "") {
  const row = document.createElement("div");
  row.className = "bookmark-row";
  row.dataset.linkId = link.id;
  row.dataset.boardId = board.id;
  row.draggable = organizeMode;
  row.classList.toggle("selected", selectedOrganizeLinks.has(`${board.id}:${link.id}`));

  const anchor = document.createElement("a");
  anchor.href = link.url;
  anchor.dataset.openLink = link.id;
  anchor.dataset.boardId = board.id;
  anchor.append(faviconNode(link));
  const copy = document.createElement("span");
  copy.className = "bookmark-copy";
  const title = document.createElement("strong");
  title.textContent = link.title;
  const domain = document.createElement("small");
  domain.className = "private-detail";
  domain.textContent = subtitle || linkSubtitle(link);
  if (link.tags?.length) addTagChips(domain, link.tags, { limit: 1, clickable: true });
  copy.append(title, domain);
  const progress = pdfProgressPercent(link);
  if (progress) {
    const bar = document.createElement("span");
    bar.className = "pdf-progress";
    bar.title = `${progress}% read`;
    const fill = document.createElement("i");
    fill.style.width = `${progress}%`;
    bar.append(fill);
    copy.append(bar);
  }
  if (link.health?.status && link.health.status !== "ok") {
    const health = document.createElement("i");
    health.className = `link-health link-health-${link.health.status}`;
    health.title = link.health.status === "redirected" ? "This link redirects" : "This link may be unavailable";
    copy.append(health);
  }
  anchor.append(copy);

  const actions = document.createElement("span");
  actions.className = "link-actions";
  // The menu button, or the three buttons after it: styles.css shows one or the other (Settings → Layout, Organize mode).
  actions.innerHTML = `<button data-link-menu title="More for this link" aria-haspopup="menu" aria-controls="contextMenu" aria-expanded="false"><svg class="link-action-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1"></circle><circle cx="12" cy="12" r="1"></circle><circle cx="12" cy="19" r="1"></circle></svg></button><button data-share-link title="Copy link" aria-label="Copy link"><svg class="link-action-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.5"></circle><circle cx="6" cy="12" r="2.5"></circle><circle cx="18" cy="19" r="2.5"></circle><path d="m8.3 10.9 7.4-4.4M8.3 13.1l7.4 4.4"></path></svg></button><button data-edit-link title="Edit link" aria-label="Edit link"><svg class="link-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l11-11-4-4L4 16v4Z"></path><path d="m13.5 6.5 4 4"></path></svg></button><button data-delete-link title="Delete link" aria-label="Delete link"><svg class="link-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"></path></svg></button>`;
  for (const button of actions.querySelectorAll("button")) button.dataset.boardId = board.id;
  actions.querySelector("[data-link-menu]").dataset.linkMenu = link.id;
  actions.querySelector("[data-link-menu]").setAttribute("aria-label", `More for ${link.title}`);
  actions.querySelector("[data-share-link]").dataset.shareLink = link.id;
  actions.querySelector("[data-edit-link]").dataset.editLink = link.id;
  actions.querySelector("[data-delete-link]").dataset.deleteLink = link.id;
  row.append(anchor, actions);
  return row;
}

function renderToolState() {
  document.body.classList.toggle("privacy-mode", appState.settings.privacyMode);
  document.body.classList.toggle("organize-mode", organizeMode);
  document.body.classList.toggle("light-theme", appState.settings.theme === "light");
  document.body.classList.toggle("compact-mode", appState.settings.compactMode);
  document.body.classList.toggle("hide-extra-bookmarks", appState.settings.hideExtraBookmarks);
  document.body.classList.toggle("shorten-titles", appState.settings.shortenLongTitles);
  document.body.classList.toggle("always-buttons", appState.settings.alwaysShowButtons);
  document.body.classList.toggle("hide-bookmark-descriptions", !appState.settings.showBookmarkDescriptions);
  document.body.classList.toggle("group-tools", appState.settings.groupRightTools);
  document.querySelector("#moreToolsTool").hidden = !appState.settings.groupRightTools;
  const privacyTool = document.querySelector("#privacyTool");
  privacyTool.classList.toggle("active", appState.settings.privacyMode);
  privacyTool.innerHTML = appState.settings.privacyMode ? PRIVACY_HIDDEN_ICON : PRIVACY_VISIBLE_ICON;
  privacyTool.title = appState.settings.privacyMode ? "Privacy Blur ON - Click to disable" : "Privacy Blur OFF - Click to enable";
  privacyTool.setAttribute("aria-label", privacyTool.title);
  const organizeTool = document.querySelector("#organizeTool");
  organizeTool.classList.toggle("active", organizeMode);
  organizeTool.innerHTML = organizeMode ? ORGANIZE_DONE_ICON : ORGANIZE_TOOL_ICON;
  document.querySelector("#incognitoTool").classList.toggle("active", appState.settings.incognitoMode);
  renderOrganizeToolbar();
}

function renderOrganizeToolbar() {
  const toolbar = document.querySelector("#organizeToolbar");
  const count = selectedOrganizeLinks.size;
  toolbar.hidden = !organizeMode;
  document.querySelector("#organizeSelectionCount").textContent = `${count} selected`;
  document.querySelector("#organizeDelete").disabled = count === 0;
}

function onboardingStepIndex() {
  const boards = activeBoards().filter((board) => !board.smart);
  return boards.length === 0 ? 0 : boards.some((board) => board.links.length > 0) ? 2 : 1;
}

function renderOnboarding() {
  if (appState.settings.onboardingComplete) {
    nodes.onboardingCard.hidden = true;
    return;
  }

  const step = ONBOARDING_STEPS[onboardingStepIndex()];
  nodes.onboardingProgress.textContent = step.progress;
  nodes.onboardingTitle.textContent = step.title;
  nodes.onboardingDescription.textContent = step.description;
  const buttons = step.actions.map((action, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = action.primary ? "accent-button" : "secondary-button";
    button.dataset.onboardingAction = String(index);
    button.textContent = action.label;
    return button;
  });
  const dismiss = document.createElement("button");
  dismiss.type = "button";
  dismiss.className = "text-button onboarding-dismiss";
  dismiss.dataset.onboardingDismiss = "true";
  dismiss.textContent = step.dismissLabel;
  nodes.onboardingActions.replaceChildren(...buttons, dismiss);
  nodes.onboardingCard.hidden = false;
}

// One tip at a time, for features not used yet. Each tip retires once its feature is used or it is dismissed.
// Text is split so keys render as <kbd>.
const HINTS = [
  {
    id: "search",
    text: ["Press ", { key: "/" }, " to search every page at once, or the web."],
    action: { label: "Try it", run: () => openSearch() }
  },
  {
    id: "palette",
    text: ["Press ", { key: /Mac/.test(navigator.platform) ? "⌘" : "Ctrl" }, "+", { key: "K" }, " to run any action by typing its name."],
    action: { label: "Try it", run: () => openPalette() }
  },
  {
    id: "popup",
    text: ["Click Tabora in the browser toolbar to save the tab you are on, or press ", { key: "Ctrl" }, "+", { key: "Shift" }, "+", { key: "Y" }, "."],
    done: () => Boolean(appState.settings.lastSaveBoardId) || appState.boards.some((board) => board.quickSave)
  },
  {
    id: "pages",
    text: [{ key: "Alt" }, "+", { key: "1" }, "–", { key: "9" }, " jumps straight to a page."],
    when: () => appState.pages.length > 1
  },
  {
    id: "tools",
    text: ["Link health, Smart organize, Moods and more are listed in Settings → Tools."],
    action: { label: "Show tools", run: () => openSettings("tools") }
  },
  {
    id: "shortcuts",
    text: ["Press ", { key: "?" }, " any time to see every shortcut."],
    action: { label: "Show shortcuts", run: () => openShortcuts() }
  }
];

// The last onboarding step already covers search and shortcuts, so tips start from the next new tab.
let hintsAllowedThisSession = false;
let currentHint = null;

function nextHint() {
  const settings = appState.settings;
  if (!hintsAllowedThisSession || !settings.onboardingComplete || !settings.showHints || organizeMode) return null;
  if (!appState.boards.length) return null;
  const seen = new Set(settings.hintsSeen);
  return HINTS.find((hint) => !seen.has(hint.id) && (hint.when?.() ?? true) && !(hint.done?.() ?? false)) || null;
}

function renderHintStrip() {
  const hint = nextHint();
  if (hint === currentHint) return;
  currentHint = hint;
  nodes.hintStrip.hidden = !hint;
  if (!hint) return;
  nodes.hintText.replaceChildren(...hint.text.map((part) => {
    if (typeof part === "string") return document.createTextNode(part);
    const key = document.createElement("kbd");
    key.textContent = part.key;
    return key;
  }));
  nodes.hintAction.hidden = !hint.action;
  nodes.hintAction.textContent = hint.action?.label || "";
}

// Records locally first so the strip updates at once, then saves without a full re-render.
function markHintSeen(id) {
  if (appState.settings.hintsSeen.includes(id)) return;
  appState.settings.hintsSeen = [...appState.settings.hintsSeen, id];
  renderHintStrip();
  void updateTaboraState((state) => {
    if (!state.settings.hintsSeen.includes(id)) state.settings.hintsSeen.push(id);
  }).catch((error) => console.error("Tabora could not save a dismissed tip", error));
}

function openShortcuts() {
  markHintSeen("shortcuts");
  nodes.shortcutsDialog.showModal();
}

let recentStripKey = "";

function renderRecentStrip() {
  const entries = appState.settings.showRecentlyOpened ? appState.recentlyOpened : [];
  const items = [];
  for (const entry of entries) {
    const board = appState.boards.find((item) => item.id === entry.boardId);
    const link = board?.links.find((item) => item.id === entry.linkId);
    if (link) items.push({ board, link });
    if (items.length === 8) break;
  }
  const key = JSON.stringify(items.map(({ board, link }) => [board.id, link.id, link.title, link.url, link.favIconUrl, link.pdf?.page]));
  if (key === recentStripKey) return;
  recentStripKey = key;
  nodes.recentStrip.hidden = !items.length;
  nodes.recentStripList.replaceChildren(...items.map(({ board, link }) => {
    const chip = document.createElement("a");
    chip.className = "recent-chip";
    chip.href = link.url;
    chip.dataset.recentLink = link.id;
    chip.dataset.boardId = board.id;
    chip.title = `${link.title} · ${board.name}`;
    const title = document.createElement("span");
    const resumePage = isPdfUrl(link.url) ? cleanPdfPage(link.pdf?.page) : 0;
    title.textContent = `${link.title || getDomain(link.url)}${resumePage ? ` · p. ${resumePage}` : ""}`;
    chip.append(faviconNode(link), title);
    return chip;
  }));
}

function startImport(kind) {
  document.querySelector("#importTool").click();
  document.querySelector(`[data-import="${kind}"]`)?.click();
}

// The popup's "Show it" opens dashboard.html?page=…&link=… to point at an existing bookmark.
function revealRequestedLink() {
  const params = new URLSearchParams(location.search);
  const linkId = params.get("link");
  if (!params.has("page") && !linkId) return;
  history.replaceState(null, "", location.pathname);
  if (!linkId) return;
  const row = nodes.boardGrid.querySelector(`.board-card:not(.is-smart) .bookmark-row[data-link-id="${CSS.escape(linkId)}"]`);
  if (!row) return;
  row.scrollIntoView({ block: "center", behavior: "smooth" });
  row.classList.add("is-revealed");
  setTimeout(() => row.classList.remove("is-revealed"), 2600);
}

async function completeOnboarding() {
  await setSetting("onboardingComplete", true);
  await refresh();
}

function showToast(message, tone = "") {
  clearTimeout(toastTimer);
  const isWarning = tone === "warning" || (!tone && /cannot|could not|unavailable|invalid|not granted|no new|enter a valid|smaller than/i.test(message));
  nodes.toast.className = `toast ${isWarning ? "toast-warning" : "toast-success"}`;
  const icon = document.createElement("span");
  icon.className = "toast-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = isWarning
    ? '<svg viewBox="0 0 24 24"><path d="M12 3 2.7 20h18.6L12 3Z"></path><path d="M12 9v5M12 17.5h.01"></path></svg>'
    : '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"></circle><path d="m8 12 2.7 2.7L16.5 9"></path></svg>';
  const copy = document.createElement("span");
  copy.className = "toast-copy";
  copy.textContent = message;
  nodes.toast.replaceChildren(icon, copy);
  nodes.toast.hidden = false;
  requestAnimationFrame(() => nodes.toast.classList.add("is-visible"));
  toastTimer = setTimeout(() => {
    nodes.toast.classList.remove("is-visible");
    setTimeout(() => { if (!nodes.toast.classList.contains("is-visible")) nodes.toast.hidden = true; }, 360);
  }, 3600);
}

function importFailureMessage(error) {
  const message = String(error?.message || "");
  if (/quota|storage/i.test(message)) return "Could not import: Tabora storage is full.";
  if (/too many shared/i.test(message)) return "This shared file is too large to import.";
  if (/unsupported tabora package|missing shared|unknown tabora package/i.test(message)) return "This is not a valid Tabora shared file.";
  return "Could not import this Tabora shared file.";
}

// tone: "trash" (reversible, the default), "danger" (permanent) or "neutral" (not a deletion at all).
function requestDeleteConfirmation({ title, prompt, warning = "", caution = "", tone = "trash", submitLabel = "Move to Trash" }) {
  if (deleteConfirmationResolve) settleDeleteConfirmation(false);
  nodes.deleteConfirmDialog.dataset.tone = tone;
  document.querySelector("#deleteConfirmTitle").textContent = title;
  document.querySelector("#deleteConfirmPrompt").textContent = prompt;
  const warningNode = document.querySelector("#deleteConfirmWarning");
  warningNode.textContent = warning;
  warningNode.hidden = !warning;
  const cautionNode = document.querySelector("#deleteConfirmCaution");
  cautionNode.textContent = caution;
  cautionNode.hidden = !caution;
  document.querySelector("#deleteConfirmSubmit").textContent = submitLabel;
  nodes.deleteConfirmDialog.showModal();
  return new Promise((resolve) => { deleteConfirmationResolve = resolve; });
}

function settleDeleteConfirmation(confirmed) {
  const resolve = deleteConfirmationResolve;
  deleteConfirmationResolve = null;
  if (nodes.deleteConfirmDialog.open) nodes.deleteConfirmDialog.close();
  resolve?.(confirmed);
}

document.querySelector("#deleteConfirmCancel").addEventListener("click", () => settleDeleteConfirmation(false));
document.querySelector("#deleteConfirmSubmit").addEventListener("click", () => settleDeleteConfirmation(true));
nodes.deleteConfirmDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  settleDeleteConfirmation(false);
});
nodes.deleteConfirmDialog.addEventListener("close", () => {
  // "close" fires a task later; if a new confirmation already reopened the dialog, it isn't ours to cancel.
  if (nodes.deleteConfirmDialog.open) return;
  if (deleteConfirmationResolve) settleDeleteConfirmation(false);
});

function openPageDialog(page = null) {
  nodes.editingPageId.value = page?.id || "";
  nodes.pageName.value = page?.name || "";
  nodes.pageDialogTitle.textContent = page ? "Rename Page" : "Add New Page";
  nodes.pageSubmitButton.textContent = page ? "Save Changes" : "Create Page";
  nodes.pageDialog.showModal();
  nodes.pageName.focus();
  if (page) nodes.pageName.select();
}

function openBoardDialog(board = null, { smart = false } = {}) {
  nodes.editingBoardId.value = board?.id || "";
  nodes.boardName.value = board?.name || "";
  nodes.boardIcon.value = board?.icon || "folder";
  nodes.boardColor.value = board?.color || "green";
  nodes.boardSize.value = board?.size || "medium";
  nodes.boardPinned.checked = Boolean(board?.pinned);
  document.querySelector("#boardDialogTitle").textContent = board ? "Customize board" : "Add board";
  setupSmartFields(board, Boolean(board?.smart) || smart);
  nodes.boardDialog.showModal();
  nodes.boardName.focus();
}

function openLinkDialog(boardId, link = null) {
  nodes.linkBoardId.value = boardId;
  nodes.editingLinkId.value = link?.id || "";
  nodes.linkTitle.value = link?.title || "";
  nodes.linkUrl.value = link?.url || "";
  nodes.linkNote.value = link?.note || "";
  nodes.linkPdfPage.value = link?.pdf?.page || "";
  tagField.set(link?.tags || []);
  syncLinkPdfField();
  dialogLinkMetadata = link?.favIconUrl ? { favIconUrl: link.favIconUrl, url: link.url } : null;
  setLinkFetchStatus("");
  document.querySelector("#linkDialogTitle").textContent = link ? "Edit link" : "Add link";
  nodes.linkDialog.showModal();
  (link ? nodes.linkTitle : nodes.linkUrl).focus();
}

// "Resume at page" only makes sense for PDF links.
function syncLinkPdfField() {
  nodes.linkPdfField.hidden = !isPdfUrl(normalizeUrl(nodes.linkUrl.value));
}

function closeInlineLinkEditor() {
  const editor = document.querySelector(".inline-link-editor");
  editor?.closest(".board-card")?.classList.remove("link-editor-open");
  editor?.remove();
}

const METADATA_MAX_BYTES = 512 * 1024;

// Title, description, and icon live in <head>; stop reading once it ends instead of downloading the whole page.
async function readHtmlHead(response, maxBytes = METADATA_MAX_BYTES) {
  if (!response.body?.getReader) return (await response.text()).slice(0, maxBytes);
  const charset = /charset=([^;]+)/i.exec(response.headers.get("content-type") || "")?.[1]?.trim();
  let decoder;
  try {
    decoder = new TextDecoder(charset || "utf-8");
  } catch {
    decoder = new TextDecoder();
  }
  const reader = response.body.getReader();
  let html = "";
  let bytes = 0;
  try {
    while (bytes < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      const chunk = decoder.decode(value, { stream: true });
      html += chunk;
      if (/<\/head\s*>|<body[\s>]/i.test(html.slice(-(chunk.length + 16)))) break;
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
  return html.slice(0, maxBytes);
}

async function fetchLinkMetadata(url) {
  const fallback = { title: defaultLinkTitle(url), note: "", favIconUrl: "", fetched: false };
  // A file on this computer has no page to read.
  if (isLocalPdfUrl(url)) return fallback;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(url, { credentials: "omit", redirect: "follow", signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml")) return fallback;

    const html = await readHtmlHead(response);
    const documentNode = new DOMParser().parseFromString(html, "text/html");
    const title = documentNode.querySelector('meta[property="og:title"]')?.content
      || documentNode.querySelector('meta[name="twitter:title"]')?.content
      || documentNode.title;
    const note = documentNode.querySelector('meta[property="og:description"]')?.content
      || documentNode.querySelector('meta[name="description"]')?.content
      || "";
    // Read the raw attribute: `.href` on a DOMParser document resolves against the extension page URL.
    const iconHref = documentNode.querySelector('link[rel~="icon"]')?.getAttribute("href")?.trim() || "";
    let favIconUrl = "";
    if (iconHref) {
      try {
        const iconUrl = new URL(iconHref, response.url || url);
        if (["http:", "https:"].includes(iconUrl.protocol)) favIconUrl = iconUrl.href;
      } catch {
        favIconUrl = "";
      }
    }

    return {
      title: String(title || fallback.title).replace(/\s+/g, " ").trim(),
      note: String(note).replace(/\s+/g, " ").trim().slice(0, 2000),
      favIconUrl,
      fetched: true
    };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}

async function requestLinkMetadataAccess() {
  if (!extensionApi.permissions?.request) return false;
  try {
    // Nothing may be awaited before this: Firefox then no longer counts it as a click and refuses to ask.
    // When access was already given, it answers right away without asking.
    return await extensionApi.permissions.request({ origins: ["http://*/*", "https://*/*"] });
  } catch {
    return false;
  }
}

async function mapWithConcurrency(items, limit, mapper) {
  const results = new Array(items.length);
  let nextIndex = 0;
  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await mapper(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

async function enrichLinksWithMetadata(links) {
  const validLinks = links.filter((link) => normalizeUrl(link.url) && !isLocalPdfUrl(normalizeUrl(link.url)));
  if (!validLinks.length) return { links, fetchedCount: 0, accessGranted: true };
  const accessGranted = await requestLinkMetadataAccess();
  if (!accessGranted) return { links, fetchedCount: 0, accessGranted: false };

  let fetchedCount = 0;
  const enriched = await mapWithConcurrency(validLinks, 5, async (link) => {
    const url = normalizeUrl(link.url);
    const metadata = await fetchLinkMetadata(url);
    if (!metadata.fetched) return { ...link, url };
    fetchedCount += 1;
    return {
      ...link,
      url,
      title: link.title || metadata.title,
      note: link.note || metadata.note,
      favIconUrl: link.favIconUrl || metadata.favIconUrl
    };
  });

  const metadataByUrl = new Map(enriched.map((link) => [normalizeUrl(link.url), link]));
  return {
    links: links.map((link) => metadataByUrl.get(normalizeUrl(link.url)) || link),
    fetchedCount,
    accessGranted: true
  };
}

function setLinkFetchStatus(message, tone = "") {
  nodes.linkFetchStatus.textContent = message;
  nodes.linkFetchStatus.hidden = !message;
  nodes.linkFetchStatus.classList.toggle("is-warning", tone === "warning");
}

function showInlineLinkDetails(editor, url, metadata) {
  if (!editor.isConnected) return;
  editor.innerHTML = `
    <form class="inline-link-details-form">
      <input class="inline-link-field" name="url" aria-label="Link URL" autocomplete="url" required>
      <textarea class="inline-link-field inline-link-title" name="title" aria-label="Link title" maxlength="240" required></textarea>
      <textarea class="inline-link-field inline-link-note" name="note" aria-label="Optional description" maxlength="2000" placeholder="Optional description (shown below title)"></textarea>
      <span class="inline-link-count" aria-live="polite">0</span>
      <div class="inline-link-actions">
        <button class="accent-button" type="submit">Add Link</button>
        <button class="secondary-button inline-link-cancel" type="button">Cancel</button>
      </div>
    </form>`;

  const form = editor.querySelector("form");
  const urlInput = form.elements.url;
  const titleInput = form.elements.title;
  const noteInput = form.elements.note;
  const count = editor.querySelector(".inline-link-count");
  urlInput.value = url;
  titleInput.value = metadata.title || defaultLinkTitle(url);
  noteInput.value = metadata.note || "";
  count.textContent = String(2000 - noteInput.value.length);
  noteInput.addEventListener("input", () => { count.textContent = String(2000 - noteInput.value.length); });
  editor.querySelector(".inline-link-cancel").addEventListener("click", closeInlineLinkEditor);
  form.addEventListener("keydown", (event) => { if (event.key === "Escape") closeInlineLinkEditor(); });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const normalizedUrl = normalizeUrl(urlInput.value);
    if (!normalizedUrl) { showToast("Enter a valid web address"); urlInput.focus(); return; }
    const submitButton = form.querySelector('[type="submit"]');
    submitButton.disabled = true;
    const added = await addLink(editor.dataset.boardId, {
      url: normalizedUrl,
      title: titleInput.value,
      note: noteInput.value,
      favIconUrl: metadata.favIconUrl
    });
    if (added.result?.duplicate) {
      submitButton.disabled = false;
      showToast(`Already saved in ${added.result.page?.name || "Home"} / ${added.result.board.name}`, "warning");
      return;
    }
    await refresh("Link added");
  });
  titleInput.focus();
  titleInput.select();
}

function openInlineLinkEditor(boardId) {
  closeInlineLinkEditor();
  const card = nodes.boardGrid.querySelector(`.board-card[data-board-id="${CSS.escape(boardId)}"]`);
  if (!card) return;

  const editor = document.createElement("section");
  editor.className = "inline-link-editor";
  editor.dataset.boardId = boardId;
  editor.innerHTML = `
    <form class="inline-link-url-form">
      <input class="inline-link-field" name="url" aria-label="Link URL" placeholder="https://example.com" autocomplete="url" required>
      <div class="inline-link-actions">
        <button class="accent-button" type="submit">Add Link</button>
        <button class="secondary-button inline-link-cancel" type="button">Cancel</button>
      </div>
    </form>`;
  card.classList.add("link-editor-open");
  card.querySelector(".board-header").after(editor);

  const form = editor.querySelector("form");
  const input = form.elements.url;
  editor.querySelector(".inline-link-cancel").addEventListener("click", closeInlineLinkEditor);
  form.addEventListener("keydown", (event) => { if (event.key === "Escape") closeInlineLinkEditor(); });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const url = normalizeUrl(input.value);
    if (!url) { showToast(invalidLinkMessage(input.value)); input.focus(); return; }
    editor.innerHTML = '<div class="inline-link-fetching" role="status"><span class="fetch-spinner" aria-hidden="true"></span><strong>Fetching title...</strong></div>';
    const [enriched] = await Promise.all([
      enrichLinksWithMetadata([{ url: url, title: "", note: "", favIconUrl: "" }]),
      new Promise((resolve) => setTimeout(resolve, 420))
    ]);
    const metadata = enriched.links[0] || { title: getDomain(url), note: "", favIconUrl: "" };
    showInlineLinkDetails(editor, url, metadata);
  });
  input.focus();
}

function closeDialog(id) {
  document.querySelector(`#${id}`)?.close();
}

function hideContextMenu({ restoreFocus = false } = {}) {
  nodes.contextMenu.hidden = true;
  if (contextMenuTrigger) {
    contextMenuTrigger.setAttribute("aria-expanded", "false");
    if (restoreFocus && contextMenuTrigger.isConnected) contextMenuTrigger.focus();
  }
  contextMenuTrigger = null;
}

function showContextMenu(anchor, items) {
  hideContextMenu();
  contextMenuTrigger = anchor;
  if (anchor.matches("[data-board-menu], [data-page-options], [data-link-menu]")) anchor.setAttribute("aria-expanded", "true");
  nodes.contextMenu.innerHTML = "";
  for (const item of items) {
    if (item.separator) {
      nodes.contextMenu.append(document.createElement("hr"));
      continue;
    }
    const button = document.createElement("button");
    button.className = item.danger ? "danger-menu-item" : "";
    button.setAttribute("role", "menuitem");
    button.tabIndex = -1;
    button.innerHTML = `<span>${item.icon || ""}</span><span></span>`;
    setText(button, "span:last-child", item.label);
    button.addEventListener("click", async () => {
      hideContextMenu();
      await item.action();
    });
    nodes.contextMenu.append(button);
  }
  nodes.contextMenu.hidden = false;
  const rect = anchor.getBoundingClientRect();
  const width = 230;
  nodes.contextMenu.style.left = `${Math.min(rect.left, window.innerWidth - width - 16)}px`;
  nodes.contextMenu.style.top = `${Math.min(rect.bottom + 6, window.innerHeight - nodes.contextMenu.offsetHeight - 16)}px`;
  const firstItem = nodes.contextMenu.querySelector('[role="menuitem"]');
  if (firstItem) {
    firstItem.tabIndex = 0;
    firstItem.focus({ preventScroll: true });
  }
}

nodes.contextMenu.addEventListener("keydown", (event) => {
  const items = [...nodes.contextMenu.querySelectorAll('[role="menuitem"]')];
  if (!items.length) return;
  const currentIndex = Math.max(0, items.indexOf(document.activeElement));
  let nextIndex = currentIndex;
  if (event.key === "ArrowDown") nextIndex = (currentIndex + 1) % items.length;
  else if (event.key === "ArrowUp") nextIndex = (currentIndex - 1 + items.length) % items.length;
  else if (event.key === "Home") nextIndex = 0;
  else if (event.key === "End") nextIndex = items.length - 1;
  else if (event.key === "Escape") {
    event.preventDefault();
    hideContextMenu({ restoreFocus: true });
    return;
  } else if (event.key === "Tab") {
    hideContextMenu();
    return;
  } else return;

  event.preventDefault();
  items.forEach((item, index) => { item.tabIndex = index === nextIndex ? 0 : -1; });
  items[nextIndex].focus();
});

function boardMenuItems(board) {
  let items = [
    { icon: BOARD_MENU_ICONS.open, label: "Open all links", action: () => openBoard(board) },
    { icon: BOARD_MENU_ICONS.add, label: "Add link", action: () => openInlineLinkEditor(board.id) },
    { icon: PAGE_MENU_ICONS.rename, label: "Customize board", action: () => openBoardDialog(board) },
    { icon: BOARD_ICONS.star.replace("<svg", '<svg class="menu-icon"'), label: board.pinned ? "Unpin board" : "Pin board", action: async () => { await customizeBoard(board.id, { pinned: !board.pinned }); await refresh(board.pinned ? "Board unpinned" : "Board pinned"); } },
    { icon: PAGE_MENU_ICONS.share, label: "Copy board links", action: () => copyBoardLinks(board) },
    { icon: PAGE_MENU_ICONS.share, label: "Export board", action: () => exportBoardPackage(board) }
  ];
  if (board.smart) items = items.filter((item) => item.label !== "Add link");
  const otherPages = ordered(appState.pages).filter((page) => page.id !== board.pageId);
  for (const page of otherPages) {
    items.push({ icon: BOARD_MENU_ICONS.move, label: `Move to ${page.name}`, action: async () => { await moveBoard(board.id, page.id); await refresh("Board moved"); } });
  }
  items.push({ separator: true }, { icon: PAGE_MENU_ICONS.delete, label: "Delete board", danger: true, action: async () => {
    const confirmed = await requestDeleteConfirmation({
      title: `Move "${board.name}" to Trash?`,
      prompt: board.smart
        ? "The links it shows stay on their own boards. You can restore this board for 30 days."
        : board.links.length
        ? `The board and its ${countLabel(board.links.length, "bookmark")} go to Trash. You can restore them for 30 days.`
        : "This empty board goes to Trash. You can restore it for 30 days."
    });
    if (!confirmed) return;
    await deleteBoard(board.id);
    await refresh("Board moved to Trash");
  } });
  return items;
}

const LOCAL_FILE_HELP = "Could not open this PDF. In your browser's extension settings, turn on \"Allow access to file URLs\" for Tabora.";
const FIREFOX_FILE_HELP = "Firefox does not let extensions open files. Turn on Tabora's PDF reader in Settings and pick the file there.";
const PRIVATE_OPENING_HELP ="Private opening is unavailable. Allow Tabora in private windows from your browser's extension settings.";

async function openBoard(board) {
  const incognito = appState.settings.incognitoMode;
  const links = boardLinkEntries(appState, board).map((entry) => entry.link);
  // A self-filling board can list hundreds of links.
  if (board.smart && links.length > SMART_LIST_LIMIT && !await requestDeleteConfirmation({
    title: `Open ${countLabel(links.length, "link")}?`,
    prompt: `Every link on "${board.name}" opens in its own tab.`,
    tone: "neutral",
    submitLabel: "Open all"
  })) return;
  try {
    if (!incognito) await recordLinksOpened(links.map((link) => link.id));
    await openLinks(links, incognito);
  } catch (error) {
    console.error("Could not open board links", error);
    showToast(incognito ? PRIVATE_OPENING_HELP : "Could not open these links", "warning");
  }
}

function recordLinkOpenedInBackground(boardId, linkId) {
  // The worker survives this tab navigating away; fall back to a direct write if it is unreachable.
  Promise.resolve()
    .then(() => extensionApi.runtime.sendMessage({ type: "tabora:record-link-opened", boardId, linkId }))
    .catch(() => recordLinkOpened(boardId, linkId))
    .catch((error) => console.error("Could not record an opened link", error));
}

// Ctrl/Cmd+click and middle-click open a new tab and Shift+click a new window, like any other link.
async function openSingleLink(link, event = null) {
  const incognito = appState.settings.incognitoMode;
  try {
    const board = appState.boards.find((item) => item.links.some((candidate) => candidate.id === link.id));
    if (board && !incognito) recordLinkOpenedInBackground(board.id, link.id);
    const url = linkOpenUrl(link, appState.settings.openPdfsInReader !== false && !incognito) || link.url;
    if (incognito) {
      await extensionApi.windows.create({ url, incognito: true, focused: true });
    } else if (event?.ctrlKey || event?.metaKey || event?.button === 1) {
      await extensionApi.tabs.create({ url, active: event.shiftKey });
    } else if (event?.shiftKey) {
      await extensionApi.windows.create({ url, focused: true });
    } else if (appState.settings.openLinksInNewTab) {
      await extensionApi.tabs.create({ url, active: true });
    } else {
      await extensionApi.tabs.update({ url });
    }
  } catch (error) {
    console.error("Could not open link", error);
    if (isLocalPdfUrl(link.url)) showToast(canOpenLocalFiles() ? LOCAL_FILE_HELP : FIREFOX_FILE_HELP, "warning");
    else showToast(incognito ? PRIVATE_OPENING_HELP : "Could not open this link", "warning");
  }
}

// A middle-click fires "auxclick", not "click", and would follow the plain address without the reader or Recently opened.
document.addEventListener("auxclick", async (event) => {
  if (event.button !== 1) return;
  const anchor = event.target.closest("[data-open-link], [data-recent-link], [data-search-open-link]");
  if (!anchor) return;
  event.preventDefault();
  const { boardId, openLink, recentLink, searchOpenLink } = anchor.dataset;
  const board = appState.boards.find((item) => item.id === boardId);
  const link = board?.links.find((item) => item.id === (openLink || recentLink || searchOpenLink));
  if (link) await openSingleLink(link, event);
});

async function writeClipboardText(text) {
  const value = String(text || "");
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return;
    }
  } catch (error) {
    console.warn("Clipboard API unavailable, trying document copy", error);
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  textarea.style.pointerEvents = "none";
  document.body.append(textarea);
  let copied = false;
  try {
    textarea.focus();
    textarea.select();
    copied = document.execCommand("copy");
  } finally {
    textarea.remove();
  }
  if (!copied) throw new Error("Clipboard copy failed");
}

async function copyShareText(text, successMessage) {
  try {
    await writeClipboardText(text);
    showToast(successMessage);
    return true;
  } catch (error) {
    console.error("Could not copy shared content", error);
    showToast("Could not copy. Check Tabora clipboard permission.", "warning");
    return false;
  }
}

function boardShareText(board) {
  const links = boardLinkEntries(appState, board).map(({ link }) => `${link.title} | ${link.url}`).join("\n");
  return `${board.name}\n${links}`.trim();
}

async function copyBoardLinks(board) {
  await copyShareText(boardShareText(board), "Board links copied");
}

async function copyPageLinks(page) {
  const boards = appState.boards
    .filter((board) => board.pageId === page.id && !board.smart)
    .sort((a, b) => a.column - b.column || a.columnOrder - b.columnOrder);
  const text = boards.map(boardShareText).join("\n\n");
  await copyShareText(text || page.name, "Page links copied");
}

async function copySingleLink(link) {
  await copyShareText(`${link.title} | ${link.url}`, "Link copied");
}

const LINK_MENU_TAG_ICON = '<svg class="menu-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h8l8 8-8 8-8-8z"></path><path d="M8 8h.01"></path></svg>';

// board is the one that holds the link, also when the link is shown on a self-filling board.
function linkMenuItems(board, link) {
  const items = [
    // Ctrl+Shift+click: a new tab that you go to.
    { icon: BOARD_MENU_ICONS.open, label: appState.settings.incognitoMode ? "Open privately" : "Open in new tab", action: () => openSingleLink(link, { ctrlKey: true, shiftKey: true }) },
    { icon: PAGE_MENU_ICONS.rename, label: "Edit", action: () => openLinkDialog(board.id, link) },
    { icon: LINK_MENU_TAG_ICON, label: link.tags?.length ? "Edit tags" : "Add tags", action: () => { openLinkDialog(board.id, link); tagField.focus(); } },
    { icon: PAGE_MENU_ICONS.share, label: "Copy link", action: () => copySingleLink(link) }
  ];
  if (appState.boards.some((item) => !item.smart && item.id !== board.id)) {
    items.push({ icon: BOARD_MENU_ICONS.move, label: "Move to another board…", action: () => openPaletteToMoveLink(board, link) });
  }
  items.push({ separator: true }, { icon: PAGE_MENU_ICONS.delete, label: "Delete", danger: true, action: () => confirmDeleteLink(board, link) });
  return items;
}

async function confirmDeleteLink(board, link) {
  const confirmed = await requestDeleteConfirmation({
    title: "Move bookmark to Trash?",
    prompt: `"${link.title}" goes to Trash. You can restore it for 30 days.`
  });
  if (!confirmed) return;
  await deleteLink(board.id, link.id);
  await refresh("Bookmark moved to Trash");
}

function pageMenuItems(page) {
  return [
    { icon: PAGE_MENU_ICONS.rename, label: "Rename", action: () => openPageDialog(page) },
    { icon: PAGE_MENU_ICONS.share, label: "Copy page links", action: () => copyPageLinks(page) },
    { icon: PAGE_MENU_ICONS.share, label: "Export page", action: () => exportPagePackage(page) },
    { separator: true },
    { icon: PAGE_MENU_ICONS.delete, label: "Delete", danger: true, action: async () => {
      if (page.protected) { showToast("The Home page cannot be deleted"); return; }
      const boardCount = appState.boards.filter((board) => board.pageId === page.id).length;
      const confirmed = await requestDeleteConfirmation({
        title: `Delete the "${page.name}" page?`,
        prompt: boardCount
          ? `Its ${boardCount === 1 ? "board goes" : `${boardCount} boards go`} to Trash. You can restore ${boardCount === 1 ? "it" : "them"} for 30 days.`
          : "The page is empty, so nothing goes to Trash.",
        submitLabel: "Delete page"
      });
      if (!confirmed) return;
      await deletePage(page.id);
      if (page.id === currentPageId) setCurrentPage("home");
      await refresh("Page deleted");
    } }
  ];
}

function queueRefresh({ message = "", state = null, appearance = false } = {}) {
  if (state) pendingRefreshState = state;
  if (message) pendingRefreshMessage = message;
  pendingRefreshAppearance ||= appearance;

  const promise = new Promise((resolve, reject) => pendingRefreshWaiters.push({ resolve, reject }));
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    refreshTimer = null;
    const nextState = pendingRefreshState;
    const shouldApplyAppearance = pendingRefreshAppearance;
    const nextMessage = pendingRefreshMessage;
    const waiters = pendingRefreshWaiters;
    pendingRefreshState = null;
    pendingRefreshAppearance = false;
    pendingRefreshMessage = "";
    pendingRefreshWaiters = [];

    refreshChain = refreshChain.catch(() => {}).then(async () => {
      appState = nextState || await getTaboraState();
      if (shouldApplyAppearance) await applyAppearance();
      render();
      if (nextMessage) showToast(nextMessage);
    });
    refreshChain.then(
      () => waiters.forEach(({ resolve }) => resolve()),
      (error) => waiters.forEach(({ reject }) => reject(error))
    );
  }, 24);
  return promise;
}

function refresh(message = "", options = {}) {
  return queueRefresh({ message, appearance: Boolean(options.appearance) });
}

nodes.pageTabs.addEventListener("click", async (event) => {
  const optionsButton = event.target.closest("[data-page-options]");
  if (optionsButton) {
    const page = appState.pages.find((item) => item.id === optionsButton.dataset.pageOptions);
    if (page) showContextMenu(optionsButton, pageMenuItems(page));
    return;
  }
  const button = event.target.closest("[data-page-id]");
  if (!button) return;
  setCurrentPage(button.dataset.pageId);
  render();
  await setSetting("activePageId", button.dataset.pageId);
});

nodes.pageTabs.addEventListener("contextmenu", (event) => {
  const button = event.target.closest("[data-page-id]");
  const page = appState.pages.find((item) => item.id === button?.dataset.pageId);
  if (!button || !page) return;
  event.preventDefault();
  showContextMenu(button, pageMenuItems(page));
});

document.querySelector("#addPageButton").addEventListener("click", () => {
  openPageDialog();
});

nodes.pageForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!nodes.pageName.value.trim()) return;
  const editingPageId = nodes.editingPageId.value;
  if (editingPageId) await renamePage(editingPageId, nodes.pageName.value);
  else setCurrentPage((await addPage(nodes.pageName.value)).result.id);
  nodes.pageName.value = "";
  nodes.editingPageId.value = "";
  nodes.pageDialog.close();
  await refresh(editingPageId ? "Page renamed" : "Page created");
});

function openInlineBoardEditor(tile) {
  document.querySelector(".inline-board-form")?.remove();
  const form = document.createElement("form");
  form.className = "inline-board-form";
  form.dataset.pageId = activePage().id;
  form.style.left = tile.style.left;
  form.style.top = tile.style.top;
  form.style.width = tile.style.width;
  if (!tile.style.left) form.classList.add("is-static");
  form.innerHTML = '<input class="inline-board-input" name="boardName" placeholder="Enter board name..." maxlength="60" autocomplete="off" required><button class="accent-button" type="submit">Add</button><button class="danger-icon-button" type="button" data-cancel-inline-board aria-label="Cancel">&times;</button><button class="inline-board-smart" type="button" data-inline-smart>Or make a board that fills itself…</button>';
  nodes.boardGrid.append(form);
  hideBoardInsertionPreview();
  const input = form.querySelector("input");
  input.focus();

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!input.value.trim()) return;
    form.remove();
    await addBoard(activePage().id, input.value, [], boardInsertionPlacement);
    boardInsertionPlacement = { ...boardInsertionPlacement, order: boardInsertionPlacement.order + 1 };
    await refresh("Board created");
  });
  form.querySelector("[data-cancel-inline-board]").addEventListener("click", () => form.remove());
  form.querySelector("[data-inline-smart]").addEventListener("click", () => { form.remove(); openBoardDialog(null, { smart: true }); });
  form.addEventListener("keydown", (event) => { if (event.key === "Escape") form.remove(); });
}

nodes.boardGrid.addEventListener("click", async (event) => {
  const tagChip = event.target.closest("[data-tag]");
  if (tagChip && !organizeMode) {
    event.preventDefault();
    // The page closes the search panel on any outside click, which would close the one opened here.
    event.stopPropagation();
    hideContextMenu();
    searchForTag(tagChip.dataset.tag);
    return;
  }
  const smartMore = event.target.closest("[data-smart-more]");
  if (smartMore) { toggleSmartList(smartMore.dataset.smartMore); return; }
  const addBoardButton = event.target.closest("[data-add-board]");
  const addLinkButton = event.target.closest("[data-add-link]");
  const menuButton = event.target.closest("[data-board-menu]");
  const openButton = event.target.closest("[data-open-board]");
  const linkAnchor = event.target.closest("[data-open-link]");
  const shareLinkButton = event.target.closest("[data-share-link]");
  const editLinkButton = event.target.closest("[data-edit-link]");
  const deleteLinkButton = event.target.closest("[data-delete-link]");

  if (organizeMode && linkAnchor) {
    event.preventDefault();
    const key = `${linkAnchor.dataset.boardId}:${linkAnchor.dataset.openLink}`;
    if (selectedOrganizeLinks.has(key)) selectedOrganizeLinks.delete(key);
    else selectedOrganizeLinks.add(key);
    // The same bookmark can also be listed on a self-filling board.
    for (const row of nodes.boardGrid.querySelectorAll(`.bookmark-row[data-link-id="${CSS.escape(linkAnchor.dataset.openLink)}"]`)) row.classList.toggle("selected", selectedOrganizeLinks.has(key));
    renderOrganizeToolbar();
    return;
  }

  if (addBoardButton) openInlineBoardEditor(addBoardButton);
  if (addLinkButton) openInlineLinkEditor(addLinkButton.dataset.addLink);
  if (menuButton) {
    const board = appState.boards.find((item) => item.id === menuButton.dataset.boardMenu);
    if (board) showContextMenu(menuButton, boardMenuItems(board));
  }
  if (openButton) {
    const board = appState.boards.find((item) => item.id === openButton.dataset.openBoard);
    if (board) await openBoard(board);
  }
  if (linkAnchor) {
    event.preventDefault();
    const board = appState.boards.find((item) => item.id === linkAnchor.dataset.boardId);
    const link = board?.links.find((item) => item.id === linkAnchor.dataset.openLink);
    if (link) await openSingleLink(link, event);
  }
  const linkMenuButton = event.target.closest("[data-link-menu]");
  if (linkMenuButton) {
    const board = appState.boards.find((item) => item.id === linkMenuButton.dataset.boardId);
    const link = board?.links.find((item) => item.id === linkMenuButton.dataset.linkMenu);
    if (link) showContextMenu(linkMenuButton, linkMenuItems(board, link));
  }
  if (shareLinkButton) {
    const board = appState.boards.find((item) => item.id === shareLinkButton.dataset.boardId);
    const link = board?.links.find((item) => item.id === shareLinkButton.dataset.shareLink);
    if (link) await copySingleLink(link);
  }
  if (editLinkButton) {
    const board = appState.boards.find((item) => item.id === editLinkButton.dataset.boardId);
    const link = board?.links.find((item) => item.id === editLinkButton.dataset.editLink);
    if (link) openLinkDialog(board.id, link);
  }
  if (deleteLinkButton) {
    const board = appState.boards.find((item) => item.id === deleteLinkButton.dataset.boardId);
    const link = board?.links.find((item) => item.id === deleteLinkButton.dataset.deleteLink);
    if (board && link) await confirmDeleteLink(board, link);
  }
});

nodes.boardForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!nodes.boardName.value.trim()) return;
  const editing = Boolean(nodes.editingBoardId.value);
  const smart = readSmartFields();
  if (smart === false) return;
  if (editing) await customizeBoard(nodes.editingBoardId.value, {
    name: nodes.boardName.value,
    icon: nodes.boardIcon.value,
    color: nodes.boardColor.value,
    size: nodes.boardSize.value,
    pinned: nodes.boardPinned.checked,
    smart
  });
  else {
    await addBoard(activePage().id, nodes.boardName.value, [], boardInsertionPlacement, {
      icon: nodes.boardIcon.value,
      color: nodes.boardColor.value,
      size: nodes.boardSize.value,
      pinned: nodes.boardPinned.checked,
      smart
    });
    boardInsertionPlacement = { ...boardInsertionPlacement, order: boardInsertionPlacement.order + 1 };
  }
  nodes.boardDialog.close();
  await refresh(editing ? "Board updated" : "Board created");
});

nodes.linkForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  let values = { title: nodes.linkTitle.value, url: nodes.linkUrl.value, note: nodes.linkNote.value, pdfPage: nodes.linkPdfPage.value, tags: tagField.read() };
  const normalizedUrl = normalizeUrl(values.url);
  if (!normalizedUrl) { showToast(invalidLinkMessage(values.url)); return; }
  values.url = normalizedUrl;
  values.favIconUrl = dialogLinkMetadata?.url === normalizedUrl ? dialogLinkMetadata.favIconUrl : "";
  if (!nodes.editingLinkId.value && !dialogLinkMetadata && !isLocalPdfUrl(normalizedUrl)) {
    nodes.fetchLinkDetails.disabled = true;
    setLinkFetchStatus("Requesting access and fetching details...");
    const enriched = await enrichLinksWithMetadata([values]);
    values = enriched.links[0] || values;
    dialogLinkMetadata = { favIconUrl: values.favIconUrl || "", url: normalizedUrl };
    setLinkFetchStatus(enriched.accessGranted
      ? enriched.fetchedCount ? "Details added. Saving link..." : "This site did not provide details. Saving link..."
      : "Site access was not granted. Saving link without fetched details.", enriched.accessGranted ? "" : "warning");
    nodes.fetchLinkDetails.disabled = false;
  }
  const saved = nodes.editingLinkId.value
    ? await updateLink(nodes.linkBoardId.value, nodes.editingLinkId.value, values)
    : await addLink(nodes.linkBoardId.value, values);
  if (saved.result?.duplicate) {
    showToast(`Already saved in ${saved.result.page?.name || "Home"} / ${saved.result.board.name}`, "warning");
    return;
  }
  nodes.linkDialog.close();
  await refresh(nodes.editingLinkId.value ? "Link updated" : "Link added");
});

nodes.linkUrl.addEventListener("input", () => {
  const normalizedUrl = normalizeUrl(nodes.linkUrl.value);
  if (dialogLinkMetadata && dialogLinkMetadata.url !== normalizedUrl) dialogLinkMetadata = null;
  syncLinkPdfField();
});

nodes.fetchLinkDetails.addEventListener("click", async () => {
  const url = normalizeUrl(nodes.linkUrl.value);
  if (!url) { setLinkFetchStatus(`${invalidLinkMessage(nodes.linkUrl.value)} first.`, "warning"); nodes.linkUrl.focus(); return; }
  if (isLocalPdfUrl(url)) { setLinkFetchStatus("Files on your computer have no details to fetch. The title comes from the file name."); return; }

  nodes.fetchLinkDetails.disabled = true;
  setLinkFetchStatus("Allow site access in your browser to fetch link details.");
  const granted = await requestLinkMetadataAccess();
  if (!granted) {
    setLinkFetchStatus("Site access was not granted. You can still add the link manually.", "warning");
    nodes.fetchLinkDetails.disabled = false;
    return;
  }

  const metadata = await fetchLinkMetadata(url);
  dialogLinkMetadata = { favIconUrl: metadata.favIconUrl, url };
  if (metadata.fetched) {
    if (metadata.title) nodes.linkTitle.value = metadata.title;
    if (metadata.note) nodes.linkNote.value = metadata.note;
  }
  setLinkFetchStatus(metadata.fetched ? "Details added. Review them before saving." : "This site did not provide details. You can add them manually.", metadata.fetched ? "" : "warning");
  nodes.fetchLinkDetails.disabled = false;
});

document.querySelectorAll("[data-close-dialog]").forEach((button) => {
  button.addEventListener("click", () => closeDialog(button.dataset.closeDialog));
});

function isOutsideDialog(dialog, event) {
  const rect = dialog.getBoundingClientRect();
  return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
}

document.querySelectorAll("dialog").forEach((dialog) => {
  // A text selection dragged out of an input ends with a click on the backdrop; only close when the press started there too.
  let pressStartedOutside = false;
  dialog.addEventListener("pointerdown", (event) => { pressStartedOutside = event.target === dialog && isOutsideDialog(dialog, event); });
  dialog.addEventListener("click", (event) => {
    const closeIt = pressStartedOutside && event.target === dialog && isOutsideDialog(dialog, event);
    pressStartedOutside = false;
    if (closeIt) dialog.close();
  });
});

const searchTool = document.querySelector("#searchTool");
const headerSearch = document.querySelector("#headerSearch");
const clearSearchButton = document.querySelector("#clearSearch");
const MAX_SEARCH_RESULTS = 60;

// Searches every page. The current page comes first so Enter still opens what you see on screen.
function matchingSearchLinks(query) {
  const normalizedQuery = String(query || "").trim().toLowerCase();
  if (!normalizedQuery) return [];
  const current = activePage();
  const pages = [current, ...ordered(appState.pages).filter((page) => page.id !== current.id)];
  // "#design" lists links with that tag; when no tag matches, it is ordinary text, such as part of an address.
  const tagMatches = matchingTagLinks(normalizedQuery, pages);
  if (tagMatches.length) return tagMatches;
  const matches = [];
  for (const page of pages) {
    const pageMatchesQuery = String(page.name || "").toLowerCase().includes(normalizedQuery);
    for (const board of boardsOnPage(page.id)) {
      const boardMatchesQuery = pageMatchesQuery || board.name.toLowerCase().includes(normalizedQuery);
      for (const link of ordered(board.links)) {
        const linkMatchesQuery = [link.title, link.url, link.note, ...(link.tags || [])]
          .some((value) => String(value || "").toLowerCase().includes(normalizedQuery));
        if (boardMatchesQuery || linkMatchesQuery) matches.push({ page, board, link, otherPage: page.id !== current.id });
      }
    }
  }
  return matches;
}

function searchSummary(matches) {
  const shown = Math.min(matches.length, MAX_SEARCH_RESULTS);
  const count = matches.length > MAX_SEARCH_RESULTS
    ? `Showing ${shown} of ${matches.length} matching links`
    : matches[0]?.tagQuery ? `${countLabel(matches.length, "link")} tagged #${matches[0].tagQuery}`
    : `${matches.length} matching ${matches.length === 1 ? "link" : "links"}`;
  const elsewhere = matches.filter((match) => match.otherPage).length;
  if (!elsewhere) return count;
  return elsewhere === matches.length ? `${count}, all on other pages` : `${count} · ${elsewhere} on other pages`;
}

function renderSearchResults() {
  const query = nodes.globalSearch.value.trim();
  nodes.searchResultsList.replaceChildren();
  nodes.searchResults.hidden = !query;
  if (!query) {
    nodes.searchResultsSummary.textContent = "Start typing to search";
    return;
  }

  const matches = matchingSearchLinks(query);
  const visibleMatches = matches.slice(0, MAX_SEARCH_RESULTS);
  nodes.searchResultsSummary.textContent = searchSummary(matches);

  if (!matches.length) {
    const empty = document.createElement("li");
    empty.className = "search-results-empty";
    const title = document.createElement("strong");
    title.textContent = "No matching links on any page";
    const hint = document.createElement("span");
    hint.textContent = "Try a different title, board, #tag, domain, or URL.";
    empty.append(title, hint);
    nodes.searchResultsList.append(empty, createWebSearchItem(query));
    return;
  }

  for (const { page, board, link, otherPage } of visibleMatches) {
    const item = document.createElement("li");
    item.className = "search-result-item";
    const anchor = document.createElement("a");
    anchor.className = "search-result-link";
    anchor.href = link.url;
    anchor.dataset.searchOpenLink = link.id;
    anchor.dataset.boardId = board.id;
    anchor.append(faviconNode(link));

    const copy = document.createElement("span");
    copy.className = "search-result-copy";
    const title = document.createElement("strong");
    title.textContent = link.title || getDomain(link.url) || link.url;
    const detail = document.createElement("small");
    detail.textContent = linkSubtitle(link) || link.url;
    if (link.tags?.length) addTagChips(detail, link.tags, { limit: 4 });
    copy.append(title, detail);

    const boardName = document.createElement("span");
    boardName.className = "search-result-board";
    boardName.textContent = otherPage ? `${page.name} / ${board.name}` : board.name;
    if (otherPage) boardName.classList.add("is-other-page");
    boardName.title = `${page.name} / ${board.name}`;
    anchor.append(copy, boardName);
    item.append(anchor);
    nodes.searchResultsList.append(item);
  }
  nodes.searchResultsList.append(createWebSearchItem(query));
}

function createWebSearchItem(query) {
  const item = document.createElement("li");
  item.className = "search-result-item search-web-item";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "search-result-link search-web-link";
  button.dataset.webSearch = "true";
  button.innerHTML = '<svg class="search-web-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"></path></svg><span class="search-result-copy"><strong></strong></span><span class="search-result-board"><kbd>Shift</kbd> + <kbd>Enter</kbd></span>';
  button.querySelector("strong").textContent = `Search the web for “${query}”`;
  item.append(button);
  return item;
}

// Hands the query to the browser's default search engine; Firefox before 111 only has search.search().
async function searchTheWeb(query) {
  const text = String(query || "").trim();
  if (!text) return;
  closeSearch();
  try {
    if (extensionApi.search?.query) {
      // Name this tab explicitly; "CURRENT_TAB" means the browser's focused tab, which may be a different one.
      const thisTab = appState.settings.openLinksInNewTab ? null : await extensionApi.tabs.getCurrent();
      await extensionApi.search.query(thisTab ? { text, tabId: thisTab.id } : { text, disposition: "NEW_TAB" });
    } else if (extensionApi.search?.search) {
      const tab = appState.settings.openLinksInNewTab ? await extensionApi.tabs.create({ active: true }) : await extensionApi.tabs.getCurrent();
      await extensionApi.search.search({ query: text, tabId: tab?.id });
    } else {
      throw new Error("Search API unavailable");
    }
  } catch (error) {
    console.error("Could not search the web", error);
    showToast("Could not open a web search", "warning");
  }
}

function syncSearchState() {
  const isOpen = !nodes.searchPanel.hidden;
  document.body.classList.toggle("search-active", isOpen);
  searchTool.classList.toggle("active", isOpen);
  searchTool.setAttribute("aria-expanded", String(isOpen));
  headerSearch.setAttribute("aria-expanded", String(isOpen));
  clearSearchButton.hidden = !nodes.globalSearch.value;
}

function openSearch() {
  markHintSeen("search");
  closeAppearancePanel();
  hideContextMenu();
  nodes.searchPanel.hidden = false;
  syncSearchState();
  renderSearchResults();
  nodes.globalSearch.focus({ preventScroll: true });
  requestAnimationFrame(() => nodes.globalSearch.focus({ preventScroll: true }));
}

function closeSearch() {
  if (nodes.searchPanel.hidden) return;
  if (searchRenderTimer) clearTimeout(searchRenderTimer);
  searchRenderTimer = null;
  nodes.searchPanel.hidden = true;
  nodes.globalSearch.value = "";
  nodes.searchResults.hidden = true;
  nodes.searchResultsList.replaceChildren();
  nodes.searchResultsSummary.textContent = "Start typing to search";
  syncSearchState();
}

searchTool.addEventListener("click", () => {
  if (nodes.searchPanel.hidden) openSearch();
  else closeSearch();
});
headerSearch.addEventListener("click", openSearch);
nodes.globalSearch.addEventListener("input", () => {
  syncSearchState();
  if (searchRenderTimer) clearTimeout(searchRenderTimer);
  searchRenderTimer = setTimeout(() => {
    searchRenderTimer = null;
    renderSearchResults();
  }, 140);
});
clearSearchButton.addEventListener("click", () => {
  if (searchRenderTimer) clearTimeout(searchRenderTimer);
  searchRenderTimer = null;
  nodes.globalSearch.value = "";
  syncSearchState();
  renderSearchResults();
  nodes.globalSearch.focus();
});

nodes.globalSearch.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.isComposing) {
    event.preventDefault();
    if (event.shiftKey) { void searchTheWeb(nodes.globalSearch.value); return; }
    if (searchRenderTimer) { clearTimeout(searchRenderTimer); searchRenderTimer = null; renderSearchResults(); }
    nodes.searchResultsList.querySelector(".search-result-link")?.click();
    return;
  }
  if (event.key !== "ArrowDown") return;
  const firstResult = nodes.searchResultsList.querySelector(".search-result-link");
  if (!firstResult) return;
  event.preventDefault();
  firstResult.focus();
});

nodes.searchResultsList.addEventListener("keydown", (event) => {
  const results = [...nodes.searchResultsList.querySelectorAll(".search-result-link")];
  const currentIndex = results.indexOf(document.activeElement);
  if (currentIndex < 0) return;
  if (event.key === "ArrowUp" && currentIndex === 0) {
    event.preventDefault();
    nodes.globalSearch.focus();
    return;
  }
  let nextIndex = currentIndex;
  if (event.key === "ArrowDown") nextIndex = Math.min(currentIndex + 1, results.length - 1);
  else if (event.key === "ArrowUp") nextIndex = Math.max(currentIndex - 1, 0);
  else if (event.key === "Home") nextIndex = 0;
  else if (event.key === "End") nextIndex = results.length - 1;
  else return;
  event.preventDefault();
  results[nextIndex].focus();
  results[nextIndex].scrollIntoView({ block: "nearest" });
});

nodes.searchResultsList.addEventListener("click", async (event) => {
  if (event.target.closest("[data-web-search]")) { await searchTheWeb(nodes.globalSearch.value); return; }
  const anchor = event.target.closest("[data-search-open-link]");
  if (!anchor) return;
  event.preventDefault();
  const board = appState.boards.find((item) => item.id === anchor.dataset.boardId);
  const link = board?.links.find((item) => item.id === anchor.dataset.searchOpenLink);
  if (!link) return;
  closeSearch();
  await openSingleLink(link, event);
});

document.querySelector("#incognitoTool").addEventListener("click", async () => {
  await setSetting("incognitoMode", !appState.settings.incognitoMode);
  await refresh(appState.settings.incognitoMode ? "Private opening disabled" : "Private opening enabled");
});

function endOrganizeSession() {
  organizeMode = false;
  organizeSnapshot = null;
  organizeDropTarget = null;
  organizeDeletedLinkIds.clear();
  selectedOrganizeLinks.clear();
}

async function finishOrganizeMode() {
  endOrganizeSession();
  await refresh("Organization saved");
}

async function cancelOrganizeMode() {
  const snapshot = organizeSnapshot;
  const deletedLinkIds = new Set(organizeDeletedLinkIds);
  endOrganizeSession();
  if (snapshot) await updateTaboraState((state) => revertOrganizeChanges(state, snapshot, deletedLinkIds));
  await refresh("Organization cancelled");
}

document.querySelector("#organizeTool").addEventListener("click", async () => {
  if (organizeMode) {
    await finishOrganizeMode();
    return;
  }
  organizeSnapshot = structuredClone(appState);
  organizeDeletedLinkIds.clear();
  selectedOrganizeLinks.clear();
  organizeMode = true;
  render();
});

document.querySelector("#organizeDone").addEventListener("click", finishOrganizeMode);
document.querySelector("#organizeCancel").addEventListener("click", cancelOrganizeMode);
document.querySelector("#organizeDelete").addEventListener("click", async () => {
  if (!selectedOrganizeLinks.size) return;
  const selectedCount = selectedOrganizeLinks.size;
  const confirmed = await requestDeleteConfirmation({
    title: `Move ${countLabel(selectedCount, "bookmark")} to Trash?`,
    prompt: `You can restore ${selectedCount === 1 ? "it" : "them"} from Trash for 30 days.`
  });
  if (!confirmed) return;
  await updateTaboraState((state) => {
    for (const board of state.boards) {
      const page = state.pages.find((item) => item.id === board.pageId);
      for (const link of board.links) {
        if (!selectedOrganizeLinks.has(`${board.id}:${link.id}`)) continue;
        organizeDeletedLinkIds.add(link.id);
        state.trash.unshift(createTrashEntry({
          type: "link",
          value: structuredClone(link),
          boardId: board.id,
          boardName: board.name,
          pageId: board.pageId,
          pageName: page?.name || "Home"
        }));
      }
      board.links = board.links.filter((link) => !selectedOrganizeLinks.has(`${board.id}:${link.id}`));
      board.links.forEach((link, index) => { link.order = index; });
    }
  }, { undoLabel: "Bookmark deletion" });
  const deletedCount = selectedOrganizeLinks.size;
  selectedOrganizeLinks.clear();
  await refresh(`${deletedCount} ${deletedCount === 1 ? "bookmark" : "bookmarks"} deleted`);
});

document.querySelector("#privacyTool").addEventListener("click", async () => {
  await setSetting("privacyMode", !appState.settings.privacyMode);
  await refresh(appState.settings.privacyMode ? "Privacy blur disabled" : "Boards are now blurred");
});

let appearanceCloseTimer;

async function openAppearancePanel() {
  clearTimeout(appearanceCloseTimer);
  await renderAppearancePanel();
  nodes.appearancePanel.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => nodes.appearancePanel.classList.add("is-open")));
}

function closeAppearancePanel() {
  clearTimeout(appearanceCloseTimer);
  nodes.appearancePanel.classList.remove("is-open");
  appearanceCloseTimer = setTimeout(() => {
    if (!nodes.appearancePanel.classList.contains("is-open")) nodes.appearancePanel.hidden = true;
  }, 280);
}

function toggleAppearancePanel() {
  if (nodes.appearancePanel.hidden || !nodes.appearancePanel.classList.contains("is-open")) openAppearancePanel();
  else closeAppearancePanel();
}

document.querySelector("#wallpaperTool").addEventListener("click", toggleAppearancePanel);
const RESTORE_REASONS = { manual: "Saved by you", import: "Before import", backup: "Before a backup restore", organize: "Before Smart organize", restore: "Before a restore" };
const VISIBLE_RESTORE_POINTS = 3;
let showAllRestorePoints = false;

// An extra safety net, so a failure here never stops the change itself.
async function saveRestorePointBefore(reason) {
  try {
    await createRestorePoint(reason);
  } catch (error) {
    console.error("Tabora could not save a restore point", error);
  }
}

function restorePointTime(timestamp) {
  const date = new Date(timestamp);
  const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const daysAgo = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(timestamp).setHours(0, 0, 0, 0)) / 86_400_000);
  if (daysAgo === 0) return `Today, ${time}`;
  if (daysAgo === 1) return `Yesterday, ${time}`;
  return `${date.toLocaleDateString(undefined, { day: "numeric", month: "short" })}, ${time}`;
}

function restorePointCounts(point) {
  return [countLabel(point.pages, "page"), countLabel(point.boards, "board"), countLabel(point.links, "link")].join(" · ");
}

async function renderRestorePoints() {
  const points = await listRestorePoints();
  const shown = showAllRestorePoints ? points : points.slice(0, VISIBLE_RESTORE_POINTS);
  document.querySelector("#restorePointList").replaceChildren(...shown.map((point) => {
    const row = document.createElement("div");
    row.className = "setting-select-row";
    const copy = document.createElement("span");
    const title = document.createElement("strong");
    const reason = RESTORE_REASONS[point.reason];
    title.textContent = `${reason ? `${reason} · ` : ""}${restorePointTime(point.createdAt)}`;
    const counts = document.createElement("small");
    counts.textContent = restorePointCounts(point);
    copy.append(title, counts);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary-button";
    button.textContent = "Restore";
    button.setAttribute("aria-label", `Restore ${title.textContent}`);
    button.addEventListener("click", () => confirmRestorePoint(point));
    row.append(copy, button);
    return row;
  }));
  const more = document.querySelector("#showAllRestorePoints");
  more.hidden = points.length <= VISIBLE_RESTORE_POINTS;
  more.textContent = showAllRestorePoints ? "Show fewer" : `Show all ${points.length}`;
}

async function confirmRestorePoint(point) {
  const confirmed = await requestDeleteConfirmation({
    title: `Go back to ${restorePointTime(point.createdAt)}?`,
    prompt: `It has ${restorePointCounts(point).replaceAll(" · ", ", ")}.`,
    warning: "Your current pages, boards and trash will be replaced. Preferences and locked pages stay as they are.",
    caution: "How things are now is saved as a restore point first.",
    tone: "neutral",
    submitLabel: "Restore"
  });
  if (!confirmed) return;
  try {
    const restored = await restoreFromPoint(point.id);
    if (!restored) { showToast("That restore point is no longer available", "warning"); await renderRestorePoints(); return; }
    if (organizeMode) endOrganizeSession();
    if (!restored.state.pages.some((page) => page.id === currentPageId)) setCurrentPage(restored.state.settings.activePageId);
    nodes.settingsDialog.close();
    await refresh(`Restored ${countLabel(restored.boards, "board")} and ${countLabel(restored.links, "link")}`);
  } catch (error) {
    console.error("Tabora could not restore", error);
    showToast("Could not restore. Nothing was changed.", "warning");
  }
}

async function createManualRestorePoint() {
  try {
    const point = await createRestorePoint("manual");
    showToast(point ? "Restore point saved" : "Nothing has changed since the last restore point");
    await renderRestorePoints();
  } catch (error) {
    console.error("Tabora could not save a restore point", error);
    showToast("Could not save a restore point", "warning");
  }
}

document.querySelector("#createRestorePoint").addEventListener("click", createManualRestorePoint);
document.querySelector("#showAllRestorePoints").addEventListener("click", () => {
  showAllRestorePoints = !showAllRestorePoints;
  void renderRestorePoints();
});

function openSettings(view = "") {
  closeAppearancePanel();
  renderSettings();
  showAllRestorePoints = false;
  void renderRestorePoints();
  if (view) document.querySelector(`[data-settings-view="${view}"]`)?.click();
  nodes.settingsDialog.showModal();
}

document.querySelector("#settingsTool").addEventListener("click", () => openSettings());
document.querySelector("#moreToolsTool").addEventListener("click", () => {
  document.querySelector(".tool-rail").classList.toggle("tools-expanded");
});
// Back to the four source cards with nothing pending.
function resetImportDialog({ keepText = false } = {}) {
  pendingImportGroups = [];
  pendingTaboraPackage = null;
  selectiveBookmarkImport = false;
  selectedImportUrls.clear();
  expandedImportGroups.clear();
  nodes.importPreview.hidden = true;
  document.querySelector(".import-options").hidden = false;
  if (!keepText) {
    nodes.importText.value = "";
    showTextImportPanel(false);
  }
  updateTextImportStatus();
  const commit = document.querySelector("#commitImport");
  commit.textContent = "Import";
  commit.disabled = false;
}

function showTextImportPanel(show) {
  nodes.textImportPanel.hidden = !show;
  document.querySelector('[data-import="text"]').setAttribute("aria-pressed", String(show));
  if (show) nodes.importText.focus();
}

function updateTextImportStatus() {
  const lines = nodes.importText.value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const found = parseTextLinks(nodes.importText.value).length;
  const skipped = lines.length - found;
  const status = document.querySelector("#importTextStatus");
  status.textContent = !lines.length ? "No links yet."
    : `${countLabel(found, "link")} found${skipped ? ` · ${countLabel(skipped, "line")} skipped (not a web address)` : ""}`;
  status.classList.toggle("is-warning", Boolean(lines.length) && !found);
  const button = document.querySelector("#confirmTextImport");
  button.disabled = !found;
  button.textContent = found ? `Review ${countLabel(found, "link")}` : "Review links";
}

document.querySelector("#importTool").addEventListener("click", () => {
  resetImportDialog();
  nodes.importDialog.showModal();
});
document.querySelector("#trashTool").addEventListener("click", () => {
  renderTrash();
  nodes.trashDialog.showModal();
});

nodes.boardGrid.addEventListener("dragstart", (event) => {
  if (!organizeMode) return;
  const link = event.target.closest(".bookmark-row");
  const board = event.target.closest(".board-card");
  if (link) draggedItem = { type: "link", id: link.dataset.linkId, boardId: link.dataset.boardId };
  else if (board) draggedItem = { type: "board", id: board.dataset.boardId };
  event.dataTransfer.effectAllowed = "move";
  event.target.classList.add("dragging");
});

function clearOrganizeDropIndicator() {
  nodes.boardGrid.querySelector(".organize-drop-indicator")?.remove();
  organizeDropTarget = null;
}

function captureBoardRects() {
  return new Map([...nodes.boardGrid.querySelectorAll(".board-card")].map((card) => [card.dataset.boardId, card.getBoundingClientRect()]));
}

function animateBoardReflow(previousRects) {
  for (const card of nodes.boardGrid.querySelectorAll(".board-card")) {
    const previous = previousRects.get(card.dataset.boardId);
    if (!previous) continue;
    const current = card.getBoundingClientRect();
    const deltaX = previous.left - current.left;
    const deltaY = previous.top - current.top;
    if (Math.abs(deltaX) < 1 && Math.abs(deltaY) < 1) continue;
    card.animate(
      [
        { transform: `translate(${deltaX}px, ${deltaY}px)` },
        { transform: "translate(0, 0)" }
      ],
      { duration: 340, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    );
  }
}

function showOrganizeDropIndicator(event) {
  if (draggedItem?.type !== "board") { clearOrganizeDropIndicator(); return; }
  const columns = [...nodes.boardGrid.querySelectorAll("[data-board-column]")];
  const columnRects = new Map(columns.map((item) => [item, item.getBoundingClientRect()]));
  const column = event.target.closest("[data-board-column]") || columns.reduce((nearest, item) => {
    const rect = columnRects.get(item);
    const distance = Math.abs(event.clientX - (rect.left + rect.width / 2));
    return !nearest || distance < nearest.distance ? { item, distance } : nearest;
  }, null)?.item;
  if (!column) { clearOrganizeDropIndicator(); return; }

  const cards = [...column.querySelectorAll(".board-card:not(.dragging)")];
  const cardRects = cards.map((card) => ({ card, rect: card.getBoundingClientRect() }));
  const beforeEntry = cardRects.find(({ rect }) => event.clientY < rect.top + rect.height / 2) || null;
  const beforeCard = beforeEntry?.card || null;
  const gridRect = nodes.boardGrid.getBoundingClientRect();
  const columnRect = columnRects.get(column);
  const lastCardRect = cardRects.at(-1)?.rect;
  const top = beforeCard
    ? beforeEntry.rect.top - gridRect.top - 12
    : lastCardRect
      ? lastCardRect.bottom - gridRect.top + 12
      : columnRect.top - gridRect.top + 3;
  let indicator = nodes.boardGrid.querySelector(".organize-drop-indicator");
  if (!indicator) {
    indicator = document.createElement("div");
    indicator.className = "organize-drop-indicator";
    nodes.boardGrid.append(indicator);
  }
  indicator.style.left = `${columnRect.left - gridRect.left}px`;
  indicator.style.top = `${top}px`;
  indicator.style.width = `${columnRect.width}px`;
  organizeDropTarget = {
    column: Number(column.dataset.boardColumn),
    beforeBoardId: beforeCard?.dataset.boardId || null
  };
}

nodes.boardGrid.addEventListener("dragend", (event) => {
  event.target.classList.remove("dragging");
  draggedItem = null;
  pendingOrganizePointer = null;
  if (organizeDragFrame) cancelAnimationFrame(organizeDragFrame);
  organizeDragFrame = null;
  clearOrganizeDropIndicator();
});
nodes.boardGrid.addEventListener("dragover", (event) => {
  if (!draggedItem) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "move";
  pendingOrganizePointer = { clientX: event.clientX, clientY: event.clientY, target: event.target };
  if (organizeDragFrame) return;
  organizeDragFrame = requestAnimationFrame(() => {
    organizeDragFrame = null;
    if (pendingOrganizePointer) showOrganizeDropIndicator(pendingOrganizePointer);
  });
});
nodes.boardGrid.addEventListener("drop", async (event) => {
  event.preventDefault();
  pendingOrganizePointer = null;
  if (organizeDragFrame) cancelAnimationFrame(organizeDragFrame);
  organizeDragFrame = null;
  const droppedItem = draggedItem;
  const previousBoardRects = captureBoardRects();
  const targetBoard = event.target.closest(".board-card");
  const targetColumn = event.target.closest("[data-board-column]");
  if (!droppedItem) return;
  if (droppedItem.type === "board" && organizeDropTarget?.beforeBoardId) await reorderBoard(droppedItem.id, organizeDropTarget.beforeBoardId);
  else if (droppedItem.type === "board" && organizeDropTarget) await moveBoardToColumn(droppedItem.id, organizeDropTarget.column);
  else if (droppedItem.type === "board" && targetBoard) await reorderBoard(droppedItem.id, targetBoard.dataset.boardId);
  else if (droppedItem.type === "board" && targetColumn) await moveBoardToColumn(droppedItem.id, Number(targetColumn.dataset.boardColumn));
  if (droppedItem.type === "link") {
    if (!targetBoard) return;
    if (targetBoard.classList.contains("is-smart")) { showToast("This board fills itself. Drop the link on another board.", "warning"); return; }
    const targetLink = event.target.closest(".bookmark-row");
    await moveLink(droppedItem.id, droppedItem.boardId, targetBoard.dataset.boardId, targetLink?.dataset.linkId || null);
  }
  clearOrganizeDropIndicator();
  await refresh();
  animateBoardReflow(previousBoardRects);
});

let insertionFrame = null;
const insertionSurface = document.querySelector(".workspace-main");

function hideBoardInsertionPreview() {
  const tile = nodes.boardGrid.querySelector(".add-board-tile");
  if (!tile) return;
  tile.classList.remove("is-visible");
  tile.style.left = "";
  tile.style.top = "";
  tile.style.width = "";
}

insertionSurface.addEventListener("pointermove", (event) => {
  if (nodes.boardGrid.querySelector(".inline-board-form")) return;
  if (nodes.globalSearch.value || organizeMode || event.pointerType === "touch") {
    hideBoardInsertionPreview();
    return;
  }
  const pointerX = event.clientX;
  const pointerY = event.clientY;
  cancelAnimationFrame(insertionFrame);
  insertionFrame = requestAnimationFrame(() => {
    const tile = nodes.boardGrid.querySelector(".add-board-tile");
    if (!tile) return;
    const gridRect = nodes.boardGrid.getBoundingClientRect();
    const gridStyles = getComputedStyle(nodes.boardGrid);
    const gap = parseFloat(gridStyles.rowGap) || 14;
    const candidates = [...nodes.boardGrid.querySelectorAll("[data-board-column]")].map((column, columnIndex) => {
      const columnRect = column.getBoundingClientRect();
      const cards = [...column.querySelectorAll(".board-card")];
      const lastCardRect = cards.at(-1)?.getBoundingClientRect();
      return {
        left: columnRect.left,
        top: lastCardRect ? lastCardRect.bottom + gap : gridRect.top,
        width: columnRect.width,
        column: columnIndex,
        order: cards.length
      };
    });

    const hoveredSlot = candidates.find((slot) => (
      pointerX >= slot.left - 8
      && pointerX <= slot.left + slot.width + 8
      && pointerY >= slot.top - 8
      && pointerY <= slot.top + 80
    ));

    if (!hoveredSlot) {
      hideBoardInsertionPreview();
      return;
    }

    boardInsertionPlacement = { column: hoveredSlot.column, order: hoveredSlot.order };
    tile.style.left = `${hoveredSlot.left - gridRect.left}px`;
    tile.style.top = `${hoveredSlot.top - gridRect.top}px`;
    tile.style.width = `${hoveredSlot.width}px`;
    tile.classList.add("is-visible");
  });
});

insertionSurface.addEventListener("pointerleave", () => {
  cancelAnimationFrame(insertionFrame);
  hideBoardInsertionPreview();
});

function parseTextLinks(text) {
  return String(text || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map(parseTextLink).filter((link) => normalizeUrl(link.url));
}

// "address", "title | address" or "title, address". Both parts may contain commas or bars themselves,
// so the address starts at the first separator that is followed by a real one.
function parseTextLink(line) {
  const unquote = (value) => value.trim().replace(/^['"]|['"]$/g, "");
  if (!/[|,]/.test(line)) return { title: "", url: line };
  const isAddress = (value) => {
    const host = value.replace(/^https?:\/\//i, "").split(/[/?#]/)[0];
    return (looksLikeLocalPath(value) || !/[|,]/.test(host)) && Boolean(normalizeUrl(value));
  };
  const whole = unquote(line);
  if (isAddress(whole) && (!/\s/.test(whole) || looksLikeLocalPath(whole))) return { title: "", url: whole };
  for (const { index } of line.matchAll(/[|,]/g)) {
    const url = unquote(line.slice(index + 1));
    if (isAddress(url) && (!/\s/.test(url) || /^https?:/i.test(url) || looksLikeLocalPath(url))) return { title: unquote(line.slice(0, index)), url };
  }
  return { title: "", url: "" };
}

function selectedPendingImportGroups() {
  if (!selectiveBookmarkImport) return pendingImportGroups;
  return pendingImportGroups.map((group) => ({
    ...group,
    links: group.links.filter((link) => selectedImportUrls.has(link.url))
  })).filter((group) => group.links.length);
}

function updateImportSelectionState() {
  const selectedGroups = selectedPendingImportGroups();
  const selectedTotal = selectedGroups.reduce((sum, group) => sum + group.links.length, 0);
  const availableTotal = pendingImportGroups.reduce((sum, group) => sum + group.links.length, 0);
  const visibleGroups = selectiveBookmarkImport ? selectedGroups.length : pendingImportGroups.length;
  const title = document.querySelector("#importPreviewTitle");
  const details = document.querySelector("#importPreviewDetails");
  const selectionActions = document.querySelector("#importSelectionActions");
  const commitButton = document.querySelector("#commitImport");
  title.textContent = selectiveBookmarkImport
    ? `${selectedTotal} of ${availableTotal} links selected in ${countLabel(visibleGroups, "board")}`
    : `${countLabel(selectedTotal, "link")} in ${countLabel(visibleGroups, "board")}`;
  details.textContent = pendingImportSkippedCount
    ? `${countLabel(pendingImportSkippedCount, "link")} already in Tabora or not valid will be skipped.`
    : "No duplicates found.";
  document.querySelector("#importDestination").textContent = `${visibleGroups === 1 ? "A new board" : "New boards"} will be added to the ${activePage().name} page.`;
  document.querySelector("#importFetchOption").hidden = false;
  selectionActions.hidden = !selectiveBookmarkImport;
  commitButton.disabled = selectedTotal === 0;
  commitButton.textContent = selectedTotal ? `Import ${countLabel(selectedTotal, "link")}` : "Import";

  if (!selectiveBookmarkImport) return;
  for (const [groupIndex, group] of pendingImportGroups.entries()) {
    const selectedCount = group.links.filter((link) => selectedImportUrls.has(link.url)).length;
    const groupCheckbox = document.querySelector(`[data-import-group="${groupIndex}"]`);
    if (groupCheckbox) {
      groupCheckbox.checked = selectedCount === group.links.length;
      groupCheckbox.indeterminate = selectedCount > 0 && selectedCount < group.links.length;
      const count = groupCheckbox.nextElementSibling?.querySelector("span");
      if (count) count.textContent = selectedCount ? `${selectedCount} of ${group.links.length} selected` : countLabel(group.links.length, "link");
    }
    for (const [linkIndex, link] of group.links.entries()) {
      const checkbox = document.querySelector(`[data-import-link-group="${groupIndex}"][data-import-link="${linkIndex}"]`);
      if (checkbox) checkbox.checked = selectedImportUrls.has(link.url);
    }
  }
}

function renderImportPreview() {
  const list = document.querySelector("#importPreviewBoards");
  list.replaceChildren();

  for (const [groupIndex, group] of pendingImportGroups.entries()) {
    if (!selectiveBookmarkImport) {
      const row = document.createElement("div");
      row.className = "preview-board-row is-editable";
      const name = document.createElement("input");
      name.className = "preview-board-name";
      name.value = group.name;
      name.maxLength = 60;
      name.setAttribute("aria-label", "Board name");
      name.title = "Click to rename";
      name.dataset.importGroupName = String(groupIndex);
      const count = document.createElement("span");
      count.textContent = countLabel(group.links.length, "link");
      row.append(name, count);
      list.append(row);
      continue;
    }

    const groupSelectedCount = group.links.filter((link) => selectedImportUrls.has(link.url)).length;
    const groupId = `import-group-${groupIndex}`;
    const linkListId = `${groupId}-links`;
    const expanded = expandedImportGroups.has(groupIndex);
    const wrapper = document.createElement("section");
    wrapper.className = "preview-import-group";

    const row = document.createElement("div");
    row.className = "preview-board-row selectable-preview-row";
    const toggle = document.createElement("button");
    toggle.className = "import-group-toggle";
    toggle.type = "button";
    toggle.dataset.importExpand = String(groupIndex);
    toggle.setAttribute("aria-expanded", String(expanded));
    toggle.setAttribute("aria-controls", linkListId);
    toggle.setAttribute("aria-label", `${expanded ? "Collapse" : "Expand"} ${group.name}`);
    toggle.textContent = ">";

    const checkbox = document.createElement("input");
    checkbox.id = groupId;
    checkbox.name = "importBoard";
    checkbox.type = "checkbox";
    checkbox.dataset.importGroup = String(groupIndex);
    checkbox.checked = groupSelectedCount === group.links.length;
    checkbox.indeterminate = groupSelectedCount > 0 && groupSelectedCount < group.links.length;

    const label = document.createElement("label");
    label.htmlFor = groupId;
    const name = document.createElement("strong");
    name.textContent = group.name;
    const count = document.createElement("span");
    count.textContent = groupSelectedCount ? `${groupSelectedCount} of ${group.links.length} selected` : countLabel(group.links.length, "link");
    label.append(name, count);
    row.append(toggle, checkbox, label);

    const links = document.createElement("div");
    links.id = linkListId;
    links.className = "preview-bookmark-list";
    links.hidden = !expanded;
    for (const [linkIndex, link] of group.links.entries()) {
      const linkId = `${groupId}-link-${linkIndex}`;
      const linkRow = document.createElement("label");
      linkRow.className = "preview-bookmark-row";
      linkRow.htmlFor = linkId;
      const linkCheckbox = document.createElement("input");
      linkCheckbox.id = linkId;
      linkCheckbox.name = "importBookmark";
      linkCheckbox.type = "checkbox";
      linkCheckbox.dataset.importLinkGroup = String(groupIndex);
      linkCheckbox.dataset.importLink = String(linkIndex);
      linkCheckbox.checked = selectedImportUrls.has(link.url);
      const copy = document.createElement("span");
      const linkTitle = document.createElement("strong");
      linkTitle.textContent = link.title || link.url;
      const linkUrl = document.createElement("small");
      linkUrl.textContent = link.url;
      copy.append(linkTitle, linkUrl);
      linkRow.append(linkCheckbox, copy);
      links.append(linkRow);
    }
    wrapper.append(row, links);
    list.append(wrapper);
  }
  updateImportSelectionState();
}

function prepareImport(groups, { selectable = false } = {}) {
  pendingTaboraPackage = null;
  selectiveBookmarkImport = selectable;
  selectedImportUrls.clear();
  expandedImportGroups.clear();
  const seen = new Set(appState.boards.flatMap((board) => board.links.map((link) => normalizeUrl(link.url))));
  pendingImportSkippedCount = 0;
  pendingImportGroups = groups.map((group) => ({
    name: cleanName(group.name, "Imported Links"),
    links: group.links.map((link) => ({ ...link })).filter((link) => {
      const url = normalizeUrl(link.url);
      if (!url || seen.has(url)) { pendingImportSkippedCount += 1; return false; }
      seen.add(url);
      link.url = url;
      return true;
    })
  })).filter((group) => group.links.length);

  const total = pendingImportGroups.reduce((sum, group) => sum + group.links.length, 0);
  if (!total) { showToast("No new links found. Links already in Tabora are skipped.", "warning"); return; }
  if (!selectable) for (const group of pendingImportGroups) for (const link of group.links) selectedImportUrls.add(link.url);
  showTextImportPanel(false);
  document.querySelector(".import-options").hidden = true;
  nodes.importPreview.hidden = false;
  renderImportPreview();
}

function prepareTaboraPackageImport(taboraPackage) {
  pendingImportGroups = [];
  pendingTaboraPackage = taboraPackage;
  selectiveBookmarkImport = false;
  selectedImportUrls.clear();
  expandedImportGroups.clear();
  pendingImportSkippedCount = 0;
  const boards = taboraPackage.type === "board" ? [taboraPackage.board] : taboraPackage.boards;
  const total = boards.reduce((count, board) => count + board.links.length, 0);
  showTextImportPanel(false);
  document.querySelector(".import-options").hidden = true;
  nodes.importPreview.hidden = false;
  document.querySelector("#importSelectionActions").hidden = true;
  document.querySelector("#importPreviewTitle").textContent = `${boards.length} shared ${boards.length === 1 ? "board" : "boards"} with ${countLabel(total, "link")}`;
  document.querySelector("#importPreviewDetails").textContent = "Shared files are copied in full, including links you already have.";
  document.querySelector("#importDestination").textContent = taboraPackage.type === "page"
    ? `A new page named "${taboraPackage.page.name}" will be added.`
    : `The board will be added to the ${activePage().name} page.`;
  document.querySelector("#importFetchOption").hidden = true;
  document.querySelector("#commitImport").disabled = false;
  const list = document.querySelector("#importPreviewBoards");
  list.innerHTML = "";
  for (const board of boards) {
    const row = document.createElement("div");
    row.className = "preview-board-row";
    row.innerHTML = "<strong></strong><span></span>";
    setText(row, "strong", board.name);
    setText(row, "span", countLabel(board.links.length, "link"));
    list.append(row);
  }
  document.querySelector("#commitImport").textContent = taboraPackage.type === "page" ? "Import page" : "Import board";
}

async function importBrowserBookmarks() {
  const granted = await extensionApi.permissions.request({ permissions: ["bookmarks"] });
  if (!granted) { showToast("Bookmark access was not granted"); return; }
  const tree = await extensionApi.bookmarks.getTree();
  const groups = [];
  const loose = [];
  function walk(node, parentPath = []) {
    const links = (node.children || []).filter((child) => child.url).map((child) => ({ title: child.title, url: child.url }));
    const path = node.title ? [...parentPath, node.title] : parentPath;
    const title = path.join(" / ");
    if (links.length && title) groups.push({ name: title, links });
    else loose.push(...links);
    for (const child of node.children || []) if (child.children) walk(child, path);
  }
  walk(tree[0]);
  if (loose.length) groups.push({ name: "Imported Bookmarks", links: loose });
  prepareImport(groups, { selectable: true });
}

document.querySelector("#importPreviewBoards").addEventListener("click", (event) => {
  const toggle = event.target.closest("[data-import-expand]");
  if (!toggle) return;
  const groupIndex = Number(toggle.dataset.importExpand);
  const links = document.querySelector(`#${toggle.getAttribute("aria-controls")}`);
  const expanded = !expandedImportGroups.has(groupIndex);
  if (expanded) expandedImportGroups.add(groupIndex);
  else expandedImportGroups.delete(groupIndex);
  toggle.setAttribute("aria-expanded", String(expanded));
  toggle.setAttribute("aria-label", `${expanded ? "Collapse" : "Expand"} ${pendingImportGroups[groupIndex]?.name || "bookmark board"}`);
  if (links) links.hidden = !expanded;
});

document.querySelector("#importPreviewBoards").addEventListener("change", (event) => {
  const groupCheckbox = event.target.closest("[data-import-group]");
  if (groupCheckbox) {
    const group = pendingImportGroups[Number(groupCheckbox.dataset.importGroup)];
    if (!group) return;
    for (const link of group.links) {
      if (groupCheckbox.checked) selectedImportUrls.add(link.url);
      else selectedImportUrls.delete(link.url);
    }
    updateImportSelectionState();
    return;
  }

  const linkCheckbox = event.target.closest("[data-import-link]");
  if (!linkCheckbox) return;
  const group = pendingImportGroups[Number(linkCheckbox.dataset.importLinkGroup)];
  const link = group?.links[Number(linkCheckbox.dataset.importLink)];
  if (!link) return;
  if (linkCheckbox.checked) selectedImportUrls.add(link.url);
  else selectedImportUrls.delete(link.url);
  updateImportSelectionState();
});

document.querySelector("#selectAllImports").addEventListener("click", () => {
  selectedImportUrls.clear();
  for (const group of pendingImportGroups) for (const link of group.links) selectedImportUrls.add(link.url);
  updateImportSelectionState();
});

document.querySelector("#clearImportSelection").addEventListener("click", () => {
  selectedImportUrls.clear();
  updateImportSelectionState();
});

document.querySelector(".import-options").addEventListener("click", async (event) => {
  const option = event.target.closest("[data-import]");
  if (!option) return;
  if (option.dataset.import === "bookmarks") await importBrowserBookmarks();
  if (option.dataset.import === "window") {
    const tabs = await extensionApi.tabs.query({ currentWindow: true });
    const links = tabs.filter((tab) => normalizeUrl(tab.url)).map((tab) => ({ title: tab.title, url: tab.url, favIconUrl: tab.favIconUrl || "" }));
    prepareImport([{ name: "Current Window", links }]);
  }
  if (option.dataset.import === "text") showTextImportPanel(nodes.textImportPanel.hidden);
});

nodes.importText.addEventListener("input", updateTextImportStatus);
document.querySelector("#confirmTextImport").addEventListener("click", () => prepareImport([{ name: "Pasted links", links: parseTextLinks(nodes.importText.value) }]));
document.querySelector("#importPreviewBoards").addEventListener("input", (event) => {
  const input = event.target.closest("[data-import-group-name]");
  const group = input && pendingImportGroups[Number(input.dataset.importGroupName)];
  if (group) group.name = input.value;
});

document.querySelector("#importFile").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  const text = await file.text();
  if (/\.tabora$/i.test(file.name)) {
    try {
      prepareTaboraPackageImport(parseTaboraPackage(JSON.parse(text)));
    } catch (error) {
      console.error("Could not import Tabora package", error);
      showToast("This is not a valid Tabora shared file", "warning");
    }
    event.target.value = "";
    return;
  }
  if (/\.json$/i.test(file.name)) {
    event.target.value = "";
    await importBackupFile(text);
    return;
  }
  let links = [];
  if (/\.html?$/i.test(file.name)) {
    const doc = new DOMParser().parseFromString(text, "text/html");
    links = [...doc.querySelectorAll("a[href]")].map((anchor) => ({ title: anchor.textContent.trim(), url: anchor.href }));
  } else links = parseTextLinks(text);
  prepareImport([{ name: file.name.replace(/\.[^.]+$/, ""), links }]);
  event.target.value = "";
});

async function importBackupFile(text) {
  let backup;
  try {
    backup = parseTaboraBackup(JSON.parse(text));
  } catch (error) {
    console.error("Could not read Tabora backup", error);
    showToast("This is not a valid Tabora backup file", "warning");
    return;
  }
  const linkCount = backup.boards.reduce((count, board) => count + board.links.length, 0);
  const confirmed = await requestDeleteConfirmation({
    title: "Restore this backup?",
    prompt: `It contains ${countLabel(backup.pages.length, "page")}, ${countLabel(backup.boards.length, "board")} and ${countLabel(linkCount, "link")}.`,
    warning: "Your current pages, boards, trash and preferences will be replaced.",
    caution: "You can undo this right after.",
    tone: "neutral",
    submitLabel: "Restore backup"
  });
  if (!confirmed) return;
  try {
    await saveRestorePointBefore("backup");
    const { state } = await restoreTaboraBackup(backup);
    if (organizeMode) endOrganizeSession();
    setCurrentPage(state.settings.activePageId);
    nodes.importDialog.close();
    await refresh("Backup restored", { appearance: true });
  } catch (error) {
    console.error("Could not restore Tabora backup", error);
    showToast(importFailureMessage(error), "warning");
  }
}

// Back keeps pasted text so a typo can be fixed without starting over.
document.querySelector("#cancelImportPreview").addEventListener("click", () => {
  const hadText = Boolean(nodes.importText.value.trim());
  resetImportDialog({ keepText: true });
  if (hadText) showTextImportPanel(true);
});

document.querySelector("#commitImport").addEventListener("click", async () => {
  const button = document.querySelector("#commitImport");
  if (pendingTaboraPackage) {
    button.disabled = true;
    button.textContent = "Importing...";
    let imported;
    try {
      await saveRestorePointBefore("import");
      ({ result: imported } = await importTaboraPackage(pendingTaboraPackage, activePage().id));
      setCurrentPage(imported.page.id);
    } catch (error) {
      console.error("Could not import Tabora package", error);
      showToast(importFailureMessage(error), "warning");
      button.textContent = pendingTaboraPackage?.type === "page" ? "Import page" : "Import board";
      return;
    } finally {
      button.disabled = false;
    }

    resetImportDialog();
    nodes.importDialog.close();
    try {
      await refresh(`${imported.boardCount} shared ${imported.boardCount === 1 ? "board" : "boards"} and ${imported.linkCount} ${imported.linkCount === 1 ? "link" : "links"} imported`);
    } catch (error) {
      console.error("Tabora package imported but the dashboard did not refresh", error);
      showToast("Shared file imported. Reload Tabora to show it.", "warning");
    }
    return;
  }
  const groupsToImport = selectedPendingImportGroups().map((group) => ({ ...group, name: cleanName(group.name, "Imported links") }));
  if (!groupsToImport.length) { showToast("Select at least one bookmark to import", "warning"); return; }
  const fetchDetails = document.querySelector("#importFetchDetails").checked;
  button.disabled = true;
  button.textContent = fetchDetails ? "Fetching details…" : "Importing…";
  const allLinks = groupsToImport.flatMap((group) => group.links);
  const enriched = fetchDetails
    ? await enrichLinksWithMetadata(allLinks)
    : { links: allLinks, fetchedCount: 0, accessGranted: true, skipped: true };
  const enrichedByUrl = new Map(enriched.links.map((link) => [normalizeUrl(link.url), link]));
  const enrichedGroups = groupsToImport.map((group) => ({
    ...group,
    links: group.links.map((link) => enrichedByUrl.get(normalizeUrl(link.url)) || link)
  }));
  await saveRestorePointBefore("import");
  const { result: imported } = await importLinkGroups(activePage().id, enrichedGroups);
  resetImportDialog();
  nodes.importDialog.close();
  await refresh(enriched.accessGranted
    ? `${countLabel(imported.linkCount, "link")} imported${enriched.fetchedCount ? ` · ${enriched.fetchedCount} with details` : ""}`
    : `${countLabel(imported.linkCount, "link")} imported without details (site access was not granted)`);
});

function renderTrash() {
  nodes.trashList.replaceChildren();
  if (!appState.trash.length) {
    nodes.trashList.innerHTML = '<div class="dialog-empty">Trash is empty.</div>';
    return;
  }

  const groups = [
    { type: "link", label: "Bookmarks" },
    { type: "board", label: "Boards" }
  ];
  for (const groupDefinition of groups) {
    const items = appState.trash.filter((item) => item.type === groupDefinition.type);
    if (!items.length) continue;
    const group = document.createElement("section");
    group.className = "trash-group";
    const heading = document.createElement("h3");
    heading.textContent = groupDefinition.label;
    group.append(heading);
    for (const item of items) {
      const deletedAt = item.deletedAt || Date.now();
      const remaining = Math.max(0, Math.ceil((deletedAt + TABORA_TRASH_RETENTION_MS - Date.now()) / (24 * 60 * 60 * 1000)));
      const row = document.createElement("div");
      row.className = "trash-row";
      row.innerHTML = `
        <div class="trash-copy"><strong></strong><span class="trash-date"></span><span class="trash-location"></span></div>
        <div class="trash-row-actions"><button class="trash-restore-button" type="button" data-restore-trash>Restore</button><button class="trash-delete-button" type="button" data-delete-trash>Delete</button></div>`;
      row.querySelector("[data-restore-trash]").dataset.restoreTrash = item.id;
      row.querySelector("[data-delete-trash]").dataset.deleteTrash = item.id;
      row.querySelector("strong").textContent = item.type === "link" ? item.value.title : item.value.name;
      row.querySelector(".trash-date").textContent = `Deleted ${formatRelativeTime(deletedAt) || new Date(deletedAt).toLocaleDateString()} · ${remaining === 1 ? "1 day" : `${remaining} days`} left`;
      row.querySelector(".trash-location").textContent = item.type === "link"
        ? `${item.boardName || "Unknown board"} · ${item.pageName || "Home"}`
        : `${item.value.smart ? "Fills itself" : countLabel(item.value.links?.length || 0, "bookmark")} · ${item.pageName || "Home"}`;
      group.append(row);
    }
    nodes.trashList.append(group);
  }
}

nodes.trashList.addEventListener("click", async (event) => {
  const restoreButton = event.target.closest("[data-restore-trash]");
  const deleteButton = event.target.closest("[data-delete-trash]");
  if (restoreButton) {
    const { result: item } = await restoreTrashItem(restoreButton.dataset.restoreTrash);
    await refresh(!item ? "This item is no longer in trash" : item.type === "link" ? "Bookmark restored" : "Board restored");
    renderTrash();
  }
  if (deleteButton) {
    const item = appState.trash.find((entry) => entry.id === deleteButton.dataset.deleteTrash);
    if (!item) return;
    const itemName = item.type === "link" ? item.value.title : item.value.name;
    const linkCount = item.value.links?.length || 0;
    const confirmed = await requestDeleteConfirmation({
      title: `Delete "${itemName}" forever?`,
      prompt: item.type === "link"
        ? `This bookmark from ${item.boardName || "a deleted board"} · ${item.pageName || "Home"} will be removed for good.`
        : `This board${linkCount ? ` and its ${countLabel(linkCount, "bookmark")}` : ""} from ${item.pageName || "Home"} will be removed for good.`,
      caution: "You can't undo this.",
      tone: "danger",
      submitLabel: "Delete forever"
    });
    if (!confirmed) return;
    await deleteTrashItem(item.id);
    await refresh("Item permanently deleted");
    renderTrash();
  }
});

document.querySelector("#emptyTrash").addEventListener("click", async () => {
  if (!appState.trash.length) return;
  const boardCount = appState.trash.filter((item) => item.type === "board").length;
  const bookmarkCount = appState.trash.length - boardCount;
  const contents = [boardCount && countLabel(boardCount, "board"), bookmarkCount && countLabel(bookmarkCount, "bookmark")].filter(Boolean).join(" and ");
  const confirmed = await requestDeleteConfirmation({
    title: "Empty Trash?",
    prompt: `${contents} will be removed for good.`,
    caution: "You can't undo this.",
    tone: "danger",
    submitLabel: "Empty Trash"
  });
  if (!confirmed) return;
  await emptyTrash();
  await refresh("Trash emptied");
  renderTrash();
});

async function renderAppearancePanel() {
  document.querySelectorAll("[data-theme]").forEach((button) => button.classList.toggle("active", button.dataset.theme === appState.settings.theme));
  const customWallpapers = await getCustomWallpapers();
  const customWallpaperIds = new Set(customWallpapers.map((wallpaper) => wallpaper.id));
  for (const [id, url] of wallpaperPreviewUrls) {
    if (!customWallpaperIds.has(id)) {
      URL.revokeObjectURL(url);
      wallpaperPreviewUrls.delete(id);
    }
  }
  const customSection = document.querySelector("#yourWallpapersSection");
  const customGrid = document.querySelector("#yourWallpaperGrid");
  customSection.hidden = customWallpapers.length === 0;
  document.querySelector("#yourWallpaperCount").textContent = String(customWallpapers.length);
  customGrid.innerHTML = "";
  for (const wallpaper of customWallpapers) {
    let url = wallpaperPreviewUrls.get(wallpaper.id);
    if (!url) {
      url = URL.createObjectURL(wallpaper.blob);
      wallpaperPreviewUrls.set(wallpaper.id, url);
    }
    const card = document.createElement("article");
    card.className = "custom-wallpaper-card";
    card.classList.toggle("selected", wallpaper.id === appState.settings.wallpaper);
    card.innerHTML = `
      <button class="custom-wallpaper-preview" type="button" data-wallpaper aria-label="Use uploaded wallpaper"></button>
      <strong class="custom-wallpaper-name"></strong>
      <div class="custom-wallpaper-actions">
        <button class="custom-wallpaper-action" type="button" data-rename-wallpaper title="Rename wallpaper" aria-label="Rename wallpaper"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"></path><path d="m13.5 6.5 4 4"></path></svg></button>
        <button class="custom-wallpaper-action" type="button" data-download-wallpaper title="Download wallpaper" aria-label="Download wallpaper"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4M5 18v3h14v-3"></path></svg></button>
        <button class="custom-wallpaper-action danger" type="button" data-delete-wallpaper title="Delete wallpaper" aria-label="Delete wallpaper"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"></path></svg></button>
      </div>`;
    card.querySelector("[data-wallpaper]").dataset.wallpaper = wallpaper.id;
    card.querySelector("[data-rename-wallpaper]").dataset.renameWallpaper = wallpaper.id;
    card.querySelector("[data-download-wallpaper]").dataset.downloadWallpaper = wallpaper.id;
    card.querySelector("[data-delete-wallpaper]").dataset.deleteWallpaper = wallpaper.id;
    card.querySelector(".custom-wallpaper-preview").style.backgroundImage = `url("${url}")`;
    card.querySelector(".custom-wallpaper-name").textContent = wallpaper.name;
    customGrid.append(card);
  }

  const wallpapers = TABORA_WALLPAPERS.filter((wallpaper) => wallpaper.theme === appState.settings.theme);
  document.querySelector("#wallpaperCount").textContent = String(wallpapers.length);
  const grid = document.querySelector("#wallpaperGrid");
  grid.innerHTML = "";
  for (const wallpaper of wallpapers) {
    const button = document.createElement("button");
    button.className = "wallpaper-swatch";
    button.dataset.wallpaper = wallpaper.id;
    button.classList.toggle("selected", wallpaper.id === appState.settings.wallpaper);
    if (wallpaper.image) {
      const thumbnail = wallpaper.thumbnail || wallpaper.image.replace("assets/", "assets/wallpaper-thumbs/");
      button.style.backgroundImage = `url("${thumbnail}")`;
    }
    else button.classList.add("default-swatch");
    const label = document.createElement("span");
    label.textContent = wallpaper.name;
    button.append(label);
    grid.append(button);
  }
}

function renderSettings() {
  document.querySelectorAll("[data-setting]").forEach((input) => {
    input.checked = Boolean(appState.settings[input.dataset.setting]);
  });
  document.querySelector("#quickSaveDestination").value = appState.settings.quickSaveDestination;
}

document.querySelectorAll("[data-settings-view]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-settings-view]").forEach((item) => item.classList.toggle("active", item === button));
    document.querySelectorAll(".settings-view").forEach((view) => view.classList.toggle("active", view.dataset.view === button.dataset.settingsView));
    if (button.dataset.settingsView === "tools") markHintSeen("tools");
  });
});

document.querySelectorAll("[data-setting]").forEach((input) => {
  input.addEventListener("change", async () => {
    await setSetting(input.dataset.setting, input.checked);
    await refresh();
    renderSettings();
  });
});

document.querySelector("#quickSaveDestination").addEventListener("change", async (event) => {
  await setSetting("quickSaveDestination", event.target.value);
  await refresh("Quick Save destination updated");
});

document.querySelector("#changeShortcut").addEventListener("click", async () => {
  try {
    // Firefox exposes its own shortcut page; Chromium browsers (Brave, Edge, Opera) all accept chrome:// aliases.
    if (extensionApi.commands?.openShortcutSettings) await extensionApi.commands.openShortcutSettings();
    else await extensionApi.tabs.create({ url: "chrome://extensions/shortcuts" });
  } catch (error) {
    console.error("Could not open shortcut settings", error);
    showToast("Open your browser's extension shortcut settings to change this key", "warning");
  }
});

function exportTaboraData() {
  const blob = new Blob([JSON.stringify(appState, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `tabora-backup-${new Date().toISOString().slice(0, 10)}.json`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast("Tabora backup exported");
}

function packageFilename(name, type) {
  const safeName = String(name || "tabora")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "tabora";
  return `${safeName}-${type}.tabora`;
}

function downloadTaboraPackage(taboraPackage, filename) {
  const blob = new Blob([JSON.stringify(taboraPackage, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportBoardPackage(board) {
  // On its own, a self-filling board would arrive empty, so its file holds the links it shows now.
  const source = board.smart ? { ...board, smart: null, links: boardLinkEntries(appState, board).map((entry) => entry.link) } : board;
  downloadTaboraPackage(createTaboraBoardPackage(source), packageFilename(board.name, "board"));
  showToast("Board exported as a Tabora file");
}

function exportPagePackage(page) {
  const boards = appState.boards.filter((board) => board.pageId === page.id);
  downloadTaboraPackage(createTaboraPagePackage(page, boards), packageFilename(page.name, "page"));
  showToast("Page exported as a Tabora file");
}

document.querySelector("#exportTaboraData").addEventListener("click", exportTaboraData);
document.querySelector("#supportExport").addEventListener("click", exportTaboraData);
document.querySelector("#resetPreferences").addEventListener("click", async () => {
  const confirmed = await requestDeleteConfirmation({
    title: "Reset preferences?",
    prompt: "Theme, wallpaper and every setting go back to their defaults. Your pages, boards and links stay as they are.",
    tone: "neutral",
    submitLabel: "Reset preferences"
  });
  if (!confirmed) return;
  const defaults = createDefaultState().settings;
  await updateTaboraState((state) => {
    state.settings = { ...defaults, activePageId: activePage().id };
  });
  nodes.settingsDialog.close();
  await init();
  showToast("Preferences reset");
});

document.querySelector("#appearancePanel .segmented-control").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-theme]");
  if (!button) return;
  const nextTheme = button.dataset.theme;
  const currentIsAvailable = TABORA_WALLPAPERS.some((wallpaper) => wallpaper.id === appState.settings.wallpaper && wallpaper.theme === nextTheme);
  await setSetting("theme", button.dataset.theme);
  if (!currentIsAvailable && !appState.settings.wallpaper.startsWith("custom")) await setSetting("wallpaper", "none");
  await refresh();
  await applyAppearance();
  renderAppearancePanel();
});

document.querySelector("#wallpaperGrid").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-wallpaper]");
  if (!button) return;
  await setSetting("wallpaper", button.dataset.wallpaper);
  await refresh();
  await applyAppearance();
  renderAppearancePanel();
});

document.querySelector("#yourWallpaperGrid").addEventListener("click", async (event) => {
  const deleteButton = event.target.closest("[data-delete-wallpaper]");
  const downloadButton = event.target.closest("[data-download-wallpaper]");
  const renameButton = event.target.closest("[data-rename-wallpaper]");
  const selectButton = event.target.closest("[data-wallpaper]");
  if (deleteButton) {
    const id = deleteButton.dataset.deleteWallpaper;
    const name = deleteButton.closest(".custom-wallpaper-card").querySelector(".custom-wallpaper-name")?.textContent || "this wallpaper";
    const confirmed = await requestDeleteConfirmation({
      title: `Delete "${name}" forever?`,
      prompt: "This uploaded wallpaper will be removed for good. Backups do not include it.",
      caution: "You can't undo this.",
      tone: "danger",
      submitLabel: "Delete forever"
    });
    if (!confirmed) return;
    await deleteCustomWallpaper(id);
    if (appState.settings.wallpaper === id) await setSetting("wallpaper", "none");
    await refresh("Wallpaper removed");
    await applyAppearance();
    await renderAppearancePanel();
    return;
  }
  if (downloadButton) {
    const wallpaper = (await getCustomWallpapers()).find((item) => item.id === downloadButton.dataset.downloadWallpaper);
    if (wallpaper) downloadWallpaper(wallpaper);
    return;
  }
  if (renameButton) {
    startWallpaperRename(renameButton.closest(".custom-wallpaper-card"), renameButton.dataset.renameWallpaper);
    return;
  }
  if (!selectButton) return;
  await setSetting("wallpaper", selectButton.dataset.wallpaper);
  await refresh();
  await applyAppearance();
  await renderAppearancePanel();
});

document.querySelector("#wallpaperUpload").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  if (file.size > 12 * 1024 * 1024) { showToast("Choose an image smaller than 12 MB"); return; }
  const wallpaperId = await saveWallpaperBlob(file);
  await setSetting("wallpaper", wallpaperId);
  await refresh("Custom wallpaper applied");
  await applyAppearance();
  await renderAppearancePanel();
  event.target.value = "";
});

document.querySelector("#moreWallpapers").addEventListener("click", () => showToast("More original Tabora themes are coming next"));

function startWallpaperRename(card, id) {
  const nameNode = card?.querySelector(".custom-wallpaper-name");
  if (!nameNode) return;
  const form = document.createElement("form");
  form.className = "custom-wallpaper-rename";
  form.innerHTML = '<input class="dark-input" maxlength="60" aria-label="Wallpaper name" required><button class="accent-button" type="submit">Save</button>';
  const input = form.querySelector("input");
  input.value = nameNode.textContent;
  nameNode.replaceWith(form);
  input.focus();
  input.select();
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = input.value.trim();
    if (name) await renameCustomWallpaper(id, name);
    await renderAppearancePanel();
  });
  form.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    form.replaceWith(nameNode);
    card.querySelector("[data-rename-wallpaper]")?.focus();
  });
}

function downloadWallpaper(wallpaper) {
  const url = URL.createObjectURL(wallpaper.blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = wallpaper.name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function applyAppearance() {
  const backdrop = document.querySelector("#dashboardBackdrop");
  const definition = TABORA_WALLPAPERS.find((wallpaper) => wallpaper.id === appState.settings.wallpaper && wallpaper.theme === appState.settings.theme)
    || TABORA_WALLPAPERS.find((wallpaper) => wallpaper.id === "none" && wallpaper.theme === appState.settings.theme);
  const isCustomWallpaper = appState.settings.wallpaper.startsWith("custom");
  const appearanceKey = `${appState.settings.theme}:${appState.settings.wallpaper}`;
  if (appearanceKey === appliedAppearanceKey) return;
  document.body.dataset.palette = isCustomWallpaper
    ? (appState.settings.theme === "light" ? "light-default" : "dark-default")
    : definition.palette;
  if (customWallpaperUrl) { URL.revokeObjectURL(customWallpaperUrl); customWallpaperUrl = ""; }
  backdrop.className = `dashboard-backdrop wallpaper-${isCustomWallpaper ? "custom" : appState.settings.wallpaper}`;
  backdrop.style.backgroundImage = "";
  if (isCustomWallpaper) {
    const blob = await getWallpaperBlob(appState.settings.wallpaper);
    if (blob) { customWallpaperUrl = URL.createObjectURL(blob); backdrop.style.backgroundImage = `url("${customWallpaperUrl}")`; }
  }
  appliedAppearanceKey = appearanceKey;
}

nodes.onboardingActions.addEventListener("click", (event) => {
  if (event.target.closest("[data-onboarding-dismiss]")) { void completeOnboarding(); return; }
  const button = event.target.closest("[data-onboarding-action]");
  if (button) ONBOARDING_STEPS[onboardingStepIndex()].actions[Number(button.dataset.onboardingAction)]?.run();
});
nodes.hintAction.addEventListener("click", () => {
  const hint = currentHint;
  if (!hint) return;
  markHintSeen(hint.id);
  hint.action?.run();
});
document.querySelector("#hintDismiss").addEventListener("click", () => {
  if (currentHint) markHintSeen(currentHint.id);
});
nodes.recentStripList.addEventListener("click", async (event) => {
  const chip = event.target.closest("[data-recent-link]");
  if (!chip) return;
  event.preventDefault();
  const board = appState.boards.find((item) => item.id === chip.dataset.boardId);
  const link = board?.links.find((item) => item.id === chip.dataset.recentLink);
  if (link) await openSingleLink(link, event);
});
document.addEventListener("click", (event) => {
  if (!event.target.closest("#contextMenu") && !event.target.closest("[data-board-menu], [data-link-menu]") && !event.target.closest("[data-page-options]")) hideContextMenu();
  if (!event.target.closest("#appearancePanel, #wallpaperTool, #deleteConfirmDialog")) closeAppearancePanel();
  if (!event.target.closest("#searchPanel") && !event.target.closest("#searchTool") && !event.target.closest("#headerSearch")) closeSearch();
});
async function switchToPage(page) {
  if (!page || page.id === activePage().id) return;
  closeSearch();
  setCurrentPage(page.id);
  render();
  await setSetting("activePageId", page.id);
}

async function switchToPageNumber(number) {
  const page = ordered(appState.pages)[number - 1];
  if (page && page.id !== activePage().id) markHintSeen("pages");
  await switchToPage(page);
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !nodes.contextMenu.hidden) { event.preventDefault(); hideContextMenu({ restoreFocus: true }); return; }
  if (event.key === "Escape" && !nodes.searchPanel.hidden) { event.preventDefault(); closeSearch(); return; }
  // Alt+1-9 reads the physical key so it also works where Option/AltGr turns digits into other characters.
  const digit = /^Digit([1-9])$/.exec(event.code);
  if (event.altKey && !event.ctrlKey && !event.metaKey && digit && !document.querySelector("dialog[open]")) {
    event.preventDefault();
    void switchToPageNumber(Number(digit[1]));
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest("input, textarea, select, [contenteditable]") || document.querySelector("dialog[open]")) return;
  if (event.key === "/") { event.preventDefault(); openSearch(); return; }
  if (event.key === "?") { event.preventDefault(); closeSearch(); openShortcuts(); return; }
  if ((event.key === "n" || event.key === "N") && !organizeMode) { event.preventDefault(); closeSearch(); openBoardDialog(); }
});
extensionApi.storage.onChanged.addListener((changes) => {
  const change = changes[TABORA_STORAGE_KEY];
  if (!change?.newValue) return;
  const nextState = normalizeState(change.newValue);
  const appearanceChanged = nextState.settings.theme !== appState.settings.theme
    || nextState.settings.wallpaper !== appState.settings.wallpaper;
  void queueRefresh({ state: nextState, appearance: appearanceChanged })
    .catch((error) => console.error("Tabora could not refresh after a storage change", error));
});
init();
