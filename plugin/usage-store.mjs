import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import { getLiveAntigravityQuota, DEFAULT_REFRESH_SEC } from './antigravity-quota.mjs';

const DEFAULT_CONFIG = {
  rolling5hLimit: 20_000_000,
  rolling7dLimit: 100_000_000,
  includeCacheInQuota: true,
  warningThreshold: 35,
  dangerThreshold: 15,
  viewMode: 'card',
  privacyMode: false,
  language: 'en',
  enableLiveQuota: true,
  liveQuotaStrategy: 'daemon-first',
  liveQuotaRefreshSec: DEFAULT_REFRESH_SEC,
};

const RANGE_MS = {
  '5h': 5 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
  'all': Infinity,
};

const MODEL_COLORS = [
  '#3b82f6', // blue
  '#8b5cf6', // purple
  '#10b981', // emerald
  '#f59e0b', // amber
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#f97316', // orange
  '#6366f1', // indigo
];

export function formatModelName(raw) {
  if (!raw || typeof raw !== 'string') return 'Unknown Model';
  return raw
    .split('-')
    .map((part) => {
      if (/^\d+$/.test(part)) return part;
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(' ');
}

function extractTitle(content) {
  if (!content || typeof content !== 'string') return '';
  const reqMatch = content.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/i);
  const raw = reqMatch ? reqMatch[1] : content;
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  return cleaned.length > 72 ? `${cleaned.slice(0, 72)}...` : cleaned;
}

function getBrainRoots() {
  const home = os.homedir();
  const candidates = [
    { source: 'app', dir: path.join(home, '.gemini', 'antigravity', 'brain') },
    { source: 'cli', dir: path.join(home, '.gemini', 'antigravity-cli', 'brain') },
  ];
  return candidates.filter((c) => fs.existsSync(c.dir));
}

function parseNumericInput(val) {
  if (val === '' || val === null || val === undefined || typeof val === 'boolean') {
    return NaN;
  }
  return Number(val);
}

export function normalizeConfig(raw = {}) {
  const rolling5h = parseNumericInput(raw.rolling5hLimit);
  const rolling7d = parseNumericInput(raw.rolling7dLimit);
  const warningThreshold = parseNumericInput(raw.warningThreshold);
  const dangerThreshold = parseNumericInput(raw.dangerThreshold);
  const refreshSec = parseNumericInput(raw.liveQuotaRefreshSec);

  const safeWarning = Number.isFinite(warningThreshold) && warningThreshold >= 1 && warningThreshold <= 99
    ? Math.round(warningThreshold)
    : DEFAULT_CONFIG.warningThreshold;
  let safeDanger = Number.isFinite(dangerThreshold) && dangerThreshold >= 0 && dangerThreshold <= 98
    ? Math.round(dangerThreshold)
    : DEFAULT_CONFIG.dangerThreshold;
  if (safeDanger >= safeWarning) {
    safeDanger = Math.max(0, safeWarning - 1);
  }

  return {
    rolling5hLimit: Number.isFinite(rolling5h) && rolling5h > 0 ? rolling5h : DEFAULT_CONFIG.rolling5hLimit,
    rolling7dLimit: Number.isFinite(rolling7d) && rolling7d > 0 ? rolling7d : DEFAULT_CONFIG.rolling7dLimit,
    includeCacheInQuota: typeof raw.includeCacheInQuota === 'boolean' ? raw.includeCacheInQuota : DEFAULT_CONFIG.includeCacheInQuota,
    warningThreshold: safeWarning,
    dangerThreshold: safeDanger,
    viewMode: raw.viewMode === 'list' || raw.viewMode === 'card' ? raw.viewMode : DEFAULT_CONFIG.viewMode,
    privacyMode: typeof raw.privacyMode === 'boolean' ? raw.privacyMode : DEFAULT_CONFIG.privacyMode,
    language: ['zh-TW', 'en', 'zh-CN'].includes(raw.language) ? raw.language : DEFAULT_CONFIG.language,
    enableLiveQuota: typeof raw.enableLiveQuota === 'boolean' ? raw.enableLiveQuota : DEFAULT_CONFIG.enableLiveQuota,
    liveQuotaStrategy: ['daemon-first', 'cli-first', 'daemon-only', 'cli-only'].includes(raw.liveQuotaStrategy)
      ? raw.liveQuotaStrategy
      : DEFAULT_CONFIG.liveQuotaStrategy,
    liveQuotaRefreshSec: Number.isFinite(refreshSec) && refreshSec >= 15 && refreshSec <= 3600
      ? Math.round(refreshSec)
      : DEFAULT_CONFIG.liveQuotaRefreshSec,
  };
}

export function loadConfig(dataDir) {
  if (!dataDir) return { ...DEFAULT_CONFIG };
  const cfgPath = path.join(dataDir, 'config.json');
  try {
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      return normalizeConfig(parsed);
    }
  } catch {
    // fallback to defaults
  }
  return { ...DEFAULT_CONFIG };
}

