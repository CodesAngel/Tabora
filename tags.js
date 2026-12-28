/* Tags and boards that fill themselves. Loaded after shared.js and before dashboard.js, whose globals it uses at run time. */

const SMART_LIST_LIMIT = 20;
const SMART_FIELDS = [
  { field: "kind", label: "Kind", values: [["pdf", "is a PDF"], ["web", "is a web page"]] },
  { field: "reading", label: "Reading", values: [["unfinished", "is not finished"], ["finished", "is finished"]] },
  { field: "opened", label: "Last opened", values: [["30", "over 1 month ago"], ["90", "over 3 months ago"], ["180", "over 6 months ago"], ["365", "over a year ago"]] },
  { field: "added", label: "Added", values: [["7", "in the last week"], ["30", "in the last month"], ["90", "in the last 3 months"]] },
  { field: "tag", label: "Tag", values: null }
];
const SMART_PRESETS = [
  { name: "Unread PDFs", icon: "book", color: "rose", detail: "Not read to the last page", rules: [{ field: "kind", value: "pdf" }, { field: "reading", value: "unfinished" }] },
  { name: "Not opened in 3 months", boardName: "Unopened 3 months", icon: "spark", color: "violet", detail: "Links you may have forgotten", rules: [{ field: "opened", value: "90" }] },
  { name: "Added this week", icon: "star", color: "amber", detail: "Your newest links", rules: [{ field: "added", value: "7" }] },
  { name: "With a tag…", icon: "folder", color: "blue", detail: "For example #read later", tag: true }
];

/* Tags on a bookmark */

// Wraps the text of the address line and puts the tags after it. The tags past the limit become "+2".
function addTagChips(line, tags, { limit, clickable = false }) {
  const text = document.createElement("span");
  text.className = "tag-line-text";
  text.textContent = line.textContent;
  line.classList.add("tag-line");
  const chips = tags.slice(0, limit).map((tag) => {
    const chip = document.createElement("span");
    chip.className = "tag-chip";
    chip.textContent = `#${tag}`;
    if (clickable) { chip.dataset.tag = tag; chip.title = `Show links tagged #${tag}`; }
    return chip;
  });
  if (tags.length > limit) {
    const more = document.createElement("span");
    more.className = "tag-chip";
    more.textContent = `+${tags.length - limit}`;
    more.title = tags.slice(limit).map((tag) => `#${tag}`).join(" ");
    chips.push(more);
  }
  line.replaceChildren(text, ...chips);
}

function searchForTag(tag) {
  openSearch();
  nodes.globalSearch.value = `#${tag}`;
  syncSearchState();
  renderSearchResults();
}

// Matches for "#design". An exact tag wins over tags that only start with the typed text.
function matchingTagLinks(query, pages) {
  const typed = query.startsWith("#") ? cleanTag(query) : "";
  if (!typed) return [];
  const exact = allTags(appState).some(({ tag }) => tag === typed);
  const matches = (tag) => (exact ? tag === typed : tag.startsWith(typed));
  return pages.flatMap((page, index) => boardsOnPage(page.id).flatMap((board) => ordered(board.links)
    .filter((link) => link.tags?.some(matches))
    .map((link) => ({ page, board, link, otherPage: index > 0, tagQuery: exact ? typed : `${typed}…` }))));
}

/* The Tags box in the link dialog */

