/* Automatic backup files. Loaded after features.js; relies on the globals of shared.js, dashboard.js and features.js. */

// Kept outside the state, so restoring a backup never changes how backups are made.
const BACKUP_CONFIG_KEY = "taboraAutoBackup";
const BACKUP_FOLDER = "Tabora backups";
const BACKUP_NAME = /[\\/]tabora-backup-(?:\d{4}-\d{2}-\d{2}|\d{2})[^\\/]*\.json$/;
const BACKUP_FORMAT = "tabora-encrypted-backup";
const BACKUP_INTERVALS = [1, 7, 30];
const BACKUP_KEEP = [5, 10, 0];
// After a failed try, new tabs leave it alone for a while.
const BACKUP_RETRY_MS = 60 * 60 * 1000;
const BACKUP_DOWNLOAD_MS = 2 * 60 * 1000;
const BACKUP_MIN_PASSWORD = 8;
const BACKUP_MAX_ITERATIONS = 5_000_000;
const BACKUP_PERMISSION = { permissions: ["downloads"] };

const backupNodes = {
  on: document.querySelector("#autoBackupOn"),
  options: document.querySelector("#autoBackupOptions"),
  status: document.querySelector("#autoBackupStatus"),
  statusText: document.querySelector("#autoBackupStatusText"),
  every: document.querySelector("#autoBackupEvery"),
  keep: document.querySelector("#autoBackupKeep"),
  passwordText: document.querySelector("#autoBackupPasswordText"),
  passwordButton: document.querySelector("#autoBackupPassword"),
  now: document.querySelector("#backupNow"),
  dialog: document.querySelector("#backupPasswordDialog"),
  form: document.querySelector("#backupPasswordForm"),
  eyebrow: document.querySelector("#backupPasswordEyebrow"),
  title: document.querySelector("#backupPasswordTitle"),
  file: document.querySelector("#backupPasswordFile"),
  password: document.querySelector("#backupPassword"),
  repeatField: document.querySelector("#backupPasswordRepeatField"),
  repeat: document.querySelector("#backupPasswordRepeat"),
  warning: document.querySelector("#backupPasswordWarning"),
  error: document.querySelector("#backupPasswordError"),
  remove: document.querySelector("#backupPasswordRemove"),
  submit: document.querySelector("#backupPasswordSubmit")
};
const BACKUP_ERRORS = {
  permission: "Tabora may no longer save files. Turn this off and on again.",
  password: "The password is missing in this browser. Set it again.",
  canceled: "The last file was not saved.",
  failed: "The last file could not be saved. Check your Downloads folder and free disk space."
};
let backupRunning = false;

class BackupError extends Error {
  constructor(code) { super(BACKUP_ERRORS[code]); this.code = code; }
}

// ---- Configuration ----

function cleanBackupConfig(value) {
  const time = (item) => (isValidTimestamp(item) ? item : 0);
  return {
    on: value?.on === true,
    every: BACKUP_INTERVALS.includes(value?.every) ? value.every : 7,
    keep: BACKUP_KEEP.includes(value?.keep) ? value.keep : 10,
    protected: value?.protected === true,
    lastAt: time(value?.lastAt),
    lastTryAt: time(value?.lastTryAt),
    // The last number used in Firefox; see nextBackupFile.
    slot: Number.isInteger(value?.slot) && value.slot > 0 && value.slot <= 99 ? value.slot : 0,
    error: Object.hasOwn(BACKUP_ERRORS, value?.error || "") ? value.error : "",
    // The full paths of the files Tabora made and still has to tidy up, oldest first.
    files: (Array.isArray(value?.files) ? value.files : []).filter((path) => typeof path === "string" && BACKUP_NAME.test(path))
  };
}

async function getBackupConfig() {
  return cleanBackupConfig((await extensionApi.storage.local.get(BACKUP_CONFIG_KEY))[BACKUP_CONFIG_KEY]);
}

const withBackupLock = (name, options, task) => (navigator.locks ? navigator.locks.request(name, options, task) : task(true));

