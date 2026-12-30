import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import { spawn } from 'node:child_process';

export const CLI_RETRY_MS = 30 * 60_000;
export const CLI_MANUAL_COOLDOWN_MS = 60_000;
export const ABSENT_MAX_BACKOFF_MS = 5 * 60_000;
export const DEFAULT_REFRESH_SEC = 60;

const MAX_DAEMON_FILES = 10;
const MAX_DAEMON_FILE_BYTES = 65_536;
const MAX_ENDPOINTS = 8;
const PER_ENDPOINT_TIMEOUT_MS = 3_000;
const TOTAL_RPC_BUDGET_MS = 10_000;
const CLI_VERSION_TIMEOUT_MS = 3_000;
const CLI_USAGE_TIMEOUT_MS = 20_000;
const MAX_CLI_OUTPUT_CHARS = 1 << 20;
const MAX_CLI_ERROR_CHARS = 64 * 1024;

const MIN_CLI_VERSION = [1, 1, 11];
const USAGE_SUBCOMMAND_VERSION = [1, 5, 22];

const AUTH_PROMPT_PHRASES = [
  'authentication required',
  'please visit the url to log in',
  'waiting for authentication',
  'paste the authorization code',
];

export function parseSemver(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^v/i, '').split(/[\s+-]/)[0];
  const parts = cleaned.split('.');
  if (parts.length < 2 || parts.length > 4) return null;
  const nums = parts.slice(0, 3).map((p) => (/^\d+$/.test(p) ? Number(p) : NaN));
  if (nums.some((n) => !Number.isFinite(n))) return null;
  while (nums.length < 3) nums.push(0);
  return nums;
}