export function saveConfig(dataDir, updates = {}) {
  const current = loadConfig(dataDir);
  const defined = Object.fromEntries(
    Object.entries(updates || {}).filter(([, v]) => v !== undefined)
  );
  const next = normalizeConfig({ ...current, ...defined });
  if (dataDir) {
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const cfgPath = path.join(dataDir, 'config.json');
    const tmpPath = path.join(dataDir, `config.json.${process.pid}.${Date.now()}.${crypto.randomBytes(6).toString('hex')}.tmp`);
    try {
      fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), {
        encoding: 'utf8',
        mode: 0o600,
      });
      fs.renameSync(tmpPath, cfgPath);
      try {
        fs.chmodSync(cfgPath, 0o600);
      } catch {
        // ignore on platforms without POSIX chmod
      }
    } catch (err) {
      try {
        if (fs.existsSync(tmpPath)) fs.rmSync(tmpPath, { force: true });
      } catch {
        // ignore cleanup errors
      }
      throw err;
    }
  }
  return next;
}

const MAX_TRANSCRIPT_BYTES = 50 * 1024 * 1024;
const MAX_TRANSCRIPT_CACHE_ENTRIES = 500;
const transcriptCache = new Map();

export function clearTranscriptCache() {
  transcriptCache.clear();
}

function hasNumericTokenField(val) {
  if (typeof val === 'number') return Number.isFinite(val) && val >= 0;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    return Number.isFinite(n) && n >= 0;
  }
  return false;
}

