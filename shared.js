const TABORA_STORAGE_KEY = "taboraV2";
const TABORA_UNDO_KEY = "taboraUndo";
const TABORA_SCHEMA_VERSION = 4;
const TABORA_BOARD_COLUMNS = 4;
const TABORA_SHARE_FORMAT = "tabora-share";
const TABORA_SHARE_VERSION = 1;
const TABORA_QUICK_SAVE_BOARD_NAME = "Quick Saves";
const TABORA_STATE_LOCK = "tabora-state";
const TABORA_TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const TABORA_MAX_SHARED_LINKS = 2000;
const TABORA_MAX_FAVICON_LENGTH = 4096;
const TABORA_BOARD_COLORS = ["green", "blue", "amber", "rose", "violet", "slate"];
const TABORA_BOARD_ICONS = ["folder", "briefcase", "book", "star", "code", "spark"];
const TABORA_BOARD_SIZES = ["small", "medium", "large"];
var taboraApi = globalThis.browser ?? globalThis.chrome;

// Built-in wallpapers; the popup and dashboard both derive their palette and image from this table.
const TABORA_WALLPAPERS = [
  { id: "none", name: "Default", theme: "dark", palette: "dark-default", image: "" },
  { id: "digital-ocean", name: "Digital Ocean", theme: "dark", palette: "forest", image: "assets/tabora-background.webp", thumbnail: "assets/wallpaper-thumbs/tabora-background.webp" },
  { id: "crimson-realm", name: "Crimson Realm", theme: "dark", palette: "crimson", image: "assets/crimson-realm.webp", thumbnail: "assets/wallpaper-thumbs/crimson-realm.webp" },
  { id: "aurora-station", name: "Aurora Station", theme: "dark", palette: "aurora", image: "assets/aurora-station.webp" },
  { id: "moonlit-garden", name: "Moonlit Garden", theme: "dark", palette: "garden", image: "assets/moonlit-garden.webp" },
  { id: "eclipse-forge", name: "Eclipse Forge", theme: "dark", palette: "eclipse", image: "assets/eclipse-forge.webp" },
  { id: "abyss-bloom", name: "Abyss Bloom", theme: "dark", palette: "abyss", image: "assets/abyss-bloom.webp" },
  { id: "neon-monsoon", name: "Neon Monsoon", theme: "dark", palette: "monsoon", image: "assets/neon-monsoon.webp" },
  { id: "ember-crown", name: "Ember Crown", theme: "dark", palette: "ember", image: "assets/ember-crown.webp", thumbnail: "assets/wallpaper-thumbs/ember-crown.webp" },
  { id: "cobalt-tide", name: "Cobalt Tide", theme: "dark", palette: "cobalt", image: "assets/cobalt-tide.webp", thumbnail: "assets/wallpaper-thumbs/cobalt-tide.webp" },
  { id: "verdant-vault", name: "Verdant Vault", theme: "dark", palette: "verdant", image: "assets/verdant-vault.webp", thumbnail: "assets/wallpaper-thumbs/verdant-vault.webp" },
  { id: "nocturne-archive", name: "Nocturne Archive", theme: "dark", palette: "nocturne", image: "assets/nocturne-archive.webp", thumbnail: "assets/wallpaper-thumbs/nocturne-archive.webp" },
  { id: "lunar-tide", name: "Lunar Tide", theme: "dark", palette: "lunar", image: "assets/lunar-tide.webp", thumbnail: "assets/wallpaper-thumbs/lunar-tide.webp" },
  { id: "wisteria-moon", name: "Wisteria Moon", theme: "dark", palette: "wisteria", image: "assets/wisteria-moon.webp", thumbnail: "assets/wallpaper-thumbs/wisteria-moon.webp" },
  { id: "shadow-ascension", name: "Shadow Ascension", theme: "dark", palette: "ascension", image: "assets/shadow-ascension.webp", thumbnail: "assets/wallpaper-thumbs/shadow-ascension.webp" },
  { id: "grail-mirage", name: "Grail Mirage", theme: "dark", palette: "grail", image: "assets/grail-mirage.webp", thumbnail: "assets/wallpaper-thumbs/grail-mirage.webp" },
  { id: "crimson-ghoul", name: "Crimson Ghoul", theme: "dark", palette: "ghoul", image: "assets/crimson-ghoul.webp", thumbnail: "assets/wallpaper-thumbs/crimson-ghoul.webp" },
  { id: "soul-divide", name: "Soul Divide", theme: "dark", palette: "soul", image: "assets/soul-divide.webp", thumbnail: "assets/wallpaper-thumbs/soul-divide.webp" },
  { id: "titan-last-wall", name: "Titan's Last Wall", theme: "dark", palette: "titan", image: "assets/titan-last-wall.webp", thumbnail: "assets/wallpaper-thumbs/titan-last-wall.webp" },
  { id: "virtual-skyline", name: "Virtual Skyline", theme: "dark", palette: "virtual", image: "assets/virtual-skyline.webp", thumbnail: "assets/wallpaper-thumbs/virtual-skyline.webp" },
  { id: "bizarre-stardust", name: "Bizarre Stardust", theme: "dark", palette: "stardust", image: "assets/bizarre-stardust.webp", thumbnail: "assets/wallpaper-thumbs/bizarre-stardust.webp" },
  { id: "clover-grimoire", name: "Clover Grimoire", theme: "dark", palette: "clover", image: "assets/clover-grimoire.webp", thumbnail: "assets/wallpaper-thumbs/clover-grimoire.webp" },
  { id: "reader-apocalypse", name: "Reader's Apocalypse", theme: "dark", palette: "reader", image: "assets/reader-apocalypse.webp", thumbnail: "assets/wallpaper-thumbs/reader-apocalypse.webp" },
  { id: "midnight-verdict", name: "Midnight Verdict", theme: "dark", palette: "verdict", image: "assets/midnight-verdict.webp", thumbnail: "assets/wallpaper-thumbs/midnight-verdict.webp" },
  { id: "cursed-meridian", name: "Cursed Meridian", theme: "dark", palette: "cursed", image: "assets/cursed-meridian.webp", thumbnail: "assets/wallpaper-thumbs/cursed-meridian.webp" },
  { id: "hollow-paradise", name: "Hollow Paradise", theme: "dark", palette: "paradise", image: "assets/hollow-paradise.webp", thumbnail: "assets/wallpaper-thumbs/hollow-paradise.webp" },
  { id: "infernal-brigade", name: "Infernal Brigade", theme: "dark", palette: "infernal", image: "assets/infernal-brigade.webp", thumbnail: "assets/wallpaper-thumbs/infernal-brigade.webp" },
  { id: "ashen-eclipse", name: "Ashen Eclipse", theme: "dark", palette: "eclipse-ash", image: "assets/ashen-eclipse.webp", thumbnail: "assets/wallpaper-thumbs/ashen-eclipse.webp" },
  { id: "chrome-afterglow", name: "Chrome Afterglow", theme: "dark", palette: "chrome", image: "assets/chrome-afterglow.webp", thumbnail: "assets/wallpaper-thumbs/chrome-afterglow.webp" },
  { id: "engine-dusk", name: "Engine Dusk", theme: "dark", palette: "engine", image: "assets/engine-dusk.webp", thumbnail: "assets/wallpaper-thumbs/engine-dusk.webp" },
  { id: "jazz-orbit", name: "Jazz Orbit", theme: "dark", palette: "jazz", image: "assets/jazz-orbit.webp", thumbnail: "assets/wallpaper-thumbs/jazz-orbit.webp" },
  { id: "alchemist-equation", name: "Alchemist's Equation", theme: "dark", palette: "alchemy", image: "assets/alchemist-equation.webp", thumbnail: "assets/wallpaper-thumbs/alchemist-equation.webp" },
  { id: "none", name: "Default", theme: "light", palette: "light-default", image: "" },
  { id: "mist-valley", name: "Mist Valley", theme: "light", palette: "mist", image: "assets/mist-valley.webp", thumbnail: "assets/wallpaper-thumbs/mist-valley.webp" },
  { id: "amber-voyager", name: "Amber Voyager", theme: "light", palette: "amber", image: "assets/amber-voyager.webp", thumbnail: "assets/wallpaper-thumbs/amber-voyager.webp" },
  { id: "alpine-clear", name: "Alpine Clear", theme: "light", palette: "alpine", image: "assets/alpine-clear.webp" },
  { id: "coral-coast", name: "Coral Coast", theme: "light", palette: "coast", image: "assets/coral-coast.webp" },
  { id: "glass-horizon", name: "Glass Horizon", theme: "light", palette: "glass", image: "assets/glass-horizon.webp" },
  { id: "sakura-drift", name: "Sakura Drift", theme: "light", palette: "sakura", image: "assets/sakura-drift.webp" },
  { id: "arctic-prism", name: "Arctic Prism", theme: "light", palette: "arctic", image: "assets/arctic-prism.webp" },
  { id: "soleil-courtyard", name: "Soleil Courtyard", theme: "light", palette: "soleil", image: "assets/soleil-courtyard.webp", thumbnail: "assets/wallpaper-thumbs/soleil-courtyard.webp" },
  { id: "petal-mist", name: "Petal Mist", theme: "light", palette: "petal", image: "assets/petal-mist.webp", thumbnail: "assets/wallpaper-thumbs/petal-mist.webp" },
  { id: "glacier-house", name: "Glacier House", theme: "light", palette: "glacier", image: "assets/glacier-house.webp", thumbnail: "assets/wallpaper-thumbs/glacier-house.webp" },
  { id: "linen-conservatory", name: "Linen Conservatory", theme: "light", palette: "linen", image: "assets/linen-conservatory.webp", thumbnail: "assets/wallpaper-thumbs/linen-conservatory.webp" },
  { id: "opal-headlands", name: "Opal Headlands", theme: "light", palette: "opal", image: "assets/opal-headlands.webp", thumbnail: "assets/wallpaper-thumbs/opal-headlands.webp" },
  { id: "meteor-hero", name: "Meteor Hero", theme: "light", palette: "meteor", image: "assets/meteor-hero.webp", thumbnail: "assets/wallpaper-thumbs/meteor-hero.webp" },
  { id: "hero-academy", name: "Hero Academy", theme: "light", palette: "academy", image: "assets/hero-academy.webp", thumbnail: "assets/wallpaper-thumbs/hero-academy.webp" },
  { id: "neon-revival", name: "Neon Revival", theme: "light", palette: "revival", image: "assets/neon-revival.webp", thumbnail: "assets/wallpaper-thumbs/neon-revival.webp" },
  { id: "grand-voyage", name: "Grand Voyage", theme: "light", palette: "voyage", image: "assets/grand-voyage.webp", thumbnail: "assets/wallpaper-thumbs/grand-voyage.webp" },
  { id: "ballroom-radiance", name: "Ballroom Radiance", theme: "light", palette: "ballroom", image: "assets/ballroom-radiance.webp", thumbnail: "assets/wallpaper-thumbs/ballroom-radiance.webp" },
  { id: "frontier-odyssey", name: "Frontier Odyssey", theme: "light", palette: "frontier", image: "assets/frontier-odyssey.webp", thumbnail: "assets/wallpaper-thumbs/frontier-odyssey.webp" },
  { id: "wandspire-legacy", name: "Wandspire Legacy", theme: "light", palette: "wandspire", image: "assets/wandspire-legacy.webp", thumbnail: "assets/wallpaper-thumbs/wandspire-legacy.webp" },
  { id: "shieldbound-horizon", name: "Shieldbound Horizon", theme: "light", palette: "shieldbound", image: "assets/shieldbound-horizon.webp", thumbnail: "assets/wallpaper-thumbs/shieldbound-horizon.webp" },
  { id: "breaker-dawn", name: "Breaker Dawn", theme: "light", palette: "breaker", image: "assets/breaker-dawn.webp", thumbnail: "assets/wallpaper-thumbs/breaker-dawn.webp" },
  { id: "striker-blue", name: "Striker Blue", theme: "light", palette: "striker", image: "assets/striker-blue.webp", thumbnail: "assets/wallpaper-thumbs/striker-blue.webp" },
  { id: "emerald-vanguard", name: "Emerald Vanguard", theme: "light", palette: "vanguard", image: "assets/emerald-vanguard.webp", thumbnail: "assets/wallpaper-thumbs/emerald-vanguard.webp" },
  { id: "hidden-leaf-dawn", name: "Hidden Leaf Dawn", theme: "light", palette: "leafdawn", image: "assets/hidden-leaf-dawn.webp", thumbnail: "assets/wallpaper-thumbs/hidden-leaf-dawn.webp" },
  { id: "celestial-surge", name: "Celestial Surge", theme: "light", palette: "surge", image: "assets/celestial-surge.webp", thumbnail: "assets/wallpaper-thumbs/celestial-surge.webp" },
  { id: "psychic-bloom", name: "Psychic Bloom", theme: "light", palette: "psychic", image: "assets/psychic-bloom.webp", thumbnail: "assets/wallpaper-thumbs/psychic-bloom.webp" },
  { id: "unknown-continent", name: "Unknown Continent", theme: "light", palette: "continent", image: "assets/unknown-continent.webp", thumbnail: "assets/wallpaper-thumbs/unknown-continent.webp" },
  { id: "sunbreak-archipelago", name: "Sunbreak Archipelago", theme: "light", palette: "sunbreak", image: "assets/sunbreak-archipelago.webp", thumbnail: "assets/wallpaper-thumbs/sunbreak-archipelago.webp" },
  { id: "northern-oath", name: "Northern Oath", theme: "light", palette: "northern", image: "assets/northern-oath.webp", thumbnail: "assets/wallpaper-thumbs/northern-oath.webp" }
];

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Timestamps from 2001 up to a day in the future; anything else is treated as missing.
function isValidTimestamp(value) {
  return Number.isFinite(value) && value > 1e12 && value < Date.now() + 86_400_000;
}