export function compareSemver(a, b) {
  for (let i = 0; i < 3; i++) {
    const diff = (a[i] || 0) - (b[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function isLoopbackHost(host) {
  if (!host || typeof host !== 'string') return false;
  const h = host.replace(/^\[|\]$/g, '').toLowerCase();
  if (h === 'localhost' || h === '::1') return true;
  if (/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h)) {
    return h.split('.').every((octet) => Number(octet) <= 255);
  }
  return false;
}

export function isAntigravityAuthPrompt(text, { allowJson = false } = {}) {
  if (!text || typeof text !== 'string') return false;
  const trimmed = text.trimStart();
  if (!trimmed) return false;
  if (!allowJson && trimmed.startsWith('{')) return false;
  const lower = text.toLowerCase();
  return AUTH_PROMPT_PHRASES.some((phrase) => lower.includes(phrase));
}

export function isAntigravityCliDue(failedAt, now) {
  return !failedAt || failedAt <= 0 || now - failedAt >= CLI_RETRY_MS;
}

export function nextAntigravityDelayMs(ok, present, absentMisses) {
  if (ok || present) {
    return { delayMs: ok ? 60_000 : 30_000, absentMisses: 0 };
  }
  const miss = Math.max(0, Math.min(4, Number(absentMisses) || 0));
  const delayMs = Math.min(ABSENT_MAX_BACKOFF_MS, 30_000 * (2 ** miss));
  return { delayMs, absentMisses: Math.min(4, miss + 1) };
}

export function isProcessAlive(pid, killFn = process.kill) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    killFn(pid, 0);
    return true;
  } catch (err) {
    // ESRCH = dead PID; EPERM = PID owned by another OS user (not our daemon)
    if (err && (err.code === 'ESRCH' || err.code === 'EPERM')) return false;
    return false;
  }
}

function parsePositivePort(root, keys) {
  for (const key of keys) {
    const val = root?.[key];
    const num = typeof val === 'number' ? val : typeof val === 'string' && /^\d+$/.test(val.trim()) ? Number(val.trim()) : NaN;
    if (Number.isInteger(num) && num > 0 && num <= 65535) return num;
  }
  return null;
}

function parseDaemonPid(root) {
  const val = root?.pid;
  const num = typeof val === 'number' ? val : typeof val === 'string' && /^\d+$/.test(val.trim()) ? Number(val.trim()) : 0;
  return Number.isInteger(num) && num > 0 ? num : 0;
}

function parseDaemonString(root, keys) {
  for (const key of keys) {
    const val = root?.[key];
    if (typeof val === 'string' && val.trim().length > 0) return val;
  }
  return null;
}

export function getDefaultDaemonDirs(home = os.homedir()) {
  if (!home) return [];
  return [
    path.join(home, '.gemini', 'antigravity', 'daemon'),
    path.join(home, '.gemini', 'antigravity-cli', 'daemon'),
  ];
}

/**
 * Reads Antigravity 2.34+ daemon discovery files (~/.gemini/antigravity/daemon/*.json).
 */
export function readAntigravityDaemonFiles({
  daemonDirs = getDefaultDaemonDirs(),
  isPidAlive = isProcessAlive,
} = {}) {
  const candidates = [];
  for (const dir of daemonDirs) {
    if (!dir || !fs.existsSync(dir)) continue;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      if (entry.name.startsWith('.') || !entry.name.toLowerCase().endsWith('.json')) continue;
      const fullPath = path.join(dir, entry.name);
      try {
        const stat = fs.statSync(fullPath);
        if (stat.size <= 0 || stat.size > MAX_DAEMON_FILE_BYTES) continue;
        candidates.push({
          fullPath,
          name: entry.name,
          mtimeMs: stat.mtimeMs,
          isHub: entry.name.toLowerCase().startsWith('hub_'),
        });
      } catch {
        // ignore transient files
      }
    }
  }

  candidates.sort((a, b) => {
    if (b.mtimeMs !== a.mtimeMs) return b.mtimeMs - a.mtimeMs;
    if (a.isHub !== b.isHub) return a.isHub ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  const endpoints = [];
  const seen = new Set();

  for (const file of candidates.slice(0, MAX_DAEMON_FILES)) {
    try {
      const root = JSON.parse(fs.readFileSync(file.fullPath, 'utf8'));
      if (!root || typeof root !== 'object' || Array.isArray(root)) continue;

      const pid = parseDaemonPid(root);
      if (pid > 0 && !isPidAlive(pid)) continue;

      const csrfToken = parseDaemonString(root, ['csrfToken', 'csrf_token']);
      if (!csrfToken || /[\r\n\0]/.test(csrfToken)) continue;

      const httpsPort = parsePositivePort(root, ['httpsPort', 'https_port']);
      const httpPort = parsePositivePort(root, ['httpPort', 'http_port', 'port']);

      if (httpsPort) {
        const key = `https://127.0.0.1:${httpsPort}:${csrfToken}`;
        if (!seen.has(key)) {
          seen.add(key);
          endpoints.push({ scheme: 'https', host: '127.0.0.1', port: httpsPort, csrfToken });
        }
      }
      if (httpPort && httpPort !== httpsPort) {
        const key = `http://127.0.0.1:${httpPort}:${csrfToken}`;
        if (!seen.has(key)) {
          seen.add(key);
          endpoints.push({ scheme: 'http', host: '127.0.0.1', port: httpPort, csrfToken });
        }
      }
    } catch {
      // ignore malformed or unreadable discovery files
    }
  }

  return endpoints.slice(0, MAX_ENDPOINTS);
}

function parseIsoTimestamp(value) {
  if (!value || typeof value !== 'string') return { resetTime: null, resetAt: null };
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return { resetTime: null, resetAt: null };
  return { resetTime: new Date(ms).toISOString(), resetAt: ms };
}

function parseNumber(obj, keys) {
  if (!obj || typeof obj !== 'object') return null;
  for (const key of keys) {
    const v = obj[key];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
  }
  return null;
}

export function parseAntigravityPlan(root) {
  if (!root || typeof root !== 'object') return null;
  const u = root.userStatus && typeof root.userStatus === 'object' ? root.userStatus : root;
  const planName = u?.planStatus?.planInfo?.planName;
  if (typeof planName === 'string' && planName.trim()) return planName.trim();
  const tierName = u?.userTier?.name;
  if (typeof tierName === 'string' && tierName.trim()) return tierName.trim();
  return null;
}

/**
 * Parses both RetrieveUserQuotaSummary responses and `agy usage --json` envelopes.
 */
export function parseAntigravityLimits(root) {
  if (!root || typeof root !== 'object') return [];

  let resp = root.response && typeof root.response === 'object' ? root.response : root;
  if (root.command !== undefined) {
    if (root.status !== 'SUCCESS' || root.command?.name !== 'usage') return [];
    resp = root.command?.data;
  }

  const groups = resp?.groups;
  if (!Array.isArray(groups)) return [];

  const list = [];
  for (const g of groups) {
    if (!g || typeof g !== 'object') continue;
    const rawGroupName = (typeof g.displayName === 'string' && g.displayName)
      || (typeof g.name === 'string' && g.name)
      || '';
    const isGemini = /gemini/i.test(rawGroupName);
    const isClaudeOrGpt = /claude|gpt/i.test(rawGroupName);
    const groupPrefix = isGemini ? 'Gemini' : isClaudeOrGpt ? 'Claude/GPT' : rawGroupName.trim();

    if (!Array.isArray(g.buckets)) continue;
    for (const b of g.buckets) {
      if (!b || typeof b !== 'object') continue;
      // Paused bucket (e.g. 5h disabled when weekly limit reached, #1535)
      if (b.disabled === true) continue;

      const bucketId = String(b.bucketId ?? b.id ?? '');
      const win = String(b.window ?? '');
      const is5h = win === '5h' || /5h/i.test(bucketId);
      const isWeekly = win === 'weekly' || /weekly/i.test(bucketId);

      let label;
      let windowSec;
      let windowType;
      if (is5h) {
        label = groupPrefix ? `5-hour (${groupPrefix})` : '5-hour session';
        windowSec = 5 * 3600;
        windowType = '5h';
      } else if (isWeekly) {
        label = groupPrefix ? `Weekly (${groupPrefix})` : 'Weekly';
        windowSec = 7 * 86400;
        windowType = 'weekly';
      } else {
        label = String(b.displayName ?? b.name ?? bucketId ?? 'Quota').trim() || 'Quota';
        windowSec = null;
        windowType = 'other';
      }

      const rem = parseNumber(b.remaining, ['remainingFraction', 'remaining_fraction'])
        ?? parseNumber(b, ['remainingFraction', 'remaining_fraction']);
      if (rem === null || rem < 0 || rem > 1) continue;

      const remainingPct = Number((rem * 100).toFixed(1));
      const usedPct = Number(((1 - rem) * 100).toFixed(1));
      const { resetTime, resetAt } = parseIsoTimestamp(b.resetTime ?? b.reset_time);
      const severity = usedPct >= 95 ? 'critical' : usedPct >= 80 ? 'warning' : 'normal';

      list.push({
        id: bucketId || `${groupPrefix || 'antigravity'}-${windowType}`,
        group: groupPrefix || 'Antigravity',
        label,
        windowType,
        windowSec,
        remainingFraction: rem,
        remainingPct,
        usedPct,
        resetTime,
        resetAt,
        severity,
      });
    }
  }

  return list.sort((a, b) => {
    const aOrder = /claude|gpt/i.test(a.label) ? 1 : 0;
    const bOrder = /claude|gpt/i.test(b.label) ? 1 : 0;
    if (aOrder !== bOrder) return aOrder - bOrder;
    return (a.windowSec ?? Number.MAX_SAFE_INTEGER) - (b.windowSec ?? Number.MAX_SAFE_INTEGER);
  });
}

/**
 * Fallback parser for older GetUserStatus payloads (userStatus.cascadeModelConfigData.clientModelConfigs).
 */
export function parseAntigravityLegacyLimits(root) {
  const models = root?.userStatus?.cascadeModelConfigData?.clientModelConfigs;
  if (!Array.isArray(models)) return [];

  const list = [];
  for (const model of models) {
    if (!model || typeof model !== 'object') continue;
    const label = typeof model.label === 'string' ? model.label.trim() : '';
    const quota = model.quotaInfo;
    const rem = parseNumber(quota, ['remainingFraction', 'remaining_fraction']);
    if (!label || rem === null || rem < 0 || rem > 1) continue;

    const remainingPct = Number((rem * 100).toFixed(1));
    const usedPct = Number(((1 - rem) * 100).toFixed(1));
    const { resetTime, resetAt } = parseIsoTimestamp(quota?.resetTime ?? quota?.reset_time);
    const severity = usedPct >= 95 ? 'critical' : usedPct >= 80 ? 'warning' : 'normal';

    list.push({
      id: `legacy-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      group: /gemini/i.test(label) ? 'Gemini' : /claude|gpt/i.test(label) ? 'Claude/GPT' : 'Model',
      label,
      windowType: 'legacy',
      windowSec: null,
      remainingFraction: rem,
      remainingPct,
      usedPct,
      resetTime,
      resetAt,
      severity,
    });
  }
  return list;
}

export function parseAntigravityCliLimits(output) {
  if (!output || typeof output !== 'string' || output.length > MAX_CLI_OUTPUT_CHARS) return null;
  if (!output.trimStart().startsWith('{')) return null;
  try {
    const doc = JSON.parse(output);
    if (doc?.status !== 'SUCCESS' || doc?.command?.name !== 'usage') return null;
    const limits = parseAntigravityLimits(doc);
    return limits.length > 0 ? limits : null;
  } catch {
    return null;
  }
}

export function postLocalConnectRpc(endpoint, method, timeoutMs = PER_ENDPOINT_TIMEOUT_MS) {
  return new Promise((resolve) => {
    if (!endpoint || (endpoint.scheme !== 'http' && endpoint.scheme !== 'https')) {
      resolve(null);
      return;
    }
    if (!isLoopbackHost(endpoint.host)) {
      resolve(null);
      return;
    }

    const transport = endpoint.scheme === 'https' ? https : http;
    const body = '{}';
    const options = {
      hostname: endpoint.host.replace(/^\[|\]$/g, ''),
      port: endpoint.port,
      path: `/exa.language_server_pb.LanguageServerService/${method}`,
      method: 'POST',
      timeout: timeoutMs,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
        'Connect-Protocol-Version': '1',
        'X-Codeium-Csrf-Token': endpoint.csrfToken,
      },
    };
    if (endpoint.scheme === 'https') {
      options.rejectUnauthorized = false;
    }

    let settled = false;
    let deadlineTimer = null;
    const finish = (value) => {
      if (!settled) {
        settled = true;
        if (deadlineTimer) clearTimeout(deadlineTimer);
        resolve(value);
      }
    };

    const req = transport.request(options, (res) => {
      if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
        res.resume();
        finish(null);
        return;
      }
      const chunks = [];
      let total = 0;
      res.on('data', (chunk) => {
        total += chunk.length;
        if (total <= MAX_CLI_OUTPUT_CHARS) chunks.push(chunk);
      });
      res.on('end', () => {
        if (total > MAX_CLI_OUTPUT_CHARS) {
          finish(null);
          return;
        }
        try {
          finish(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        } catch {
          finish(null);
        }
      });
      res.on('error', () => finish(null));
    });

    deadlineTimer = setTimeout(() => {
      req.destroy();
      finish(null);
    }, timeoutMs);
    deadlineTimer.unref?.();

    req.on('timeout', () => {
      req.destroy();
      finish(null);
    });
    req.on('error', () => finish(null));
    req.write(body);
    req.end();
  });
}

export async function readAntigravityEndpoints(endpoints, {
  postRpc = postLocalConnectRpc,
  perEndpointMs = PER_ENDPOINT_TIMEOUT_MS,
  totalBudgetMs = TOTAL_RPC_BUDGET_MS,
  clock = () => Date.now(),
} = {}) {
  const startMs = clock();
  const seen = new Set();
  const respondedTokens = new Set();

  for (const ep of endpoints) {
    if (seen.size >= MAX_ENDPOINTS) break;
    const key = `${ep.scheme}://${ep.host}:${ep.port}:${ep.csrfToken}`;
    if (seen.has(key)) continue;
    seen.add(key);

    // Do not fall back to plaintext HTTP (or another port) with the same live
    // csrfToken once an endpoint for that daemon already answered over HTTP 200.
    if (ep.csrfToken && respondedTokens.has(ep.csrfToken)) continue;

    const remainingBudget = totalBudgetMs - (clock() - startMs);
    if (remainingBudget <= 0) break;

    const each = Math.min(perEndpointMs, remainingBudget);
    const summary = await postRpc(ep, 'RetrieveUserQuotaSummary', each);
    let limits = summary ? parseAntigravityLimits(summary) : [];

    const budgetAfterSummary = totalBudgetMs - (clock() - startMs);
    const status = budgetAfterSummary > 0
      ? await postRpc(ep, 'GetUserStatus', Math.min(perEndpointMs, budgetAfterSummary))
      : null;

    if (ep.csrfToken && (summary !== null || status !== null)) {
      respondedTokens.add(ep.csrfToken);
    }

    const planName = status ? parseAntigravityPlan(status) : null;
    if (status && limits.length === 0) {
      limits = parseAntigravityLegacyLimits(status);
    }

    if (limits.length > 0) {
      return {
        source: 'local-daemon',
        planName: planName || 'Antigravity',
        limits,
      };
    }
  }

  return null;
}

export function getAntigravityCliCandidates({
  platform = process.platform,
  home = os.homedir(),
  localAppData = process.env.LOCALAPPDATA || '',
  envPath = process.env.PATH || '',
} = {}) {
  const isWin = platform === 'win32';
  const binName = isWin ? 'agy.exe' : 'agy';
  const pathMod = isWin ? path.win32 : path.posix;
  const list = [];

  if (home) {
    list.push(pathMod.join(home, '.gemini', 'bin', binName));
  }
  if (isWin && localAppData) {
    list.push(pathMod.join(localAppData, 'agy', 'bin', 'agy.exe'));
  }
  for (const rawDir of envPath.split(isWin ? ';' : ':')) {
    const dir = rawDir.trim().replace(/^"+|"+$/g, '');
    if (!dir || !pathMod.isAbsolute(dir)) continue;
    list.push(pathMod.join(dir, binName));
  }
  return Array.from(new Set(list));
}

export function findAntigravityCli(opts = {}) {
  const exists = opts.fileExists || ((p) => {
    try {
      return fs.statSync(p).isFile();
    } catch {
      return false;
    }
  });
  return getAntigravityCliCandidates(opts).find((p) => exists(p)) || null;
}

export function isAntigravityInstalled({
  platform = process.platform,
  home = os.homedir(),
  localAppData = process.env.LOCALAPPDATA || '',
  dirExists = (p) => fs.existsSync(p),
  cliPath = null,
} = {}) {
  if (cliPath) return true;
  const pathMod = platform === 'win32' ? path.win32 : path.posix;
  if (home) {
    if (dirExists(pathMod.join(home, '.gemini', 'antigravity'))
      || dirExists(pathMod.join(home, '.gemini', 'antigravity-cli'))) {
      return true;
    }
    if (platform === 'darwin' && dirExists(pathMod.join(home, 'Applications', 'Antigravity.app'))) {
      return true;
    }
  }
  if (platform === 'darwin' && dirExists('/Applications/Antigravity.app')) return true;
  if (platform === 'win32' && localAppData) {
    if (dirExists(pathMod.join(localAppData, 'Programs', 'Antigravity'))
      || dirExists(pathMod.join(localAppData, 'Antigravity'))) {
      return true;
    }
  }
  return false;
}

function runCliProcess(cliPath, args, { env, timeoutMs, abortOnAuthPrompt = false }) {
  return new Promise((resolve) => {
    let settled = false;
    let authDetected = false;
    let stdoutIsJson = null;
    let stdout = '';
    let stderr = '';
    let stdoutTail = '';
    let stderrTail = '';

    let child;
    try {
      child = spawn(cliPath, args, {
        cwd: os.tmpdir(),
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });
    } catch (err) {
      resolve({ exitCode: -1, stdout: '', stderr: '', authRequired: false, timedOut: false, spawnError: err?.code || 'SPAWN_ERROR' });
      return;
    }

    const killChild = () => {
      try {
        if (!child.killed) child.kill('SIGKILL');
      } catch {
        // ignore
      }
    };

    const timer = setTimeout(() => {
      killChild();
      finish({ exitCode: -1, stdout, stderr, authRequired: authDetected, timedOut: true });
    }, timeoutMs);

    const finish = (result) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(result);
      }
    };

    child.stdout.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      if (stdout.length < MAX_CLI_OUTPUT_CHARS) {
        stdout += text.slice(0, MAX_CLI_OUTPUT_CHARS - stdout.length);
      }
      if (stdoutIsJson === null) {
        const trimmed = text.trimStart();
        if (trimmed.length > 0) stdoutIsJson = trimmed.startsWith('{');
      }
      if (abortOnAuthPrompt && !authDetected && stdoutIsJson !== true) {
        const windowText = stdoutTail + text;
        if (isAntigravityAuthPrompt(windowText, { allowJson: true })) {
          authDetected = true;
          killChild();
        }
        stdoutTail = windowText.slice(-128);
      }
    });

    child.stderr.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      if (stderr.length < MAX_CLI_ERROR_CHARS) {
        stderr += text.slice(0, MAX_CLI_ERROR_CHARS - stderr.length);
      }
      if (abortOnAuthPrompt && !authDetected && stdoutIsJson !== true) {
        const windowText = stderrTail + text;
        if (isAntigravityAuthPrompt(windowText, { allowJson: true })) {
          authDetected = true;
          killChild();
        }
        stderrTail = windowText.slice(-128);
      }
    });

    child.on('error', (err) => {
      finish({ exitCode: -1, stdout, stderr, authRequired: authDetected, timedOut: false, spawnError: err?.code || 'ERROR' });
    });

    child.on('close', (code) => {
      finish({
        exitCode: typeof code === 'number' ? code : -1,
        stdout,
        stderr,
        authRequired: authDetected,
        timedOut: false,
      });
    });
  });
}

