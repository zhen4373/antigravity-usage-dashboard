# Antigravity Usage Dashboard（Antigravity 用量監控儀表板）

[English](./README.md) | [繁體中文](./README.zh-TW.md)

專為 **Antigravity** 打造的**零額外 Token 消耗、純本機執行**的模型用量分析與官方即時額度監控儀表板，打包為即裝即用的 MCP App 外掛。

完整原始碼、單元與 MCP 整合測試、可重現的單一檔案 UI 打包（`plugin/app.html`），以及跨平台 Node.js 安裝程式（`install.mjs`）皆包含在此儲存庫中——您可以親自執行或交給 Antigravity 代理於數秒內完成安裝與升級。

> **隱私與零額外 Token 消耗**：所有資料嚴格保留在本機。官方即時額度僅連線本機迴環位址（`127.0.0.1`）的 Antigravity Daemon（`~/.gemini/antigravity/daemon/*.json`）或已登入的 `agy` CLI（`agy usage --json`），具備 60 秒快取與 30 分鐘失敗冷卻機制；詳細 Token 統計則直接解析本機 `transcript.jsonl`（並以檔案修改時間與大小做快取）。開啟儀表板、切換篩選、匯出 CSV／JSON 與每 15 秒自動更新均僅在本機 iframe 與本機 Node.js MCP 伺服器間通訊，**絕不發出任何 LLM API 請求**。

---

## 介面預覽

| 深色主題（Dark Theme） | 淺色主題（Light Theme） |
| :---: | :---: |
| ![Antigravity Usage Dashboard — 深色主題](./docs/screenshots/dashboard-dark.png) | ![Antigravity Usage Dashboard — 淺色主題](./docs/screenshots/dashboard-light.png) |

---

## 10 秒快速安裝

### 事前準備

- **Antigravity**（桌面 App 及／或 `agy` CLI）
- **Node.js** `v18+`（建議 `v20+`）與 `npm`

### 方式一：交給 Antigravity 代理自動安裝（推薦）

在 Antigravity 對話中貼上以下任一指令：

```text
安裝 https://github.com/zhen4373/antigravity-usage-dashboard (release v1.2.0)
```

或複製 [`PROMPT.md`](./PROMPT.md) 內容，由代理引導首次安裝語言選擇或升級確認（升級預設保留 `.data/` 設定）。代理會下載指定 release、執行 `node install.mjs`、驗證 MCP 握手流程，並提供一鍵連結啟用外掛。

### 方式二：終端機單行安裝／升級（指定 Release `v1.2.0`）

**macOS / Linux：**

```bash
tmp=$(mktemp -d) && git clone --depth 1 --branch v1.2.0 https://github.com/zhen4373/antigravity-usage-dashboard.git "$tmp" && node "$tmp/install.mjs" --lang=zh-TW && rm -rf "$tmp"
```

**Windows（PowerShell）：**

```powershell
$tmp = Join-Path $env:TEMP ("ag-usage-" + [guid]::NewGuid().ToString("N")); git clone --depth 1 --branch v1.2.0 https://github.com/zhen4373/antigravity-usage-dashboard.git $tmp; node "$tmp\install.mjs" --lang=zh-TW; Remove-Item -Recurse -Force $tmp
```

> **升級說明**：使用最新 release tag 重新執行相同指令即可原地升級——`install.mjs` 會自動保留原有的 `.data/` 設定與快取。僅在您希望以命令列參數（如 `--lang`、`--strategy`）覆寫現有 `.data/config.json` 時，才需額外加上 `--force-config`。
>
> 若想測試 `main` 最新開發版本，移除 `--branch v1.2.0` 即可。

#### 安裝程式選項（`node install.mjs --help`）

| 參數 | 預設值 | 說明 |
| :--- | :--- | :--- |
| `--dir=<path>` | `~/.gemini/config/plugins/usage-dashboard` | 自訂安裝路徑 |
| `--lang=<code>` | `en` | 初始介面語言（`en`、`zh-TW`、`zh-CN`） |
| `--strategy=<mode>` | `daemon-first` | 官方即時額度查詢策略（`daemon-first`、`cli-first`、`daemon-only`、`cli-only`、`disabled`） |
| `--limit-5h=<M>` | `20` | 預設每 5 小時滾動視窗上限（百萬 Token） |
| `--limit-7d=<M>` | `100` | 預設每週（7 天）滾動視窗上限（百萬 Token） |
| `--rebuild` | `false` | 安裝開發相依並使用 `esbuild` 於本機重新編譯 `app.html` |
| `--node-cmd=<path>` | `process.execPath` | 寫入 `mcp_config.json` 的 Node 執行檔路徑 |
| `--force-config` | `false` | 強制以 CLI 參數覆寫既有的 `.data/config.json` |
| `--uninstall` | `false` | 移除外掛程式檔案（預設保留 `.data/`；加上 `--purge-data` 一併刪除） |
| `--dry-run` | `false` | 僅預覽執行步驟與 `mcp_config.json`，不修改磁碟 |

### 啟用並開啟儀表板