async function updateBackupConfig(changes) {
  return withBackupLock("tabora-backup-config", {}, async () => {
    const config = await getBackupConfig();
    const next = cleanBackupConfig({ ...config, ...(typeof changes === "function" ? changes(config) : changes) });
    await extensionApi.storage.local.set({ [BACKUP_CONFIG_KEY]: next });
    return next;
  });
}

const startOfDay = (time) => new Date(time).setHours(0, 0, 0, 0);

function nextBackupDay({ lastAt, every }) {
  const day = new Date(startOfDay(lastAt));
  day.setDate(day.getDate() + every);
  return day.getTime();
}

function backupIsDue(config, now = Date.now()) {
  if (!config.on || now - config.lastTryAt < BACKUP_RETRY_MS) return false;
  return !config.lastAt || startOfDay(now) >= nextBackupDay(config);
}

// ---- The password: only a key made from it is kept, and the browser never shows that key again ----

function backupKeyStore(mode, use) {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open("tabora-backup", 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore("keys");
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const database = opening.result;
      const transaction = database.transaction("keys", mode);
      const request = use(transaction.objectStore("keys"));
      transaction.oncomplete = () => { database.close(); resolve(request.result); };
      transaction.onerror = () => { database.close(); reject(transaction.error); };
      transaction.onabort = transaction.onerror;
    };
  });
}

async function setBackupPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveVaultKey(password, salt, VAULT_PBKDF2_ITERATIONS);
  await backupKeyStore("readwrite", (store) => store.put({ key, salt: bytesToBase64(salt), iterations: VAULT_PBKDF2_ITERATIONS }, "current"));
  await updateBackupConfig((config) => ({ protected: true, error: config.error === "password" ? "" : config.error }));
}

async function removeBackupPassword() {
  await updateBackupConfig((config) => ({ protected: false, error: config.error === "password" ? "" : config.error }));
  await backupKeyStore("readwrite", (store) => store.delete("current"));
}

async function backupFileText(isProtected) {
  const state = await getTaboraState();
  if (!isProtected) return JSON.stringify(state, null, 2);
  // Never fall back to a readable file when the key is gone.
  const saved = await backupKeyStore("readonly", (store) => store.get("current")).catch(() => null);
  if (!saved?.key) throw new BackupError("password");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, saved.key, new TextEncoder().encode(JSON.stringify(state)));
  return JSON.stringify({ format: BACKUP_FORMAT, version: 1, createdAt: new Date().toISOString(), salt: saved.salt, iv: bytesToBase64(iv), iterations: saved.iterations, cipher: bytesToBase64(new Uint8Array(cipher)) });
}

// ---- Making a file ----

function backupFileName(now = new Date()) {
  const part = (number) => String(number).padStart(2, "0");
  return `tabora-backup-${now.getFullYear()}-${part(now.getMonth() + 1)}-${part(now.getDate())}.json`;
}

// Firefox forgets its finished downloads when it closes, so an old file could not be removed there later.
// Its files have fixed numbers instead, and the newest one takes the place of the oldest.
function nextBackupFile({ keep, slot }) {
  const forgetsDownloads = typeof extensionApi.runtime.getBrowserInfo === "function";
  if (!forgetsDownloads || !keep) return { name: backupFileName(), conflictAction: "uniquify", slot };
  const next = (slot % keep) + 1;
  return { name: `tabora-backup-${String(next).padStart(2, "0")}.json`, conflictAction: "overwrite", slot: next };
}

// The newest file goes last. It can have the name of one you moved away, which is then no longer the oldest.
const withBackupFile = (files, path) => [...files.filter((item) => item !== path), path];

