---
name: smoke
description: Run Tabora's browser smoke test in a fresh throwaway Edge profile and report the result.
disable-model-invocation: true
---

Run the smoke test:

```
node .claude/skills/smoke/smoke.js
```

The script starts Edge with a new temporary profile and the extension loaded, runs `tests/browser-smoke.js`, then closes Edge and deletes the profile. It refuses to run if the debug port is already in use.

- Brave: set `TABORA_BROWSER` to the `brave.exe` path and `TABORA_DEBUG_PORT=9334`.
- Screenshots and tracing: the `TABORA_SCREENSHOT*` and `TABORA_SMOKE_TRACE=1` variables pass through.
- The online-PDF check is skipped in a fresh profile. That is expected.

Report pass or fail. On failure, show the failing assertion and the lines around it from the output.
