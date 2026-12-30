# Antigravity Usage Dashboard

[English](./README.md) | [繁體中文](./README.zh-TW.md)

A **zero-token-cost, local-only** Model Usage & Live Quota Dashboard for **Antigravity**, packaged as a ready-to-install MCP App plugin.

All plugin source files, unit & MCP integration tests, a reproducible single-file UI bundle (`plugin/app.html`), and a cross-platform Node.js installer (`install.mjs`) live right in this repository—so you (or your Antigravity agent) can install and upgrade it from GitHub in seconds, just like an app.

> **Privacy & Zero Extra Token Cost**: Everything stays strictly on your machine. Live quota checks talk only to your local loopback Antigravity daemon (`~/.gemini/antigravity/daemon/*.json`) or the signed-in `agy` CLI (`agy usage --json`) with caching and 30-minute failure backoff, while detailed token analytics are parsed from local `transcript.jsonl` files (cached by file mtime/size). Opening the dashboard, switching filters, exporting CSV/JSON, and 15-second auto-refresh communicate only between the local iframe UI and your local Node.js MCP server—**no LLM API calls are ever made**.

---

## Screenshots

| Dark Theme | Light Theme |
| :---: | :---: |
| ![Antigravity Usage Dashboard — Dark Theme](./docs/screenshots/dashboard-dark.png) | ![Antigravity Usage Dashboard — Light Theme](./docs/screenshots/dashboard-light.png) |

---

## Install in 10 Seconds

### Prerequisites

- **Antigravity** (Desktop App and/or `agy` CLI)
- **Node.js** `v18+` (recommended `v20+`) and `npm`

### Option 1: Let Antigravity Agent Install It (Recommended)

Open a chat in Antigravity and paste either:

```text
Install https://github.com/zhen4373/antigravity-usage-dashboard (release v1.2.0)
```

or copy [`PROMPT.md`](./PROMPT.md) for guided language selection on fresh installs and settings-preserving upgrade confirmation. Your agent will download the pinned release, run `node install.mjs`, verify the MCP handshake, and give you a one-click link to enable the plugin.

### Option 2: One-Line Terminal Install / Upgrade (Pinned Release `v1.2.0`)

**macOS / Linux:**

```bash
tmp=$(mktemp -d) && git clone --depth 1 --branch v1.2.0 https://github.com/zhen4373/antigravity-usage-dashboard.git "$tmp" && node "$tmp/install.mjs" && rm -rf "$tmp"
```

**Windows (PowerShell):**

```powershell
$tmp = Join-Path $env:TEMP ("ag-usage-" + [guid]::NewGuid().ToString("N")); git clone --depth 1 --branch v1.2.0 https://github.com/zhen4373/antigravity-usage-dashboard.git $tmp; node "$tmp\install.mjs"; Remove-Item -Recurse -Force $tmp
```

> **Upgrading**: Re-run the command with the latest release tag to upgrade in place—`install.mjs` automatically preserves your `.data/` settings and cache. Pass `--force-config` only if you want CLI flags (`--lang`, `--strategy`, `--limit-*`) to overwrite an existing `.data/config.json`.
>
> Want the bleeding-edge development branch instead of a pinned release? Omit `--branch v1.2.0`.

#### Installer Options (`node install.mjs --help`)

| Option | Default | Description |
| :--- | :--- | :--- |
| `--dir=<path>` | `~/.gemini/config/plugins/usage-dashboard` | Custom install location |
| `--lang=<code>` | `en` | Initial UI language (`en`, `zh-TW`, `zh-CN`) |
| `--strategy=<mode>` | `daemon-first` | Live quota strategy (`daemon-first`, `cli-first`, `daemon-only`, `cli-only`, `disabled`) |
| `--limit-5h=<M>` | `20` | Default Rolling 5-hour transcript token limit (millions) |
| `--limit-7d=<M>` | `100` | Default Rolling 7-day transcript token limit (millions) |
| `--rebuild` | `false` | Install devDependencies and rebuild `app.html` locally from `src/` via `esbuild` |
| `--node-cmd=<path>` | `process.execPath` | Node binary path written into `mcp_config.json` |
| `--force-config` | `false` | Overwrite existing `.data/config.json` values with CLI flags |
| `--uninstall` | `false` | Remove plugin files (preserves `.data/`; add `--purge-data` to delete `.data/` too) |
| `--dry-run` | `false` | Preview actions and generated `mcp_config.json` without modifying disk |