// Saves into the Downloads folder without asking, and returns where the file went.
async function saveBackupFile(text, { name, conflictAction }) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  try {
    const id = await extensionApi.downloads.download({ url, filename: `${BACKUP_FOLDER}/${name}`, conflictAction, saveAs: false });
    for (const end = Date.now() + BACKUP_DOWNLOAD_MS; Date.now() < end;) {
      const [item] = await extensionApi.downloads.search({ id });
      if (item?.state === "complete") return item.filename;
      if (!item || item.state === "interrupted") throw new BackupError(/CANCEL/.test(item?.error || "") ? "canceled" : "failed");
      await new Promise((resolve) => setTimeout(resolve, 80));
    }
    throw new BackupError("failed");
  } finally {
    URL.revokeObjectURL(url);
  }
}

// You can leave a new tab before its backup is written down. The time it started was, so look up what became of it:
// a finished file from that moment, with Tabora's name and in Tabora's folder, is that backup.
async function settleInterruptedBackup(config) {
  if (!config.lastTryAt || config.error || !extensionApi.downloads) return config;
  const started = await extensionApi.downloads.search({ startedAfter: new Date(config.lastTryAt - 1000).toISOString() });
  const item = started.find((entry) => entry.state === "complete" && entry.exists !== false
    && (!entry.byExtensionId || entry.byExtensionId === extensionApi.runtime.id)
    && Date.parse(entry.startTime) < config.lastTryAt + BACKUP_DOWNLOAD_MS
    && BACKUP_NAME.test(entry.filename) && entry.filename.split(/[\\/]/).at(-2) === BACKUP_FOLDER);
  if (!item) return config;
  const slot = Number(/tabora-backup-(\d{2})\.json$/.exec(item.filename)?.[1]) || config.slot;
  return updateBackupConfig((current) => ({ lastAt: config.lastTryAt, lastTryAt: 0, slot, files: withBackupFile(current.files, item.filename) }));
}

// Removes the oldest files. A file only goes when the browser's own download list still has it under the exact path noted here,
// so a moved, renamed or unknown file is never touched.
async function tidyBackupFiles(files, keep) {
  const kept = [...files];
  while (keep && kept.length > keep) {
    const path = kept.shift();
    try {
      const items = await extensionApi.downloads.search({ filename: path });
      const item = items.find((entry) => entry.filename === path && entry.state === "complete" && entry.exists !== false);
      if (!item || !BACKUP_NAME.test(path)) continue;
      await extensionApi.downloads.removeFile(item.id);
      await extensionApi.downloads.erase({ id: item.id });
    } catch (error) {
      console.warn("Tabora could not remove an old backup file", error);
    }
  }
  return kept;
}

// Returns true when a file was made. A browser with several Tabora tabs makes one file, not one per tab.
async function runBackup({ manual = false } = {}) {
  return withBackupLock("tabora-backup-run", manual ? {} : { ifAvailable: true }, async (lock) => {
    if (!lock) return false;
    let config = await getBackupConfig();
    if (config.on) config = await settleInterruptedBackup(config).catch(() => config);
    if (!manual && !backupIsDue(config)) return false;
    const state = await getTaboraState();
    // An empty Tabora, such as a new browser profile, must not push out the good files.
    if (!manual && !state.vaults.length && !state.boards.some((board) => board.links.length)) return false;
    config = await updateBackupConfig({ lastTryAt: Date.now(), error: "" });
    backupRunning = true;
    void renderBackupSettings();
    try {
      if (!extensionApi.downloads || !await extensionApi.permissions.contains(BACKUP_PERMISSION)) throw new BackupError("permission");
      const target = nextBackupFile(config);
      const path = await saveBackupFile(await backupFileText(config.protected), target);
      await updateBackupConfig((current) => ({
        lastAt: Date.now(),
        lastTryAt: 0,
        error: "",
        slot: target.slot,
        files: withBackupFile(current.files, path)
      }));
      const { files, keep } = await getBackupConfig();
      const kept = await tidyBackupFiles(files, keep);
      if (kept.length !== files.length) await updateBackupConfig({ files: kept });
      return true;
    } catch (error) {
      const code = error instanceof BackupError ? error.code : "failed";
      if (code === "failed") console.error("Tabora could not make a backup file", error);
      await updateBackupConfig({ error: code });
      throw error instanceof BackupError ? error : new BackupError("failed");
    } finally {
      backupRunning = false;
      void renderBackupSettings();
    }
  });
}