function sanitizeTokenCount(val) {
  if (val === null || val === undefined || typeof val === 'boolean' || val === '') return 0;
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function parseTranscriptFile(logPath, source, convId) {
  const raw = fs.readFileSync(logPath, 'utf8');
  const convKey = `${source}:${convId}`;
  let convTitle = '';
  let convFirstTs = Infinity;
  let convLastTs = 0;
  const events = [];
  let validLines = 0;
  let malformedLines = 0;
  let userInputs = 0;
  let plannerSteps = 0;
  let plannerStepsMissingTokens = 0;

  const lines = raw.split('\n');
  for (const line of lines) {
    if (!line.trim()) continue;
    let step;
    try {
      step = JSON.parse(line);
      validLines += 1;
    } catch {
      malformedLines += 1;
      continue;
    }

    if (!step || typeof step !== 'object') {
      malformedLines += 1;
      continue;
    }

    const ts = step.created_at ? Date.parse(step.created_at) : NaN;
    if (Number.isFinite(ts)) {
      if (ts < convFirstTs) convFirstTs = ts;
      if (ts > convLastTs) convLastTs = ts;
    }

    if (step.type === 'USER_INPUT') {
      userInputs += 1;
      if (!convTitle && step.content) {
        convTitle = extractTitle(step.content);
      }
    }

    if (step.type === 'PLANNER_RESPONSE') {
      plannerSteps += 1;
      const hasInput = hasNumericTokenField(step.input_tokens);
      const hasCache = hasNumericTokenField(step.cache_read_tokens);
      const hasOutput = hasNumericTokenField(step.output_tokens);
      if (!hasInput && !hasCache && !hasOutput) {
        plannerStepsMissingTokens += 1;
      }

      const inputTokens = sanitizeTokenCount(step.input_tokens);
      const cacheReadTokens = sanitizeTokenCount(step.cache_read_tokens);
      const outputTokens = sanitizeTokenCount(step.output_tokens);
      const modelRaw = step.model || 'unknown';
      const toolNames = Array.isArray(step.tool_calls)
        ? step.tool_calls.map((t) => t?.name).filter(Boolean)
        : [];

      events.push({
        convKey,
        convId,
        source,
        stepIndex: Number(step.step_index) || 0,
        ts: Number.isFinite(ts) ? ts : 0,
        createdAt: step.created_at || null,
        modelRaw,
        modelName: formatModelName(modelRaw),
        inputTokens,
        cacheReadTokens,
        outputTokens,
        totalTokens: inputTokens + cacheReadTokens + outputTokens,
        toolNames,
      });
    }
  }

  const unrecognized = validLines > 0 && plannerSteps === 0 && userInputs === 0;
  return {
    events,
    convMeta: {
      convKey,
      convId,
      source,
      title: convTitle || convId.slice(0, 8),
      firstTs: Number.isFinite(convFirstTs) ? convFirstTs : 0,
      lastTs: convLastTs,
      logPath,
    },
    stats: {
      source,
      validLines,
      malformedLines,
      plannerSteps,
      plannerStepsMissingTokens,
      unrecognized,
    },
  };
}

function scanTranscripts(sourceFilter = 'all', brainRoots = null, maxTranscriptBytes = MAX_TRANSCRIPT_BYTES) {
  const baseRoots = Array.isArray(brainRoots) ? brainRoots : getBrainRoots();
  const roots = baseRoots.filter((r) => sourceFilter === 'all' || r.source === sourceFilter);
  const events = [];
  const conversations = new Map();
  const fileStats = [];
  const oversizedBySource = new Map();
  const seenPaths = new Set();
  const scannedRootPrefixes = [];

  for (const root of roots) {
    let rootReal;
    let entries;
    try {
      rootReal = fs.realpathSync(path.resolve(root.dir));
      entries = fs.readdirSync(rootReal, { withFileTypes: true });
    } catch {
      continue;
    }
    scannedRootPrefixes.push(`${rootReal}${path.sep}`);

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const convId = entry.name;
      const logPath = path.resolve(rootReal, convId, '.system_generated', 'logs', 'transcript.jsonl');
      if (!logPath.startsWith(`${rootReal}${path.sep}`)) continue;
      let realLogPath;
      let st;
      try {
        realLogPath = fs.realpathSync(logPath);
        if (!realLogPath.startsWith(`${rootReal}${path.sep}`)) continue;
        st = fs.statSync(realLogPath);
        if (!st.isFile()) continue;
        if (st.size > maxTranscriptBytes) {
          oversizedBySource.set(root.source, (oversizedBySource.get(root.source) || 0) + 1);
          continue;
        }
      } catch {
        continue;
      }

      seenPaths.add(realLogPath);
      const cached = transcriptCache.get(realLogPath);
      let parsed;
      if (cached && cached.mtimeMs === st.mtimeMs && cached.size === st.size && cached.source === root.source) {
        parsed = cached;
        transcriptCache.delete(realLogPath);
        transcriptCache.set(realLogPath, parsed);
      } else {
        try {
          const fresh = parseTranscriptFile(realLogPath, root.source, convId);
          parsed = {
            ...fresh,
            mtimeMs: st.mtimeMs,
            size: st.size,
            source: root.source,
          };
          transcriptCache.delete(realLogPath);
          transcriptCache.set(realLogPath, parsed);
          while (transcriptCache.size > MAX_TRANSCRIPT_CACHE_ENTRIES) {
            const oldestKey = transcriptCache.keys().next().value;
            transcriptCache.delete(oldestKey);
          }
        } catch {
          continue;
        }
      }

      for (const ev of parsed.events) {
        events.push(ev);
      }
      if (!conversations.has(parsed.convMeta.convKey)) {
        conversations.set(parsed.convMeta.convKey, parsed.convMeta);
      }
      fileStats.push(parsed.stats);
    }
  }

  // Prune deleted files under the scanned roots so cache stays bounded
  for (const cachedPath of transcriptCache.keys()) {
    if (!seenPaths.has(cachedPath) && scannedRootPrefixes.some((p) => cachedPath.startsWith(p))) {
      transcriptCache.delete(cachedPath);
    }
  }

  return { events, conversations, fileStats, oversizedBySource };
}

