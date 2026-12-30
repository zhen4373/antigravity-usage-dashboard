# Antigravity Usage Dashboard

A **zero-token-cost, local-only** Model Usage Dashboard for **Antigravity**, packaged as an MCP App plugin. Instead of shipping pre-built binaries, this repository gives you a ready-to-use prompt ([`PROMPT.md`](./PROMPT.md)) so your Antigravity agent can build, configure, and verify the dashboard directly on your machine.

> **Privacy & Zero Extra Token Cost**: All metrics stay strictly on your machine. Live quota checks query only the local loopback Antigravity daemon (`~/.gemini/antigravity/daemon/*.json`) or the signed-in `agy` CLI (`agy usage --json`) with caching and 30-minute failure backoff, while detailed token analytics are parsed from local `transcript.jsonl` files. Opening the dashboard, switching filters, and 15-second auto-refresh communicate only between the local iframe UI and your local Node.js MCP server—**no LLM API calls are ever made**.

---

## What You Get

- **Sidebar & Side-Pane Entrypoints**: Adds **Usage Dashboard** under **Plugins** in the left sidebar and in the side pane `+` menu.
- **Live Account Quota Monitoring**: Displays real Antigravity `5-hour` and `Weekly` remaining percentages and exact reset countdowns per model group (`Gemini`, `Claude/GPT`), plan badge, and data source (`Local Daemon` / `agy CLI` / `Cached`), with 60-second caching, 30-minute CLI failure backoff, and configurable strategy in Settings.
- **Rolling 5h & 7d Quota Estimation**: Color-coded progress bars, remaining percentage, used/limit counters, earliest-usage release countdown, `Include Cache` / `Exclude Cache` toggle, and customizable limits (`20M` / `100M` defaults) as a continuous local fallback.
- **KPI Overview**: Total tokens, cache hit rate, new input tokens, output tokens (including thinking), active days, and tool call counts.
- **Breakdowns & Trends**:
  - Per-model token distribution bars
  - Interactive daily stacked bar chart with hover tooltips
  - Top 12 most-used tools
  - Searchable, sortable conversation table with a per-step detail modal
- **Source & Time Filters**: Filter by `All Sources` / `App` / `CLI` and `5 Hours` / `24 Hours` / `7 Days` / `30 Days` / `All`.

---

## Prerequisites

- **Antigravity** (Desktop App and/or CLI)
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
   | `[DEFAULT_5H_LIMIT]` | `20M` | Default Rolling 5-hour token limit |
   | `[DEFAULT_7D_LIMIT]` | `100M` | Default Rolling 7-day token limit |

3. **Paste into Antigravity Chat**  
   Start a new chat in Antigravity, paste the prompt, and send it.
   - The agent will first check if `[PLUGIN_DIR]` already exists and ask before overwriting.
   - It will also ask your preferred UI language (e.g., English, Traditional Chinese, Simplified Chinese, Japanese).

4. **Activate & Open the Dashboard**  
   Once the agent finishes building and verifying the MCP server:
   - Restart or enable `usage-dashboard_dashboard` under **Customizations / MCP Servers** (reload the Antigravity window if needed).
   - Click **Usage Dashboard** under **Plugins** in the left sidebar (or from the side pane `+` menu).

---

## Repository Contents

- [`PROMPT.md`](./PROMPT.md) — The complete reproduction prompt to paste into Antigravity.
- [`README.md`](./README.md) — Overview and usage guide.
- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — Contribution guidelines.
- [`LICENSE`](./LICENSE) — MIT License.

---

## Disclaimer & License

- **Unofficial Project**: This is an independent, community-created project and is **not** affiliated with, endorsed by, or sponsored by Google or the Antigravity team. All trademarks belong to their respective owners.
- **No Warranty & Quota Accuracy**: Both [`PROMPT.md`](./PROMPT.md) and any plugin generated from it are provided **"AS IS"**, without warranty of any kind. Live quota panels reflect data reported by the local Antigravity daemon or `agy` CLI (which may be unavailable when using a raw API key), while the rolling 5h/7d token bars remain **local estimates** derived from `transcript.jsonl`.
- **Internal Format Stability**: The generated dashboard reads `.system_generated/logs/transcript.jsonl`, local daemon discovery files (`~/.gemini/antigravity/daemon/*.json`), and `agy usage --json` output, which may change in future Antigravity updates.
- **License**: Released under the [MIT License](./LICENSE).
