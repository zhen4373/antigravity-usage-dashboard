# Audit Report — Antigravity Usage Dashboard

## Baseline (Step 0)

- **Base commit**: `f9d1b78` (`main`)
- **Working branch**: `fix/public-release-hardening`
- **Environment**: macOS, Node.js `v24.21.0`
- **`npm --prefix plugin ci`**: Passed (0 vulnerabilities, 102 packages added; warning about `esbuild@0.25.12` postinstall script not covered by `allowScripts`)
- **`npm --prefix plugin test`**: 30 / 30 passed locally (169.6 ms) — *Note: only passes locally because untracked fixture files exist on disk; see `P0-A`.*
- **`npm --prefix plugin run build`**: Passed (`Built app.html (589.5 KiB)`), `git diff --exit-code plugin/app.html` exited `0` (reproducible)
- **`npm --prefix plugin audit --json`**: 0 vulnerabilities across 127 prod+dev packages (`zod@4.6.7`)

## Known P0/P1 Regression Verification Matrix

| ID | Known Issue | Status at Base (`f9d1b78`) | Evidence / Remaining Gaps |
| :--- | :--- | :--- | :--- |
| Known P0-1 | `save_quota_config` partial fields overwrite settings (incl. `privacyMode`) | FIXED | `plugin/server.mjs` (`pickDefinedConfigUpdates`) + `plugin/usage-store.mjs` (`saveConfig` filters `v !== undefined`). |
| Known P0-2 | 15s auto-refresh redraws whole page and closes modals | PARTIAL (see `P1-F`) | Modals, search input, scroll, and page survive; however `renderAllSlots()` still wipes `innerHTML` of 9 slots, destroying focus, open `<select>`, unsaved custom dates, and chart tooltip. |
| Known P0-3 | Search input redraw interrupts CJK IME composition | FIXED | `#convSearchInput` is persistently mounted with `compositionstart`/`compositionend` + `isComposing` guard. |
| Known P1-1 | Initial load failure stalls; auto-refresh never starts | PARTIAL (see `P1-D`) | Thrown errors show Retry and start auto-refresh; however MCP `{ isError: true }` and uncaught `app.connect()` rejection still stall. |
| Known P1-2 | Filter switch during load dropped / race condition | PARTIAL (see `P1-E`) | `fetchUsage` uses `usageSeq`; however `saveQuotaConfig` lacks `usageInFlight` tracking and `ontoolresult` ignores `usageSeq`. |
| Known P1-3 | Source filter affects 5h/7d quota estimation | FIXED | `getUsageSummary` always scans `'all'` and computes `window5h`/`window7d` before filtering `sourceEvents`. |
| Known P1-4 | Blank danger threshold becomes `0` or `>= warningThreshold` | FIXED (minor edge `P2-8`) | Blank falls back to existing config; float rounding collision (`15.4` vs `14.6`) tracked in `P2-8`. |
| Known P1-5 | `PROMPT.md` asks language while installer ignores on upgrade | FIXED | `PROMPT.md` preserves `.data/` on upgrade and only passes `--force-config` when explicitly requested. |
| Known P1-6 | Sync re-reading all transcripts & live quota blocking analytics | PARTIAL (see `P1-G`, `P2-2`) | mtime/size cache and `get_live_quota` exist; however `open_usage_dashboard` still blocks up to 33s on live quota and `transcriptCache` is unbounded with no max file size. |
| Known P1-7 | Light theme contrast insufficient | OPEN (see `P1-C`) | `--accent-*` never overridden for light theme; `.quota-pct` green/amber/red fail WCAG AA on `#f1f5f9` (1.96–3.44:1); `--text-dim` and `.btn-primary` fail AA 4.5:1. |
| Known P1-8 | `zod` vulnerability | FIXED | `zod@4.6.7`, `npm audit` reports 0 vulnerabilities. |

## Round 1 Audit Findings