const tagField = (() => {
  const box = document.querySelector("#linkTags");
  const input = document.querySelector("#linkTagInput");
  const list = document.querySelector("#linkTagList");
  let tags = [];
  let choices = [];
  let selected = 0;

  function renderChips() {
    box.querySelectorAll(".tag-chip").forEach((chip) => chip.remove());
    input.before(...tags.map((tag) => {
      const chip = document.createElement("span");
      chip.className = "tag-chip";
      chip.textContent = `#${tag}`;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.dataset.removeTag = tag;
      remove.setAttribute("aria-label", `Remove tag ${tag}`);
      remove.textContent = "×";
      chip.append(remove);
      return chip;
    }));
    input.placeholder = tags.length ? "" : "Add a tag";
  }

  function hideList() {
    choices = [];
    list.hidden = true;
    list.replaceChildren();
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }

  function renderList() {
    const typed = cleanTag(input.value);
    const known = allTags(appState).filter(({ tag }) => !tags.includes(tag) && tag.includes(typed));
    known.sort((a, b) => Number(b.tag === typed) - Number(a.tag === typed) || Number(b.tag.startsWith(typed)) - Number(a.tag.startsWith(typed)));
    choices = known.slice(0, 5).map(({ tag, count }) => ({ tag, label: `#${tag}`, detail: countLabel(count, "link") }));
    if (typed && !tags.includes(typed) && !known.some(({ tag }) => tag === typed)) choices.push({ tag: typed, label: `Create new tag “${typed}”`, detail: "" });
    if (!choices.length || tags.length >= TABORA_MAX_TAGS) { hideList(); return; }
    selected = Math.min(selected, choices.length - 1);
    list.replaceChildren(...choices.map((choice, index) => {
      const row = document.createElement("div");
      row.id = `linkTagChoice${index}`;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", String(index === selected));
      row.dataset.tagChoice = choice.tag;
      const label = document.createElement("span");
      label.textContent = choice.label;
      const detail = document.createElement("small");
      detail.textContent = [choice.detail, typed && index === selected ? "Enter" : ""].filter(Boolean).join(" · ");
      row.append(label, detail);
      return row;
    }));
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    input.setAttribute("aria-activedescendant", `linkTagChoice${selected}`);
  }

  function add(value) {
    tags = cleanTags([...tags, ...String(value).split(",")]);
    input.value = "";
    selected = 0;
    renderChips();
    hideList();
  }

  input.addEventListener("input", () => {
    selected = 0;
    if (input.value.includes(",")) add(input.value);
    renderList();
  });
  input.addEventListener("focus", renderList);
  input.addEventListener("blur", hideList);
  input.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    // With nothing typed, Enter saves the link as in every other field.
    if (event.key === "Enter" && cleanTag(input.value)) {
      event.preventDefault();
      add(choices[selected]?.tag || input.value);
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && choices.length) {
      event.preventDefault();
      selected = (selected + (event.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length;
      renderList();
    } else if (event.key === "Backspace" && !input.value && tags.length) {
      tags = tags.slice(0, -1);
      renderChips();
      renderList();
    } else if (event.key === "Escape" && !list.hidden) {
      event.preventDefault();
      hideList();
    }
  });
  // Keep the typing cursor in the box when a suggestion is pressed.
  list.addEventListener("mousedown", (event) => event.preventDefault());
  list.addEventListener("click", (event) => {
    const row = event.target.closest("[data-tag-choice]");
    if (row) add(row.dataset.tagChoice);
  });
  box.addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove-tag]");
    if (button) { tags = tags.filter((tag) => tag !== button.dataset.removeTag); renderChips(); }
    input.focus();
  });

  return {
    set(value) { tags = cleanTags(value); input.value = ""; selected = 0; renderChips(); hideList(); },
    focus: () => input.focus(),
    // Text still in the box counts as a tag.
    read: () => cleanTags([...tags, ...input.value.split(",")])
  };
})();

/* Self-filling boards on the dashboard */

const expandedSmartBoards = new Set();

function timeSince(timestamp) {
  const days = Math.floor((Date.now() - timestamp) / 86_400_000);
  if (days < 30) return formatRelativeTime(timestamp);
  return days < 365 ? `${countLabel(Math.floor(days / 30), "month")} ago` : `${countLabel(Math.floor(days / 365), "year")} ago`;
}

function smartCardContent(board) {
  const entries = boardLinkEntries(appState, board);
  const showsVisits = board.smart.rules.some((rule) => rule.field === "opened");
  const shown = expandedSmartBoards.has(board.id) ? entries : entries.slice(0, SMART_LIST_LIMIT);
  return {
    total: entries.length,
    rows: shown.map(({ board: owner, link }) => ({
      boardId: owner.id,
      link,
      // Without a known visit, only the day it was saved is certain.
      subtitle: !showsVisits ? "" : link.lastOpenedAt ? `last opened ${timeSince(link.lastOpenedAt)}` : link.createdAt ? `saved ${timeSince(link.createdAt)}` : ""
    }))
  };
}

function smartRuleText({ field, value }) {
  const known = SMART_FIELDS.find((item) => item.field === field);
  return field === "tag" ? `Tag is #${value}` : `${known.label} ${known.values.find(([key]) => key === value)[1]}`;
}