export async function readAntigravityCli(cliPath, {
  runProcess = runCliProcess,
  baseEnv = process.env,
  cautiousAuthEnv = true,
} = {}) {
  const buildEnv = () => {
    const env = {
      ...baseEnv,
      AGY_CLI_DISABLE_AUTO_UPDATE: 'true',
      BROWSER: 'false',
    };
    if (cautiousAuthEnv) {
      env.SSH_CONNECTION = '127.0.0.1 1 127.0.0.1 22';
      env.SSH_CLIENT = '127.0.0.1 1 22';
    } else {
      delete env.SSH_CONNECTION;
      delete env.SSH_CLIENT;
      delete env.SSH_TTY;
    }
    return env;
  };

  const env = buildEnv();
  const verRes = await runProcess(cliPath, ['--version'], {
    env,
    timeoutMs: CLI_VERSION_TIMEOUT_MS,
    abortOnAuthPrompt: true,
  });

  if (verRes.authRequired || isAntigravityAuthPrompt(verRes.stdout) || isAntigravityAuthPrompt(verRes.stderr, { allowJson: true })) {
    return { outcome: 'auth_required', data: null, reason: 'auth prompt on --version' };
  }

  const parsedVer = parseSemver(verRes.stdout);
  if (verRes.exitCode !== 0 || !parsedVer || compareSemver(parsedVer, MIN_CLI_VERSION) < 0) {
    return {
      outcome: 'unavailable',
      data: null,
      reason: verRes.exitCode !== 0 ? `--version exited ${verRes.exitCode}` : 'unsupported agy version',
    };
  }

  const usageArgs = compareSemver(parsedVer, USAGE_SUBCOMMAND_VERSION) >= 0
    ? ['usage', '--json']
    : ['-p', '/usage', '--output-format', 'json', '--print-timeout', '15s'];

  const usageRes = await runProcess(cliPath, usageArgs, {
    env,
    timeoutMs: CLI_USAGE_TIMEOUT_MS,
    abortOnAuthPrompt: true,
  });

  // Valid structured usage JSON on stdout wins over sign-in wording on stderr (#1535)
  const limits = parseAntigravityCliLimits(usageRes.stdout);
  if (limits) {
    return {
      outcome: 'ok',
      data: {
        source: 'agy-cli',
        planName: 'Antigravity',
        limits,
      },
      reason: null,
    };
  }

  if (usageRes.authRequired
    || isAntigravityAuthPrompt(usageRes.stdout)
    || isAntigravityAuthPrompt(usageRes.stderr, { allowJson: true })) {
    return { outcome: 'auth_required', data: null, reason: 'Not signed in to Antigravity CLI' };
  }

  if (usageRes.timedOut) {
    return { outcome: 'unavailable', data: null, reason: 'agy usage timed out' };
  }

  if (usageRes.exitCode !== 0) {
    const authInJson = isAntigravityAuthPrompt(usageRes.stdout, { allowJson: true });
    return {
      outcome: authInJson ? 'auth_required' : 'unavailable',
      data: null,
      reason: authInJson ? 'Not signed in to Antigravity CLI' : `agy usage exited ${usageRes.exitCode}`,
    };
  }

  return { outcome: 'unavailable', data: null, reason: 'agy usage returned no measurable quota bucket' };
}