| ID | Severity | Area | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| P0-A | P0 | CI / Tests | `.gitignore` (`*.jsonl`) excludes `plugin/tests/fixtures/*.jsonl`. `git ls-files plugin/tests/fixtures` is empty, causing `ENOENT` on clean clones and CI. | OPEN |
| P0-B | P0 | Release / Docs | `README.md`, `README.zh-TW.md`, and `PROMPT.md` instruct users to clone `--branch v1.2.0`, but `git tag -l` is empty. | NEEDS_USER_DECISION |
| P0-C | P0 | License / Legal | `LICENSE` (MIT) was deleted in commit `3b20568`; repository has no license file. | NEEDS_USER_DECISION |
| P1-A | P1 | Security | `scanTranscripts()` (`plugin/usage-store.mjs`) calls `fs.statSync(logPath)` without `realpathSync` containment check, allowing symlinked `transcript.jsonl` files to escape brain root. | OPEN |
| P1-B | P1 | Correctness / DoS | `getConversationDetails()` (`plugin/usage-store.mjs`) lacks `if (!step \|\| typeof step !== 'object') continue;` after `JSON.parse(line)`, throwing `TypeError` on `null` JSONL lines. | OPEN |
| P1-C | P1 | UI / A11y | `plugin/src/app.css` fails WCAG AA 4.5:1 contrast: `.quota-pct` on `#f1f5f9` (green 2.32:1, amber 1.96:1, red 3.44:1), light `--text-dim` `#64748b` (4.34:1), dark `--text-dim` `#64748b` (3.46–4.07:1), `.btn-primary`/`.tab-btn.active` `#3b82f6` (3.68:1). | OPEN |
| P1-D | P1 | Reliability | `plugin/src/app.js` ignores MCP `{ isError: true }` responses (leaving UI stuck on loading with no Retry) and lacks `try/catch` around `await app.connect()`. | OPEN |
| P1-E | P1 | Correctness | `saveQuotaConfig()` omits `usageInFlight` tracking and `seq` check in `catch`; `app.ontoolresult` ignores `usageSeq` and can revert newer user filter selections. | OPEN |
| P1-F | P1 | UX / A11y | 15s auto-refresh wipes `innerHTML` of 9 slots unconditionally, losing keyboard focus, closing open `#pageSizeSelect`, resetting unsaved custom date edits, and clearing `#chartTooltip`. | OPEN |
| P1-G | P1 | Performance | `open_usage_dashboard` (`plugin/server.mjs`) sets `includeLiveQuota: true`, blocking initial tool return up to ~33s when daemon/CLI are slow or cold. | OPEN |
| P1-H | P1 | Installer Safety | `install.mjs` (`copyPluginFiles`) deletes `assets`/`src`/`tests` in place if `--dir=./plugin` points to `SOURCE_PLUGIN_DIR`. | OPEN |
| P1-I | P1 | Supply Chain / CI | `plugin/package.json` declares `"node": ">=18.0.0"` and CI tests Node 18/20/22, while lockfile resolves `@hono/node-server@2.2.0` (`>=22.12.0`) and `@modelcontextprotocol/ext-apps@1.7.5` (`>=20`). | NEEDS_USER_DECISION |
| P2-1 | P2 | Correctness | Negative / non-finite token counts accepted in `parseTranscriptFile` and `getConversationDetails`. | OPEN |
| P2-2 | P2 | Performance / Security | `transcriptCache` is unbounded in RAM and `fs.readFileSync` has no max file size limit. | OPEN |
| P2-3 | P2 | Reliability | `saveConfig` and `saveState` perform non-atomic writes; concurrent `getLiveAntigravityQuota` calls are not deduplicated. | OPEN |
| P2-4 | P2 | Correctness | Fresh cache branch in `getLiveAntigravityQuota` can return `{ status: 'cached', limits: [] }` when `lastGood.limits` is empty. | OPEN |
| P2-5 | P2 | Cross-platform | `getAntigravityCliCandidates` / `isAntigravityInstalled` use host `path.join` instead of `pathMod.join` and do not strip surrounding quotes on Windows `PATH` entries. | OPEN |
| P2-6 | P2 | Reliability | `postLocalConnectRpc` uses socket idle timeout instead of a total request deadline timer. | OPEN |
| P2-7 | P2 | Installer / UI | `install.mjs` expands `--dir=~foo` as `$HOME/foo`; fractional `--limit-5h` (< 0.5M) rounds to `0` in `openSettingsModal` making Settings un-saveable. | OPEN |
| P2-8 | P2 | Validation | `parseSettingsFormValues` compares `danger >= warn` before `Math.round`, letting `15.4` vs `14.6` collide to `15`. | OPEN |
| P2-9 | P2 | UX | `handleSaveSettings` closes modal and triggers `fetchLiveQuota` even when `saveQuotaConfig` fails. | OPEN |
| P2-10 | P2 | UX | `fetchUsage` does not sync backend-normalized (swapped) `startDate`/`endDate` back into UI state. | OPEN |
| P2-11 | P2 | Correctness | `openConversationModal` lacks request sequence guard and open-state check for rapid modal switching/closing. | OPEN |
| P2-12 | P2 | Correctness | Custom date range includes undated (`ts === 0`) events when only `endDate` is set. | OPEN |
| P2-13 | P2 | Validation | `getConversationDetails` uses `convKey.split(':')`, ignoring trailing extra colons (`app:conv-1:extra`). | OPEN |
| P2-14 | P2 | A11y / UI | Modals lack Tab focus trap; missing `role="tablist"`/`role="tab"`/`aria-selected`/`aria-pressed`; hardcoded English close `aria-label`; SVG `preserveAspectRatio="none"` stretches chart text; silent export failure when clipboard fails. | OPEN |
| P2-15 | P2 | Security / Testing | `scripts/ci-smoke.mjs` runs `install.mjs` with real `HOME`/`USERPROFILE` instead of an isolated temp directory. | OPEN |
| P2-16 | P2 | Docs | `SECURITY.md` and `CONTRIBUTING.md` should clarify that "zero leakage of `conversation_id`" refers to CLI `conversation_id` (while local transcript `convId` is intentionally shown in the dashboard/exports). | OPEN |

## Performance Benchmarks

*To be recorded in Step 9.*

## Browser E2E Verification

*To be recorded in Step 9.*

## Unverified Items

- Windows and Linux native execution of `npm test`, `install.mjs`, and `scripts/ci-smoke.mjs` (only macOS Node `v24.21.0` available locally).
- Node.js 18 and 20 runtime verification (`v24.21.0` installed locally).
- Real Antigravity daemon Connect-RPC and signed-in `agy` CLI live calls (intentionally not probed against real `~/.gemini`).