function computeQuotaWindow(events, now, windowMs, limit, includeCache) {
  const cutoff = now - windowMs;
  const inWindow = events.filter((e) => e.ts >= cutoff && e.ts <= now);
  let used = 0;
  let input = 0;
  let cacheRead = 0;
  let output = 0;
  let earliestTs = Infinity;

  for (const e of inWindow) {
    input += e.inputTokens;
    cacheRead += e.cacheReadTokens;
    output += e.outputTokens;
    used += includeCache ? e.totalTokens : (e.inputTokens + e.outputTokens);
    if (e.ts > 0 && e.ts < earliestTs) {
      earliestTs = e.ts;
    }
  }

  const remaining = Math.max(0, limit - used);
  const remainingPct = limit > 0 ? Math.max(0, Math.min(100, (remaining / limit) * 100)) : 0;
  const releaseAt = Number.isFinite(earliestTs) ? earliestTs + windowMs : null;

  return {
    limit,
    used,
    remaining,
    remainingPct: Number(remainingPct.toFixed(1)),
    calls: inWindow.length,
    inputTokens: input,
    cacheReadTokens: cacheRead,
    outputTokens: output,
    releaseAt,
  };
}

function parseIsoDateLocal(dateStr, isEnd = false) {
  if (typeof dateStr !== 'string') return null;
  const m = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = isEnd
    ? new Date(y, mo - 1, d, 23, 59, 59, 999)
    : new Date(y, mo - 1, d, 0, 0, 0, 0);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) {
    return null;
  }
  return dt.getTime();
}

function buildDiagnostics(fileStats, source, oversizedBySource = new Map()) {
  const scoped = source === 'all' ? fileStats : fileStats.filter((s) => s.source === source);
  let transcriptFiles = scoped.length;
  let plannerSteps = 0;
  let plannerStepsMissingTokens = 0;
  let unrecognizedFiles = 0;
  let malformedLines = 0;
  let oversizedFiles = 0;
  if (source === 'all') {
    for (const c of oversizedBySource.values()) oversizedFiles += c;
  } else {
    oversizedFiles = oversizedBySource.get(source) || 0;
  }

  for (const s of scoped) {
    plannerSteps += s.plannerSteps;
    plannerStepsMissingTokens += s.plannerStepsMissingTokens;
    malformedLines += s.malformedLines;
    if (s.unrecognized) unrecognizedFiles += 1;
  }

  let formatWarningCode = null;
  if (plannerStepsMissingTokens > 0) {
    formatWarningCode = 'missing_token_fields';
  } else if (transcriptFiles > 0 && plannerSteps === 0 && unrecognizedFiles > 0) {
    formatWarningCode = 'unrecognized_transcript_format';
  }

  return {
    transcriptFiles,
    plannerSteps,
    plannerStepsMissingTokens,
    unrecognizedFiles,
    malformedLines,
    oversizedFiles,
    formatWarningCode,
  };
}

