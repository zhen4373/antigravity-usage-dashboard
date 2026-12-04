# Antigravity Local Model Usage Dashboard (MCP App Plugin)

A zero-token-cost, local-only **Model Usage Dashboard** packaged as an Antigravity **MCP App** plugin. It adds a **Usage Dashboard** entry directly under **Plugins** in the Antigravity left sidebar (`global` entrypoint) as well as in the side pane `+` menu (`aux_pane` entrypoint).

> **Zero Extra Token Consumption**: All metrics are parsed directly from local `transcript.jsonl` files on disk. Opening the dashboard, switching filters, and 15-second auto-refresh all run via `visibility: ["app"]` MCP tools between the iframe UI and the local Node.js MCP server—**no LLM API calls are ever made**.

---

## 1. First-Time Setup: Language Preference

**Default UI Language**: **English**

Before generating or customizing the UI, **ask the user which language they prefer for the dashboard interface** (e.g., English [default], Traditional Chinese, Simplified Chinese, Japanese, etc.), and localize all UI labels, headings, and tool titles accordingly.

---

## 2. Architecture Overview

1. **Plugin Discovery**: Placed in `[PLUGIN_DIR]` (default: `~/.gemini/config/plugins/usage-dashboard/` on macOS/Linux, or `%USERPROFILE%\.gemini\config\plugins\usage-dashboard\` on Windows) with `plugin.json` and `mcp_config.json`. Antigravity discovers it automatically.
   - Setting `plugin.json` `"name": "usage-dashboard"` and `mcp_config.json` `"mcpServers": { "dashboard": ... }` produces the namespaced server ID **`usage-dashboard_dashboard`**.
2. **MCP Server (`server.mjs`)**:
   - Serves a single self-contained HTML UI resource at `ui://usage-dashboard/app.html` with MIME type `text/html;profile=mcp-app`.
   - Exposes `open_usage_dashboard` with `_meta`:
     ```json
     {
       "ui": { "resourceUri": "ui://usage-dashboard/app.html" },
       "com.google.antigravity/ui": {
         "entrypoints": [
           { "type": "aux_pane", "title": "Usage Dashboard" },
           { "type": "global", "title": "Usage Dashboard" }
         ]
       }
     }
     ```
   - Exposes app-only tools (`_meta: { ui: { visibility: ["app"] } }`) hidden from the model:
     - `get_usage_data`: Re-scans local logs for a given `{ range, source }`.
     - `save_quota_config`: Persists Rolling 5h/7d token limits and cache inclusion toggle to `--data_dir/config.json`.
     - `get_conversation_details`: Returns step-by-step token and tool usage for a clicked conversation (keeps initial `CallToolResult` well below the 1 MiB trajectory cap).
3. **Local Log Parser (`usage-store.mjs`)**:
   - Uses `os.homedir()` to scan `<home>/.gemini/antigravity/brain/*/.system_generated/logs/transcript.jsonl` and `<home>/.gemini/antigravity-cli/brain/*/.system_generated/logs/transcript.jsonl` (if present).
   - Reads `USER_INPUT` steps (`content`, extracting `<USER_REQUEST>...</USER_REQUEST>` for conversation titles) and `PLANNER_RESPONSE` steps (`created_at`, `model`, `input_tokens`, `cache_read_tokens`, `output_tokens`, and `tool_calls`).
   - If no `transcript.jsonl` files exist yet, returns empty/`0` metrics (never fabricates mock data).
4. **Self-Contained Frontend (`src/app.js`, `src/app.css` -> `app.html`)**:
   - Uses `@modelcontextprotocol/ext-apps` (`App`, `applyDocumentTheme`, `applyHostStyleVariables`).
   - Registers `ontoolinput`, `ontoolresult`, and `onhostcontextchanged` **before** calling `await app.connect()`.
   - Bundled with `esbuild` via `build-ui.mjs` into a single `app.html` (< 10 MiB, with all JS and CSS inlined—no external script/CSS requests, satisfying Antigravity's strict `default-src 'none'` iframe CSP).

---

## 3. Directory Structure

```text
[PLUGIN_DIR]/
├── plugin.json          # Manifest ("name": "usage-dashboard", "displayName", "description", "version", "logo")
├── mcp_config.json      # Launches `node` directly with [ABS_PLUGIN_DIR]/server.mjs and --data_dir
├── package.json         # "type": "module"; @modelcontextprotocol/sdk, @modelcontextprotocol/ext-apps, zod, esbuild
├── usage-store.mjs      # Cross-platform transcript.jsonl scanner & quota/analytics aggregator
├── server.mjs           # MCP server exposing UI resource + entrypoint & app-only tools
├── build-ui.mjs         # esbuild bundler producing self-contained app.html
├── app.html             # Built single-file UI (< 10 MiB)
├── assets/
│   └── logo.svg         # Plugin icon
└── src/
    ├── app.js           # Dashboard UI logic & MCP App SDK bridge
    └── app.css          # Theme-aware styles using Antigravity CSS variables
```

---

## 4. UI Features & Layout (English Default)

- **Header**: Title (`Model Usage Monitor`), last updated timestamp, `Auto-refresh (15s)` checkbox, and manual `Refresh` button.
- **Account Quota Estimation**:
  - Toggle pill: `Include Cache` / `Exclude Cache`
  - `Configure Limits` modal to customize Rolling 5h and Rolling 7d token limits (in Millions; defaults: `20M` / `100M`)
  - Side-by-side **Rolling 5h** and **Rolling 7d** cards with color-coded progress bars (green/amber/red), remaining %, used/limit, call count, new input, output, and earliest-usage release countdown.
- **Filter Bar**:
  - Source tabs: `All Sources`, `App`, `CLI`
  - Time range tabs: `5 Hours`, `24 Hours`, `7 Days`, `30 Days`, `All`
- **4 KPI Cards**:
  - `Total Tokens` (calls, conversations, active days)
  - `Cache Hit Rate` (cache read tokens)
  - `New Input Tokens` (non-cached input)
  - `Output Tokens` (thinking + output, total tool calls)
- **Model Distribution**: Horizontal progress bars per model with color dots, total tokens, percentage, calls, input, cache read, and output.
- **Daily Trend & Top Tools**:
  - Interactive SVG stacked bar chart (`Daily Token Trend`) with `Show/Hide Cache Read` toggle and hover tooltips.
  - `Top Tools` (top 12 tools by call count).
- **Conversation Breakdown Table**: Searchable, sortable table; clicking any row opens a modal with per-step token and tool details.

---

## 5. Cross-Platform Setup & Verification Steps

### Prerequisites
- Node.js (v18+ / v20+) and `npm`
- **Cross-platform `mcp_config.json`**: Invoke `node` directly instead of a shell wrapper so it works identically on macOS, Linux, and Windows, and use the explicit absolute path to `server.mjs` (since some Antigravity builds do not expand `${PLUGIN_ROOT}` inside `"command"`, and `~` / `%USERPROFILE%` are not expanded by `node` in JSON `args`; on Windows, use `/` or escaped `\\`):
  ```json
  {
    "mcpServers": {
      "dashboard": {
        "command": "node",
        "args": [
          "[ABS_PLUGIN_DIR]/server.mjs",
          "--data_dir=[ABS_PLUGIN_DIR]/.data"
        ]
      }
    }
  }
  ```

### Install & Build
```bash
cd [PLUGIN_DIR]
npm install --no-audit --no-fund
node node_modules/esbuild/install.js   # if npm skipped esbuild postinstall
node build-ui.mjs
```

### Verify Local Parsing & MCP Handshake
1. Verify `usage-store.mjs` parses local transcripts:
   ```bash
   node -e "import('[ABS_PLUGIN_DIR]/usage-store.mjs').then(m => console.log(m.getUsageSummary({ range: 'all' }).summary))"
   ```
2. Verify MCP stdio JSON-RPC (`initialize`, `tools/list`, `resources/list`) by piping the three requests into `node [ABS_PLUGIN_DIR]/server.mjs`:
   - `open_usage_dashboard` includes `_meta.ui.resourceUri: "ui://usage-dashboard/app.html"` and `_meta["com.google.antigravity/ui"].entrypoints` with `aux_pane` and `global`.
   - `get_usage_data`, `save_quota_config`, and `get_conversation_details` have `_meta.ui.visibility: ["app"]`.
   - `ui://usage-dashboard/app.html` has `mimeType: "text/html;profile=mcp-app"`.
3. **Activate in Antigravity**:
   - Restart the `usage-dashboard_dashboard` server (derived from `plugin.json` `name: "usage-dashboard"` + `mcp_config.json` server key `"dashboard"`) from **Customizations / MCP Servers** (and reload the window if needed) so **Usage Dashboard** appears in the left sidebar under **Plugins** and in the side pane `+` menu.

---

## 6. Prompt for Reproducing on Another Antigravity Instance

Copy and paste the following prompt into Antigravity chat to have your agent build the exact same plugin (optionally customizing `[PLUGIN_DIR]`, `[DEFAULT_LANGUAGE]`, `[DEFAULT_5H_LIMIT]`, and `[DEFAULT_7D_LIMIT]`):

> Read the built-in `mcp-app-development` skill and build a local-only **Usage Dashboard** MCP App plugin under `[PLUGIN_DIR]` (default: `~/.gemini/config/plugins/usage-dashboard/` on macOS/Linux, or `%USERPROFILE%\.gemini\config\plugins\usage-dashboard\` on Windows).
>
> **Step 0 (Safety & Language Setup)**:
> 1. Before writing any files, check if `[PLUGIN_DIR]` already exists and ask me before overwriting existing files.
> 2. Ask me what language I want the dashboard UI and menu title to use (default: `[DEFAULT_LANGUAGE]` = **English**).
>
> **Requirements**:
> 1. **Zero extra API/LLM calls & Real Data Only**:
>    - Use `os.homedir()` in Node.js to scan `<home>/.gemini/antigravity/brain/*/.system_generated/logs/transcript.jsonl` (and `<home>/.gemini/antigravity-cli/brain/*/.system_generated/logs/transcript.jsonl` if present).
>    - Parse `USER_INPUT` steps (`content`, extracting `<USER_REQUEST>...</USER_REQUEST>` for conversation titles; if absent, fall back to a truncated first line of `content` or `"Untitled"`) and `PLANNER_RESPONSE` steps (`created_at`, `model`, `input_tokens`, `cache_read_tokens`, `output_tokens`, `tool_calls`, defaulting missing numeric fields to `0` and missing `tool_calls` to `[]`). If local `transcript.jsonl` files exist, inspect a sample line to verify field names. If none exist, render an empty state (`0` metrics)—**never invent or hardcode mock data**.
>    - All UI refreshes, filter changes, and detail views must use `visibility: ["app"]` tools (`get_usage_data`, `save_quota_config`, `get_conversation_details`).
> 2. **Cross-Platform Server & Entrypoints**:
>    - In `package.json`, set `"type": "module"` and install `@modelcontextprotocol/sdk`, `@modelcontextprotocol/ext-apps`, `zod`, and `esbuild` (running `node node_modules/esbuild/install.js` if `esbuild` postinstall was skipped).
>    - In `plugin.json`, set `"name": "usage-dashboard"`. In `mcp_config.json`, use server key `"dashboard"` (producing `usage-dashboard_dashboard`) with `"command": "node"` and `"args"` pointing to the resolved absolute path of `server.mjs` and `--data_dir` (never use a bash wrapper, `~`, `%USERPROFILE%`, or unexpanded `${PLUGIN_ROOT}` in JSON; on Windows, use `/` or escaped `\\`).
>    - Register `open_usage_dashboard` with `ui://usage-dashboard/app.html` (`text/html;profile=mcp-app`) and `com.google.antigravity/ui.entrypoints` for both `global` (left sidebar under Plugins) and `aux_pane` (side pane `+` menu).
> 3. **CSP-Compliant UI & Lifecycle**:
>    - Bundle `@modelcontextprotocol/ext-apps` (`App`, `applyDocumentTheme`, `applyHostStyleVariables`) with `esbuild` into a single self-contained `app.html` (< 10 MiB, all JS/CSS inlined to satisfy `default-src 'none'` iframe CSP).
>    - Register `app.ontoolinput`, `app.ontoolresult`, and `app.onhostcontextchanged` **before** calling `await app.connect()`.
>    - Include: Rolling 5h/7d quota estimation (defaults: `[DEFAULT_5H_LIMIT]` = `20M`, `[DEFAULT_7D_LIMIT]` = `100M`) with configurable limits & earliest release countdown, time-range & source filters (`5h`, `24h`, `7d`, `30d`, `all`; `all`, `app`, `cli`), KPI cards (total tokens, cache hit rate, input, output), per-model distribution bars, daily stacked bar chart with hover tooltips, top tools list, and a searchable/sortable conversation table with per-step detail modal.
> 4. **Verification Gate**:
>    - Verify `usage-store.mjs` runs with exit code `0`, verify `server.mjs` MCP stdio handshake (`initialize` succeeds, `tools/list` contains `open_usage_dashboard` + the 3 `visibility: ["app"]` tools, `resources/list` returns `ui://usage-dashboard/app.html` with `mimeType: "text/html;profile=mcp-app"`), and refresh/start `usage-dashboard_dashboard` before finishing.