// makeId embeds Date.now(), so links saved before createdAt existed still carry their real save time.
function timestampFromId(id) {
  const match = String(id || "").match(/(?:^|-)(\d{13})(?=-|$)/);
  const value = match ? Number(match[1]) : 0;
  return isValidTimestamp(value) ? value : 0;
}

function formatRelativeTime(timestamp, now = Date.now()) {
  if (!isValidTimestamp(timestamp)) return "";
  const elapsed = Math.max(0, now - timestamp);
  const minute = 60_000, hour = 60 * minute, day = 24 * hour;
  if (elapsed < minute) return "just now";
  if (elapsed < hour) return countLabel(Math.floor(elapsed / minute), "minute") + " ago";
  if (elapsed < day) return countLabel(Math.floor(elapsed / hour), "hour") + " ago";
  if (elapsed < 2 * day) return "yesterday";
  if (elapsed < 30 * day) return countLabel(Math.floor(elapsed / day), "day") + " ago";
  const date = new Date(timestamp);
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  return "on " + date.toLocaleDateString(undefined, sameYear ? { month: "short", day: "numeric" } : { year: "numeric", month: "short", day: "numeric" });
}

function countLabel(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

// Tags are lower-case labels without the "#", so "#Design" and "design" are one tag.
const TABORA_MAX_TAGS = 20;
const TABORA_MAX_TAG_LENGTH = 30;

function cleanTag(value) {
  return String(value ?? "").replace(/[#,]/g, " ").replace(/\s+/g, " ").trim().toLowerCase().slice(0, TABORA_MAX_TAG_LENGTH).trim();
}

function cleanTags(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((tag) => typeof tag === "string").map(cleanTag).filter(Boolean))].slice(0, TABORA_MAX_TAGS);
}

// Every tag in use, most used first: [{ tag, count }].
function allTags(state) {
  const counts = new Map();
  for (const board of state.boards) for (const link of board.links) for (const tag of link.tags || []) counts.set(tag, (counts.get(tag) || 0) + 1);
  return [...counts].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

// A board with board.smart fills itself: it shows links of other boards that match every rule, and never holds links.
// A rule is { field, value }. A tag rule holds any tag; the other fields only take these values (days for opened and added).
const TABORA_SMART_VALUES = {
  kind: ["pdf", "web"],
  reading: ["unfinished", "finished"],
  opened: ["30", "90", "180", "365"],
  added: ["7", "30", "90"]
};
const TABORA_MAX_SMART_RULES = 10;

function cleanSmart(value) {
  const rules = (Array.isArray(value?.rules) ? value.rules : []).flatMap((rule) => {
    if (rule?.field === "tag") {
      const tag = cleanTag(rule.value);
      return tag ? [{ field: "tag", value: tag }] : [];
    }
    const known = Object.hasOwn(TABORA_SMART_VALUES, rule?.field) && TABORA_SMART_VALUES[rule.field].includes(String(rule.value));
    return known ? [{ field: rule.field, value: String(rule.value) }] : [];
  }).slice(0, TABORA_MAX_SMART_RULES);
  return rules.length ? { rules } : null;
}

function matchesSmartRule(link, { field, value }, now) {
  if (field === "tag") return (link.tags || []).includes(value);
  if (field === "kind") return isPdfUrl(link.url) === (value === "pdf");
  if (field === "reading") {
    if (!isPdfUrl(link.url)) return false;
    const pages = cleanPdfPageCount(link.pdf?.pages);
    // The reader stores no page number while you are on page 1.
    const finished = pages > 0 && (cleanPdfPage(link.pdf?.page) || 1) >= pages;
    return finished === (value === "finished");
  }
  const limit = now - Number(value) * 86_400_000;
  if (field === "added") return (link.createdAt || 0) >= limit;
  // Links saved before Tabora kept the last visit count from the day they were saved.
  if (field === "opened") return (link.lastOpenedAt || link.createdAt || 0) < limit;
  return false;
}

// [{ board, link }] for any board. For a self-filling board, "board" is the one that really holds the link.
function boardLinkEntries(state, board, now = Date.now()) {
  if (!board.smart) return ordered(board.links).map((link) => ({ board, link }));
  const { rules } = board.smart;
  const pageOrder = new Map(ordered(state.pages).map((page, index) => [page.id, index]));
  const entries = state.boards
    .filter((item) => !item.smart)
    .sort((a, b) => (pageOrder.get(a.pageId) ?? 0) - (pageOrder.get(b.pageId) ?? 0) || (a.order || 0) - (b.order || 0))
    .flatMap((item) => ordered(item.links).map((link) => ({ board: item, link })))
    .filter(({ link }) => rules.every((rule) => matchesSmartRule(link, rule, now)));
  const fields = new Set(rules.map((rule) => rule.field));
  // The longest forgotten first, or the newest first.
  if (fields.has("opened")) entries.sort((a, b) => (a.link.lastOpenedAt || a.link.createdAt || 0) - (b.link.lastOpenedAt || b.link.createdAt || 0));
  else if (fields.has("added")) entries.sort((a, b) => (b.link.createdAt || 0) - (a.link.createdAt || 0));
  return entries;
}

function createDefaultState() {
  return {
    schemaVersion: TABORA_SCHEMA_VERSION,
    pages: [{ id: "home", name: "Home", order: 0, protected: true }],
    boards: [],
    trash: [],
    recentlyOpened: [],
    moods: [],
    vaults: [],
    settings: {
      activePageId: "home",
      theme: "dark",
      wallpaper: "digital-ocean",
      privacyMode: false,
      incognitoMode: false,
      compactMode: true,
      groupRightTools: false,
      hideExtraBookmarks: false,
      shortenLongTitles: true,
      openLinksInNewTab: false,
      showBookmarkDescriptions: true,
      alwaysShowButtons: true,
      closeTabsAfterSaveAll: false,
      quickSaveDestination: "current-page",
      activeMoodId: "",
      onboardingComplete: false,
      showRecentlyOpened: true,
      openPdfsInReader: true,
      readerCtrlWheelZoom: true,
      lastSaveBoardId: "",
      showHints: true,
      hintsSeen: []
    }
  };
}

function normalizeState(value) {
  const fallback = createDefaultState();
  const state = value && typeof value === "object" ? value : fallback;
  state.schemaVersion = TABORA_SCHEMA_VERSION;
  state.pages = Array.isArray(state.pages) && state.pages.length ? state.pages : fallback.pages;
  state.boards = Array.isArray(state.boards) ? state.boards : [];
  for (const board of state.boards) {
    board.color = TABORA_BOARD_COLORS.includes(board.color) ? board.color : "green";
    board.icon = TABORA_BOARD_ICONS.includes(board.icon) ? board.icon : "folder";
    board.size = TABORA_BOARD_SIZES.includes(board.size) ? board.size : "medium";
    board.pinned = Boolean(board.pinned || board.starred);
    if (board.quickSave) board.quickSave = true;
    else delete board.quickSave;
    board.links = Array.isArray(board.links) ? board.links : [];
    // Never lose links: a board that somehow holds some is an ordinary board.
    const smart = board.links.length ? null : cleanSmart(board.smart);
    if (smart) board.smart = smart;
    else delete board.smart;
    for (const link of board.links) {
      link.health = link.health && typeof link.health === "object" ? link.health : null;
      const pdfInfo = isPdfUrl(link.url) ? cleanPdfInfo(link.pdf?.page, link.pdf?.pages, link.pdf?.zoom, link.pdf?.turn) : null;
      if (pdfInfo) link.pdf = pdfInfo;
      else delete link.pdf;
      const notes = isPdfUrl(link.url) ? cleanAnnotations(link.annotations) : null;
      if (notes) link.annotations = notes;
      else delete link.annotations;
      if (!isValidTimestamp(link.createdAt)) {
        const fromId = timestampFromId(link.id);
        if (fromId) link.createdAt = fromId;
        else delete link.createdAt;
      }
      const tags = cleanTags(link.tags);
      if (tags.length) link.tags = tags;
      else delete link.tags;
      if (!isValidTimestamp(link.lastOpenedAt)) delete link.lastOpenedAt;
    }
  }
  const boardsByPage = new Map(state.pages.map((page) => [page.id, []]));
  for (const board of state.boards) {
    boardsByPage.get(board.pageId)?.push(board);
  }
  for (const page of state.pages) {
    const pageBoards = (boardsByPage.get(page.id) || [])
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    pageBoards.forEach((board, index) => {
      if (!Number.isInteger(board.column)) board.column = index % TABORA_BOARD_COLUMNS;
      board.column = Math.max(0, Math.min(TABORA_BOARD_COLUMNS - 1, board.column));
      if (!Number.isInteger(board.columnOrder)) {
        board.columnOrder = pageBoards.slice(0, index).filter((item) => item.column === board.column).length;
      }
    });
    for (let column = 0; column < TABORA_BOARD_COLUMNS; column += 1) {
      pageBoards
        .filter((board) => board.column === column)
        .sort((a, b) => (a.columnOrder || 0) - (b.columnOrder || 0) || (a.order || 0) - (b.order || 0))
        .forEach((board, index) => { board.columnOrder = index; });
    }
  }
  const trashCutoff = Date.now() - TABORA_TRASH_RETENTION_MS;
  state.trash = (Array.isArray(state.trash) ? state.trash : [])
    .filter((item) => item && typeof item === "object" && !(item.deletedAt && item.deletedAt < trashCutoff));
  state.trash.forEach((item, index) => {
    // Older entries have no id; derive a stable one so the UI and storage agree before the next save.
    if (!item.id) item.id = `trash-${item.deletedAt || 0}-${item.value?.id || index}`;
  });
  state.recentlyOpened = Array.isArray(state.recentlyOpened) ? state.recentlyOpened.slice(0, 50) : [];
  // Versions before tags only kept visits in this list.
  const openedAt = new Map(state.recentlyOpened.map((item) => [item?.linkId, item?.openedAt]));
  for (const board of state.boards) {
    for (const link of board.links) {
      if (!link.lastOpenedAt && isValidTimestamp(openedAt.get(link.id))) link.lastOpenedAt = openedAt.get(link.id);
    }
  }
  state.moods = Array.isArray(state.moods) ? state.moods : [];
  state.vaults = Array.isArray(state.vaults) ? state.vaults : [];
  state.settings = { ...fallback.settings, ...(state.settings || {}) };
  state.settings.hintsSeen = Array.isArray(state.settings.hintsSeen)
    ? [...new Set(state.settings.hintsSeen.filter((id) => typeof id === "string"))].slice(0, 50)
    : [];
  // Organize mode is per-tab and the language picker was never wired up.
  delete state.settings.organizeMode;
  delete state.settings.language;
  if (!state.pages.some((page) => page.id === state.settings.activePageId)) {
    state.settings.activePageId = state.pages[0].id;
  }
  return state;
}

function migrateV1Data(sessions = [], workspaces = []) {
  const state = createDefaultState();
  const workspacePageIds = new Map();

  for (const [index, workspace] of workspaces.entries()) {
    const page = {
      id: workspace.id || makeId("page"),
      name: workspace.name || `Page ${index + 1}`,
      order: index + 1,
      protected: false
    };
    state.pages.push(page);
    workspacePageIds.set(workspace.id, page.id);
  }

  for (const [index, session] of sessions.entries()) {
    const pageId = workspacePageIds.get(session.workspaceId) || "home";
    state.boards.push({
      id: session.id || makeId("board"),
      pageId,
      name: session.name || "Imported session",
      order: state.boards.filter((board) => board.pageId === pageId).length,
      column: index % TABORA_BOARD_COLUMNS,
      columnOrder: Math.floor(index / TABORA_BOARD_COLUMNS),
      starred: Boolean(session.starred),
      pinned: Boolean(session.starred),
      color: "green",
      icon: "folder",
      size: "medium",
      createdAt: session.createdAt || Date.now() + index,
      links: (session.tabs || []).map((tab, linkIndex) => ({
        id: makeId(`link-${linkIndex}`),
        title: tab.title || tab.url || "Untitled link",
        url: tab.url || "",
        favIconUrl: safeFavIconUrl(tab.favIconUrl),
        note: "",
        order: linkIndex,
        createdAt: session.createdAt || Date.now()
      }))
    });
  }

  state.settings.onboardingComplete = state.boards.length > 0;
  return state;
}

async function getTaboraState() {
  const data = await taboraApi.storage.local.get([
    TABORA_STORAGE_KEY,
    "taboraSessions",
    "taboraWorkspaces"
  ]);

  if (data[TABORA_STORAGE_KEY]) return normalizeState(data[TABORA_STORAGE_KEY]);

  const state = migrateV1Data(data.taboraSessions || [], data.taboraWorkspaces || []);
  await taboraApi.storage.local.set({
    [TABORA_STORAGE_KEY]: state,
    taboraV1Backup: {
      sessions: data.taboraSessions || [],
      workspaces: data.taboraWorkspaces || [],
      migratedAt: Date.now()
    },
    taboraNeedsMigration: false
  });
  return state;
}

async function saveTaboraState(state) {
  const normalized = normalizeState(state);
  await taboraApi.storage.local.set({ [TABORA_STORAGE_KEY]: normalized });
  return normalized;
}

// Undo stores what one action changed, not a copy of the whole state, so work saved after the action survives an undo.
// Every item becomes a flat record: boards without their links, links with the id of their board.
function undoRecords(state) {
  const byId = (items, key = "id") => new Map(items.map((item) => [item[key], item]));
  return {
    pages: byId(state.pages),
    boards: byId(state.boards.map(({ links, ...board }) => board)),
    links: byId(state.boards.flatMap((board) => board.links.map((link) => ({ ...link, boardId: board.id })))),
    trash: byId(state.trash),
    recentlyOpened: byId(state.recentlyOpened, "linkId"),
    moods: byId(state.moods),
    vaults: byId(state.vaults),
    settings: new Map([["settings", state.settings]])
  };
}

function sameValue(a, b) {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

// { links: { created: [id], removed: [record], edited: [{ id, fields: [{ key, before, after }] }] }, … }, or null when nothing changed.
// "before" is left out when the field did not exist.
function createUndoChanges(beforeState, afterState) {
  const before = undoRecords(beforeState);
  const after = undoRecords(afterState);
  const changes = {};
  for (const name of Object.keys(before)) {
    const created = [...after[name].keys()].filter((id) => !before[name].has(id));
    const removed = [];
    const edited = [];
    for (const [id, old] of before[name]) {
      const current = after[name].get(id);
      if (!current) { removed.push(old); continue; }
      const fields = [...new Set([...Object.keys(old), ...Object.keys(current)])]
        .filter((key) => !sameValue(old[key], current[key]))
        .map((key) => ({ key, after: current[key] ?? null, ...(old[key] === undefined ? {} : { before: old[key] }) }));
      if (fields.length) edited.push({ id, fields });
    }
    if (created.length || removed.length || edited.length) changes[name] = { created, removed, edited };
  }
  return Object.keys(changes).length ? changes : null;
}

function applyUndoChanges(state, changes) {
  const change = (name) => changes[name] || { created: [], removed: [], edited: [] };
  const findBoard = (id) => state.boards.find((board) => board.id === id);
  const liveLinks = () => new Map(state.boards.flatMap((board) => board.links.map((link) => [link.id, { link, board }])));
  // A field changed again after the action keeps its newer value.
  const revertFields = (item, fields) => {
    for (const field of fields) {
      if (!sameValue(item[field.key], field.after)) continue;
      if (Object.hasOwn(field, "before")) item[field.key] = field.before;
      else delete item[field.key];
    }
  };

  for (const [name, key] of [["pages", "id"], ["boards", "id"], ["trash", "id"], ["recentlyOpened", "linkId"], ["moods", "id"], ["vaults", "id"]]) {
    const live = new Map(state[name].map((item) => [item[key], item]));
    for (const { id, fields } of change(name).edited) if (live.has(id)) revertFields(live.get(id), fields);
    for (const item of change(name).removed) {
      if (!live.has(item[key])) state[name].push(name === "boards" ? { ...item, links: [] } : item);
    }
  }
  for (const { fields } of change("settings").edited) revertFields(state.settings, fields);
  for (const board of state.boards) {
    if (!state.pages.some((page) => page.id === board.pageId)) board.pageId = "home";
  }

  const links = liveLinks();
  for (const { id, fields } of change("links").edited) {
    const entry = links.get(id);
    if (!entry) continue;
    revertFields(entry.link, fields.filter((field) => field.key !== "boardId"));
    const move = fields.find((field) => field.key === "boardId");
    const target = move && entry.board.id === move.after ? findBoard(move.before) : null;
    if (!target) continue;
    entry.board.links = entry.board.links.filter((link) => link.id !== id);
    target.links.push(entry.link);
  }
  for (const { boardId, ...link } of change("links").removed) {
    if (!links.has(link.id)) findBoard(boardId)?.links.push(link);
  }

  // Take back what the action created, but keep boards and pages that hold something added since.
  const createdLinks = new Set(change("links").created);
  const createdBoards = new Set(change("boards").created);
  const createdPages = new Set(change("pages").created);
  for (const board of state.boards) {
    board.links = ordered(board.links.filter((link) => !createdLinks.has(link.id))).map((link, order) => ({ ...link, order }));
  }
  state.boards = state.boards.filter((board) => !createdBoards.has(board.id) || board.links.length);
  state.pages = state.pages.filter((page) => !createdPages.has(page.id) || state.boards.some((board) => board.pageId === page.id));
  const createdMoods = new Set(change("moods").created);
  const createdVaults = new Set(change("vaults").created);
  const createdRecent = new Set(change("recentlyOpened").created);
  state.moods = state.moods.filter((mood) => !createdMoods.has(mood.id));
  state.vaults = state.vaults.filter((vault) => !createdVaults.has(vault.id));
  state.recentlyOpened = state.recentlyOpened.filter((item) => !createdRecent.has(item.linkId))
    .sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0));
  // A trash entry only goes away once its item is really back; its board may have been deleted since.
  const createdTrash = new Set(change("trash").created);
  const restoredLinks = liveLinks();
  const removedIds = new Set([...change("links").removed, ...change("boards").removed].map((item) => item.id));
  state.trash = state.trash.filter((item) => {
    const isBack = restoredLinks.has(item.value?.id) || Boolean(findBoard(item.value?.id));
    return !createdTrash.has(item.id) || (removedIds.has(item.value?.id) && !isBack);
  }).sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
  return state;
}

// Snapshots from version 3.5.1 and older hold a whole old state; restoring one would erase newer work, so they are ignored.
async function getUndoSnapshot() {
  const data = await taboraApi.storage.local.get(TABORA_UNDO_KEY);
  return data[TABORA_UNDO_KEY]?.changes ? data[TABORA_UNDO_KEY] : null;
}

// The dashboard, popup, and background all write the same key, so serialize read-modify-write cycles.
// Web Locks are not re-entrant: never call updateTaboraState from inside an updater.
function withStateLock(task) {
  const locks = globalThis.navigator?.locks;
  return locks ? locks.request(TABORA_STATE_LOCK, task) : task();
}

async function undoLastAction() {
  return withStateLock(async () => {
    const snapshot = await getUndoSnapshot();
    if (!snapshot) return null;
    await saveTaboraState(applyUndoChanges(await getTaboraState(), snapshot.changes));
    await taboraApi.storage.local.remove(TABORA_UNDO_KEY);
    return snapshot.label;
  });
}

async function updateTaboraState(updater, options = {}) {
  return withStateLock(async () => {
    const state = await getTaboraState();
    const before = options.undoLabel ? structuredClone(state) : null;
    const result = await updater(state);
    normalizeState(state);
    const changes = before ? createUndoChanges(before, state) : null;
    await taboraApi.storage.local.set({
      [TABORA_STORAGE_KEY]: state,
      ...(changes ? { [TABORA_UNDO_KEY]: { label: options.undoLabel, changes, savedAt: Date.now() } } : {})
    });
    return { state, result };
  });
}

function ordered(items) {
  return [...items].sort((a, b) => (a.order || 0) - (b.order || 0));
}

function cleanName(value, fallback) {
  return String(value || "").trim().slice(0, 60) || fallback;
}

const TABORA_MAX_LINK_TITLE = 240;

function cleanLinkTitle(value, fallback) {
  return String(value || "").trim().slice(0, TABORA_MAX_LINK_TITLE) || fallback;
}

const TABORA_MAX_PDF_PAGE = 100000;

// "C:\docs\a.pdf", "\\server\share\a.pdf", "/home/me/a.pdf" and "file:///C:/docs/a.pdf" are local paths.
function looksLikeLocalPath(value) {
  return /^["']?(?:[a-z]:[\\/]|\\\\|\/(?!\/)|file:)/i.test(String(value || "").trim());
}

// Only PDF files can be saved from the computer. Anything else on disk is rejected.
function normalizeLocalPdf(value) {
  const text = String(value || "").trim().replace(/^(["'])(.*)\1$/, "$2").trim();
  let href = "";
  if (/^file:/i.test(text)) {
    href = text;
  } else if (/^\/(?!\/)/.test(text)) {
    // Linux and macOS. A backslash there is part of the name, so it is not a separator.
    href = `file://${text.split("/").map(encodeURIComponent).join("/")}`;
  } else {
    const parts = text.replace(/\\/g, "/").split("/");
    const encode = (segments) => segments.map(encodeURIComponent).join("/");
    if (/^[a-z]:$/i.test(parts[0])) {
      href = `file:///${parts[0]}/${encode(parts.slice(1))}`;
    } else if (parts[0] === "" && parts[1] === "" && parts[2] && parts.length > 4) {
      href = `file://${parts[2]}/${encode(parts.slice(3))}`;
    }
  }
  if (!href) return "";
  try {
    const url = new URL(href);
    if (url.protocol !== "file:") return "";
    url.hash = "";
    url.search = "";
    if (/%2f|%5c/i.test(url.pathname)) return "";
    const name = url.pathname.split("/").pop();
    if (!/\.pdf$/i.test(name) || name.length <= 4) return "";
    return url.href.replace(/^file:\/\/\/([a-z]):/, (match, drive) => `file:///${drive.toUpperCase()}:`);
  } catch {
    return "";
  }
}

function isLocalPdfUrl(value) {
  return /^file:/i.test(String(value || ""));
}

// Firefox never lets an extension read or open a file by its path, whatever the permissions say.
function canOpenLocalFiles() {
  return typeof taboraApi.runtime.getBrowserInfo !== "function";
}

function isPdfUrl(value) {
  try {
    return /\.pdf$/i.test(new URL(value).pathname);
  } catch {
    return false;
  }
}

// GitHub, GitLab, Bitbucket and Wikipedia show a web page about the file at an address that ends in ".pdf".
function isPdfWebPage(value) {
  try {
    const { hostname, pathname } = new URL(value);
    if (/^(?:www\.)?github\.com$/i.test(hostname)) return /^\/[^/]+\/[^/]+\/(?:blob|blame|commits)\//.test(pathname);
    if (/^bitbucket\.org$/i.test(hostname)) return /^\/[^/]+\/[^/]+\/src\//.test(pathname);
    if (/(?:^|\.)(?:wikipedia|wikimedia)\.org$/i.test(hostname)) return /^\/wiki\//.test(pathname);
    return /\/-\/(?:blob|blame|commits)\//.test(pathname);
  } catch {
    return false;
  }
}

// Page 1 is the start of the file, so it is never stored as a resume point.
function cleanPdfPage(value) {
  const page = Math.floor(Number(value));
  return Number.isFinite(page) && page > 1 ? Math.min(page, TABORA_MAX_PDF_PAGE) : 0;
}

function cleanPdfPageCount(value) {
  const pages = Math.floor(Number(value));
  return Number.isFinite(pages) && pages >= 1 ? Math.min(pages, TABORA_MAX_PDF_PAGE) : 0;
}

// A zoom you set by hand, in percent. "Fit width" is not stored, because it depends on the window.
function cleanPdfZoom(value) {
  const zoom = Math.round(Number(value));
  return Number.isFinite(zoom) && zoom >= 25 && zoom <= 500 ? zoom : 0;
}

// Pages turned in the reader: { all?, pages? }, in quarter turns to the right (1 to 3).
// "all" is the turn of every page that is not listed; "pages" lists the others by number and may hold 0.
const TABORA_MAX_TURNED_PAGES = 5000;

function cleanPdfTurn(value) {
  const quarter = (turn) => (Number.isInteger(turn) && turn >= 0 && turn <= 3 ? turn : -1);
  const all = Math.max(0, quarter(value?.all));
  const listed = value?.pages && typeof value.pages === "object" && !Array.isArray(value.pages) ? Object.entries(value.pages) : [];
  const pages = Object.fromEntries(listed
    .filter(([page, turn]) => /^[1-9]\d{0,5}$/.test(page) && Number(page) <= TABORA_MAX_PDF_PAGE && quarter(turn) >= 0 && turn !== all)
    .slice(0, TABORA_MAX_TURNED_PAGES));
  const turn = {};
  if (all) turn.all = all;
  if (Object.keys(pages).length) turn.pages = pages;
  return turn.all || turn.pages ? turn : null;
}

// One quarter-turn number per page, and back to the short form with the most common turn as "all".
function pdfTurnList(value, count) {
  const turn = cleanPdfTurn(value);
  return Array.from({ length: count }, (_, index) => turn?.pages?.[index + 1] ?? turn?.all ?? 0);
}

function pdfTurnFromList(list) {
  const counts = [0, 0, 0, 0];
  for (const turn of list) counts[turn] += 1;
  const all = counts.indexOf(Math.max(...counts));
  return cleanPdfTurn({ all, pages: Object.fromEntries(list.flatMap((turn, index) => (turn === all ? [] : [[index + 1, turn]]))) });
}

// link.pdf = { page?, pages?, zoom?, turn? }: where to resume, how long the file is, your zoom, and pages you turned.
function cleanPdfInfo(page, pages, zoom, turned = null) {
  const resume = cleanPdfPage(page);
  const count = cleanPdfPageCount(pages);
  const level = cleanPdfZoom(zoom);
  const info = {};
  if (count) info.pages = count;
  if (resume && (!count || resume <= count)) info.page = resume;
  if (level) info.zoom = level;
  const turn = cleanPdfTurn(turned);
  if (turn) info.turn = turn;
  return info.page || info.pages || info.zoom || info.turn ? info : null;
}

// Highlights and pen strokes drawn in the reader. Positions are fractions of the page width, so they follow any zoom.
const TABORA_HIGHLIGHT_COLORS = ["yellow", "green", "pink", "blue"];
const TABORA_PEN_COLORS = ["ink", "red", "blue", "green"];
const TABORA_MAX_HIGHLIGHTS = 5000;
const TABORA_MAX_HIGHLIGHT_RECTS = 80;
const TABORA_MAX_STROKES = 3000;
const TABORA_MAX_STROKE_POINTS = 4000;
const TABORA_MAX_PINS = 1000;

function cleanUnit(value, max) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.round(Math.min(max, Math.max(0, number)) * 10000) / 10000 : null;
}

function cleanNoteId(value) {
  const id = String(value || "").replace(/[^\w-]/g, "").slice(0, 40);
  return id || makeId("n");
}

function cleanHighlight(item) {
  const page = Math.floor(Number(item?.page));
  if (!(page >= 1 && page <= TABORA_MAX_PDF_PAGE) || !TABORA_HIGHLIGHT_COLORS.includes(item.color)) return null;
  const rects = (Array.isArray(item.rects) ? item.rects : []).slice(0, TABORA_MAX_HIGHLIGHT_RECTS).map((rect) => {
    const [x, y, w, h] = Array.isArray(rect) ? [cleanUnit(rect[0], 2), cleanUnit(rect[1], 40), cleanUnit(rect[2], 2), cleanUnit(rect[3], 2)] : [];
    return [x, y, w, h].every((part) => part !== null && part !== undefined) && w > 0 && h > 0 ? [x, y, w, h] : null;
  }).filter(Boolean);
  if (!rects.length) return null;
  return { id: cleanNoteId(item.id), page, color: item.color, rects, text: String(item.text || "").replace(/\s+/g, " ").trim().slice(0, 200) };
}

function cleanStroke(item) {
  const page = Math.floor(Number(item?.page));
  if (!(page >= 1 && page <= TABORA_MAX_PDF_PAGE) || !TABORA_PEN_COLORS.includes(item.color)) return null;
  const size = cleanUnit(item.size, 0.05);
  const source = Array.isArray(item.points) ? item.points.slice(0, TABORA_MAX_STROKE_POINTS * 2) : [];
  const points = [];
  for (let index = 0; index + 1 < source.length; index += 2) {
    const x = cleanUnit(source[index], 2);
    const y = cleanUnit(source[index + 1], 40);
    if (x === null || y === null) return null;
    points.push(x, y);
  }
  return points.length >= 2 && size ? { id: cleanNoteId(item.id), page, color: item.color, size, points } : null;
}

// A typed note stuck on a page.
function cleanPin(item) {
  const page = Math.floor(Number(item?.page));
  if (!(page >= 1 && page <= TABORA_MAX_PDF_PAGE)) return null;
  const x = cleanUnit(item.x, 2);
  const y = cleanUnit(item.y, 40);
  const text = String(item.text || "").replace(/\r\n?/g, "\n").trim().slice(0, 2000);
  return x === null || y === null || !text ? null : { id: cleanNoteId(item.id), page, x, y, text };
}

// link.annotations = { highlights?, strokes?, pins? }, or null when there is nothing.
function cleanAnnotations(value) {
  if (!value || typeof value !== "object") return null;
  const highlights = (Array.isArray(value.highlights) ? value.highlights : []).slice(0, TABORA_MAX_HIGHLIGHTS).map(cleanHighlight).filter(Boolean);
  const strokes = (Array.isArray(value.strokes) ? value.strokes : []).slice(0, TABORA_MAX_STROKES).map(cleanStroke).filter(Boolean);
  const pins = (Array.isArray(value.pins) ? value.pins : []).slice(0, TABORA_MAX_PINS).map(cleanPin).filter(Boolean);
  const notes = {};
  if (highlights.length) notes.highlights = highlights;
  if (strokes.length) notes.strokes = strokes;
  if (pins.length) notes.pins = pins;
  return notes.highlights || notes.strokes || notes.pins ? notes : null;
}

// What changed between two sets of annotations: { highlights?: { set, remove }, … }, or null.
function annotationChanges(before, after) {
  const changes = {};
  for (const kind of ["highlights", "strokes", "pins"]) {
    const old = new Map((before?.[kind] || []).map((item) => [item.id, JSON.stringify(item)]));
    const items = after?.[kind] || [];
    const ids = new Set(items.map((item) => item.id));
    const set = items.filter((item) => old.get(item.id) !== JSON.stringify(item));
    const remove = [...old.keys()].filter((id) => !ids.has(id));
    if (set.length || remove.length) changes[kind] = { set, remove };
  }
  return Object.keys(changes).length ? changes : null;
}

// The reader saves only its own changes, so two tabs with the same PDF never overwrite each other's notes.
async function updateLinkAnnotations(linkId, changes) {
  return updateTaboraState((state) => {
    const link = state.boards.flatMap((board) => board.links).find((item) => item.id === linkId);
    if (!link || !isPdfUrl(link.url)) return;
    const merged = { ...link.annotations };
    for (const [kind, { set, remove }] of Object.entries(changes)) {
      const items = new Map((merged[kind] || []).map((item) => [item.id, item]));
      for (const id of remove) items.delete(id);
      for (const item of set) items.set(item.id, item);
      merged[kind] = [...items.values()];
    }
    const notes = cleanAnnotations(merged);
    if (notes) link.annotations = notes;
    else delete link.annotations;
  });
}

function readerUrl(link) {
  return taboraApi.runtime.getURL(`reader.html?link=${encodeURIComponent(link.id)}`);
}

// PDFs open in Tabora's reader when it is on; otherwise they open in the browser's viewer at the saved page.
function linkOpenUrl(link, useReader = false) {
  const url = normalizeUrl(link?.url);
  // Someone may have picked the real file for such a page and marked it up, so those links keep the reader.
  const isPage = isPdfWebPage(url) && !link.pdf?.pages && !link.annotations;
  if (url && useReader && isPdfUrl(url) && !isPage && link.id) return readerUrl(link);
  const page = url && isPdfUrl(url) && !isPdfWebPage(url) ? cleanPdfPage(link.pdf?.page) : 0;
  return page ? `${url}#page=${page}` : url;
}

function pdfProgressPercent(link) {
  const page = cleanPdfPage(link?.pdf?.page);
  const pages = cleanPdfPageCount(link?.pdf?.pages);
  return page && pages ? Math.min(100, Math.round((page / pages) * 100)) : 0;
}

function localPdfTitle(url) {
  try {
    return decodeURIComponent(new URL(url).pathname.split("/").pop()).replace(/\.pdf$/i, "") || "PDF";
  } catch {
    return "PDF";
  }
}

function defaultLinkTitle(url) {
  return isLocalPdfUrl(url) ? localPdfTitle(url) : getDomain(url);
}

function linkSubtitle(link) {
  if (link.note) return link.note;
  const page = isPdfUrl(link.url) ? cleanPdfPage(link.pdf?.page) : 0;
  const pages = isPdfUrl(link.url) ? cleanPdfPageCount(link.pdf?.pages) : 0;
  const base = getDomain(link.url);
  if (page) return pages ? `${base} · Page ${page} of ${pages}` : `${base} · Page ${page}`;
  return pages ? `${base} · ${pages} pages` : base;
}

function invalidLinkMessage(value) {
  if (/^["']?~\//.test(String(value || "").trim())) return "Use the full path, such as /home/you/book.pdf";
  return looksLikeLocalPath(value) ? "Only .pdf files can be saved from your computer" : "Enter a valid web address";
}

function normalizeUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (looksLikeLocalPath(raw)) return normalizeLocalPdf(raw);
  // "localhost:3000" looks like a scheme but is a host and port.
  const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(raw) && !/^[^:/]+:\d+(?:[/?#]|$)/.test(raw);
  const candidate = hasScheme ? raw : `https://${raw}`;
  try {
    const url = new URL(candidate);
    if (!['http:', 'https:'].includes(url.protocol)) return "";
    // Chromium percent-encodes spaces in hosts, so "meeting notes" would otherwise become a link.
    if (!url.hostname || /[%\s]/.test(url.hostname)) return "";
    // Without a scheme, a bare word ("hello") is text, not an address.
    const isIp = /^\[|^\d{1,3}(\.\d{1,3}){3}$/.test(url.hostname);
    if (!hasScheme && !url.hostname.includes(".") && url.hostname !== "localhost" && !isIp) return "";
    return url.href;
  } catch {
    return "";
  }
}

function safeFavIconUrl(value) {
  const raw = String(value || "").trim();
  if (!raw || raw.length > TABORA_MAX_FAVICON_LENGTH) return "";
  if (/^data:image\/(png|gif|jpeg|webp|x-icon|vnd\.microsoft\.icon);base64,/i.test(raw)) return raw;
  try {
    const url = new URL(raw);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function getDomain(value) {
  if (isLocalPdfUrl(value)) return "Local PDF";
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return "Invalid URL";
  }
}

function sharedLinkSnapshot(link, index) {
  const url = normalizeUrl(link?.url);
  // Paths on this computer never leave it.
  if (!url || isLocalPdfUrl(url)) return null;
  const tags = cleanTags(link.tags);
  return {
    title: cleanLinkTitle(link.title, getDomain(url)),
    url,
    favIconUrl: safeFavIconUrl(link.favIconUrl),
    note: String(link.note || "").trim().slice(0, 2000),
    ...(tags.length ? { tags } : {}),
    order: index
  };
}

function sharedBoardSnapshot(board, index = 0) {
  const links = (Array.isArray(board?.links) ? board.links : [])
    .map(sharedLinkSnapshot)
    .filter(Boolean)
    .sort((a, b) => a.order - b.order)
    .map((link, linkIndex) => ({ ...link, order: linkIndex }));
  const smart = links.length ? null : cleanSmart(board?.smart);
  return {
    name: cleanName(board?.name, `Shared Board ${index + 1}`),
    color: TABORA_BOARD_COLORS.includes(board?.color) ? board.color : "green",
    icon: TABORA_BOARD_ICONS.includes(board?.icon) ? board.icon : "folder",
    size: TABORA_BOARD_SIZES.includes(board?.size) ? board.size : "medium",
    pinned: Boolean(board?.pinned),
    column: Math.max(0, Math.min(TABORA_BOARD_COLUMNS - 1, Number(board?.column) || 0)),
    columnOrder: Math.max(0, Number(board?.columnOrder) || 0),
    ...(smart ? { smart } : {}),
    links
  };
}

function createTaboraBoardPackage(board) {
  return {
    format: TABORA_SHARE_FORMAT,
    version: TABORA_SHARE_VERSION,
    type: "board",
    exportedAt: new Date().toISOString(),
    board: sharedBoardSnapshot(board)
  };
}

function createTaboraPagePackage(page, boards) {
  return {
    format: TABORA_SHARE_FORMAT,
    version: TABORA_SHARE_VERSION,
    type: "page",
    exportedAt: new Date().toISOString(),
    page: { name: cleanName(page?.name, "Shared Page") },
    boards: ordered(Array.isArray(boards) ? boards : [])
      .sort((a, b) => a.column - b.column || a.columnOrder - b.columnOrder)
      .map(sharedBoardSnapshot)
  };
}

function assertSharedLinkLimit(board) {
  if (Array.isArray(board?.links) && board.links.length > TABORA_MAX_SHARED_LINKS) throw new Error("Too many shared links");
}

function parseTaboraPackage(value) {
  if (!value || typeof value !== "object" || value.format !== TABORA_SHARE_FORMAT || value.version !== TABORA_SHARE_VERSION) {
    throw new Error("Unsupported Tabora package");
  }
  if (value.type === "board") {
    if (!value.board || typeof value.board !== "object") throw new Error("Missing shared board");
    assertSharedLinkLimit(value.board);
    return { type: "board", board: sharedBoardSnapshot(value.board) };
  }
  if (value.type === "page") {
    if (!value.page || typeof value.page !== "object" || !Array.isArray(value.boards)) throw new Error("Missing shared page");
    if (value.boards.length > 100) throw new Error("Too many shared boards");
    value.boards.forEach(assertSharedLinkLimit);
    return {
      type: "page",
      page: { name: cleanName(value.page.name, "Shared Page") },
      boards: value.boards.map(sharedBoardSnapshot)
    };
  }
  throw new Error("Unknown Tabora package type");
}

async function importTaboraPackage(value, destinationPageId) {
  const shared = parseTaboraPackage(value);
  return updateTaboraState((state) => {
    let page;
    if (shared.type === "page") {
      page = {
        id: makeId("page"),
        name: cleanName(shared.page.name, "Shared Page"),
        order: state.pages.length,
        protected: false
      };
      state.pages.push(page);
    } else {
      page = state.pages.find((item) => item.id === destinationPageId)
        || state.pages.find((item) => item.id === state.settings.activePageId)
        || state.pages[0];
    }

    const sharedBoards = shared.type === "board" ? [shared.board] : shared.boards;
    const existingBoards = state.boards.filter((board) => board.pageId === page.id);
    const boardsByColumn = new Map(Array.from({ length: TABORA_BOARD_COLUMNS }, (_, column) => [column, []]));
    for (const board of existingBoards) boardsByColumn.get(board.column)?.push(board);

    const importedBoards = sharedBoards.map((source, index) => {
      const column = source.column;
      const columnBoards = boardsByColumn.get(column);
      const columnOrder = shared.type === "page" && columnBoards.length === 0
        ? source.columnOrder
        : columnBoards.length;
      const board = {
        id: makeId("board"),
        pageId: page.id,
        name: source.name,
        order: existingBoards.length + index,
        column,
        columnOrder,
        starred: false,
        pinned: source.pinned,
        color: source.color,
        icon: source.icon,
        size: source.size,
        ...(source.smart ? { smart: source.smart } : {}),
        createdAt: Date.now() + index,
        links: source.links.map((link, linkIndex) => ({ ...link, id: makeId("link"), order: linkIndex, createdAt: Date.now() }))
      };
      columnBoards.push(board);
      state.boards.push(board);
      return board;
    });
    state.settings.activePageId = page.id;
    return {
      type: shared.type,
      page,
      boardCount: importedBoards.length,
      linkCount: importedBoards.reduce((count, board) => count + board.links.length, 0)
    };
  }, { undoLabel: shared.type === "page" ? "Shared page import" : "Shared board import" });
}

const TABORA_ID_PATTERN = /^[\w.-]{1,120}$/;

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseTaboraBackup(value) {
  if (!isRecord(value) || !Array.isArray(value.pages) || !Array.isArray(value.boards)) {
    throw new Error("Unsupported Tabora backup");
  }
  const backup = structuredClone(value);
  backup.pages = backup.pages
    .filter((page) => isRecord(page) && TABORA_ID_PATTERN.test(String(page.id)))
    .map((page, index) => ({
      id: String(page.id),
      name: cleanName(page.name, `Page ${index + 1}`),
      order: Number.isFinite(page.order) ? page.order : index,
      protected: page.id === "home"
    }));
  if (!backup.pages.some((page) => page.id === "home")) backup.pages.unshift(createDefaultState().pages[0]);
  const pageIds = new Set(backup.pages.map((page) => page.id));
  backup.boards = backup.boards
    .filter((board) => isRecord(board) && TABORA_ID_PATTERN.test(String(board.id)) && pageIds.has(board.pageId))
    .map((board) => ({
      ...board,
      id: String(board.id),
      name: cleanName(board.name, "Restored Board"),
      links: (Array.isArray(board.links) ? board.links : [])
        .filter((link) => isRecord(link) && normalizeUrl(link.url))
        .map((link, index) => ({
          ...link,
          id: TABORA_ID_PATTERN.test(String(link.id)) ? String(link.id) : makeId("link"),
          title: cleanLinkTitle(link.title, defaultLinkTitle(normalizeUrl(link.url))),
          url: normalizeUrl(link.url),
          favIconUrl: safeFavIconUrl(link.favIconUrl),
          note: String(link.note || "").trim().slice(0, 2000),
          order: Number.isFinite(link.order) ? link.order : index
        }))
    }));
  for (const key of ["trash", "recentlyOpened", "moods", "vaults"]) {
    backup[key] = Array.isArray(backup[key]) ? backup[key].filter(isRecord) : [];
  }
  backup.settings = isRecord(backup.settings) ? backup.settings : {};
  return normalizeState(backup);
}

async function restoreTaboraBackup(value) {
  const backup = parseTaboraBackup(value);
  return updateTaboraState((state) => {
    for (const key of ["pages", "boards", "trash", "recentlyOpened", "moods", "vaults", "settings"]) {
      state[key] = backup[key];
    }
    return {
      pageCount: backup.pages.length,
      boardCount: backup.boards.length,
      linkCount: backup.boards.reduce((count, board) => count + board.links.length, 0)
    };
  }, { undoLabel: "Backup restore" });
}

async function addPage(name) {
  return updateTaboraState((state) => {
    const page = {
      id: makeId("page"),
      name: cleanName(name, "New Page"),
      order: state.pages.length,
      protected: false
    };
    state.pages.push(page);
    state.settings.activePageId = page.id;
    return page;
  });
}

async function renamePage(pageId, name) {
  return updateTaboraState((state) => {
    const page = state.pages.find((item) => item.id === pageId);
    if (page) page.name = cleanName(name, page.name);
  });
}

// Restore points: copies of the workspace (not the preferences) kept in this browser profile.
// The list and each copy have their own storage key, so listing them stays cheap.
const TABORA_RESTORE_INDEX_KEY = "taboraRestoreIndex";
const TABORA_RESTORE_POINT_PREFIX = "taboraRestorePoint:";
const TABORA_MAX_RESTORE_POINTS = 10;
const TABORA_RESTORE_FIELDS = ["pages", "boards", "trash", "recentlyOpened", "moods", "vaults"];

async function readRestoreIndex() {
  const index = (await taboraApi.storage.local.get(TABORA_RESTORE_INDEX_KEY))[TABORA_RESTORE_INDEX_KEY];
  return { checkedDay: String(index?.checkedDay || ""), points: Array.isArray(index?.points) ? index.points.filter(isRecord) : [] };
}

async function readRestorePoint(id) {
  const key = TABORA_RESTORE_POINT_PREFIX + id;
  return (await taboraApi.storage.local.get(key))[key] || null;
}

async function listRestorePoints() {
  return (await readRestoreIndex()).points;
}

// Opening links is not a change worth a new copy.
function restoreFingerprint(data) {
  const fields = TABORA_RESTORE_FIELDS.filter((key) => key !== "recentlyOpened").map((key) => data[key]);
  return JSON.stringify(fields, (key, value) => (key === "lastUsedAt" ? undefined : value));
}

function restoreCounts(data) {
  return { pages: data.pages.length, boards: data.boards.length, links: data.boards.reduce((count, board) => count + board.links.length, 0) };
}

// Call inside withStateLock. Returns null when nothing changed since the newest point.
async function writeRestorePoint(state, reason, checkedDay = "") {
  const index = await readRestoreIndex();
  if (checkedDay) index.checkedDay = checkedDay;
  const data = Object.fromEntries(TABORA_RESTORE_FIELDS.map((key) => [key, state[key]]));
  const newest = index.points[0] && await readRestorePoint(index.points[0].id);
  if (newest && restoreFingerprint(newest.data) === restoreFingerprint(data)) {
    if (checkedDay) await taboraApi.storage.local.set({ [TABORA_RESTORE_INDEX_KEY]: index });
    return null;
  }
  const point = { id: makeId("restore"), createdAt: Date.now(), reason, ...restoreCounts(data) };
  const removed = index.points.slice(TABORA_MAX_RESTORE_POINTS - 1);
  index.points = [point, ...index.points.slice(0, TABORA_MAX_RESTORE_POINTS - 1)];
  await taboraApi.storage.local.set({ [TABORA_RESTORE_POINT_PREFIX + point.id]: { data }, [TABORA_RESTORE_INDEX_KEY]: index });
  if (removed.length) await taboraApi.storage.local.remove(removed.map((item) => TABORA_RESTORE_POINT_PREFIX + item.id));
  return point;
}

async function createRestorePoint(reason = "manual") {
  return withStateLock(async () => writeRestorePoint(await getTaboraState(), reason));
}

async function ensureDailyRestorePoint(now = new Date()) {
  const today = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  if ((await readRestoreIndex()).checkedDay === today) return null;
  return withStateLock(async () => {
    // Another tab may have done it while this one waited.
    if ((await readRestoreIndex()).checkedDay === today) return null;
    const state = await getTaboraState();
    return state.boards.length || state.vaults.length ? writeRestorePoint(state, "daily", today) : null;
  });
}

// Goes back to a point and first saves how things are now. Preferences stay as they are.
async function restoreFromPoint(id) {
  return withStateLock(async () => {
    const point = await readRestorePoint(id);
    if (!point) return null;
    const state = await getTaboraState();
    const before = structuredClone(state);
    const restored = parseTaboraBackup({ ...point.data, settings: state.settings });
    await writeRestorePoint(before, "restore");

    // A page that was locked after this point was taken out of it. If it is unlocked now, keep it.
    const locked = new Set(point.lockedPageIds || []);
    const pageIds = new Set(restored.pages.map((page) => page.id));
    const boardIds = new Set(restored.boards.map((board) => board.id));
    const linkIds = new Set(restored.boards.flatMap((board) => board.links.map((link) => link.id)));
    const keptPages = state.pages.filter((page) => locked.has(page.id) && !pageIds.has(page.id));
    const keptIds = new Set(keptPages.map((page) => page.id));
    const keptBoards = state.boards.filter((board) => keptIds.has(board.pageId) && !boardIds.has(board.id))
      .map((board) => ({ ...board, links: board.links.filter((link) => !linkIds.has(link.id)) }));
    // Never lose a vault: its page exists nowhere else. The current one wins over an older copy of the same page.
    const vaultPages = new Set(state.vaults.map((vault) => vault.pageId).filter(Boolean));
    const vaultIds = new Set(state.vaults.map((vault) => vault.id));
    const olderVaults = restored.vaults.filter((vault) => !vaultIds.has(vault.id) && !vaultPages.has(vault.pageId) && !keptIds.has(vault.pageId));

    for (const key of TABORA_RESTORE_FIELDS) state[key] = restored[key];
    state.pages = [...restored.pages, ...keptPages];
    state.boards = [...restored.boards, ...keptBoards];
    state.vaults = [...before.vaults, ...olderVaults];
    if (!state.pages.some((page) => page.id === state.settings.activePageId)) state.settings.activePageId = "home";
    normalizeState(state);
    await taboraApi.storage.local.set({
      [TABORA_STORAGE_KEY]: state,
      [TABORA_UNDO_KEY]: { label: "Restore", changes: createUndoChanges(before, state), savedAt: Date.now() }
    });
    return { state, ...restoreCounts(state) };
  });
}

// Call inside updateTaboraState when a page is locked: older points would still hold it in plain text.
async function removeLockedPageFromRestorePoints(pageId, boards, trash = []) {
  const index = await readRestoreIndex();
  const trashed = trash.map((entry) => entry.value).filter(Boolean);
  const boardIds = new Set([...boards, ...trashed].map((item) => item.id));
  const linkIds = new Set([...boards, ...trashed].flatMap((item) => (Array.isArray(item.links) ? item.links : [item])).map((link) => link.id));
  const belongs = (board) => board.pageId === pageId || boardIds.has(board.id);
  const withoutLinks = (board) => ({ ...board, links: (board.links || []).filter((link) => !linkIds.has(link.id)) });
  const changes = {};
  for (const item of index.points) {
    const point = await readRestorePoint(item.id);
    if (!point) continue;
    const { data } = point;
    data.pages = data.pages.filter((page) => page.id !== pageId);
    data.boards = data.boards.filter((board) => !belongs(board)).map(withoutLinks);
    data.trash = data.trash
      .filter((entry) => entry.pageId !== pageId && !boardIds.has(entry.boardId) && !belongs(entry.value || {}) && !linkIds.has(entry.value?.id))
      .map((entry) => (Array.isArray(entry.value?.links) ? { ...entry, value: withoutLinks(entry.value) } : entry));
    data.recentlyOpened = data.recentlyOpened.filter((entry) => entry.pageId !== pageId && !boardIds.has(entry.boardId) && !linkIds.has(entry.linkId));
    point.lockedPageIds = [...new Set([...(point.lockedPageIds || []), pageId])];
    Object.assign(item, restoreCounts(data));
    changes[TABORA_RESTORE_POINT_PREFIX + item.id] = point;
  }
  if (Object.keys(changes).length) await taboraApi.storage.local.set({ ...changes, [TABORA_RESTORE_INDEX_KEY]: index });
}

async function deletePage(pageId) {
  return updateTaboraState((state) => {
    const page = state.pages.find((item) => item.id === pageId);
    if (!page || page.protected) return false;
    const removedBoards = state.boards.filter((board) => board.pageId === pageId);
    for (const board of removedBoards) {
      state.trash.unshift(createTrashEntry({ type: "board", value: board, pageName: page.name }));
    }
    state.boards = state.boards.filter((board) => board.pageId !== pageId);
    state.pages = state.pages.filter((item) => item.id !== pageId);
    state.settings.activePageId = "home";
    return true;
  }, { undoLabel: "Page deletion" });
}

async function addBoard(pageId, name, links = [], placement = null, customization = null) {
  return updateTaboraState((state) => {
    const board = createBoardInState(state, pageId, name, links, placement);
    if (customization) applyBoardCustomization(board, customization);
    return board;
  });
}

async function importLinkGroups(pageId, groups) {
  return updateTaboraState((state) => {
    const created = groups.map((group) => createBoardInState(state, pageId, group.name, group.links));
    // Drop boards whose links were all already saved elsewhere.
    const emptyIds = new Set(created.filter((board) => !board.links.length).map((board) => board.id));
    state.boards = state.boards.filter((board) => !emptyIds.has(board.id));
    const boards = created.filter((board) => !emptyIds.has(board.id));
    return { boardCount: boards.length, linkCount: boards.reduce((count, board) => count + board.links.length, 0) };
  }, { undoLabel: "Link import" });
}

async function ensureQuickSaveBoard(pageId) {
  return updateTaboraState((state) => {
    const page = state.pages.find((item) => item.id === pageId) || state.pages[0];
    const pageBoards = state.boards.filter((item) => item.pageId === page.id && !item.smart);
    // Older versions found this board by name, so adopt a legacy "Quick Saves" board once.
    const board = pageBoards.find((item) => item.quickSave)
      || pageBoards.find((item) => item.name === TABORA_QUICK_SAVE_BOARD_NAME)
      || createBoardInState(state, page.id, TABORA_QUICK_SAVE_BOARD_NAME);
    board.quickSave = true;
    return board;
  });
}

// Saved links are unique across all pages; shared packages, rooms, and backups are copied as-is.
function createBoardInState(state, pageId, name, links = [], placement = null) {
  const page = state.pages.find((item) => item.id === pageId) || state.pages[0];
  const pageBoards = ordered(state.boards.filter((item) => item.pageId === page.id));
  const isFirstBoard = pageBoards.length === 0;
  const requestedColumn = isFirstBoard ? 0 : typeof placement === "object" && placement !== null ? placement.column : pageBoards.length % TABORA_BOARD_COLUMNS;
  const column = Math.max(0, Math.min(TABORA_BOARD_COLUMNS - 1, Number(requestedColumn) || 0));
  const columnBoards = pageBoards.filter((item) => item.column === column).sort((a, b) => (a.columnOrder || 0) - (b.columnOrder || 0));
  const requestedOrder = isFirstBoard ? 0 : typeof placement === "object" && placement !== null ? placement.order : columnBoards.length;
  const columnOrder = Math.max(0, Math.min(Number(requestedOrder) || 0, columnBoards.length));
  for (const item of columnBoards) {
    if ((item.columnOrder || 0) >= columnOrder) item.columnOrder += 1;
  }
  const savedUrls = new Set(state.boards.flatMap((item) => item.links.map((link) => normalizeUrl(link.url))));
  const board = {
    id: makeId("board"),
    pageId: page.id,
    name: cleanName(name, "New Board"),
    order: pageBoards.length,
    column,
    columnOrder,
    starred: false,
    pinned: false,
    color: "green",
    icon: "folder",
    size: "medium",
    createdAt: Date.now(),
    links: links
      .map((link) => ({
        id: link.id || makeId("link"),
        title: cleanLinkTitle(link.title, defaultLinkTitle(normalizeUrl(link.url))),
        url: normalizeUrl(link.url),
        favIconUrl: safeFavIconUrl(link.favIconUrl),
        note: String(link.note || "").trim().slice(0, 2000),
        createdAt: Date.now()
      }))
      .filter((link) => {
        if (!link.url || savedUrls.has(link.url)) return false;
        savedUrls.add(link.url);
        return true;
      })
      .map((link, index) => ({ ...link, order: index }))
  };
  state.boards.push(board);
  return board;
}

function applyBoardCustomization(board, values = {}) {
  if (values.name !== undefined) board.name = cleanName(values.name, board.name);
  if (TABORA_BOARD_COLORS.includes(values.color)) board.color = values.color;
  if (TABORA_BOARD_ICONS.includes(values.icon)) board.icon = values.icon;
  if (TABORA_BOARD_SIZES.includes(values.size)) board.size = values.size;
  if (values.pinned !== undefined) board.pinned = Boolean(values.pinned);
  const smart = board.links.length ? null : cleanSmart(values.smart);
  if (smart) board.smart = smart;
  return board;
}

function createTrashEntry(fields) {
  return { id: makeId("trash"), deletedAt: Date.now(), ...fields };
}

async function renameBoard(boardId, name) {
  return updateTaboraState((state) => {
    const board = state.boards.find((item) => item.id === boardId);
    if (board) board.name = cleanName(name, board.name);
  });
}

async function customizeBoard(boardId, values = {}) {
  return updateTaboraState((state) => {
    const board = state.boards.find((item) => item.id === boardId);
    return board ? applyBoardCustomization(board, values) : null;
  }, { undoLabel: "Board customization" });
}

async function moveBoard(boardId, pageId) {
  return updateTaboraState((state) => {
    const board = state.boards.find((item) => item.id === boardId);
    if (!board || !state.pages.some((page) => page.id === pageId)) return;
    board.pageId = pageId;
    board.order = state.boards.filter((item) => item.pageId === pageId).length;
    const destinationBoards = state.boards.filter((item) => item.pageId === pageId && item.id !== board.id);
    board.column = destinationBoards.length % TABORA_BOARD_COLUMNS;
    board.columnOrder = destinationBoards.filter((item) => item.column === board.column).length;
  }, { undoLabel: "Board move" });
}

async function deleteBoard(boardId) {
  return updateTaboraState((state) => {
    const board = state.boards.find((item) => item.id === boardId);
    if (!board) return;
    const page = state.pages.find((item) => item.id === board.pageId);
    state.trash.unshift(createTrashEntry({ type: "board", value: structuredClone(board), pageName: page?.name || "Home" }));
    state.boards = state.boards.filter((item) => item.id !== boardId);
  }, { undoLabel: "Board deletion" });
}

async function restoreTrashItem(trashId) {
  return updateTaboraState((state) => {
    const index = state.trash.findIndex((entry) => entry.id === trashId);
    if (index < 0) return null;
    const [item] = state.trash.splice(index, 1);
    if (item.type === "link") {
      let board = state.boards.find((entry) => entry.id === item.boardId);
      if (!board || board.smart) {
        const pageId = state.pages.some((page) => page.id === item.pageId) ? item.pageId : "home";
        const pageBoards = state.boards.filter((entry) => entry.pageId === pageId);
        board = {
          id: makeId("board"),
          pageId,
          name: cleanName(item.boardName, "Restored bookmarks"),
          order: pageBoards.length,
          column: pageBoards.length % TABORA_BOARD_COLUMNS,
          columnOrder: pageBoards.filter((entry) => entry.column === pageBoards.length % TABORA_BOARD_COLUMNS).length,
          starred: false,
          pinned: false,
          color: "green",
          icon: "folder",
          size: "medium",
          createdAt: Date.now(),
          links: []
        };
        state.boards.push(board);
      }
      const link = structuredClone(item.value);
      link.order = board.links.length;
      board.links.push(link);
      return item;
    }
    if (item.type !== "board") return item;
    const board = item.value;
    if (!state.pages.some((page) => page.id === board.pageId)) board.pageId = "home";
    board.order = state.boards.filter((entry) => entry.pageId === board.pageId).length;
    const destinationBoards = state.boards.filter((entry) => entry.pageId === board.pageId);
    board.column = destinationBoards.length % TABORA_BOARD_COLUMNS;
    board.columnOrder = destinationBoards.filter((entry) => entry.column === board.column).length;
    state.boards.push(board);
    return item;
  });
}

async function emptyTrash() {
  return updateTaboraState((state) => {
    state.trash = [];
  });
}

async function deleteTrashItem(trashId) {
  return updateTaboraState((state) => {
    state.trash = state.trash.filter((entry) => entry.id !== trashId);
  });
}

async function addLink(boardId, values) {
  const url = normalizeUrl(values.url);
  if (!url) return { state: await getTaboraState(), result: null };
  return updateTaboraState((state) => {
    const board = state.boards.find((item) => item.id === boardId);
    if (!board || board.smart) return null;
    const duplicate = findDuplicateLink(state, url);
    if (duplicate) return { duplicate: true, ...duplicate };
    const link = {
      id: makeId("link"),
      title: cleanLinkTitle(values.title, defaultLinkTitle(url)),
      url,
      favIconUrl: safeFavIconUrl(values.favIconUrl),
      note: String(values.note || "").trim().slice(0, 2000),
      order: board.links.length,
      createdAt: Date.now()
    };
    const pdfInfo = isPdfUrl(url) ? cleanPdfInfo(values.pdfPage, 0) : null;
    if (pdfInfo) link.pdf = pdfInfo;
    const tags = cleanTags(values.tags);
    if (tags.length) link.tags = tags;
    board.links.push(link);
    board.lastUsedAt = Date.now();
    return link;
  });
}

async function updateLink(boardId, linkId, values) {
  return updateTaboraState((state) => {
    const board = state.boards.find((item) => item.id === boardId);
    const link = board?.links.find((item) => item.id === linkId);
    if (!link) return;
    const url = normalizeUrl(values.url);
    const duplicate = url ? findDuplicateLink(state, url, linkId) : null;
    if (duplicate) return { duplicate: true, ...duplicate };
    if (url && url !== link.url) {
      link.url = url;
      // The last check was about the old address.
      link.health = null;
    }
    link.title = cleanLinkTitle(values.title, link.title);
    link.note = String(values.note || "").trim().slice(0, 2000);
    if (Object.hasOwn(values, "favIconUrl")) link.favIconUrl = safeFavIconUrl(values.favIconUrl);
    if (Object.hasOwn(values, "tags")) link.tags = cleanTags(values.tags);
    const pdfInfo = isPdfUrl(link.url) ? cleanPdfInfo(Object.hasOwn(values, "pdfPage") ? values.pdfPage : link.pdf?.page, link.pdf?.pages, link.pdf?.zoom, link.pdf?.turn) : null;
    if (pdfInfo) link.pdf = pdfInfo;
    else delete link.pdf;
  });
}

// The reader calls this as you read. Page 1 clears the resume point but keeps the page count.
// zoom is the percent you set by hand, or 0 for "fit width". Leave turn out to keep the saved one; null clears it.
async function setLinkPdfProgress(linkId, page, pages, zoom = 0, turn = undefined) {
  return updateTaboraState((state) => {
    const link = state.boards.flatMap((board) => board.links).find((item) => item.id === linkId);
    if (!link || !isPdfUrl(link.url)) return;
    const info = cleanPdfInfo(page, pages, zoom, turn === undefined ? link.pdf?.turn : turn);
    if (info) link.pdf = info;
    else delete link.pdf;
  });
}

async function deleteLink(boardId, linkId) {
  return updateTaboraState((state) => {
    const board = state.boards.find((item) => item.id === boardId);
    const link = board?.links.find((item) => item.id === linkId);
    if (!board || !link) return;
    const page = state.pages.find((item) => item.id === board.pageId);
    state.trash.unshift(createTrashEntry({
      type: "link",
      value: structuredClone(link),
      boardId: board.id,
      boardName: board.name,
      pageId: board.pageId,
      pageName: page?.name || "Home"
    }));
    board.links = board.links.filter((item) => item.id !== linkId);
    board.links.forEach((item, index) => { item.order = index; });
  }, { undoLabel: "Bookmark deletion" });
}

function findDuplicateLink(state, value, excludeLinkId = "") {
  const url = normalizeUrl(value);
  if (!url) return null;
  for (const board of state.boards) {
    const link = board.links.find((item) => item.id !== excludeLinkId && normalizeUrl(item.url) === url);
    if (!link) continue;
    const page = state.pages.find((item) => item.id === board.pageId);
    return { link, board, page };
  }
  return null;
}

async function recordLinkOpened(boardId, linkId) {
  return updateTaboraState((state) => {
    const board = state.boards.find((item) => item.id === boardId);
    const link = board?.links.find((item) => item.id === linkId);
    if (!board || !link) return;
    const page = state.pages.find((item) => item.id === board.pageId);
    state.recentlyOpened = state.recentlyOpened.filter((item) => item.linkId !== linkId);
    state.recentlyOpened.unshift({
      linkId,
      boardId,
      pageId: board.pageId,
      title: link.title,
      url: link.url,
      boardName: board.name,
      pageName: page?.name || "Home",
      openedAt: Date.now()
    });
    state.recentlyOpened = state.recentlyOpened.slice(0, 50);
    link.lastOpenedAt = Date.now();
    board.lastUsedAt = Date.now();
  });
}

// "Open all" counts as a visit, but does not fill the Recently opened list.
async function recordLinksOpened(linkIds) {
  const ids = new Set(linkIds);
  return updateTaboraState((state) => {
    for (const board of state.boards) for (const link of board.links) if (ids.has(link.id)) link.lastOpenedAt = Date.now();
  });
}

async function setLinkHealth(boardId, linkId, health) {
  return updateTaboraState((state) => {
    const link = state.boards.find((board) => board.id === boardId)?.links.find((item) => item.id === linkId);
    if (link) link.health = health;
  });
}

async function reorderBoard(boardId, beforeBoardId) {
  return updateTaboraState((state) => {
    const board = state.boards.find((item) => item.id === boardId);
    const target = state.boards.find((item) => item.id === beforeBoardId);
    if (!board || !target || board.pageId !== target.pageId || board.id === target.id) return;
    const sourceColumn = board.column;
    const list = state.boards
      .filter((item) => item.pageId === board.pageId && item.column === target.column && item.id !== board.id)
      .sort((a, b) => (a.columnOrder || 0) - (b.columnOrder || 0));
    const targetIndex = list.findIndex((item) => item.id === target.id);
    list.splice(targetIndex, 0, board);
    board.column = target.column;
    list.forEach((item, index) => { item.columnOrder = index; });
    state.boards
      .filter((item) => item.pageId === board.pageId && item.column === sourceColumn && item.id !== board.id)
      .sort((a, b) => (a.columnOrder || 0) - (b.columnOrder || 0))
      .forEach((item, index) => { item.columnOrder = index; });
  }, { undoLabel: "Board reorder" });
}

async function moveBoardToColumn(boardId, column) {
  return updateTaboraState((state) => {
    const board = state.boards.find((item) => item.id === boardId);
    if (!board) return;
    const sourceColumn = board.column;
    const destinationColumn = Math.max(0, Math.min(TABORA_BOARD_COLUMNS - 1, Number(column) || 0));
    const destination = state.boards.filter((item) => item.pageId === board.pageId && item.column === destinationColumn && item.id !== board.id);
    board.column = destinationColumn;
    board.columnOrder = destination.length;
    state.boards
      .filter((item) => item.pageId === board.pageId && item.column === sourceColumn && item.id !== board.id)
      .sort((a, b) => (a.columnOrder || 0) - (b.columnOrder || 0))
      .forEach((item, index) => { item.columnOrder = index; });
  }, { undoLabel: "Board move" });
}

async function moveLink(linkId, fromBoardId, toBoardId, beforeLinkId = null) {
  return updateTaboraState((state) => {
    const source = state.boards.find((board) => board.id === fromBoardId);
    const target = state.boards.find((board) => board.id === toBoardId);
    const link = source?.links.find((item) => item.id === linkId);
    if (!source || !target || target.smart || !link) return;
    source.links = source.links.filter((item) => item.id !== linkId);
    const targetLinks = ordered(target.links.filter((item) => item.id !== linkId));
    const targetIndex = beforeLinkId ? targetLinks.findIndex((item) => item.id === beforeLinkId) : targetLinks.length;
    targetLinks.splice(targetIndex < 0 ? targetLinks.length : targetIndex, 0, link);
    source.links.forEach((item, index) => { item.order = index; });
    target.links = targetLinks.map((item, index) => ({ ...item, order: index }));
  }, { undoLabel: "Bookmark move" });
}

// Undo one organize session without discarding changes saved elsewhere meanwhile.
function revertOrganizeChanges(state, snapshot, deletedLinkIds = new Set()) {
  const currentBoards = new Map(state.boards.map((board) => [board.id, board]));
  const currentLinks = new Map(state.boards.flatMap((board) => board.links.map((link) => [link.id, link])));
  const trashedLinks = new Map(state.trash
    .filter((entry) => entry.type === "link" && deletedLinkIds.has(entry.value?.id))
    .map((entry) => [entry.value.id, entry.value]));
  const placedLinkIds = new Set();
  const restoredBoardLinks = new Map();
  for (const snapshotBoard of snapshot.boards) {
    const board = currentBoards.get(snapshotBoard.id);
    if (!board) continue;
    board.column = snapshotBoard.column;
    board.columnOrder = snapshotBoard.columnOrder;
    board.order = snapshotBoard.order;
    const links = ordered(snapshotBoard.links)
      .map((link) => currentLinks.get(link.id) || trashedLinks.get(link.id))
      .filter(Boolean);
    for (const link of links) placedLinkIds.add(link.id);
    restoredBoardLinks.set(board.id, links);
  }
  for (const board of state.boards) {
    const otherLinks = ordered(board.links).filter((link) => !placedLinkIds.has(link.id));
    board.links = [...(restoredBoardLinks.get(board.id) || []), ...otherLinks]
      .map((link, index) => ({ ...link, order: index }));
  }
  state.trash = state.trash.filter((entry) => !(entry.type === "link" && placedLinkIds.has(entry.value?.id) && deletedLinkIds.has(entry.value.id)));
  return state;
}

async function setSetting(key, value) {
  return updateTaboraState((state) => {
    state.settings[key] = value;
  });
}

async function saveCurrentWindowAsBoard(pageId, name) {
  const tabs = await taboraApi.tabs.query({ currentWindow: true });
  const savableTabs = tabs.filter((tab) => normalizeUrl(tab.url));
  const state = await getTaboraState();
  const existingUrls = new Set(state.boards.flatMap((board) => board.links.map((link) => normalizeUrl(link.url))));
  const seenUrls = new Set(existingUrls);
  const uniqueTabs = savableTabs.filter((tab) => {
    const url = normalizeUrl(tab.url);
    if (seenUrls.has(url)) return false;
    seenUrls.add(url);
    return true;
  });
  const links = uniqueTabs
    .map((tab) => ({ title: tab.title, url: tab.url, favIconUrl: tab.favIconUrl || "" }));
  const duplicateCount = savableTabs.length - uniqueTabs.length;
  if (!links.length) return { board: null, duplicateCount };
  const board = await addBoard(pageId, name || "Current Window", links);
  const latestState = await getTaboraState();
  if (latestState.settings.closeTabsAfterSaveAll && uniqueTabs.length) {
    // Closing every tab would close the window too, so leave a new tab in it.
    if (uniqueTabs.length === tabs.length) await taboraApi.tabs.create({ windowId: tabs[0].windowId, active: false });
    await taboraApi.tabs.remove(uniqueTabs.map((tab) => tab.id));
  }
  return { board: board.result, duplicateCount };
}

async function openLinks(links, incognito = false) {
  const useReader = !incognito && (await getTaboraState()).settings.openPdfsInReader !== false;
  const urls = links.map((link) => linkOpenUrl(link, useReader)).filter(Boolean);
  if (!urls.length) return;
  if (incognito) {
    await taboraApi.windows.create({ url: urls, incognito: true, focused: true });
    return;
  }
  for (const [index, url] of urls.entries()) {
    await taboraApi.tabs.create({ url, active: index === 0 });
  }
}

// Smart Organize: known hostnames win, then whole-word keywords in the title or description.
const SMART_CATEGORIES = [
  {
    name: "Development",
    domains: ["github.com", "gitlab.com", "bitbucket.org", "stackoverflow.com", "stackexchange.com", "npmjs.com", "pypi.org", "developer.mozilla.org", "vercel.com", "netlify.com", "codepen.io", "dev.to"],
    keywords: /\b(developer|programming|coding|code|api|sdk|repository|documentation)\b/i
  },
  {
    name: "Videos",
    domains: ["youtube.com", "youtu.be", "vimeo.com", "netflix.com", "twitch.tv", "primevideo.com", "disneyplus.com"],
    keywords: /\b(video|videos|streaming|movie|movies|episode)\b/i
  },
  {
    name: "Shopping",
    domains: ["amazon.com", "ebay.com", "etsy.com", "aliexpress.com", "walmart.com", "bestbuy.com"],
    keywords: /\b(shop|shopping|store|product|cart|checkout|deals?)\b/i
  },
  {
    name: "Social",
    domains: ["facebook.com", "instagram.com", "linkedin.com", "reddit.com", "twitter.com", "x.com", "threads.net", "discord.com", "bsky.app", "mastodon.social"],
    keywords: /\b(social|community|forum)\b/i
  },
  {
    name: "Reading",
    domains: ["medium.com", "substack.com", "wikipedia.org", "news.ycombinator.com", "nytimes.com", "bbc.com", "theguardian.com"],
    keywords: /\b(article|blog|news|newsletter|wiki)\b/i
  },
  {
    name: "Productivity",
    domains: ["notion.so", "trello.com", "asana.com", "slack.com", "zoom.us", "docs.google.com", "drive.google.com", "calendar.google.com", "mail.google.com", "dropbox.com", "figma.com", "airtable.com"],
    keywords: /\b(calendar|tasks?|todo|meeting|notes|planner)\b/i
  }
];

function categorizeLink(link) {
  let hostname = "";
  try {
    hostname = new URL(link.url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    hostname = "";
  }
  const byDomain = SMART_CATEGORIES.find((category) => category.domains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`)));
  if (byDomain) return byDomain.name;
  const text = `${link.title || ""} ${link.note || ""}`;
  return SMART_CATEGORIES.find((category) => category.keywords.test(text))?.name || "Other";
}

const boardSearchTextCache = new WeakMap();

function boardMatches(board, query) {
  const normalized = String(query || "").trim().toLowerCase();
  if (!normalized) return true;
  let searchText = boardSearchTextCache.get(board);
  if (!searchText) {
    searchText = [board.name, ...board.links.flatMap((link) => [link.title, link.url, link.note, ...(link.tags || []).map((tag) => `#${tag}`)])]
      .map((value) => String(value || "").toLowerCase())
      .join("\n");
    boardSearchTextCache.set(board, searchText);
  }
  return searchText.includes(normalized);
}

// Chromium serves the site icons it has cached from the extension's own origin ("favicon" permission):
// no network request and no site access. Firefox has no equivalent, so it keeps the saved icon or the letter tile.
function browserFaviconUrl(pageUrl, size = 32) {
  if (globalThis.location?.protocol !== "chrome-extension:" || !normalizeUrl(pageUrl) || isLocalPdfUrl(pageUrl)) return "";
  const url = new URL("/_favicon/", location.origin);
  url.searchParams.set("pageUrl", pageUrl);
  url.searchParams.set("size", String(size));
  return url.href;
}

function letterFaviconNode(link) {
  const fallback = document.createElement("span");
  fallback.className = "favicon fallback";
  fallback.textContent = (link.title || getDomain(link.url) || "?").slice(0, 1).toUpperCase();
  return fallback;
}

function faviconPixels(image) {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, canvas.width, canvas.height).data;
}

// For sites it has never cached, the browser answers with a generic page icon instead of an error.
let placeholderFaviconPromise = null;
function placeholderFaviconPixels() {
  placeholderFaviconPromise ??= new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(faviconPixels(image));
    image.onerror = () => resolve(null);
    image.src = browserFaviconUrl("https://tabora.invalid/");
  });
  return placeholderFaviconPromise;
}

async function isPlaceholderFavicon(image) {
  const placeholder = await placeholderFaviconPixels();
  if (!placeholder || placeholder.length !== image.naturalWidth * image.naturalHeight * 4) return false;
  const pixels = faviconPixels(image);
  return pixels.every((value, index) => value === placeholder[index]);
}

function imageFaviconNode(link, source, onFailure) {
  const image = document.createElement("img");
  image.className = "favicon";
  image.src = source;
  image.alt = "";
  image.loading = "lazy";
  image.decoding = "async";
  image.referrerPolicy = "no-referrer";
  image.addEventListener("error", () => image.replaceWith(onFailure()), { once: true });
  return image;
}

function faviconNode(link) {
  if (isLocalPdfUrl(link.url)) {
    const icon = document.createElement("span");
    icon.className = "favicon pdf-icon";
    icon.textContent = "PDF";
    return icon;
  }
  const savedIconNode = () => (link.favIconUrl ? imageFaviconNode(link, link.favIconUrl, () => letterFaviconNode(link)) : letterFaviconNode(link));
  const browserSource = browserFaviconUrl(link.url);
  if (!browserSource) return savedIconNode();
  const image = imageFaviconNode(link, browserSource, savedIconNode);
  image.addEventListener("load", async () => {
    if (await isPlaceholderFavicon(image).catch(() => false)) image.replaceWith(savedIconNode());
  }, { once: true });
  return image;
}

function setText(parent, selector, value) {
  const node = parent.querySelector(selector);
  if (node) node.textContent = value;
}

// Custom wallpapers live in IndexedDB so the dashboard and the popup can both read them.
function openWallpaperDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("tabora-assets", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("wallpapers");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveWallpaperBlob(blob) {
  const database = await openWallpaperDatabase();
  const id = `custom-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  await new Promise((resolve, reject) => {
    const transaction = database.transaction("wallpapers", "readwrite");
    transaction.objectStore("wallpapers").put({ blob, name: blob.name || "Uploaded wallpaper", createdAt: Date.now() }, id);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
  database.close();
  return id;
}

async function getWallpaperBlob(id = "custom") {
  const database = await openWallpaperDatabase();
  const value = await new Promise((resolve, reject) => {
    const request = database.transaction("wallpapers").objectStore("wallpapers").get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
  database.close();
  return value instanceof Blob ? value : value?.blob || null;
}

async function getCustomWallpapers() {
  const database = await openWallpaperDatabase();
  const wallpapers = await new Promise((resolve, reject) => {
    const store = database.transaction("wallpapers").objectStore("wallpapers");
    const request = store.openCursor();
    const result = [];
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) { resolve(result); return; }
      const value = cursor.value;
      const blob = value instanceof Blob ? value : value?.blob;
      if (blob) result.push({ id: String(cursor.key), blob, name: value?.name || blob.name || "Uploaded wallpaper", createdAt: value?.createdAt || 0 });
      cursor.continue();
    };
    request.onerror = () => reject(request.error);
  });
  database.close();
  return wallpapers.sort((a, b) => b.createdAt - a.createdAt);
}

async function deleteCustomWallpaper(id) {
  const database = await openWallpaperDatabase();
  await new Promise((resolve, reject) => {
    const transaction = database.transaction("wallpapers", "readwrite");
    transaction.objectStore("wallpapers").delete(id);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
  database.close();
}

async function renameCustomWallpaper(id, name) {
  const database = await openWallpaperDatabase();
  await new Promise((resolve, reject) => {
    const transaction = database.transaction("wallpapers", "readwrite");
    const store = transaction.objectStore("wallpapers");
    const request = store.get(id);
    request.onsuccess = () => {
      const value = request.result;
      const blob = value instanceof Blob ? value : value?.blob;
      if (blob) store.put({ blob, name, createdAt: value?.createdAt || Date.now() }, id);
    };
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
  database.close();
}
