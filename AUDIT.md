# Audit Report — Antigravity Usage Dashboard

## Baseline (Step 0)

- **Base commit**: `f9d1b78` (`main`)
- **Working branch**: `fix/public-release-hardening`
- **Environment**: macOS, Node.js `v24.21.0`
- **`npm --prefix plugin ci`**: Passed (0 vulnerabilities, 102 packages added; warning about `esbuild@0.25.12` postinstall script not covered by `allowScripts`)
- **`npm --prefix plugin test`**: 30 / 30 passed locally (169.6 ms) — *Note: only passed locally because untracked fixture files existed on disk; fixed in `05ba74f` (`P0-A`).*
- **`npm --prefix plugin run build`**: Passed (`Built app.html (589.5 KiB)`), `git diff --exit-code plugin/app.html` exited `0` (reproducible)
- **`npm --prefix plugin audit --json`**: 0 vulnerabilities across 127 prod+dev packages (`zod@4.6.7`)

## Post-Hardening Verification (After Round 1 Fixes)

- **`npm --prefix plugin ci`**: Passed (0 vulnerabilities, 102 packages)
- **`npm --prefix plugin test`**: **39 / 39 passed** (571.1 ms)
- **`npm --prefix plugin run build`**: Passed (`Built app.html (595.4 KiB)`), `git diff --exit-code plugin/app.html` exited `0` (reproducible)
- **`npm --prefix plugin audit --json`**: 0 vulnerabilities across 127 prod+dev packages (`zod@4.6.7`)
- **`node scripts/ci-smoke.mjs`**: Passed (fresh install, upgrade preserving `.data/`, upgrade with `--force-config`, uninstall preserving `.data/`, uninstall with `--purge-data`, isolated `HOME`/`USERPROFILE`)

## Known P0/P1 Regression Verification Matrix

| ID | Known Issue | Status at Base (`f9d1b78`) | Final Status |
| :--- | :--- | :--- | :--- |
| Known P0-1 | `save_quota_config` partial fields overwrite settings (incl. `privacyMode`) | FIXED | FIXED |
| Known P0-2 | 15s auto-refresh redraws whole page and closes modals | PARTIAL (see `P1-F`) | FIXED (`a5dedcc`) |
| Known P0-3 | Search input redraw interrupts CJK IME composition | FIXED | FIXED (verified in headless Chrome E2E) |
| Known P1-1 | Initial load failure stalls; auto-refresh never starts | PARTIAL (see `P1-D`) | FIXED (`a5dedcc`, verified in headless Chrome E2E) |
| Known P1-2 | Filter switch during load dropped / race condition | PARTIAL (see `P1-E`) | FIXED (`a5dedcc`) |
| Known P1-3 | Source filter affects 5h/7d quota estimation | FIXED | FIXED (verified in unit tests + headless Chrome E2E) |
| Known P1-4 | Blank danger threshold becomes `0` or `>= warningThreshold` | FIXED (minor edge `P2-8`) | FIXED (`a5dedcc`, verified in unit tests + headless Chrome E2E) |
| Known P1-5 | `PROMPT.md` asks language while installer ignores on upgrade | FIXED | FIXED (verified in `ci-smoke.mjs`) |
| Known P1-6 | Sync re-reading all transcripts & live quota blocking analytics | PARTIAL (see `P1-G`, `P2-2`) | FIXED (`03e1fde`, `bfa3220`, benchmarked) |
| Known P1-7 | Light theme contrast insufficient | OPEN (see `P1-C`) | FIXED (`3b13e59`, `a11y-contrast.test.mjs`, E2E computed colors) |
| Known P1-8 | `zod` vulnerability | FIXED | FIXED (`zod@4.6.7`, 0 vulnerabilities) |

## Round 1 Audit Findings