function sanitizeCachedLimits(limits) {
  if (!Array.isArray(limits)) return [];
  const out = [];
  for (const item of limits) {
    if (!item || typeof item !== 'object') continue;
    const remPct = Number(item.remainingPct);
    const usedPct = Number(item.usedPct);
    if (!Number.isFinite(remPct) || !Number.isFinite(usedPct)) continue;
    out.push({
      id: typeof item.id === 'string' ? item.id : 'quota',
      group: typeof item.group === 'string' ? item.group : 'Antigravity',
      label: typeof item.label === 'string' ? item.label : 'Quota',
      windowType: typeof item.windowType === 'string' ? item.windowType : 'other',
      windowSec: Number.isFinite(Number(item.windowSec)) ? Number(item.windowSec) : null,
      remainingFraction: Number.isFinite(Number(item.remainingFraction)) ? Number(item.remainingFraction) : remPct / 100,
      remainingPct: Math.max(0, Math.min(100, remPct)),
      usedPct: Math.max(0, Math.min(100, usedPct)),
      resetTime: typeof item.resetTime === 'string' ? item.resetTime : null,
      resetAt: Number.isFinite(Number(item.resetAt)) ? Number(item.resetAt) : null,
      severity: ['normal', 'warning', 'critical'].includes(item.severity) ? item.severity : 'normal',
    });
  }
  return out;
}