export function getUsageSummary({
  dataDir,
  range = '24h',
  source = 'all',
  startDate = null,
  endDate = null,
  brainRoots = null,
  maxTranscriptBytes = MAX_TRANSCRIPT_BYTES,
} = {}) {
  const now = Date.now();
  const config = loadConfig(dataDir);
  // Always scan all local sources so Rolling 5h/7d account quota estimation reflects total account usage
  const { events: allEvents, conversations, fileStats, oversizedBySource } = scanTranscripts('all', brainRoots, maxTranscriptBytes);

  const window5h = computeQuotaWindow(allEvents, now, RANGE_MS['5h'], config.rolling5hLimit, config.includeCacheInQuota);
  const window7d = computeQuotaWindow(allEvents, now, RANGE_MS['7d'], config.rolling7dLimit, config.includeCacheInQuota);

  const sourceEvents = source === 'all' ? allEvents : allEvents.filter((e) => e.source === source);

  let normalizedStartDate = null;
  let normalizedEndDate = null;
  let filtered;

  if (range === 'custom') {
    let startMs = parseIsoDateLocal(startDate, false);
    let endMs = parseIsoDateLocal(endDate, true);
    normalizedStartDate = startMs !== null ? startDate.trim() : null;
    normalizedEndDate = endMs !== null ? endDate.trim() : null;
    if (startMs !== null && endMs !== null && startMs > endMs) {
      const tmpDate = normalizedStartDate;
      normalizedStartDate = normalizedEndDate;
      normalizedEndDate = tmpDate;
      startMs = parseIsoDateLocal(normalizedStartDate, false);
      endMs = parseIsoDateLocal(normalizedEndDate, true);
    }
    filtered = sourceEvents.filter((e) => {
      if ((startMs !== null || endMs !== null) && e.ts <= 0) return false;
      if (startMs !== null && e.ts < startMs) return false;
      if (endMs !== null && e.ts > endMs) return false;
      return true;
    });
  } else {
    const rangeMs = RANGE_MS[range] ?? RANGE_MS['24h'];
    const cutoff = rangeMs === Infinity ? -Infinity : now - rangeMs;
    filtered = sourceEvents.filter((e) => e.ts >= cutoff);
  }

  const diagnostics = buildDiagnostics(fileStats, source, oversizedBySource);

  let totalInput = 0;
  let totalCacheRead = 0;
  let totalOutput = 0;
  const activeConvs = new Set();
  const activeDays = new Set();
  const modelMap = new Map();
  const toolMap = new Map();
  const dailyMap = new Map();
  const convAgg = new Map();

  for (const e of filtered) {
    totalInput += e.inputTokens;
    totalCacheRead += e.cacheReadTokens;
    totalOutput += e.outputTokens;
    activeConvs.add(e.convKey);

    if (e.ts > 0) {
      const d = new Date(e.ts);
      const dayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      activeDays.add(dayKey);

      if (!dailyMap.has(dayKey)) {
        dailyMap.set(dayKey, { date: dayKey, input: 0, cacheRead: 0, output: 0, total: 0, calls: 0 });
      }
      const dayEntry = dailyMap.get(dayKey);
      dayEntry.input += e.inputTokens;
      dayEntry.cacheRead += e.cacheReadTokens;
      dayEntry.output += e.outputTokens;
      dayEntry.total += e.totalTokens;
      dayEntry.calls += 1;
    }

    // Model aggregation
    if (!modelMap.has(e.modelRaw)) {
      modelMap.set(e.modelRaw, {
        modelRaw: e.modelRaw,
        modelName: e.modelName,
        calls: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
      });
    }
    const m = modelMap.get(e.modelRaw);
    m.calls += 1;
    m.inputTokens += e.inputTokens;
    m.cacheReadTokens += e.cacheReadTokens;
    m.outputTokens += e.outputTokens;
    m.totalTokens += e.totalTokens;

    // Tool aggregation
    for (const toolName of e.toolNames) {
      toolMap.set(toolName, (toolMap.get(toolName) || 0) + 1);
    }

    // Conversation aggregation
    if (!convAgg.has(e.convKey)) {
      const meta = conversations.get(e.convKey);
      convAgg.set(e.convKey, {
        convKey: e.convKey,
        convId: e.convId,
        source: e.source,
        title: meta?.title || e.convId.slice(0, 8),
        lastTs: e.ts,
        calls: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        models: new Set(),
      });
    }
    const c = convAgg.get(e.convKey);
    c.calls += 1;
    c.inputTokens += e.inputTokens;
    c.cacheReadTokens += e.cacheReadTokens;
    c.outputTokens += e.outputTokens;
    c.totalTokens += e.totalTokens;
    if (e.ts > c.lastTs) c.lastTs = e.ts;
    c.models.add(e.modelName);
  }

  const totalTokens = totalInput + totalCacheRead + totalOutput;
  const promptTotal = totalInput + totalCacheRead;
  const cacheHitRate = promptTotal > 0 ? Number(((totalCacheRead / promptTotal) * 100).toFixed(1)) : 0;

  const models = Array.from(modelMap.values())
    .sort((a, b) => b.totalTokens - a.totalTokens)
    .map((m, idx) => ({
      ...m,
      pct: totalTokens > 0 ? Number(((m.totalTokens / totalTokens) * 100).toFixed(1)) : 0,
      color: MODEL_COLORS[idx % MODEL_COLORS.length],
    }));

  const groupMap = new Map();
  for (const m of models) {
    const rawLower = m.modelRaw.toLowerCase();
    const groupName = rawLower.includes('gemini')
      ? 'Gemini'
      : rawLower.includes('claude')
        ? 'Claude'
        : rawLower.includes('gpt') || rawLower.includes('o1') || rawLower.includes('o3')
          ? 'OpenAI'
          : 'Other';
    if (!groupMap.has(groupName)) {
      groupMap.set(groupName, {
        groupName,
        calls: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        models: [],
      });
    }
    const g = groupMap.get(groupName);
    g.calls += m.calls;
    g.inputTokens += m.inputTokens;
    g.cacheReadTokens += m.cacheReadTokens;
    g.outputTokens += m.outputTokens;
    g.totalTokens += m.totalTokens;
    g.models.push(m);
  }
  const modelGroups = Array.from(groupMap.values())
    .sort((a, b) => b.totalTokens - a.totalTokens)
    .map((g, idx) => ({
      ...g,
      pct: totalTokens > 0 ? Number(((g.totalTokens / totalTokens) * 100).toFixed(1)) : 0,
      color: MODEL_COLORS[idx % MODEL_COLORS.length],
    }));

  const tools = Array.from(toolMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([name, count]) => ({ name, count }));

  const daily = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));

  const conversationList = Array.from(convAgg.values())
    .map((c) => ({
      ...c,
      title: config.privacyMode ? '' : c.title,
      models: Array.from(c.models),
    }))
    .sort((a, b) => b.lastTs - a.lastTs);

  return {
    generatedAt: now,
    range,
    source,
    startDate: normalizedStartDate,
    endDate: normalizedEndDate,
    config,
    diagnostics,
    quota: {
      window5h,
      window7d,
    },
    summary: {
      totalTokens,
      inputTokens: totalInput,
      cacheReadTokens: totalCacheRead,
      outputTokens: totalOutput,
      cacheHitRate,
      calls: filtered.length,
      conversations: activeConvs.size,
      activeDays: activeDays.size,
      toolCalls: Array.from(toolMap.values()).reduce((a, b) => a + b, 0),
    },
    models,
    modelGroups,
    tools,
    daily,
    conversations: conversationList,
  };
}