| ID | Severity | Area | Evidence / Resolution | Status |
| :--- | :--- | :--- | :--- | :--- |
| P0-A | P0 | CI / Tests | `.gitignore` (`*.jsonl`) excluded `plugin/tests/fixtures/*.jsonl`. Fixed by adding `!plugin/tests/fixtures/*.jsonl` and committing the 3 synthetic fixtures. | FIXED (`05ba74f`) |
| P0-B | P0 | Release / Docs | `README.md`, `README.zh-TW.md`, and `PROMPT.md` instruct users to clone `--branch v1.2.0`, but `git tag -l` is empty. Must not tag/push without user approval. | NEEDS_USER_DECISION |
| P0-C | P0 | License / Legal | `LICENSE` (MIT) was deleted in commit `3b20568`; repository has no license file. Must not change/restore license without user approval. | NEEDS_USER_DECISION |
| P1-A | P1 | Security | `scanTranscripts()` followed symlinks escaping brain root. Enforced `fs.realpathSync` brain-root containment; regression test added. | FIXED (`03e1fde`) |
| P1-B | P1 | Correctness / DoS | `getConversationDetails()` threw `TypeError` on `null` JSONL lines. Added `if (!step \|\| typeof step !== 'object') continue;`; regression test added. | FIXED (`7379b58`) |
| P1-C | P1 | UI / A11y | Light and dark themes failed WCAG AA 4.5:1 contrast. Added `--status-*-text` tokens, darkened light `--text-dim` (`#4b5563`) & `--accent-blue` (`#2563eb`), lightened dark `--text-dim` (`#94a3b8`) & `--text-muted` (`#cbd5e1`). Verified by `a11y-contrast.test.mjs` and Chrome computed colors. | FIXED (`3b13e59`, `dedb200`) |
| P1-D | P1 | Reliability | UI stalled on MCP `{ isError: true }` and uncaught `app.connect()` rejection. Added `extractToolResultPayload` and `initApp()` `try/catch` with Retry recovery. | FIXED (`a5dedcc`) |
| P1-E | P1 | Correctness | `saveQuotaConfig()` lacked `usageInFlight` tracking and `seq` check in `catch`; `app.ontoolresult` ignored `usageSeq`. Fixed both race conditions. | FIXED (`a5dedcc`) |
| P1-F | P1 | UX / A11y | 15s auto-refresh wiped focus, open `<select>`, dirty custom dates, and chart tooltips. Added focus capture/restore, dirty-date/hover/`#pageSizeSelect` guards on `isAuto` refreshes. | FIXED (`a5dedcc`) |
| P1-G | P1 | Performance | `open_usage_dashboard` blocked up to ~33s on cold live quota. Added `openLiveQuotaTimeoutMs = 1500` race with `timer.unref?.()` and `.catch(() => null)`. | FIXED (`bfa3220`) |
| P1-H | P1 | Installer Safety | `install.mjs --dir=./plugin` deleted source `assets`/`src`/`tests` in place. Blocked installing/uninstalling directly into `SOURCE_PLUGIN_DIR` (or its ancestors on uninstall); regression test added. | FIXED (`c53948d`) |
| P1-I | P1 | Supply Chain / CI | `plugin/package.json` declares `"node": ">=18.0.0"` and CI tests Node 18/20/22, while lockfile resolves `@hono/node-server@2.2.0` (`>=22.12.0`) and `@modelcontextprotocol/ext-apps@1.7.5` (`>=20`). Dropping Node 18 or pinning versions requires user decision. | NEEDS_USER_DECISION |
| P2-1 | P2 | Correctness | Sanitized negative/non-finite token counts to `0` in `parseTranscriptFile` and `getConversationDetails`; `hasNumericTokenField` rejects `< 0`. | FIXED (`7379b58`) |
| P2-2 | P2 | Performance / Security | Added `MAX_TRANSCRIPT_BYTES` (50 MiB) file size cap and bounded `transcriptCache` to 500 LRU entries (`realLogPath` key). | FIXED (`03e1fde`) |
| P2-3 | P2 | Reliability | Switched `saveConfig` and `saveState` to atomic temp-file rename + best-effort `chmod 0o600`; added `inFlightQuotaChecks` concurrent probe deduplication. | FIXED (`7379b58`, `8f82cc2`) |
| P2-4 | P2 | Correctness | Fresh cache branch in `getLiveAntigravityQuota` now requires `limits.length > 0`. | FIXED (`8f82cc2`) |
| P2-5 | P2 | Cross-platform | `getAntigravityCliCandidates` and `isAntigravityInstalled` use `pathMod.join` and strip surrounding double quotes on Windows `PATH` entries. | FIXED (`8f82cc2`) |
| P2-6 | P2 | Reliability | Added total request deadline timer (`setTimeout`) in `postLocalConnectRpc`, cleared on settle. | FIXED (`8f82cc2`) |
| P2-7 | P2 | Installer / UI | Fixed `~username` expansion in `install.mjs`; added `formatLimitMillions` and `step="any" min="0.1"` in Settings modal for fractional limits (< 0.5M). | FIXED (`a5dedcc`, `c53948d`) |
| P2-8 | P2 | Validation | `parseSettingsFormValues` now rounds `warningThreshold`/`dangerThreshold` before checking bounds and `danger >= warn`. | FIXED (`a5dedcc`) |
| P2-9 | P2 | UX | `handleSaveSettings` now awaits `saveQuotaConfig`, disables Save while pending, keeps modal open and shows error on failure. | FIXED (`a5dedcc`) |
| P2-10 | P2 | UX | `fetchUsage` syncs backend-normalized (swapped) `startDate`/`endDate` back into UI state when `!state.customDatesDirty`. | FIXED (`a5dedcc`) |
| P2-11 | P2 | Correctness | Added `detailSeq` sequence guard and modal-open check in `openConversationModal`. | FIXED (`a5dedcc`) |
| P2-12 | P2 | Correctness | Custom date range filter excludes undated (`ts <= 0`) events when `startDate` or `endDate` is set. | FIXED (`7379b58`) |
| P2-13 | P2 | Validation | `getConversationDetails` strictly checks `convKey.split(':').length === 2`. | FIXED (`7379b58`) |
| P2-14 | P2 | A11y / UI | Added modal `Tab`/`Shift+Tab` focus trap, localized `aria-label`s, `role="tablist"`/`role="tab"`/`aria-selected`/`aria-pressed`, SVG `preserveAspectRatio="xMidYMid meet"`, and export failure toast. | FIXED (`a5dedcc`) |
| P2-15 | P2 | Security / Testing | `scripts/ci-smoke.mjs` now isolates `HOME` and `USERPROFILE` to a temporary directory. | FIXED (`c53948d`) |
| P2-16 | P2 | Docs | Clarified `agy` CLI `conversation_id` stripping vs local transcript `convId` in `SECURITY.md` and `CONTRIBUTING.md`; updated `CHANGELOG.md`. | FIXED (`71626e5`) |