function smartBoardMark(board) {
  const mark = document.createElement("span");
  mark.className = "smart-mark";
  mark.setAttribute("role", "img");
  mark.title = `Fills itself: ${board.smart.rules.map(smartRuleText).join(", ")}`;
  mark.setAttribute("aria-label", mark.title);
  mark.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 6.3"></path><path d="M20 4v7h-7"></path></svg>';
  return mark;
}

function fillSmartList(list, board, { total, rows }) {
  if (!total) {
    const empty = document.createElement("p");
    empty.className = "smart-empty";
    empty.textContent = "No links match right now.";
    list.append(empty);
    return;
  }
  for (const { boardId, link, subtitle } of rows) {
    const row = createLinkRow({ id: boardId }, link, subtitle);
    // Dragging would move the real bookmark out of its own board.
    row.draggable = false;
    // The line is short, and here the date matters more than the tags.
    if (subtitle) row.querySelectorAll(".tag-chip").forEach((chip) => chip.remove());
    row.querySelector("a").draggable = !organizeMode;
    list.append(row);
  }
  if (total <= SMART_LIST_LIMIT) return;
  const more = document.createElement("button");
  more.type = "button";
  more.className = "smart-more";
  more.dataset.smartMore = board.id;
  more.textContent = expandedSmartBoards.has(board.id) ? "Show fewer" : `Show all ${total}`;
  list.append(more);
}

function toggleSmartList(boardId) {
  if (!expandedSmartBoards.delete(boardId)) expandedSmartBoards.add(boardId);
  renderBoards();
}

/* The "Fills itself" half of the board dialog */

const smartNodes = {
  kind: document.querySelector("#boardKind"),
  fields: document.querySelector("#smartFields"),
  presetsLabel: document.querySelector("#smartPresetsLabel"),
  presets: document.querySelector("#smartPresets"),
  rules: document.querySelector("#smartRules"),
  addRule: document.querySelector("#smartAddRule"),
  matches: document.querySelector("#smartMatches"),
  look: document.querySelector("#boardLook")
};
let smartMode = false;
let smartRules = [];
let smartAutoName = "";

function smartValues(field, current) {
  const known = SMART_FIELDS.find((item) => item.field === field);
  if (known.values) return known.values;
  const tags = allTags(appState).map(({ tag }) => tag);
  if (current && !tags.includes(current)) tags.unshift(current);
  return tags.length ? tags.map((tag) => [tag, `is #${tag}`]) : [["", "No tags yet"]];
}

function fillSelect(select, options, value) {
  select.replaceChildren(...options.map(([key, label]) => new Option(label, key, false, key === value)));
}

function suggestSmartName(name) {
  if (nodes.boardName.value.trim() && nodes.boardName.value !== smartAutoName) return;
  smartAutoName = name;
  nodes.boardName.value = name;
}

function applyPreset(preset) {
  smartRules = presetRules(preset);
  nodes.boardIcon.value = preset.icon;
  nodes.boardColor.value = preset.color;
  suggestSmartName(!preset.tag ? preset.boardName || preset.name : smartRules[0].value ? `#${smartRules[0].value}` : "");
}

function presetRules(preset) {
  return preset.tag ? [{ field: "tag", value: smartValues("tag")[0][0] }] : preset.rules.map((rule) => ({ ...rule }));
}

function renderSmartFields() {
  smartNodes.rules.replaceChildren(...smartRules.map((rule, index) => {
    const row = document.createElement("div");
    row.className = "smart-rule";
    const field = document.createElement("select");
    field.className = "dark-input";
    field.dataset.ruleField = index;
    field.setAttribute("aria-label", `Rule ${index + 1}: what to look at`);
    fillSelect(field, SMART_FIELDS.map((item) => [item.field, item.label]), rule.field);
    const value = document.createElement("select");
    value.className = "dark-input";
    value.dataset.ruleValue = index;
    value.setAttribute("aria-label", `Rule ${index + 1}: what it must be`);
    fillSelect(value, smartValues(rule.field, rule.value), rule.value);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.dataset.removeRule = index;
    remove.setAttribute("aria-label", `Remove rule ${index + 1}`);
    remove.textContent = "×";
    remove.disabled = smartRules.length === 1;
    row.append(field, value, remove);
    return row;
  }));
  smartNodes.addRule.hidden = smartRules.length >= TABORA_MAX_SMART_RULES;
  [...smartNodes.presets.children].forEach((button, index) => {
    const preset = SMART_PRESETS[index];
    const active = preset.tag ? smartRules.length === 1 && smartRules[0].field === "tag" : sameValue(preset.rules, smartRules);
    button.setAttribute("aria-pressed", String(active));
  });
  const smart = cleanSmart({ rules: smartRules });
  const count = document.createElement("strong");
  if (smart && smart.rules.length === smartRules.length) {
    const total = boardLinkEntries(appState, { smart }).length;
    count.textContent = `${countLabel(total, "link")} ${total === 1 ? "matches" : "match"} now.`;
    smartNodes.matches.replaceChildren(count, " The links stay on their own boards; this board only shows them.");
  } else {
    count.textContent = "You have no tags yet.";
    smartNodes.matches.replaceChildren(count, " Edit a link to add one, then come back.");
  }
}

