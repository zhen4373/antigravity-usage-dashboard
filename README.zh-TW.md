# Antigravity Usage Dashboard

[English](./README.md) | [繁體中文](./README.zh-TW.md)

專為 **Antigravity** 打造的本機 MCP App 外掛程式，用來即時監控帳號剩餘額度並分析本機對話的 Token 用量，全程不呼叫任何外部 LLM API、零額外 Token 消耗。

![Antigravity Usage Dashboard 深色主題繁體中文主畫面，顯示官方即時額度、每 5 小時與每週（7 天）滾動額度估算，以及 7 天 KPI 總覽卡片](./docs/screenshots/dashboard-zh-TW-dark.png)

*以上與下方截圖皆使用虛構示範數據。*

<details>
<summary>更多截圖（模型分布、每日趨勢、常用工具與淺色主題）</summary>

<br />

![Antigravity Usage Dashboard 深色主題分析檢視，顯示 Gemini、Claude 與 OpenAI 模型用量分布、7 天每日堆疊 Token 趨勢圖以及前 12 大常用工具](./docs/screenshots/dashboard-analytics-dark.png)

<br />

![Antigravity Usage Dashboard 淺色主題主畫面，顯示官方即時額度、每 5 小時與每週（7 天）滾動額度估算，以及 7 天 KPI 總覽卡片](./docs/screenshots/dashboard-light.png)

</details>

---

## 專案功能與運作方式

本外掛程式本身不發起任何外部網路請求，也不消耗額外 LLM API Token。內嵌的前端介面（`plugin/app.html`）僅與本機 Node.js MCP Server（`plugin/server.mjs`）通訊，由 Server 讀取本機 `transcript.jsonl` 並向本機 Antigravity daemon（`127.0.0.1`）或已登入的 `agy` CLI 查詢額度（daemon／CLI 本身仍可能與 Antigravity 伺服器同步最新額度）：

- **官方即時額度監控（`plugin/antigravity-quota.mjs`）**：顯示各模型群組的 `5 小時` 與 `每週` 剩餘額度百分比、重置倒數時間與帳號方案資訊。
  - 預設採用 `daemon-first` 查詢策略：優先讀取 `~/.gemini/antigravity/daemon/*.json` 並透過 loopback（`127.0.0.1`）Connect-RPC 呼叫 `RetrieveUserQuotaSummary` 與 `GetUserStatus`；若無運作中的 daemon，則回退至已登入的 `agy` CLI（`>= 1.5.22` 使用 `agy usage --json`，`1.1.11..1.5.21` 使用 print mode）。
  - 與對話紀錄掃描獨立執行；成功結果快取 60 秒、CLI 驗證或讀取失敗時退避 30 分鐘（手動重新整理冷卻 60 秒），刷新失敗時保留上次成功資料作為過期快取顯示。
- **本機對話紀錄分析（`plugin/usage-store.mjs`）**：掃描 `~/.gemini/antigravity/brain`（`App`）與 `~/.gemini/antigravity-cli/brain`（`CLI`）底下的 `transcript.jsonl`，並依檔案 mtime 與大小進行快取。
  - **總覽指標與圖表**：總 Token 數、快取命中率、新輸入 Token、輸出 Token、活躍天數、工具呼叫次數、各模型佔比（`Card` / `List` 檢視）、每日堆疊長條圖與前 12 大常用工具。
  - **滾動 5 小時與 7 天用量估算**：固定彙總 `App` 與 `CLI` 全部來源，提供進度條、最早用量釋放倒數、`含快取`／`不含快取` 切換，以及可自訂上限（預設 `20M` / `100M`）。
  - **對話明細與匯出**：支援依來源（`All` / `App` / `CLI`）與時間範圍（`5h` / `24h` / `7d` / `30d` / `All` / `Custom`）篩選、搜尋／排序／分頁（`25` / `50` / `100` 筆）、單一對話逐步驟明細彈窗，以及 CSV／JSON 匯出（具備公式注入防護並遵循隱私模式）。
  - **格式診斷與使用體驗**：當 `transcript.jsonl` 格式變動導致無法讀取 Token 欄位時顯示明確警告；支援深淺色主題、隱私模式、鍵盤快捷鍵（`/` 搜尋、`r` 重新整理、`Esc` 關閉視窗）與三語介面（`en`、`zh-TW`、`zh-CN`）。