export async function getLiveQuotaOnly({
  dataDir,
  config = null,
  forceLiveRefresh = false,
} = {}) {
  const effectiveConfig = config || loadConfig(dataDir);
  try {
    return await getLiveAntigravityQuota({
      dataDir,
      config: effectiveConfig,
      force: forceLiveRefresh,
    });
  } catch {
    return {
      status: 'unavailable',
      source: 'none',
      planName: null,
      limits: [],
      fetchedAt: Date.now(),
      stale: false,
      cliBackoffUntil: null,
      error: 'Live quota check failed unexpectedly',
    };
  }
}

export async function getUsageSummaryAsync({
  dataDir,
  range = '24h',
  source = 'all',
  startDate = null,
  endDate = null,
  forceLiveRefresh = false,
  includeLiveQuota = true,
  brainRoots = null,
  maxTranscriptBytes = MAX_TRANSCRIPT_BYTES,
} = {}) {
  const summary = getUsageSummary({ dataDir, range, source, startDate, endDate, brainRoots, maxTranscriptBytes });
  if (!includeLiveQuota) {
    return summary;
  }
  const liveQuota = await getLiveQuotaOnly({
    dataDir,
    config: summary.config,
    forceLiveRefresh,
  });
  return {
    ...summary,
    liveQuota,
  };
}