function setSmartMode(smart) {
  smartMode = smart;
  nodes.boardDialog.classList.toggle("is-smart", smart);
  for (const button of smartNodes.kind.querySelectorAll("button")) {
    const active = (button.dataset.boardKind === "smart") === smart;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }
  smartNodes.fields.hidden = !smart;
  smartNodes.matches.hidden = !smart;
  smartNodes.look.open = !smart;
  if (smart) renderSmartFields();
}

function setupSmartFields(board, smart) {
  // A board keeps its kind: turning one into the other would have to drop its links or its rules.
  smartNodes.kind.hidden = Boolean(board);
  smartNodes.presets.hidden = Boolean(board);
  smartNodes.presetsLabel.hidden = Boolean(board);
  smartAutoName = "";
  smartRules = board?.smart ? structuredClone(board.smart.rules) : [];
  if (smart && !board) applyPreset(SMART_PRESETS[0]);
  setSmartMode(smart);
}

// null for an ordinary board, false when the rules are not complete.
function readSmartFields() {
  if (!smartMode) return null;
  const smart = cleanSmart({ rules: smartRules });
  if (smart?.rules.length === smartRules.length) return smart;
  showToast("Add a tag to a link first, or remove the Tag rule", "warning");
  return false;
}

smartNodes.presets.append(...SMART_PRESETS.map((preset) => {
  const button = document.createElement("button");
  button.type = "button";
  const name = document.createElement("strong");
  name.textContent = preset.name;
  const detail = document.createElement("small");
  detail.textContent = preset.detail;
  button.append(name, detail);
  button.addEventListener("click", () => {
    applyPreset(preset);
    renderSmartFields();
  });
  return button;
}));

smartNodes.kind.addEventListener("click", (event) => {
  const kind = event.target.closest("[data-board-kind]")?.dataset.boardKind;
  if (!kind || (kind === "smart") === smartMode) return;
  if (kind === "smart") applyPreset(SMART_PRESETS[0]);
  else {
    if (nodes.boardName.value === smartAutoName) nodes.boardName.value = "";
    nodes.boardIcon.value = "folder";
    nodes.boardColor.value = "green";
  }
  setSmartMode(kind === "smart");
});
smartNodes.addRule.addEventListener("click", () => {
  const used = new Set(smartRules.map((rule) => rule.field));
  const field = SMART_FIELDS.find((item) => !used.has(item.field))?.field || "tag";
  smartRules.push({ field, value: smartValues(field)[0][0] });
  renderSmartFields();
  smartNodes.rules.lastElementChild.querySelector("select").focus();
});
smartNodes.rules.addEventListener("change", (event) => {
  const { ruleField, ruleValue } = event.target.dataset;
  if (ruleField !== undefined) smartRules[ruleField] = { field: event.target.value, value: smartValues(event.target.value)[0][0] };
  else if (ruleValue !== undefined) {
    const rule = smartRules[ruleValue];
    rule.value = event.target.value;
    if (rule.field === "tag" && smartRules.length === 1) suggestSmartName(`#${rule.value}`);
  } else return;
  renderSmartFields();
  // The row was drawn again; go back to the same menu.
  smartNodes.rules.querySelector(ruleField !== undefined ? `[data-rule-field="${ruleField}"]` : `[data-rule-value="${ruleValue}"]`).focus();
});
smartNodes.rules.addEventListener("click", (event) => {
  const index = event.target.closest("[data-remove-rule]")?.dataset.removeRule;
  if (index === undefined) return;
  smartRules.splice(Number(index), 1);
  renderSmartFields();
  smartNodes.addRule.focus();
});