function loadState(dataDir) {
  if (!dataDir) return {};
  const statePath = path.join(dataDir, 'live-quota-state.json');
  try {
    if (fs.existsSync(statePath)) {
      const parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        if (parsed.lastGood && typeof parsed.lastGood === 'object') {
          parsed.lastGood = {
            ...parsed.lastGood,
            limits: sanitizeCachedLimits(parsed.lastGood.limits),
          };
        }
        return parsed;
      }
    }
  } catch {
    // ignore corrupt state
  }
  return {};
}

function saveState(dataDir, state) {
  if (!dataDir) return;
  const statePath = path.join(dataDir, 'live-quota-state.json');
  const tmpPath = path.join(dataDir, `live-quota-state.json.${process.pid}.${Date.now()}.${crypto.randomBytes(6).toString('hex')}.tmp`);
  try {
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
    fs.renameSync(tmpPath, statePath);
    try {
      fs.chmodSync(statePath, 0o600);
    } catch {
      // ignore on platforms without POSIX chmod
    }
  } catch {
    try {
      if (fs.existsSync(tmpPath)) fs.rmSync(tmpPath, { force: true });
    } catch {
      // ignore cleanup errors
    }
  }
}

function buildRetainedOrEmpty(state, { status, error, now, cliBackoffUntil }) {
  const cached = state.lastGood;
  if (cached && Array.isArray(cached.limits) && cached.limits.length > 0) {
    return {
      status: status === 'backoff' ? 'backoff' : 'stale',
      source: cached.source,
      planName: cached.planName || 'Antigravity',
      limits: cached.limits,
      fetchedAt: cached.fetchedAt,
      stale: true,
      cliBackoffUntil: cliBackoffUntil || null,
      error,
    };
  }
  return {
    status,
    source: 'none',
    planName: null,
    limits: [],
    fetchedAt: now,
    stale: false,
    cliBackoffUntil: cliBackoffUntil || null,
    error,
  };
}