export function getConversationDetails(convKey, dataDir = null, { brainRoots = null, maxTranscriptBytes = MAX_TRANSCRIPT_BYTES } = {}) {
  const parts = String(convKey || '').split(':');
  if (parts.length !== 2) {
    return { error: 'Conversation not found', steps: [] };
  }
  const [source, convId] = parts;
  const roots = Array.isArray(brainRoots) ? brainRoots : getBrainRoots();
  const root = roots.find((r) => r.source === source);
  if (!root || !convId || convId === '.' || /[\\/]|\.\./.test(convId)) {
    return { error: 'Conversation not found', steps: [] };
  }

  let rootReal;
  try {
    rootReal = fs.realpathSync(path.resolve(root.dir));
  } catch {
    return { error: 'Conversation not found', steps: [] };
  }

  const logPath = path.resolve(rootReal, convId, '.system_generated', 'logs', 'transcript.jsonl');
  if (!logPath.startsWith(`${rootReal}${path.sep}`)) return { error: 'Conversation not found', steps: [] };
  if (!fs.existsSync(logPath)) return { error: 'Transcript not found', steps: [] };

  let realLogPath;
  let raw;
  try {
    realLogPath = fs.realpathSync(logPath);
    if (!realLogPath.startsWith(`${rootReal}${path.sep}`)) {
      return { error: 'Conversation not found', steps: [] };
    }
    const st = fs.statSync(realLogPath);
    if (!st.isFile()) {
      return { error: 'Transcript not found', steps: [] };
    }
    if (st.size > maxTranscriptBytes) {
      return { error: 'Transcript exceeds 50 MiB limit', steps: [] };
    }
    raw = fs.readFileSync(realLogPath, 'utf8');
  } catch {
    return { error: 'Transcript not found', steps: [] };
  }

  const config = loadConfig(dataDir);
  const lines = raw.split('\n');
  const steps = [];
  let title = '';

  for (const line of lines) {
    if (!line.trim()) continue;
    let step;
    try {
      step = JSON.parse(line);
    } catch {
      continue;
    }
    if (!step || typeof step !== 'object') {
      continue;
    }

    if (!title && !config.privacyMode && step.type === 'USER_INPUT' && step.content) {
      title = extractTitle(step.content);
    }

    if (step.type === 'PLANNER_RESPONSE') {
      const inputTokens = sanitizeTokenCount(step.input_tokens);
      const cacheReadTokens = sanitizeTokenCount(step.cache_read_tokens);
      const outputTokens = sanitizeTokenCount(step.output_tokens);
      steps.push({
        stepIndex: Number(step.step_index) || 0,
        createdAt: step.created_at || null,
        modelName: formatModelName(step.model),
        inputTokens,
        cacheReadTokens,
        outputTokens,
        totalTokens: inputTokens + cacheReadTokens + outputTokens,
        tools: Array.isArray(step.tool_calls) ? step.tool_calls.map((t) => t?.name).filter(Boolean) : [],
      });
    }
  }

  return {
    convKey,
    convId,
    source,
    title: config.privacyMode ? '' : (title || convId.slice(0, 8)),
    steps,
  };
}
