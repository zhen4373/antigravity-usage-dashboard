# Antigravity Usage Dashboard

[English](./README.md) | [繁體中文](./README.zh-TW.md)

A local-only MCP App plugin for **Antigravity** that monitors live account quota and analyzes local conversation token usage with zero extra LLM API calls.

![Antigravity Usage Dashboard overview in Dark Theme showing live account quota buckets, rolling 5-hour and 7-day token estimations, and 7-day KPI summary cards](./docs/screenshots/dashboard-dark.png)

*Screenshots use synthetic demo data.*

<details>
<summary>More screenshots (Model Distribution, Daily Trend, Top Tools &amp; Light Theme)</summary>

<br />

![Antigravity Usage Dashboard analytics view in Dark Theme showing model usage distribution across Gemini, Claude, and OpenAI, a 7-day stacked daily token trend chart, and top 12 tools](./docs/screenshots/dashboard-analytics-dark.png)

<br />

![Antigravity Usage Dashboard overview in Light Theme showing live account quota buckets, rolling 5-hour and 7-day token estimations, and 7-day KPI summary cards](./docs/screenshots/dashboard-light.png)

</details>

---

## What It Does

The plugin itself makes no outbound network requests and zero extra LLM API calls. The embedded dashboard UI (`plugin/app.html`) communicates only with your local Node.js MCP server (`plugin/server.mjs`), which reads local `transcript.jsonl` files and queries your local Antigravity daemon (`127.0.0.1`) or signed-in `agy` CLI for account quota (the daemon/CLI themselves may contact Antigravity's backend to refresh quota):

- **Live Account Quota (`plugin/antigravity-quota.mjs`)**: Displays `5-hour` and `Weekly` remaining quota percentages, reset countdowns per model group, and account plan info.
  - Uses a `daemon-first` fallback chain by default: first queries active local Antigravity daemon discovery files (`~/.gemini/antigravity/daemon/*.json`) over loopback (`127.0.0.1`) via Connect-RPC (`RetrieveUserQuotaSummary`, `GetUserStatus`), then falls back to the signed-in `agy` CLI (`agy usage --json` on `>= 1.5.22`, print mode on `1.1.11..1.5.21`).
  - Polls independently from transcript scanning, caches successful reads for 60 seconds, backs off for 30 minutes on CLI auth/read failures (60-second manual cooldown), and keeps the last known values visible as stale cache if a refresh fails.
- **Local Transcript Analytics (`plugin/usage-store.mjs`)**: Scans local `transcript.jsonl` files under `~/.gemini/antigravity/brain` (`App`) and `~/.gemini/antigravity-cli/brain` (`CLI`), cached by file mtime and size.
  - **KPIs & Charts**: Total tokens, cache hit rate, new input tokens, output tokens, active days, tool call counts, model distribution (`Card` / `List`), daily stacked bar chart, and top 12 tools.
  - **Rolling 5h & 7d Estimates**: Aggregates both `App` and `CLI` sources with color-coded progress bars, earliest-usage release countdown, `Include Cache` / `Exclude Cache` toggle, and customizable limits (`20M` / `100M` defaults).
  - **Conversations & Export**: Filter by source (`All` / `App` / `CLI`) and date range (`5h` / `24h` / `7d` / `30d` / `All` / `Custom`), search/sort/paginate (`25` / `50` / `100` rows), inspect per-step token and tool breakdowns in a detail modal, and export CSV/JSON (formula-injection safe and Privacy Mode aware).
  - **Diagnostics & UX**: Explicit format compatibility warnings if transcript token fields change, Dark/Light theme support, Privacy Mode, keyboard shortcuts (`/` search, `r` refresh, `Esc` close modal), and 3 UI languages (`en`, `zh-TW`, `zh-CN`).
- **MCP Server (`plugin/server.mjs`)**: Exposes the single-file UI resource (`ui://usage-dashboard/app.html`) and 5 stdio tools:
  - `open_usage_dashboard` — opens the dashboard UI in Antigravity's left sidebar (`global`) and side pane (`aux_pane`)
  - `get_usage_data` — returns filtered transcript analytics (app-only)
  - `get_live_quota` — fetches live account quota independently (app-only)
  - `save_quota_config` — persists limits, thresholds, language, view mode (`card`/`list`), privacy mode, and live quota settings to `.data/config.json` (app-only)
  - `get_conversation_details` — returns per-step token and tool details for a conversation (app-only)

---

## Installation & Upgrade

### Prerequisites

- **Antigravity** (Desktop App and/or `agy` CLI)
- **Node.js** `>= 20` (recommended `v22+`) and `npm`
- **Git** (required for the terminal one-liner; optional for Agent install, which supports tarball fallback)

### Option 1: Install via Antigravity Agent

Paste this into an Antigravity chat:

```text
Install https://github.com/zhen4373/antigravity-usage-dashboard
```

Or paste [`PROMPT.md`](./PROMPT.md) for guided language selection on fresh installs and confirmation before upgrading.

### Option 2: Install via Terminal

**macOS / Linux:**

```bash
tmp=$(mktemp -d) && git clone --depth 1 https://github.com/zhen4373/antigravity-usage-dashboard.git "$tmp" && node "$tmp/install.mjs" && rm -rf "$tmp"
```

**Windows (PowerShell):**

```powershell
$tmp = Join-Path $env:TEMP ("ag-usage-" + [guid]::NewGuid().ToString("N")); git clone --depth 1 https://github.com/zhen4373/antigravity-usage-dashboard.git $tmp; node "$tmp\install.mjs"; Remove-Item -Recurse -Force $tmp
```

Re-run the same command at any time to upgrade in place. `install.mjs` preserves your `.data/` settings and cache by default; pass `--force-config` only if you want CLI flags to overwrite `.data/config.json`.

### Activate in Antigravity

After `install.mjs` completes and verifies the MCP handshake:

1. Enable or restart `usage-dashboard_dashboard` under **Customizations / MCP Servers** (reload the window on a first-time install).
2. Open **Usage Dashboard** under **Plugins** in the left sidebar (or from the side pane `+` menu).

### Installer Options (`node install.mjs --help`)

| Option | Default | Description |
| :--- | :--- | :--- |
| `--dir=<path>` | `~/.gemini/config/plugins/usage-dashboard` | Custom install directory |
| `--lang=<code>` | `en` | Initial UI language (`en`, `zh-TW`, `zh-CN`) |
| `--strategy=<mode>` | `daemon-first` | Live quota strategy (`daemon-first`, `cli-first`, `daemon-only`, `cli-only`, `disabled`) |
| `--limit-5h=<M>` | `20` | Default Rolling 5h token limit (millions) |
| `--limit-7d=<M>` | `100` | Default Rolling 7d token limit (millions) |
| `--force-config` | `false` | Apply `--lang`/`--strategy`/`--limit-*` even if `.data/config.json` already exists |
| `--rebuild` | `false` | Install devDependencies and rebuild `app.html` locally from `src/` via `esbuild` |
| `--node-cmd=<path>` | `process.execPath` | Node binary path written into `mcp_config.json` |
| `--skip-verify` | `false` | Skip the post-install MCP stdio handshake check |
| `--dry-run` | `false` | Preview planned actions without modifying disk |
| `--uninstall` | `false` | Remove installed plugin files (preserves `.data/`) |
| `--purge-data` | `false` | With `--uninstall`, also delete `.data/` settings and cache |

---

## Uninstall

**macOS / Linux** (preserves `.data/` settings; add `--purge-data` to delete everything):

```bash
tmp=$(mktemp -d) && git clone --depth 1 https://github.com/zhen4373/antigravity-usage-dashboard.git "$tmp" && node "$tmp/install.mjs" --uninstall && rm -rf "$tmp"
```

**Windows (PowerShell):**

```powershell
$tmp = Join-Path $env:TEMP ("ag-usage-" + [guid]::NewGuid().ToString("N")); git clone --depth 1 https://github.com/zhen4373/antigravity-usage-dashboard.git $tmp; node "$tmp\install.mjs" --uninstall; Remove-Item -Recurse -Force $tmp
```

Alternatively, to remove the plugin and all its data manually, delete `~/.gemini/config/plugins/usage-dashboard` (or `%USERPROFILE%\.gemini\config\plugins\usage-dashboard` on Windows) and reload Antigravity.

---

## Development & Testing

```bash
cd plugin
npm ci
npm test          # Unit, security, UI logic, a11y contrast, and MCP server integration tests
npm run build     # Rebuild self-contained plugin/app.html from plugin/src/
cd ..
node scripts/ci-smoke.mjs   # End-to-end install, upgrade, and uninstall smoke test
```

By default, `install.mjs` installs the pre-built `plugin/app.html` with `npm ci --omit=dev --ignore-scripts` so end users do not need `esbuild`. Pass `--rebuild` to build `app.html` locally during installation.

See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for the repository layout and contribution guidelines, and [`SECURITY.md`](./SECURITY.md) for security policy.

---

## Troubleshooting

- **Live quota shows unavailable / "Not signed in"**: Make sure Antigravity Desktop App is running (so `~/.gemini/antigravity/daemon/*.json` is active) or sign in via `agy` in your terminal, then click **Check Now**. You can also change the strategy or disable live quota in **Settings**.
- **Using a raw Gemini API key**: Official quota buckets are only available for signed-in Antigravity accounts. Local `transcript.jsonl` analytics and rolling 5h/7d estimates still work normally.
- **Dashboard does not appear after install**: Restart `usage-dashboard_dashboard` under **Customizations / MCP Servers** and reload the Antigravity window.
- **`nvm` / `fnm` / Homebrew on macOS**: `install.mjs` writes `process.execPath` into `mcp_config.json` automatically so GUI-launched Antigravity finds `node` without relying on shell `PATH`. Use `--node-cmd=node` only if you specifically want a `PATH` lookup.

---

## Disclaimer

This is an unofficial, community-created project and is not affiliated with or endorsed by Google or the Antigravity team. Provided "AS IS" without warranty. Live quota panels reflect data from the local Antigravity daemon or `agy` CLI, while rolling 5h/7d token bars are local estimates derived from `transcript.jsonl`. Because internal log and daemon formats may change in future Antigravity updates, the dashboard displays a format compatibility warning if token fields can no longer be parsed.
