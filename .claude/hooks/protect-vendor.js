// PreToolUse: block edits to vendored pdf.js, which must stay unmodified.
const path = require("path");
let input = "";
process.stdin.on("data", (c) => (input += c));
process.stdin.on("end", () => {
  const file = JSON.parse(input || "{}").tool_input?.file_path || "";
  const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const rel = path.relative(root, path.resolve(root, file)).replace(/\\/g, "/");
  if (rel.startsWith("vendor/")) {
    console.error(`Blocked: ${rel} is vendored pdf.js and must stay unmodified. Change reader.js instead.`);
    process.exit(2);
  }
});
