Read the built-in `mcp-app-development` skill and build a local-only **Usage Dashboard** MCP App plugin under `[PLUGIN_DIR]` (default: `~/.gemini/config/plugins/usage-dashboard/` on macOS/Linux, or `%USERPROFILE%\.gemini\config\plugins\usage-dashboard\` on Windows).

**Step 0 (Safety & Language Setup)**:
1. Before writing any files, check if `[PLUGIN_DIR]` already exists and ask me before overwriting existing files.
2. Ask me what language I want the dashboard UI and menu title to use (default: `[DEFAULT_LANGUAGE]` = **English**).

**Requirements**:
1. **Zero extra API/LLM calls & Real Data Only**:
   - Use `os.homedir()` in Node.js to scan `<home>/.gemini/antigravity/brain/*/.system_generated/logs/transcript.jsonl` (and `<home>/.gemini/antigravity-cli/brain/*/.system_generated/logs/transcript.jsonl` if present).
   - Parse `USER_INPUT` steps (`content`, extracting `<USER_REQUEST>...</USER_REQUEST>` for conversation titles; if absent, fall back to a truncated first line of `content` or `"Untitled"`) and `PLANNER_RESPONSE` steps (`created_at`, `model`, `input_tokens`, `cache_read_tokens`, `output_tokens`, `tool_calls`, defaulting missing numeric fields to `0` and missing `tool_calls` to `[]`). Wrap line-by-line `JSON.parse` in `try/catch` to safely skip blank, partial, or malformed JSONL lines (e.g., from an active session) without crashing. If local `transcript.jsonl` files exist, inspect a sample line to verify field names. If none exist, render an empty state (`0` metrics)—**never invent or hardcode mock data**.
   - All UI refreshes, filter changes, and detail views must use `visibility: ["app"]` tools (`get_usage_data`, `save_quota_config`, `get_conversation_details`). Enforce path-traversal protection in `get_conversation_details` by looking up conversations only from an indexed conversation map (or validating that the resolved file path stays strictly within the scanned `brain` directories).
2. **Cross-Platform Server & Entrypoints**:
   - In `package.json`, set `"type": "module"`, `"license": "MIT"`, and install `@modelcontextprotocol/sdk`, `@modelcontextprotocol/ext-apps`, `zod`, and `esbuild` with compatible major-version ranges pinned in `package.json` (running `node node_modules/esbuild/install.js` if `esbuild` postinstall was skipped).
   - In `plugin.json`, set `"name": "usage-dashboard"`. In `mcp_config.json`, use server key `"dashboard"` (producing `usage-dashboard_dashboard`) with `"command": "node"` and `"args"` pointing to the resolved absolute path of `server.mjs` and `--data_dir` (never use a bash wrapper, `~`, `%USERPROFILE%`, or unexpanded `${PLUGIN_ROOT}` in JSON; on Windows, use `/` or escaped `\\`).
   - Register `open_usage_dashboard` with `ui://usage-dashboard/app.html` (`text/html;profile=mcp-app`) and `com.google.antigravity/ui.entrypoints` for both `global` (left sidebar under Plugins) and `aux_pane` (side pane `+` menu).
3. **CSP-Compliant UI & Lifecycle**:
   - Bundle `@modelcontextprotocol/ext-apps` (`App`, `applyDocumentTheme`, `applyHostStyleVariables`) with `esbuild` into a single self-contained `app.html` (< 10 MiB, all JS/CSS inlined to satisfy `default-src 'none'` iframe CSP).
   - Register `app.ontoolinput`, `app.ontoolresult`, and `app.onhostcontextchanged` **before** calling `await app.connect()`.
   - Prevent XSS by rendering all dynamic strings from `transcript.jsonl` (conversation titles, `content`, `model`, `tool_calls`) via `textContent` or strict HTML escaping—never pass raw transcript text into `innerHTML`.
   - Include: Rolling 5h/7d quota estimation (defaults: `[DEFAULT_5H_LIMIT]` = `20M`, `[DEFAULT_7D_LIMIT]` = `100M`) with configurable limits & earliest release countdown, time-range & source filters (`5h`, `24h`, `7d`, `30d`, `all`; `all`, `app`, `cli`), KPI cards (total tokens, cache hit rate, input, output), per-model distribution bars, daily stacked bar chart with hover tooltips, top tools list, and a searchable/sortable conversation table with per-step detail modal.
4. **Verification Gate**:
   - Verify `usage-store.mjs` runs with exit code `0`, verify `server.mjs` MCP stdio handshake (`initialize` succeeds, `tools/list` contains `open_usage_dashboard` + the 3 `visibility: ["app"]` tools, `resources/list` returns `ui://usage-dashboard/app.html` with `mimeType: "text/html;profile=mcp-app"`), and refresh/start `usage-dashboard_dashboard` before finishing.