async function runDueBackup() {
  try {
    await runBackup();
  } catch {
    showToast("No backup file was made. See Settings → Data and backup.", "warning");
  }
}

// ---- Settings → Data and backup ----

function nextBackupText(config) {
  const days = Math.round((nextBackupDay(config) - startOfDay(Date.now())) / 86_400_000);
  if (days <= 0) return "next one today";
  if (days === 1) return "next one tomorrow";
  const day = new Date(nextBackupDay(config));
  return `next one on ${day.toLocaleDateString(undefined, days < 7 ? { weekday: "long" } : { month: "short", day: "numeric" })}`;
}

async function renderBackupSettings() {
  const config = await getBackupConfig();
  backupNodes.on.checked = config.on;
  backupNodes.options.hidden = !config.on;
  backupNodes.every.value = String(config.every);
  backupNodes.keep.value = String(config.keep);
  backupNodes.passwordText.textContent = config.protected ? "On. You need it to restore these files." : "Off. Anyone who can open the file can read it.";
  backupNodes.passwordButton.textContent = config.protected ? "Change…" : "Set password";
  backupNodes.now.disabled = backupRunning;
  const problem = !backupRunning && Boolean(config.error);
  backupNodes.status.classList.toggle("is-problem", problem);
  const small = document.createElement("small");
  if (backupRunning) backupNodes.statusText.replaceChildren("Making a backup file…");
  else {
    const last = config.lastAt ? `Last file: ${restorePointTime(config.lastAt).replace(/^(Today|Yesterday)/, (word) => word.toLowerCase())}` : "No file yet";
    if (problem) small.textContent = ` · ${last}`;
    else if (config.lastAt) small.textContent = ` · ${(config.files.at(-1) || "").split(/[\\/]/).slice(-3, -1).join(" / ") || BACKUP_FOLDER} · ${nextBackupText(config)}`;
    else small.textContent = " · one is made when you open a new tab";
    backupNodes.statusText.replaceChildren(problem ? BACKUP_ERRORS[config.error] : last, small);
  }
}

backupNodes.on.addEventListener("change", async () => {
  const turnOn = backupNodes.on.checked;
  if (!turnOn) {
    await updateBackupConfig({ on: false, error: "" });
    // The browser asks again when you turn it back on.
    await extensionApi.permissions.remove(BACKUP_PERMISSION).catch(() => {});
    await renderBackupSettings();
    return;
  }
  // Firefox only asks when this comes before anything that waits.
  const granted = await extensionApi.permissions.request(BACKUP_PERMISSION).catch(() => false);
  if (!granted) {
    backupNodes.on.checked = false;
    showToast("Tabora needs this permission to save backup files.", "warning");
    return;
  }
  await updateBackupConfig({ on: true, error: "", lastTryAt: 0 });
  await renderBackupSettings();
  await backUpNow();
});
backupNodes.every.addEventListener("change", async () => { await updateBackupConfig({ every: Number(backupNodes.every.value) }); await renderBackupSettings(); });
backupNodes.keep.addEventListener("change", async () => { await updateBackupConfig({ keep: Number(backupNodes.keep.value) }); await renderBackupSettings(); });

// With automatic files on, a file made by hand goes to the same folder with the same password.
async function backUpNow() {
  if (!(await getBackupConfig()).on) { exportTaboraData(); return; }
  try {
    if (await runBackup({ manual: true })) showToast("Backup file saved");
  } catch (error) {
    showToast(error.message, "warning");
  }
}
backupNodes.now.addEventListener("click", backUpNow);

// ---- The password dialog: for setting one, and for opening a file that has one ----

let backupDialogSubmit = null;

