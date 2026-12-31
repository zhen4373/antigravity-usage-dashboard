#!/usr/bin/env node
/**
 * Reproducible README screenshot generator for Antigravity Usage Dashboard.
 *
 * Security guarantees:
 * - Never reads the user's real ~/.gemini directory.
 * - Uses an isolated temporary HOME directory populated with deterministic synthetic transcripts.
 * - Renders the real built plugin/app.html inside headless Chrome via a mock MCP host.
 *
 * Usage:
 *   node scripts/screenshots.mjs
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { getUsageSummary, saveConfig } from '../plugin/usage-store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const APP_HTML_PATH = path.join(REPO_ROOT, 'plugin', 'app.html');
const OUTPUT_DIR = path.join(REPO_ROOT, 'docs', 'screenshots');

const VIEWPORT_WIDTH = 1280;
const VIEWPORT_HEIGHT = 800;
const DEVICE_SCALE_FACTOR = 2;

// Fixed reference clock & PRNG seed for 100% reproducible screenshots
const FIXED_NOW_ISO = '2026-12-30T14:30:00.000Z';
const FIXED_NOW_MS = Date.parse(FIXED_NOW_ISO);
const PRNG_SEED = 20261230;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function findChromeBinary() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const candidates =
    process.platform === 'darwin'
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Chromium.app/Contents/MacOS/Chromium',
          '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
        ]
      : process.platform === 'win32'
        ? [
            path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Google\\Chrome\\Application\\chrome.exe'),
            path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Google\\Chrome\\Application\\chrome.exe'),
            path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
          ]
        : [
            '/usr/bin/google-chrome',
            '/usr/bin/google-chrome-stable',
            '/usr/bin/chromium',
            '/usr/bin/chromium-browser',
          ];

  for (const bin of candidates) {
    if (bin && fs.existsSync(bin)) return bin;
  }
  throw new Error('Could not find Chrome/Chromium binary. Set CHROME_PATH env var.');
}

function createSyntheticWorkspace(tmpHome) {
  const appBrain = path.join(tmpHome, '.gemini', 'antigravity', 'brain');
  const cliBrain = path.join(tmpHome, '.gemini', 'antigravity-cli', 'brain');
  const dataDir = path.join(tmpHome, '.data');
  fs.mkdirSync(appBrain, { recursive: true });
  fs.mkdirSync(cliBrain, { recursive: true });
  fs.mkdirSync(dataDir, { recursive: true });

  const rand = mulberry32(PRNG_SEED);

  const models = [
    { id: 'gemini-2.5-pro', weight: 0.42 },
    { id: 'claude-3-7-sonnet', weight: 0.30 },
    { id: 'gemini-2.5-flash', weight: 0.18 },
    { id: 'gpt-5', weight: 0.10 },
  ];

  const tools = [
    'read_file',
    'edit_file',
    'run_command',
    'grep_search',
    'write_file',
    'list_dir',
    'search_web',
    'view_code_item',
    'find_by_name',
    'call_mcp_tool',
    'multi_edit',
    'browser_subagent',
  ];

  const demoPrompts = [
    'Refactor authentication middleware and add unit tests',
    'Optimize SQLite query indexing for analytics dashboard',
    'Debug WebSocket reconnect loop under packet loss',
    'Implement dark and light theme CSS tokens',
    'Add CSV export with spreadsheet formula sanitization',
    'Review pull request for rate limiter edge cases',
    'Migrate build pipeline to Node 22 LTS',
    'Investigate memory spike in transcript parser',
    'Add pagination and keyboard navigation to table view',
    'Write integration tests for MCP stdio handshake',
    'Audit dependency tree and upgrade zod to v4',
    'Clean up stale cache entries on startup',
    'Add custom date range selector with validation',
    'Fix CJK IME composition reset during live refresh',
  ];

  function pickModel() {
    const r = rand();
    let acc = 0;
    for (const m of models) {
      acc += m.weight;
      if (r <= acc) return m.id;
    }
    return models[0].id;
  }

  function pickTools(count) {
    const chosen = [];
    for (let i = 0; i < count; i++) {
      // Skew toward earlier tools so Top Tools chart has a realistic Zipf-like curve
      const idx = Math.min(tools.length - 1, Math.floor(Math.pow(rand(), 1.9) * tools.length));
      chosen.push({ name: tools[idx] });
    }
    return chosen;
  }

  // Daily activity profile across the past 7 days (clear highs and lows, realistic scale)
  // Day 0 = 6 days ago, Day 6 = today (2026-12-30)
  const dayProfiles = [
    { daysAgo: 6, convCount: 3, scale: 0.72 },
    { daysAgo: 5, convCount: 5, scale: 1.15 },
    { daysAgo: 4, convCount: 2, scale: 0.52 },
    { daysAgo: 3, convCount: 6, scale: 1.38 },
    { daysAgo: 2, convCount: 4, scale: 0.92 },
    { daysAgo: 1, convCount: 5, scale: 1.24 },
    { daysAgo: 0, convCount: 4, scale: 0.88 },
  ];

  let convSeq = 1;

  for (const day of dayProfiles) {
    for (let c = 0; c < day.convCount; c++) {
      const isCli = convSeq % 3 === 0;
      const root = isCli ? cliBrain : appBrain;
      const convId = `demo-conv-${String(convSeq).padStart(3, '0')}`;
      const logDir = path.join(root, convId, '.system_generated', 'logs');
      fs.mkdirSync(logDir, { recursive: true });

      let convStartMs;
      if (day.daysAgo === 0) {
        // Place today's conversations cleanly inside the 5h window (3h10m to 25m ago)
        // so Rolling 5h release countdown is ~1h 50m (never 0h 0m)
        const minutesAgoList = [190, 140, 85, 25];
        convStartMs = FIXED_NOW_MS - minutesAgoList[c % minutesAgoList.length] * 60_000;
      } else if (day.daysAgo === 6) {
        // Keep 12-24 events after 18:30 UTC so earliest 7d release countdown is ~1d 4h (never 0d)
        const baseDayMs = FIXED_NOW_MS - day.daysAgo * 24 * 3600_000;
        const d = new Date(baseDayMs);
        d.setUTCHours(18 + c, 30 + Math.floor(rand() * 20), 0, 0);
        convStartMs = d.getTime();
      } else {
        const hourOffset = 9 + Math.floor(rand() * 11);
        const minOffset = Math.floor(rand() * 55);
        const baseDayMs = FIXED_NOW_MS - day.daysAgo * 24 * 3600_000;
        const d = new Date(baseDayMs);
        d.setUTCHours(hourOffset, minOffset, 0, 0);
        convStartMs = Math.min(d.getTime(), FIXED_NOW_MS - 15 * 60_000);
      }

      const prompt = demoPrompts[(convSeq - 1) % demoPrompts.length];
      const lines = [
        JSON.stringify({
          type: 'USER_INPUT',
          created_at: new Date(convStartMs).toISOString(),
          content: `<USER_REQUEST>${prompt}</USER_REQUEST>`,
        }),
      ];

      const steps = 4 + Math.floor(rand() * 5);
      for (let s = 1; s <= steps; s++) {
        const stepMs = convStartMs + s * 22_000;
        const model = pickModel();
        // Balanced ratios so Cache Read, New Input, and Output are all clearly visible in the chart
        const baseTokens = Math.round((140_000 + rand() * 180_000) * day.scale);
        const cacheRead = Math.round(baseTokens * (0.48 + rand() * 0.10));
        const inputTokens = Math.round(baseTokens * (0.26 + rand() * 0.06));
        const outputTokens = Math.round(baseTokens * (0.16 + rand() * 0.06));
        const toolCount = 1 + Math.floor(rand() * 3);

        lines.push(
          JSON.stringify({
            type: 'PLANNER_RESPONSE',
            step_index: s,
            created_at: new Date(stepMs).toISOString(),
            model,
            input_tokens: inputTokens,
            cache_read_tokens: cacheRead,
            output_tokens: outputTokens,
            tool_calls: pickTools(toolCount),
          })
        );
      }

      fs.writeFileSync(path.join(logDir, 'transcript.jsonl'), `${lines.join('\n')}\n`, 'utf8');
      convSeq += 1;
    }
  }

  return {
    dataDir,
    brainRoots: [
      { source: 'app', dir: appBrain },
      { source: 'cli', dir: cliBrain },
    ],
  };
}

function buildMockLiveQuota() {
  return {
    status: 'ok',
    source: 'local-daemon',
    planName: 'AI Pro',
    fetchedAt: FIXED_NOW_MS,
    stale: false,
    limits: [
      {
        label: '5-hour (Gemini)',
        group: 'Gemini Models',
        windowType: '5h',
        remainingPct: 84,
        usedPct: 16,
        resetAt: FIXED_NOW_MS + (3 * 60 + 25) * 60_000,
      },
      {
        label: 'Weekly (Gemini)',
        group: 'Gemini Models',
        windowType: 'weekly',
        remainingPct: 72,
        usedPct: 28,
        resetAt: FIXED_NOW_MS + (4 * 24 + 6) * 3600_000,
      },
      {
        label: '5-hour (Claude/GPT)',
        group: 'Claude and GPT models',
        windowType: '5h',
        remainingPct: 28,
        usedPct: 72,
        resetAt: FIXED_NOW_MS + (1 * 60 + 45) * 60_000,
      },
      {
        label: 'Weekly (Claude/GPT)',
        group: 'Claude and GPT models',
        windowType: 'weekly',
        remainingPct: 11,
        usedPct: 89,
        resetAt: FIXED_NOW_MS + (2 * 24 + 14) * 3600_000,
      },
    ],
  };
}

function buildHostHtml({ theme, usagePayload, liveQuotaPayload }) {
  const initialDataJson = JSON.stringify(usagePayload).replace(/</g, '\\u003c');
  const liveQuotaJson = JSON.stringify(liveQuotaPayload).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Mock MCP Host</title>
  <style>
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: ${theme === 'light' ? '#f8fafc' : '#0d0f12'};
    }
    iframe {
      border: 0;
      width: 100%;
      height: 100%;
      display: block;
    }
  </style>
</head>
<body>
  <iframe id="appFrame" src="/app.html"></iframe>
  <script>
    const THEME = ${JSON.stringify(theme)};
    const USAGE_DATA = ${initialDataJson};
    const LIVE_QUOTA = ${liveQuotaJson};
    const frame = document.getElementById('appFrame');

    window.addEventListener('message', (event) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0') return;
      const target = frame.contentWindow;
      if (!target) return;

      if (msg.method === 'ui/initialize' && msg.id !== undefined) {
        target.postMessage({
          jsonrpc: '2.0',
          id: msg.id,
          result: {
            protocolVersion: msg.params?.protocolVersion || '2025-11-21',
            hostInfo: { name: 'Antigravity', version: '1.0.0' },
            hostCapabilities: {},
            hostContext: { theme: THEME },
          },
        }, '*');
        return;
      }

      if (msg.method === 'ui/notifications/initialized') {
        target.postMessage({
          jsonrpc: '2.0',
          method: 'ui/notifications/tool-input',
          params: {
            arguments: { range: USAGE_DATA.range || '7d', source: USAGE_DATA.source || 'all' },
          },
        }, '*');
        target.postMessage({
          jsonrpc: '2.0',
          method: 'ui/notifications/tool-result',
          params: {
            content: [{ type: 'text', text: 'ok' }],
            structuredContent: { ...USAGE_DATA, liveQuota: LIVE_QUOTA },
          },
        }, '*');
        return;
      }

      if (msg.method === 'tools/call' && msg.id !== undefined) {
        const name = msg.params?.name;
        if (name === 'get_usage_data') {
          target.postMessage({
            jsonrpc: '2.0',
            id: msg.id,
            result: {
              content: [{ type: 'text', text: 'ok' }],
              structuredContent: USAGE_DATA,
            },
          }, '*');
        } else if (name === 'get_live_quota') {
          target.postMessage({
            jsonrpc: '2.0',
            id: msg.id,
            result: {
              content: [{ type: 'text', text: 'ok' }],
              structuredContent: { liveQuota: LIVE_QUOTA },
            },
          }, '*');
        } else {
          target.postMessage({
            jsonrpc: '2.0',
            id: msg.id,
            result: { content: [{ type: 'text', text: 'ok' }], structuredContent: USAGE_DATA },
          }, '*');
        }
      }
    });
  </script>
</body>
</html>`;
}

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
  }

  async connect() {
    await new Promise((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;
      ws.addEventListener('open', () => resolve());
      ws.addEventListener('error', (err) => reject(err));
      ws.addEventListener('message', (event) => {
        const msg = JSON.parse(String(event.data));
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve: res, reject: rej } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) rej(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
          else res(msg.result);
        }
      });
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
    }
  }
}

async function launchChrome(userDataDir) {
  const chromeBin = findChromeBinary();
  const proc = spawn(
    chromeBin,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--hide-scrollbars',
      '--disable-extensions',
      '--disable-background-networking',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const wsUrl = await new Promise((resolve, reject) => {
    let stderrBuf = '';
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for Chrome DevTools endpoint.\n${stderrBuf}`));
    }, 15_000);

    proc.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString('utf8');
      const match = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });

    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited prematurely (${code}).\n${stderrBuf}`));
    });
  });

  // Get page target WebSocket URL
  const { port } = new URL(wsUrl);
  const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  if (!pageTarget?.webSocketDebuggerUrl) {
    throw new Error('No debuggable page target found in headless Chrome.');
  }

  return { proc, pageWsUrl: pageTarget.webSocketDebuggerUrl };
}

async function evalInFrame(cdp, expression) {
  const res = await cdp.send('Runtime.evaluate', {
    expression: `(() => {
      const f = document.getElementById('appFrame');
      const win = f?.contentWindow;
      const doc = f?.contentDocument;
      if (!win || !doc) return { __missingFrame: true };
      return (${expression})(win, doc);
    })()`,
    returnByValue: true,
    awaitPromise: true,
  });
  if (res.exceptionDetails) {
    throw new Error(`Page eval error: ${res.exceptionDetails.text}`);
  }
  return res.result?.value;
}

async function waitForDashboardReady(cdp, realDateNow) {
  const deadline = realDateNow() + 15_000;
  while (realDateNow() < deadline) {
    const ready = await evalInFrame(
      cdp,
      `(win, doc) => {
        const dash = doc.getElementById('dashboardContainer');
        const live = doc.querySelector('#liveQuotaSlot .live-quota-card');
        const kpi = doc.querySelector('#kpiSlot .kpi-grid');
        const chart = doc.querySelector('#analyticsSlot svg');
        return Boolean(dash && !dash.classList.contains('hidden') && live && kpi && chart);
      }`
    );
    if (ready === true) return;
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error('Timed out waiting for dashboard to finish rendering.');
}

async function captureShot(cdp, serverUrl, { filename, mode = 'overview' }, realDateNow) {
  await cdp.send('Page.navigate', { url: serverUrl });
  await waitForDashboardReady(cdp, realDateNow);
  // Let layout & fonts settle
  await new Promise((r) => setTimeout(r, 250));

  // Hide scrollbars and mask out-of-frame sections so no card is sliced in half at the 800px edge
  const metrics = await evalInFrame(
    cdp,
    `(win, doc) => {
      const mode = ${JSON.stringify(mode)};
      const style = doc.createElement('style');
      if (mode === 'overview') {
        style.textContent = \`
          html, body { scrollbar-width: none !important; overflow: hidden !important; }
          ::-webkit-scrollbar { display: none !important; }
          #modelDistSlot, #analyticsSlot, #convCard { display: none !important; }
        \`;
      } else {
        style.textContent = \`
          html, body { scrollbar-width: none !important; overflow: hidden !important; }
          ::-webkit-scrollbar { display: none !important; }
          #headerSlot, #errorBannerSlot, #formatWarningSlot, #liveQuotaSlot, #quotaSlot, #filterSlot, #kpiSlot, #convCard { display: none !important; }
          .container { padding-top: 72px !important; }
        \`;
      }
      doc.head.appendChild(style);
      win.scrollTo(0, 0);

      const ids = ['headerSlot', 'liveQuotaSlot', 'quotaSlot', 'filterSlot', 'kpiSlot', 'modelDistSlot', 'analyticsSlot', 'convCard'];
      const rects = {};
      for (const id of ids) {
        const el = doc.getElementById(id);
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.height > 0) {
            rects[id] = { top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height) };
          }
        }
      }
      return { scrollY: Math.round(win.scrollY), rects };
    }`
  );

  await new Promise((r) => setTimeout(r, 150));

  const shot = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
    captureBeyondViewport: false,
  });

  const buf = Buffer.from(shot.data, 'base64');
  const outPath = path.join(OUTPUT_DIR, filename);
  fs.writeFileSync(outPath, buf);
  return { outPath, bytes: buf.length, metrics };
}

async function main() {
  if (!fs.existsSync(APP_HTML_PATH)) {
    throw new Error(`Built app.html not found at ${APP_HTML_PATH}. Run "cd plugin && npm run build" first.`);
  }
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-screenshots-home-'));
  const chromeProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-screenshots-chrome-'));

  // Freeze Date.now in Node so usage-store rolling windows & generatedAt are deterministic
  const realDateNow = Date.now;
  Date.now = () => FIXED_NOW_MS;

  let server = null;
  let chromeProc = null;
  let cdp = null;

  try {
    process.env.HOME = tmpHome;
    process.env.USERPROFILE = tmpHome;

    const { dataDir, brainRoots } = createSyntheticWorkspace(tmpHome);
    const liveQuota = buildMockLiveQuota();

    function computeUsage(language) {
      saveConfig(dataDir, {
        language,
        rolling5hLimit: 20_000_000,
        rolling7dLimit: 100_000_000,
        includeCacheInQuota: true,
        warningThreshold: 35,
        dangerThreshold: 15,
        viewMode: 'card',
        privacyMode: false,
        enableLiveQuota: true,
        liveQuotaStrategy: 'daemon-first',
      });
      return getUsageSummary({
        dataDir,
        range: '7d',
        source: 'all',
        brainRoots,
      });
    }

    const usageEn = computeUsage('en');
    const usageZhTw = computeUsage('zh-TW');
    const appHtml = fs.readFileSync(APP_HTML_PATH, 'utf8');

    const routes = {
      '/app.html': { contentType: 'text/html; charset=utf-8', body: appHtml },
      '/host-dark-en': {
        contentType: 'text/html; charset=utf-8',
        body: buildHostHtml({ theme: 'dark', usagePayload: usageEn, liveQuotaPayload: liveQuota }),
      },
      '/host-light-en': {
        contentType: 'text/html; charset=utf-8',
        body: buildHostHtml({ theme: 'light', usagePayload: usageEn, liveQuotaPayload: liveQuota }),
      },
      '/host-dark-zh-tw': {
        contentType: 'text/html; charset=utf-8',
        body: buildHostHtml({ theme: 'dark', usagePayload: usageZhTw, liveQuotaPayload: liveQuota }),
      },
    };

    server = http.createServer((req, res) => {
      const route = routes[req.url?.split('?')[0] || ''];
      if (!route) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, {
        'Content-Type': route.contentType,
        'Cache-Control': 'no-store',
        Connection: 'close',
      });
      res.end(route.body);
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    const launched = await launchChrome(chromeProfile);
    chromeProc = launched.proc;
    cdp = new CdpClient(launched.pageWsUrl);
    await cdp.connect();

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'UTC' });
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: VIEWPORT_WIDTH,
      height: VIEWPORT_HEIGHT,
      deviceScaleFactor: DEVICE_SCALE_FACTOR,
      mobile: false,
    });

    // Freeze Date.now() inside all frames so countdowns & timestamps are 100% deterministic
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => {
        const FIXED = ${FIXED_NOW_MS};
        const OrigDate = Date;
        class FrozenDate extends OrigDate {
          constructor(...args) {
            if (args.length === 0) super(FIXED);
            else super(...args);
          }
          static now() { return FIXED; }
        }
        window.Date = FrozenDate;
      })();`,
    });

    const shots = [
      { route: '/host-dark-en', filename: 'dashboard-dark.png', mode: 'overview' },
      { route: '/host-light-en', filename: 'dashboard-light.png', mode: 'overview' },
      { route: '/host-dark-en', filename: 'dashboard-analytics-dark.png', mode: 'analytics' },
      { route: '/host-dark-zh-tw', filename: 'dashboard-zh-TW-dark.png', mode: 'overview' },
    ];

    console.log(`Generating ${shots.length} screenshots (${VIEWPORT_WIDTH}x${VIEWPORT_HEIGHT} @${DEVICE_SCALE_FACTOR}x)...`);
    for (const s of shots) {
      const result = await captureShot(cdp, `${baseUrl}${s.route}`, s, realDateNow);
      const kb = (result.bytes / 1024).toFixed(1);
      console.log(`  - ${s.filename}: ${kb} KB`);
      console.log(`    rects:`, JSON.stringify(result.metrics.rects));
    }
  } finally {
    Date.now = realDateNow;
    if (cdp) cdp.close();
    if (chromeProc) {
      try {
        chromeProc.kill('SIGKILL');
      } catch {
        // ignore
      }
    }
    if (server) {
      try {
        server.closeAllConnections?.();
        server.close();
      } catch {
        // ignore
      }
    }
    fs.rmSync(tmpHome, { recursive: true, force: true });
    fs.rmSync(chromeProfile, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('Screenshot generation failed:', err);
  process.exit(1);
});