- **MCP Server（`plugin/server.mjs`）**：提供單檔 UI 資源（`ui://usage-dashboard/app.html`）與 5 個 stdio 工具：
  - `open_usage_dashboard` — 在 Antigravity 左側邊欄（`global`）與側邊面板（`aux_pane`）開啟儀表板
  - `get_usage_data` — 取得篩選後的本機對話用量統計（僅限 App 內部呼叫）
  - `get_live_quota` — 獨立取得官方即時額度（僅限 App 內部呼叫）
  - `save_quota_config` — 將上限、門檻、語言、檢視模式（`card`/`list`）、隱私模式與即時額度設定寫入 `.data/config.json`（僅限 App 內部呼叫）
  - `get_conversation_details` — 取得單一對話各步驟的 Token 與工具明細（僅限 App 內部呼叫）

---

## 安裝與升級

### 事前準備

- **Antigravity**（桌面 App 及／或 `agy` CLI）
- **Node.js** `>= 20`（建議 `v22+`）與 `npm`
- **Git**（終端機單行安裝必要；若使用 Antigravity 代理安裝則可透過 tarball 回退，非強制）

### 方式一：透過 Antigravity 代理安裝

在 Antigravity 對話中貼上：

```text
安裝 https://github.com/zhen4373/antigravity-usage-dashboard
```

或貼上 [`PROMPT.md`](./PROMPT.md) 的內容，由代理引導首次安裝語言選擇與升級前確認。

### 方式二：透過終端機安裝

**macOS / Linux：**

```bash
tmp=$(mktemp -d) && git clone --depth 1 https://github.com/zhen4373/antigravity-usage-dashboard.git "$tmp" && node "$tmp/install.mjs" --lang=zh-TW && rm -rf "$tmp"
```

**Windows（PowerShell）：**

```powershell
$tmp = Join-Path $env:TEMP ("ag-usage-" + [guid]::NewGuid().ToString("N")); git clone --depth 1 https://github.com/zhen4373/antigravity-usage-dashboard.git $tmp; node "$tmp\install.mjs" --lang=zh-TW; Remove-Item -Recurse -Force $tmp
```

日後隨時重新執行相同指令即可原地升級。`install.mjs` 預設會保留 `.data/` 內的設定與快取；僅在希望以 CLI 參數覆寫 `.data/config.json` 時才需加上 `--force-config`。

### 在 Antigravity 中啟用

待 `install.mjs` 執行完畢並通過 MCP 握手驗證後：

1. 前往 **Customizations / MCP Servers** 啟用或重新啟動 `usage-dashboard_dashboard`（首次安裝請重新載入視窗）。
2. 從左側邊欄 **Plugins**（或側邊面板 `+` 選單）點擊 **Usage Dashboard** 開啟。

### 安裝程式選項（`node install.mjs --help`）

| 選項 | 預設值 | 說明 |
| :--- | :--- | :--- |
| `--dir=<path>` | `~/.gemini/config/plugins/usage-dashboard` | 自訂安裝路徑 |
| `--lang=<code>` | `en` | 初始介面語言（`en`、`zh-TW`、`zh-CN`） |
| `--strategy=<mode>` | `daemon-first` | 即時額度查詢策略（`daemon-first`、`cli-first`、`daemon-only`、`cli-only`、`disabled`） |
| `--limit-5h=<M>` | `20` | 預設滾動 5 小時 Token 上限（百萬） |
| `--limit-7d=<M>` | `100` | 預設滾動 7 天 Token 上限（百萬） |
| `--force-config` | `false` | 即使 `.data/config.json` 已存在，仍套用 `--lang`/`--strategy`/`--limit-*` |
| `--rebuild` | `false` | 安裝 devDependencies 並透過 `esbuild` 從 `src/` 重新編譯 `app.html` |
| `--node-cmd=<path>` | `process.execPath` | 寫入 `mcp_config.json` 的 Node 執行檔路徑 |
| `--skip-verify` | `false` | 略過安裝後的 MCP stdio 握手檢查 |
| `--dry-run` | `false` | 僅預覽執行動作，不修改磁碟檔案 |
| `--uninstall` | `false` | 移除已安裝的外掛程式檔案（預設保留 `.data/`） |
| `--purge-data` | `false` | 搭配 `--uninstall` 一併刪除 `.data/` 設定與快取 |

