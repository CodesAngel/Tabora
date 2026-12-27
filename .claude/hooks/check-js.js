// PostToolUse: syntax-check edited JS; run unit tests when shared.js, background.js or a unit test changed.
const path = require("path");
const { spawnSync } = require("child_process");
let input = "";
process.stdin.on("data", (c) => (input += c));
process.stdin.on("end", () => {
  const file = JSON.parse(input || "{}").tool_input?.file_path || "";
  const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const rel = path.relative(root, path.resolve(root, file)).replace(/\\/g, "/");
  if (!rel.endsWith(".js") || rel.startsWith("..") || rel.startsWith("vendor/") || rel.startsWith(".claude/")) return;

  const checks = [["--check", rel]];
  const unitTested = ["shared.js", "background.js", "tests/shared.test.js", "tests/background.test.js"];
  if (unitTested.includes(rel)) checks.push(["tests/shared.test.js"], ["--test", "tests/background.test.js"]);
  for (const args of checks) {
    const r = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8" });
    if (r.status !== 0) {
      console.error(`node ${args.join(" ")} failed:\n${(r.stderr || r.stdout).slice(-3000)}`);
      process.exit(2);
    }
  }
});
