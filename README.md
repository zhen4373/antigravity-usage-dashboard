# Antigravity Usage Dashboard

A **zero-token-cost, local-only** Model Usage & Live Quota Dashboard for **Antigravity**, packaged as an MCP App plugin. Instead of shipping pre-built binaries, this repository provides a single copy-paste prompt ([`PROMPT.md`](./PROMPT.md)) so your Antigravity agent can build, upgrade, test, and verify the plugin directly on your machine.

> **Privacy & Zero Extra Token Cost**: Everything stays strictly on your machine. Live quota checks talk only to your local loopback Antigravity daemon (`~/.gemini/antigravity/daemon/*.json`) or the signed-in `agy` CLI (`agy usage --json`) with caching and 30-minute failure backoff, while detailed token analytics are parsed from local `transcript.jsonl` files. Opening the dashboard, switching filters, and 15-second auto-refresh communicate only between the local iframe UI and your local Node.js MCP server—**no LLM API calls are ever made**.

---

## What You Get

- **Sidebar & Side-Pane Entrypoints**: Adds **Usage Dashboard** under **Plugins** in the left sidebar and in the side pane `+` menu.
- **Live Account Quota Monitoring**: Displays real Antigravity `5-hour` and `Weekly` remaining percentages and exact reset countdowns per model group (`Gemini`, `Claude/GPT`), plan badge, and data source (`Local Daemon` / `agy CLI` / `Cached` / `Stale Cache`), with 60-second caching, manual `Check Now`, and 30-minute CLI failure backoff.
- **Rolling 5h & 7d Transcript Estimation**: Color-coded progress bars, remaining percentage, used/limit counters, earliest-usage release countdown, `Include Cache` / `Exclude Cache` toggle, and customizable limits (`20M` / `100M` defaults) as a continuous local fallback.
- **KPI Overview**: Total tokens, cache hit rate, new input tokens, output tokens (including thinking), active days, and tool call counts.
- **Breakdowns, Controls & Privacy**:
  - Per-model and model-group distribution (`Card` / `List` views)
  - Interactive daily stacked bar chart with hover tooltips and cache-read toggle
  - Top 12 most-used tools
  - Searchable, sortable conversation table with a per-step detail modal
  - **Privacy Mode** toggle (blurs/masks conversation titles), configurable warning/danger thresholds, and multi-language UI (`English`, `Traditional Chinese`, `Simplified Chinese`)
- **Source & Time Filters**: Filter by `All Sources` / `App` / `CLI` and `5 Hours` / `24 Hours` / `7 Days` / `30 Days` / `All`.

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

## Prerequisites

- **Antigravity** (Desktop App and/or `agy` CLI)
- **Node.js** `v18+` (recommended `v20+`) and `npm`

---

## How to Use

1. **Copy the Prompt**  
   Open [`PROMPT.md`](./PROMPT.md) and copy its entire contents.

2. **Optional: Customize Placeholders**  
   Before or when pasting, you can replace any of these optional placeholders (or leave them as-is to use the defaults):
   | Placeholder | Default | Description |
   | :--- | :--- | :--- |
   | `[PLUGIN_DIR]` | `~/.gemini/config/plugins/usage-dashboard/` (macOS/Linux)<br>`%USERPROFILE%\.gemini\config\plugins\usage-dashboard\` (Windows) | Install location for the plugin |
   | `[DEFAULT_LANGUAGE]` | `English` | Dashboard UI and menu title language |
   | `[LIVE_QUOTA_STRATEGY]` | `daemon-first` | Live quota strategy (`daemon-first`, `cli-first`, `daemon-only`, `cli-only`, or `disabled`) |
   | `[DEFAULT_5H_LIMIT]` | `20M` | Default Rolling 5-hour transcript token limit |
   | `[DEFAULT_7D_LIMIT]` | `100M` | Default Rolling 7-day transcript token limit |

3. **Paste into Antigravity Chat**  
   Start a new chat in Antigravity, paste the prompt, and send it.
   - If `[PLUGIN_DIR]` already exists (e.g., upgrading an older installation), the agent will ask before overwriting.
   - It will also ask your preferred UI language (e.g., English, Traditional Chinese, Simplified Chinese, Japanese).

4. **Activate & Open the Dashboard**  
   Once the agent finishes building and running verification tests:
   - Restart or enable `usage-dashboard_dashboard` under **Customizations / MCP Servers** (reload the Antigravity window if needed).
   - Click **Usage Dashboard** under **Plugins** in the left sidebar (or from the side pane `+` menu).

---

## Troubleshooting

- **Live Account Quota shows unavailable or "Not signed in"**: Keep Antigravity Desktop App running (so `~/.gemini/antigravity/daemon/*.json` is active) or sign in once via `agy` in your terminal, then click **Check Now** (after the 60-second CLI cooldown). You can also switch strategies or disable live quota checks in **Settings**.
- **Using a raw Gemini API key**: Official Antigravity quota buckets are tied to signed-in consumer/enterprise accounts and are not exposed for raw API keys. Local `transcript.jsonl` estimates and all analytics charts continue to work normally.
- **Dashboard entry doesn't appear after install/upgrade**: Restart `usage-dashboard_dashboard` under **Customizations / MCP Servers** and reload the Antigravity window.

---

## Repository Contents

- [`PROMPT.md`](./PROMPT.md) — The complete install/upgrade prompt to paste into Antigravity.
- [`README.md`](./README.md) — Architecture overview, usage guide, and troubleshooting.
- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — Contribution and security guidelines.

---

## Disclaimer

- **Unofficial Project**: This is an independent, community-created project and is **not** affiliated with, endorsed by, or sponsored by Google or the Antigravity team. All trademarks belong to their respective owners.
- **No Warranty & Quota Accuracy**: Both [`PROMPT.md`](./PROMPT.md) and any plugin generated from it are provided **"AS IS"**, without warranty of any kind. Live quota panels reflect data reported by the local Antigravity daemon or `agy` CLI (which may be unavailable when using a raw API key), while the rolling 5h/7d token bars remain **local estimates** derived from `transcript.jsonl`.
- **Internal Format Stability**: The generated dashboard reads `.system_generated/logs/transcript.jsonl`, local daemon discovery files (`~/.gemini/antigravity/daemon/*.json`), and `agy usage --json` output, which may change in future Antigravity updates.
