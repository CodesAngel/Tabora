// Runs tests/browser-smoke.js in a fresh throwaway Edge profile, then closes the browser and deletes the profile.
// Env: TABORA_BROWSER (browser exe path), TABORA_DEBUG_PORT (default 9333). Other TABORA_* vars pass through.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, spawnSync } = require("child_process");

const root = path.resolve(__dirname, "../../..");
const port = Number(process.env.TABORA_DEBUG_PORT || 9333);
const browser = process.env.TABORA_BROWSER || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function portInUse() {
  try { await fetch(`http://127.0.0.1:${port}/json/version`); return true; } catch { return false; }
}

(async () => {
  // A browser already on this port may be a reused or real session; never test against it.
  if (await portInUse()) {
    console.error(`Port ${port} is already in use. Close that browser first (stray tabs break the test).`);
    process.exit(1);
  }
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "tabora-smoke-"));
  const child = spawn(browser, [
    `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--load-extension=${root}`,
    "--disable-sync", "--disable-features=msImplicitSignin,msEdgeSync", "--no-first-run", "--no-default-browser-check",
  ], { stdio: "ignore" });

  let code = 1;
  try {
    for (let i = 0; i < 100 && !(await portInUse()); i++) await sleep(200);
    if (!(await portInUse())) throw new Error(`Browser did not open port ${port}`);
    code = spawnSync(process.execPath, ["tests/browser-smoke.js"], {
      // The test can hang after a failure (open socket), so cap it and still clean up.
      cwd: root, stdio: "inherit", timeout: 240000, env: { ...process.env, TABORA_DEBUG_PORT: String(port) },
    }).status ?? 1;
  } catch (error) {
    console.error(error.message);
  } finally {
    if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    else child.kill();
    // The browser keeps file locks for a moment after exit.
    for (let i = 0; i < 20; i++) {
      try { fs.rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(250); }
    }
  }
  console.log(code === 0 ? "SMOKE PASSED" : `SMOKE FAILED (exit ${code})`);
  process.exit(code);
})();