待 `install.mjs` 顯示 **Verified MCP server** 後：

1. 在 Antigravity 的 **Customizations / MCP Servers** 中啟用或重新啟動 `usage-dashboard_dashboard`（首次安裝請重新載入視窗）。
2. 於左側欄 **Plugins** 下方點擊 **Usage Dashboard**（或從側邊面板 `+` 選單開啟）。

---

## 核心功能

- **側邊欄與側邊面板入口**：於左側欄 **Plugins** 與側邊面板 `+` 選單提供 **Usage Dashboard** 快速入口。
- **獨立非阻塞的官方即時額度監控**：即時顯示各模型群組（`Gemini`、`Claude/GPT`）的 `5 小時` 與 `每週` 剩餘百分比、精確重設倒數、方案徽章與資料來源（`Local Daemon` / `agy CLI` / `快取` / `暫存舊值`）。即時額度透過獨立 MCP 工具（`get_live_quota`）查詢，不會阻塞本機用量圖表顯示。
- **每 5 小時／每週滾動視窗本機估算**：固定彙總全部本機來源（`App` + `CLI`），即使下方詳細分析切換為單一來源，帳戶剩餘額度估算依然準確。支援含／不含快取切換、最早用量釋放倒數與自訂上限。
- **增量更新與深淺雙主題**：以檔案修改時間／大小快取 `transcript.jsonl` 解析結果，15 秒自動更新採增量重繪，不會關閉進行中的設定／對話明細視窗、不會遺失輸入與捲動位置，也不會打斷中文輸入法組字；完整適配深色與淺色主題。
- **詳細分析與格式相容提示**：
  - KPI 總覽（總 Token、快取命中率、新輸入、輸出與思考量、活躍天數、工具呼叫數）
  - 各模型與模型群組分布（卡片／列表視圖）
  - 互動式每日堆疊長條圖（含懸停提示與 Cache Read 切換）
  - 前 12 大常用工具排行
  - **格式相容提示**：若 Antigravity 日誌格式異動導致缺少 Token 欄位或無法辨識事件，介面將明確顯示警告橫幅，而非靜默顯示 `0`
- **彈性篩選、分頁、匯出與鍵盤操作**：
  - 來源篩選（`全部來源` / `App` / `CLI`）與時間區間（`5 小時` / `24 小時` / `7 天` / `30 天` / `全部` / `自訂日期範圍`）
  - 可搜尋、可排序、支援分頁（`25` / `50` / `100` 筆）的對話明細表與單一對話步驟詳情視窗
  - **匯出 CSV／JSON**（防試算表公式注入，並遵循**隱私模式**遮罩對話標題）
  - 鍵盤快捷鍵：`/` 聚焦搜尋框、`r` 重新整理、`Esc` 關閉彈窗、`Enter`/`Space` 排序欄位與開啟明細
  - **隱私模式**、警告／危險閾值驗證（強制危險閾值低於警告閾值），支援繁體中文、English 與簡體中文

---

## 本機開發與驗證

```bash
cd plugin
npm ci
npm test          # 執行單元、安全回歸、UI 邏輯與 MCP 伺服器整合測試
npm run build     # 由 src/ 重新編譯單一檔案 app.html
cd ..
node scripts/ci-smoke.mjs
```

---

## 疑難排解

- **官方即時額度顯示無法偵測或未登入**：請保持 Antigravity 桌面 App 執行中（確保 `~/.gemini/antigravity/daemon/*.json` 存在），或於終端機先完成 `agy` 登入，再點擊**立即查詢**（需等待 60 秒 CLI 冷卻）。您亦可於**設定**中切換策略或停用即時額度查詢。
- **使用原生 Gemini API Key**：官方帳戶額度僅適用於已登入的個人／企業帳號，不支援原生 API Key；下方本機 `transcript.jsonl` 估算與所有分析圖表仍可正常使用。
- **安裝或升級後未出現入口**：請在 **Customizations / MCP Servers** 重新啟動 `usage-dashboard_dashboard` 並重新載入 Antigravity 視窗。

---

## 相關文件

- [`CHANGELOG.md`](./CHANGELOG.md) — 版本更新紀錄
- [`SECURITY.md`](./SECURITY.md) — 資安架構與漏洞通報政策
- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — 貢獻與安全開發準則
- [`PROMPT.md`](./PROMPT.md) — 給 Antigravity 代理使用的安裝／升級提示詞

---

## 免責聲明

- **非官方專案**：本專案為獨立社群開發工具，與 Google 或 Antigravity 官方團隊無關，亦未獲其背書或贊助。
- **無擔保與準確度說明**：本專案依「現狀（AS IS）」提供。官方即時額度反映本機 Antigravity Daemon 或 `agy` CLI 回報數值，滾動 5h／7d 進度條則為依據本機 `transcript.jsonl` 推算之估算值。
- **內部格式相容性**：本工具讀取 `.system_generated/logs/transcript.jsonl`、本機 Daemon 探索檔與 `agy usage --json` 輸出，未來 Antigravity 更新可能調整格式；若讀不到 Token 欄位，儀表板將主動顯示格式相容警告。