### Activate & Open

Once `install.mjs` finishes and reports **Verified MCP server**:

1. Enable or restart `usage-dashboard_dashboard` under **Customizations / MCP Servers** in Antigravity (reload the window if it is a first-time install).
2. Click **Usage Dashboard** under **Plugins** in the left sidebar (or from the side pane `+` menu).

---

## What You Get

- **Sidebar & Side-Pane Entrypoints**: Adds **Usage Dashboard** under **Plugins** in the left sidebar and in the side pane `+` menu.
- **Decoupled Live Account Quota Monitoring**: Displays real Antigravity `5-hour` and `Weekly` remaining percentages and exact reset countdowns per model group (`Gemini`, `Claude/GPT`), plan badge, and data source (`Local Daemon` / `agy CLI` / `Cached` / `Stale Cache`). Live quota polling runs independently (`get_live_quota`) so transcript analytics never block waiting for daemon/CLI responses.
- **Rolling 5h & 7d Transcript Estimation**: Always aggregates all local sources (`App` + `CLI`) so account-wide remaining quota stays accurate even when filtering detailed analytics. Includes color-coded progress bars, earliest-usage release countdown, `Include Cache` / `Exclude Cache` toggle, and customizable limits (`20M` / `100M` defaults).
- **Fast Incremental Rendering & Full Dark/Light Theme**: File mtime/size transcript caching keeps refreshes snappy, incremental DOM updates preserve open modals, scroll position, and CJK IME search composition, and theme-aware CSS variables adapt cleanly to both Dark and Light host themes.
- **KPI Overview, Breakdowns & Format Diagnostics**:
  - Total tokens, cache hit rate, new input tokens, output tokens (including thinking), active days, and tool call counts
  - Per-model and model-group distribution (`Card` / `List` views)
  - Interactive daily stacked bar chart with hover tooltips and cache-read toggle
  - Top 12 most-used tools
  - **Format compatibility warnings**: Alerts you explicitly if Antigravity's `transcript.jsonl` schema changes or token fields are missing instead of silently displaying `0`
- **Filters, Pagination, Export & Keyboard Shortcuts**:
  - Filter by `All Sources` / `App` / `CLI` and `5 Hours` / `24 Hours` / `7 Days` / `30 Days` / `All` / `Custom` date range
  - Paginated (`25` / `50` / `100` rows), searchable, sortable conversation table with a per-step detail modal
  - **CSV & JSON export** (formula-injection safe and respects **Privacy Mode**)
  - Keyboard shortcuts: `/` focuses search, `r` refreshes, `Esc` closes modals, `Enter`/`Space` sorts headers and opens rows
  - **Privacy Mode** toggle, configurable warning/danger thresholds (`danger < warning` validated), and 3-language UI (`English`, `Traditional Chinese`, `Simplified Chinese`)

---

## How Live Quota Works

Live quota polling uses a local-only, fault-tolerant fallback chain (default strategy: `daemon-first`, configurable in Settings):

1. **Tier 1 — Local Daemon RPC (`~/.gemini/antigravity/daemon/*.json`)**: Reads active daemon discovery files (verifying the PID is alive and connecting strictly to loopback `127.0.0.1`), then calls `RetrieveUserQuotaSummary` and `GetUserStatus` via local Connect-RPC to fetch real `5-hour` / `Weekly` buckets and plan tier in milliseconds—no subprocesses needed.
2. **Tier 2 — `agy` CLI Fallback (`agy usage --json`)**: If no active local daemon is found, checks `agy --version` first (`>= 1.5.22` uses `agy usage --json`; `1.1.11..1.5.21` uses print mode; `< 1.1.11` is skipped) with non-interactive environment guards (`BROWSER=false`, `AGY_CLI_DISABLE_AUTO_UPDATE=true`, early abort on auth prompts).
3. **Backoff & Graceful Fallback**:
   - Successful reads are cached for **60 seconds** so 15-second UI auto-refresh never hammers the daemon or CLI.
   - Failed or unauthenticated CLI reads back off for **30 minutes** (with a 60-second cooldown on manual refresh) so it never spams sign-in prompts.
   - If a refresh fails after a previous success, the last known limits remain visible as a stale cache, and local `transcript.jsonl` Rolling 5h/7d estimates always remain available underneath.