---

## 解除安裝

**macOS / Linux**（預設保留 `.data/` 設定；加上 `--purge-data` 可一併刪除）：

```bash
tmp=$(mktemp -d) && git clone --depth 1 https://github.com/zhen4373/antigravity-usage-dashboard.git "$tmp" && node "$tmp/install.mjs" --uninstall && rm -rf "$tmp"
```

**Windows（PowerShell）：**

```powershell
$tmp = Join-Path $env:TEMP ("ag-usage-" + [guid]::NewGuid().ToString("N")); git clone --depth 1 https://github.com/zhen4373/antigravity-usage-dashboard.git $tmp; node "$tmp\install.mjs" --uninstall; Remove-Item -Recurse -Force $tmp
```

若想直接手動完整移除，也可直接刪除 `~/.gemini/config/plugins/usage-dashboard`（Windows 為 `%USERPROFILE%\.gemini\config\plugins\usage-dashboard`）並重新載入 Antigravity。

---

## 本機開發與測試

```bash
cd plugin
npm ci
npm test          # 執行單元、安全性、UI 邏輯、對比度與 MCP Server 整合測試
npm run build     # 從 plugin/src/ 重新打包單檔 plugin/app.html
cd ..
node scripts/ci-smoke.mjs   # 執行端對端安裝、升級與解除安裝煙霧測試
```

預設情況下，`install.mjs` 會直接複製預先編譯好的 `plugin/app.html` 並執行 `npm ci --omit=dev --ignore-scripts`，安裝端不需要 `esbuild`。如需於安裝時在本機重新編譯，請加上 `--rebuild`。

專案目錄結構與貢獻規範請見 [`CONTRIBUTING.md`](./CONTRIBUTING.md)，安全政策見 [`SECURITY.md`](./SECURITY.md)。

---

## 常見問題

- **即時額度顯示不可用或「Not signed in」**：請確認 Antigravity 桌面 App 正在執行（讓 `~/.gemini/antigravity/daemon/*.json` 處於啟用狀態），或在終端機先登入 `agy`，之後點擊 **Check Now**；也可在 **Settings** 切換查詢策略或停用即時額度查詢。
- **使用純 Gemini API Key**：官方額度資料僅提供給已登入的 Antigravity 帳號；本機 `transcript.jsonl` 統計與滾動 5 小時／7 天估算仍可正常使用。
- **安裝後側邊欄沒有出現儀表板**：請在 **Customizations / MCP Servers** 重新啟動 `usage-dashboard_dashboard` 並重新載入 Antigravity 視窗。
- **macOS 上使用 `nvm` / `fnm` / Homebrew**：`install.mjs` 會自動將 `process.execPath` 寫入 `mcp_config.json`，讓 GUI 啟動的 Antigravity 不必依賴 shell `PATH` 也能找到 `node`。僅在您刻意要透過 `PATH` 尋找時才需傳入 `--node-cmd=node`。

---

## 免責聲明

本專案為非官方社群作品，與 Google 或 Antigravity 團隊無任何關聯或背書，依「現況（AS IS）」提供且不附帶任何擔保。即時額度面板顯示的是本機 Antigravity daemon 或 `agy` CLI 回報的資料，而滾動 5 小時／7 天 Token 進度條則是根據 `transcript.jsonl` 推算的本機估計值。由於 Antigravity 未來更新可能會更動內部紀錄或 daemon 格式，若無法解析 Token 欄位，儀表板會顯示格式相容性警告。