const inFlightQuotaChecks = new Map();

/**
 * Orchestrates live Antigravity quota retrieval with PhoneBox-style discovery, caching, and backoff.
 */
export async function getLiveAntigravityQuota({
  dataDir,
  config = {},
  force = false,
  deps = {},
} = {}) {
  const now = (deps.clock || (() => Date.now()))();
  if (config.enableLiveQuota === false) {
    return {
      status: 'disabled',
      source: 'none',
      planName: null,
      limits: [],
      fetchedAt: now,
      stale: false,
      cliBackoffUntil: null,
      error: null,
    };
  }

  const strategy = ['daemon-first', 'cli-first', 'daemon-only', 'cli-only'].includes(config.liveQuotaStrategy)
    ? config.liveQuotaStrategy
    : 'daemon-first';
  const refreshMs = Math.max(15, Number(config.liveQuotaRefreshSec) || DEFAULT_REFRESH_SEC) * 1000;

  const resolvedDataDir = dataDir ? path.resolve(dataDir) : '__default__';
  const normDataDir = process.platform === 'win32' ? resolvedDataDir.toLowerCase() : resolvedDataDir;
  const dedupKey = `${normDataDir}:${strategy}:${refreshMs}:${force ? '1' : '0'}`;
  const existing = inFlightQuotaChecks.get(dedupKey);
  if (existing) {
    return existing;
  }

  const promise = (async () => {
  const state = deps.readState ? deps.readState() : loadState(dataDir);
  const persist = (next) => {
    if (deps.writeState) deps.writeState(next);
    else saveState(dataDir, next);
  };

  // Manual refresh clears 30-min CLI backoff only after 60s cooldown (#861)
  if (force) {
    state.nextAllowedAt = 0;
    state.absentMisses = 0;
    if (state.cliFailedAt > 0 && now - state.cliFailedAt >= CLI_MANUAL_COOLDOWN_MS) {
      state.cliFailedAt = 0;
      state.needsSignIn = false;
    }
  } else {
    if (
      state.lastGood &&
      state.lastGood.fetchedAt &&
      Array.isArray(state.lastGood.limits) &&
      state.lastGood.limits.length > 0 &&
      now - state.lastGood.fetchedAt < refreshMs
    ) {
      return {
        status: 'cached',
        source: state.lastGood.source,
        planName: state.lastGood.planName || 'Antigravity',
        limits: state.lastGood.limits,
        fetchedAt: state.lastGood.fetchedAt,
        stale: false,
        cliBackoffUntil: state.cliFailedAt > 0 ? state.cliFailedAt + CLI_RETRY_MS : null,
        error: null,
      };
    }
    if (state.nextAllowedAt && now < state.nextAllowedAt) {
      const cliBackoffUntil = state.cliFailedAt > 0 && !isAntigravityCliDue(state.cliFailedAt, now)
        ? state.cliFailedAt + CLI_RETRY_MS
        : null;
      return buildRetainedOrEmpty(state, {
        status: cliBackoffUntil ? 'backoff' : 'unavailable',
        error: state.lastError || 'Antigravity quota check cooling down',
        now,
        cliBackoffUntil,
      });
    }
  }

  const findEndpoints = deps.findEndpoints || (() => readAntigravityDaemonFiles());
  const readEndpoints = deps.readEndpoints || ((eps) => readAntigravityEndpoints(eps));
  const findCli = deps.findCli || (() => findAntigravityCli());
  const readCli = deps.readCli || ((cli) => readAntigravityCli(cli));
  const checkInstalled = deps.isInstalled || ((cliPath) => isAntigravityInstalled({ cliPath }));

  const tryDaemon = async () => {
    const endpoints = findEndpoints();
    if (!endpoints || endpoints.length === 0) return { present: false, data: null };
    const data = await readEndpoints(endpoints);
    return { present: true, data };
  };

  const tryCli = async () => {
    const cliPath = findCli();
    if (!cliPath) {
      state.cliFailedAt = 0;
      state.needsSignIn = false;
      return { cliPath: null, data: null, outcome: 'missing', reason: null };
    }
    if (!isAntigravityCliDue(state.cliFailedAt, now)) {
      return {
        cliPath,
        data: null,
        outcome: 'backoff',
        reason: state.needsSignIn ? 'Not signed in to Antigravity CLI' : 'Antigravity CLI cooling down',
      };
    }
    const res = await readCli(cliPath);
    if (res.outcome === 'ok' && res.data) {
      state.cliFailedAt = 0;
      state.needsSignIn = false;
      return { cliPath, data: res.data, outcome: 'ok', reason: null };
    }
    state.cliFailedAt = now;
    state.needsSignIn = res.outcome === 'auth_required';
    return {
      cliPath,
      data: null,
      outcome: res.outcome,
      reason: res.outcome === 'auth_required'
        ? 'Not signed in to Antigravity CLI'
        : (res.reason || 'Could not read local Antigravity quotas'),
    };
  };

  let result = null;
  let daemonPresent = false;
  let cliPathFound = null;
  let cliOutcome = null;
  let lastReason = null;

  const order = strategy === 'cli-first'
    ? ['cli', 'daemon']
    : strategy === 'daemon-only'
      ? ['daemon']
      : strategy === 'cli-only'
        ? ['cli']
        : ['daemon', 'cli'];

  for (const step of order) {
    if (step === 'daemon') {
      const d = await tryDaemon();
      daemonPresent = d.present;
      if (d.data) {
        result = d.data;
        break;
      }
    } else if (step === 'cli') {
      const c = await tryCli();
      cliPathFound = c.cliPath;
      cliOutcome = c.outcome;
      if (c.reason) lastReason = c.reason;
      if (c.data) {
        result = c.data;
        break;
      }
    }
  }

  if (result) {
    const nextDelay = nextAntigravityDelayMs(true, true, state.absentMisses);
    state.absentMisses = nextDelay.absentMisses;
    state.nextAllowedAt = now + refreshMs;
    state.lastError = null;
    state.lastGood = {
      source: result.source,
      planName: result.planName || 'Antigravity',
      limits: result.limits,
      fetchedAt: now,
    };
    persist(state);
    return {
      status: 'ok',
      source: result.source,
      planName: result.planName || 'Antigravity',
      limits: result.limits,
      fetchedAt: now,
      stale: false,
      cliBackoffUntil: null,
      error: null,
    };
  }

  const installed = daemonPresent || Boolean(cliPathFound) || checkInstalled(cliPathFound);
  const nextDelay = nextAntigravityDelayMs(false, installed, state.absentMisses);
  state.absentMisses = nextDelay.absentMisses;
  state.nextAllowedAt = now + nextDelay.delayMs;

  const cliBackoffUntil = state.cliFailedAt > 0 && !isAntigravityCliDue(state.cliFailedAt, now)
    ? state.cliFailedAt + CLI_RETRY_MS
    : null;

  let error;
  if (!daemonPresent && !cliPathFound) {
    error = 'Antigravity daemon or CLI not detected';
  } else if (state.needsSignIn || cliOutcome === 'auth_required') {
    error = 'Not signed in to Antigravity CLI';
  } else {
    error = lastReason || 'Could not read local Antigravity quotas';
  }

  state.lastError = error;
  persist(state);

  return buildRetainedOrEmpty(state, {
    status: cliBackoffUntil ? 'backoff' : 'unavailable',
    error,
    now,
    cliBackoffUntil,
  });
  })();

  inFlightQuotaChecks.set(dedupKey, promise);
  try {
    return await promise;
  } finally {
    if (inFlightQuotaChecks.get(dedupKey) === promise) {
      inFlightQuotaChecks.delete(dedupKey);
    }
  }
}
