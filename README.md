# Antigravity Usage Dashboard

A **zero-token-cost, local-only** Model Usage Dashboard for **Antigravity**, packaged as an MCP App plugin. Instead of shipping pre-built binaries, this repository gives you a ready-to-use prompt ([`PROMPT.md`](./PROMPT.md)) so your Antigravity agent can build, configure, and verify the dashboard directly on your machine.

> **Privacy & Zero Extra Token Cost**: All metrics are read directly from your local `transcript.jsonl` files on disk. Opening the dashboard, switching filters, and 15-second auto-refresh communicate only between the local iframe UI and your local Node.js MCP server—**no LLM API calls are ever made**.

---

## What You Get

- **Sidebar & Side-Pane Entrypoints**: Adds **Usage Dashboard** under **Plugins** in the left sidebar and in the side pane `+` menu.
- **Rolling 5h & 7d Quota Estimation**: Color-coded progress bars, remaining percentage, used/limit counters, earliest-usage release countdown, `Include Cache` / `Exclude Cache` toggle, and customizable limits (`20M` / `100M` defaults).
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
- **No Warranty & Quota Estimates**: Both [`PROMPT.md`](./PROMPT.md) and any plugin generated from it are provided **"AS IS"**, without warranty of any kind. The rolling 5h/7d quota bars and token metrics are **local estimates** derived from `transcript.jsonl` and may differ from official metering or billing.
- **Log Format Stability**: The generated dashboard reads `.system_generated/logs/transcript.jsonl`, an internal local log format that may change in future Antigravity updates.
- **License**: Released under the [MIT License](./LICENSE).