## Performance Benchmarks

Synthetic benchmark (`200` transcript files, `10,000` `PLANNER_RESPONSE` events across App + CLI in `os.tmpdir()`, Node `v24.21.0`):

- **Cold scan**: `36.4 ms`
- **Warm cached scan (avg of 5 refreshes)**: `8.03 ms`
- **Single-file edit invalidation rescan**: `7.93 ms`
- **RSS delta after cold scan**: `14.42 MB`
- **Heap used delta after cold scan**: `5.57 MB`

*Note: `scanTranscripts()` remains synchronous on the event loop; at 200 files / 10K events this completes in 36.4 ms cold / 8 ms warm.*

## Browser E2E Verification

Executed in headless Google Chrome via CDP against `plugin/app.html` embedded in a local loopback mock MCP App host backed by `createUsageDashboardServer` with isolated temp directories and synthetic data:

- **Runtime exceptions**: `0`
- **Dark theme screenshot**: `docs/screenshots/dashboard-dark.png` (valid PNG, `2560×4000` Retina)
- **Light theme screenshot**: `docs/screenshots/dashboard-light.png` (valid PNG, `2560×4000` Retina)
- **Light theme computed background**: `rgb(248, 250, 252)`
- **Light theme `.quota-pct` computed AA colors**: green `rgb(4, 120, 87)` (`#047857`), warn `rgb(146, 64, 14)` (`#92400e`), danger `rgb(185, 28, 28)` (`#b91c1c`)
- **Horizontal overflow**: None (`scrollWidth = 1250px <= 1280px`)
- **Settings modal validation & refresh survival**: `danger >= warning` displays error; blank danger keeps fallback; modal stays open across refresh
- **CJK IME search composition**: Input node stays mounted and value intact (`中文`) across `compositionstart` / `input(isComposing: true)` / `compositionend`
- **Source filter vs Rolling 5h quota**: Switching to `App` changed KPI (`29.64M` → `19.58M`) while Rolling 5h quota remained `Used 5.94M`
- **Conversation detail modal**: Opens, `Escape` closes, and focus returns to triggering `.conv-row`
- **Initial MCP `isError: true` recovery**: Displays Retry card with error text instead of stalling; clicking Retry recovers dashboard (also verified `app.connect()` Zod error rendering)
- **Pagination**: `7d` view with 30 conversations enables Next button and shows 5 rows on page 2
- **CSV export**: Displays toast (`Export downloaded`) with zero errors

## Unverified Items

- Windows and Linux native execution of `npm test`, `install.mjs`, and `scripts/ci-smoke.mjs` (only macOS Node `v24.21.0` available locally).
- Node.js 18 and 20 runtime verification (`v24.21.0` installed locally).
- Real Antigravity daemon Connect-RPC and signed-in `agy` CLI live calls (intentionally not probed against real `~/.gemini`).
- Real Antigravity host iframe theme variables / `downloadFile` capability integration (verified via mock MCP App host page).