function openBackupPasswordDialog({ eyebrow, title, fileName = "", choosing, canRemove = false, submitLabel, onSubmit }) {
  backupNodes.eyebrow.textContent = eyebrow;
  backupNodes.title.textContent = title;
  backupNodes.file.textContent = fileName;
  backupNodes.file.hidden = !fileName;
  backupNodes.repeatField.hidden = !choosing;
  backupNodes.repeat.required = choosing;
  backupNodes.warning.hidden = !choosing;
  if (choosing) backupNodes.password.minLength = BACKUP_MIN_PASSWORD;
  else backupNodes.password.removeAttribute("minlength");
  backupNodes.password.autocomplete = choosing ? "new-password" : "current-password";
  backupNodes.remove.hidden = !canRemove;
  backupNodes.submit.textContent = submitLabel;
  backupNodes.error.hidden = true;
  backupNodes.form.reset();
  backupDialogSubmit = onSubmit;
  backupNodes.dialog.showModal();
  backupNodes.password.focus();
}

function showBackupPasswordError(message) {
  backupNodes.error.textContent = message;
  backupNodes.error.hidden = false;
}

backupNodes.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (backupNodes.submit.disabled) return;
  backupNodes.submit.disabled = true;
  backupNodes.error.hidden = true;
  try {
    await backupDialogSubmit(backupNodes.password.value);
  } catch (error) {
    console.error("Tabora backup password", error);
    showBackupPasswordError("That did not work. Try again.");
  } finally {
    backupNodes.submit.disabled = false;
    // Passwords do not stay behind in the page. The close event comes later in a tab in the background.
    if (!backupNodes.dialog.open) backupNodes.form.reset();
  }
});
backupNodes.dialog.addEventListener("close", () => { backupNodes.form.reset(); backupDialogSubmit = null; });

backupNodes.passwordButton.addEventListener("click", async () => {
  const { protected: isProtected } = await getBackupConfig();
  openBackupPasswordDialog({
    eyebrow: "Backup files",
    title: isProtected ? "Change the password" : "Set a password",
    choosing: true,
    canRemove: isProtected,
    submitLabel: "Protect new files",
    onSubmit: async (password) => {
      if (password.length < BACKUP_MIN_PASSWORD) { showBackupPasswordError(`Use at least ${BACKUP_MIN_PASSWORD} characters.`); return; }
      if (password !== backupNodes.repeat.value) { showBackupPasswordError("The two passwords are not the same."); return; }
      await setBackupPassword(password);
      backupNodes.dialog.close();
      await renderBackupSettings();
      showToast(isProtected ? "New files use the new password" : "New backup files are protected");
    }
  });
});
backupNodes.remove.addEventListener("click", async () => {
  await removeBackupPassword();
  backupNodes.dialog.close();
  await renderBackupSettings();
  showToast("New backup files have no password");
});

function isProtectedBackup(value) {
  return isRecord(value) && value.format === BACKUP_FORMAT && ["salt", "iv", "cipher"].every((key) => typeof value[key] === "string")
    && Number.isInteger(value.iterations) && value.iterations > 0 && value.iterations <= BACKUP_MAX_ITERATIONS;
}

// Asks for the password until it fits. Resolves with the contents, or null when you cancel.
function unlockBackup(value, fileName) {
  return new Promise((resolve) => {
    let contents = null;
    openBackupPasswordDialog({
      eyebrow: "Restore a backup",
      title: "This file has a password",
      fileName,
      choosing: false,
      submitLabel: "Open",
      onSubmit: async (password) => {
        try {
          contents = await decryptWithPassword(value, password);
        } catch {
          showBackupPasswordError("That password does not open this file.");
          backupNodes.password.select();
          return;
        }
        backupNodes.dialog.close();
      }
    });
    backupNodes.dialog.addEventListener("close", () => resolve(contents), { once: true });
  });
}

// ---- When a backup is due ----

extensionApi.storage.onChanged.addListener((changes) => {
  if (changes[BACKUP_CONFIG_KEY] && nodes.settingsDialog.open) void renderBackupSettings();
});
// A dashboard can stay open for days.
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void runDueBackup(); });
void runDueBackup();
