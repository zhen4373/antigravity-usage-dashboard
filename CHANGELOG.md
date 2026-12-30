# Changelog

All notable changes to **Antigravity Usage Dashboard** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.2.0] - 2026-12-30

### Fixed
- **Settings preservation (`saveConfig` / `save_quota_config`)**: Updating a single setting (such as toggling `viewMode` or `privacyMode`) no longer resets unrelated settings (`language`, `rolling5hLimit`, `privacyMode`, `enableLiveQuota`, etc.) back to defaults when omitted keys arrive as `undefined`.
- **Incremental UI updates (no full-page re-render)**: Auto-refresh (15s) now updates individual dashboard slots in place without wiping open Settings or Conversation Detail modals, unsaved form inputs, or scroll position.
- **CJK IME search composition**: Kept the search input mounted persistently and added `compositionstart` / `compositionend` handling so typing Chinese/Japanese/Korean no longer interrupts IME composition.
- **Initial load error recovery**: Failed initial loads now display an error card with a **Retry** button and still start auto-refresh instead of hanging on the loading state.
- **Filter race condition**: User-triggered source/range changes are no longer dropped while a previous request is in flight; monotonic request sequence IDs discard stale out-of-order responses so active tab highlights always match displayed data.
- **Rolling 5h/7d quota scope**: Account-wide rolling 5h and 7d quota estimates now always aggregate both `App` and `CLI` local sources regardless of the detailed analytics source filter.
- **Danger threshold validation**: Leaving the danger threshold input blank now falls back to the existing value instead of becoming `0`, and both UI and backend enforce `dangerThreshold < warningThreshold`.
- **Light theme contrast**: Replaced hardcoded dark-mode white strokes and hover fills in the daily SVG chart, progress tracks, tooltips, badges, and buttons with theme-aware CSS variables (`[data-theme="light"]` and `prefers-color-scheme: light`).
- **Upgrade prompt language handling**: Updated `PROMPT.md` so upgrades preserve existing `.data/config.json` language by default and pass `--force-config` only when the user explicitly asks to change settings.
- **Windows test runner**: Replaced shell glob `node --test tests/*.test.mjs` with cross-platform `node tests/run-tests.mjs` for full Node 20+ compatibility across Windows, macOS, and Linux.
- **Hardening & reliability fixes**:
  - Unignored and tracked the 3 synthetic `plugin/tests/fixtures/*.jsonl` files so CI and clean clones pass `npm test`.
  - Enforced `fs.realpathSync` brain-root symlink containment in `scanTranscripts()`, added a 50 MiB transcript file size limit, and bounded `transcriptCache` to 500 LRU entries.
  - Guarded `getConversationDetails()` against `null` JSONL lines and extra colons in `convKey`; sanitized negative/non-finite token counts to `0`; excluded undated events (`ts === 0`) when filtering by custom date ranges.
  - Capped live quota wait in `open_usage_dashboard` (`openLiveQuotaTimeoutMs = 1500`) so cold daemon/CLI probes do not block initial dashboard opens.
  - Hardened `antigravity-quota.mjs`: stripped surrounding quotes on Windows `PATH` entries and used `pathMod.join`, added a total RPC deadline timer, prevented serving empty cached limits, deduplicated concurrent in-flight quota probes, and switched `config.json` / `live-quota-state.json` writes to atomic temp-file rename with `0600` permissions.
  - Enforced WCAG AA (`>= 4.5:1`) contrast ratios across dark, `[data-theme="light"]`, and `prefers-color-scheme: light` themes with automated regression tests (`a11y-contrast.test.mjs`).
  - Handled MCP `{ isError: true }` responses and `app.connect()` rejections with the Retry card; tracked `usageInFlight` in `saveQuotaConfig`, guarded `ontoolresult` and `openConversationModal` against stale out-of-order responses, kept the Settings modal open on save error, and validated threshold ordering after rounding.
  - Preserved keyboard focus, dirty custom date edits, hovered chart tooltips, and focused `#pageSizeSelect` across 15s auto-refresh; added modal Tab focus trap, localized `aria-label`s, `role="tablist"`/`role="tab"`/`aria-selected`/`aria-pressed`, `preserveAspectRatio="xMidYMid meet"` on the daily chart SVG, decimal-safe limit editing (`0.1M`+), and export failure toast feedback.
  - Blocked in-place `install.mjs --dir=./plugin` overwrite/uninstall, fixed `~username` expansion, and isolated `HOME`/`USERPROFILE` in `scripts/ci-smoke.mjs`.

### Added
- **Transcript file mtime/size cache**: `usage-store.mjs` caches parsed `transcript.jsonl` files by `(mtimeMs, size)` and prunes deleted files automatically.
- **Decoupled live quota tool (`get_live_quota`)**: Live account quota polling runs independently of transcript analytics so charts and filters respond immediately without waiting for daemon RPC or `agy` CLI.
- **Custom date range filter**: Added `Custom` range tab with start/end date pickers (`range: 'custom'`, `startDate`, `endDate`).
- **Conversation table pagination**: Added configurable page size (`25` / `50` / `100`) and Prev/Next pagination controls (replacing the fixed 60-row cap).
- **CSV & JSON export**: Added `Export CSV` and `Export JSON` buttons with spreadsheet formula-injection neutralization and full `privacyMode` title redaction.
- **Keyboard accessibility**: Added `/` (focus search), `r` (refresh), `Esc` (close modals), keyboard-activatable table headers and rows, and ARIA dialog/sort attributes.
- **Transcript format compatibility diagnostics**: Detects missing token fields (`input_tokens` / `output_tokens`) or unrecognized `transcript.jsonl` schemas and displays an explicit warning banner instead of silently reporting `0`.
- **Comprehensive tests & fixtures**: Added `usage-store.test.mjs`, `server.test.mjs`, `ui-logic.test.mjs`, and sample transcript fixtures under `plugin/tests/fixtures/`.
- **Cross-platform CI matrix**: Expanded GitHub Actions CI to test Ubuntu, macOS, and Windows across Node 20, 22, and 24, plus runtime dependency audit (`engines.node >= 20.0.0`).
- **Documentation**: Added `SECURITY.md`, Traditional Chinese `README.zh-TW.md`, `CHANGELOG.md`, and dark/light dashboard screenshots.

### Security
- Upgraded `zod` from `^3.24.0` to `^4.6.7`, resolving `GHSA-mrhx-c7xc-m3w5` (`npm audit` now reports 0 vulnerabilities).

## [1.1.0] - 2026-12-20

### Added
- Live Account Quota monitoring via local Antigravity daemon Connect-RPC (`~/.gemini/antigravity/daemon/*.json`) with non-interactive `agy usage --json` CLI fallback, 60-second caching, and 30-minute failure backoff.
- Multi-language UI (`en`, `zh-TW`, `zh-CN`), Privacy Mode, Card/List model views, and configurable warning/danger thresholds.
- Cross-platform `install.mjs` with MCP stdio handshake verification, upgrade preservation, and `--uninstall` safety guard.
- Security regression and live-quota unit tests.

## [1.0.0] - 2026-12-10

### Added
- Initial release of local-only Antigravity Usage Dashboard MCP App plugin (`transcript.jsonl` analytics, rolling 5h/7d estimation, daily chart, top tools, and conversation detail modal).