---

## Local Development & Verification

```bash
cd plugin
npm ci
npm test          # Run unit, security, UI logic, and MCP server integration tests
npm run build     # Rebuild self-contained app.html from src/
cd ..
node scripts/ci-smoke.mjs
```

By default, `install.mjs` copies the CI-verified pre-built `plugin/app.html` and installs only runtime dependencies (`npm ci --omit=dev --ignore-scripts`), avoiding `esbuild` native binary postinstall issues. Pass `--rebuild` if you prefer compiling `app.html` locally from `src/`.

---

## Troubleshooting

- **Live Account Quota shows unavailable or "Not signed in"**: Keep Antigravity Desktop App running (so `~/.gemini/antigravity/daemon/*.json` is active) or sign in once via `agy` in your terminal, then click **Check Now** (after the 60-second CLI cooldown). You can also switch strategies or disable live quota checks in **Settings**.
- **Using a raw Gemini API key**: Official Antigravity quota buckets are tied to signed-in consumer/enterprise accounts and are not exposed for raw API keys. Local `transcript.jsonl` estimates and all analytics charts continue to work normally.
- **Dashboard entry doesn't appear after install/upgrade**: Restart `usage-dashboard_dashboard` under **Customizations / MCP Servers** and reload the Antigravity window.
- **Node version manager (`nvm` / `fnm` / Homebrew) on macOS**: `install.mjs` writes `process.execPath` (the resolved absolute path to `node`) into `mcp_config.json` automatically so GUI-launched Antigravity can start the server reliably. Pass `--node-cmd=node` only if you specifically want a `PATH` lookup.

---

## Repository Contents

- [`install.mjs`](./install.mjs) — Cross-platform installer, updater, uninstaller, and MCP handshake verifier.
- [`plugin/`](./plugin/) — Complete Antigravity MCP App plugin source, pre-built `app.html`, fixtures, and unit/integration tests.
- [`scripts/ci-smoke.mjs`](./scripts/ci-smoke.mjs) — Cross-platform end-to-end installer smoke test.
- [`PROMPT.md`](./PROMPT.md) — Short agent-friendly install/upgrade prompt referencing the pinned release tag.
- [`CHANGELOG.md`](./CHANGELOG.md) — Release history and changelog.
- [`SECURITY.md`](./SECURITY.md) — Security architecture and vulnerability reporting policy.
- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — Contribution and security guidelines.
- [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) — Cross-platform CI matrix (Ubuntu, macOS, Windows × Node 18, 20, 22), reproducible `app.html` check, dependency audit, and installer smoke test.

---

## Disclaimer

- **Unofficial Project**: This is an independent, community-created project and is **not** affiliated with, endorsed by, or sponsored by Google or the Antigravity team. All trademarks belong to their respective owners.
- **No Warranty & Quota Accuracy**: This repository and the installed plugin are provided **"AS IS"**, without warranty of any kind. Live quota panels reflect data reported by the local Antigravity daemon or `agy` CLI (which may be unavailable when using a raw API key), while the rolling 5h/7d token bars remain **local estimates** derived from `transcript.jsonl`.
- **Internal Format Stability**: The dashboard reads `.system_generated/logs/transcript.jsonl`, local daemon discovery files (`~/.gemini/antigravity/daemon/*.json`), and `agy usage --json` output, which may change in future Antigravity updates. If token fields can no longer be read, the dashboard displays an explicit format compatibility warning.
