export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function fmtTokens(n) {
  const num = Number(n) || 0;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
}

export function filterAndSortConversations(list, { searchQuery = '', sortBy = 'lastTs', sortDir = 'desc' } = {}) {
  const sourceList = Array.isArray(list) ? list : [];
  const q = String(searchQuery || '').trim().toLowerCase();
  const filtered = q
    ? sourceList.filter(
        (c) =>
          String(c.title || '').toLowerCase().includes(q) ||
          String(c.convId || '').toLowerCase().includes(q) ||
          (Array.isArray(c.models) && c.models.some((m) => String(m || '').toLowerCase().includes(q)))
      )
    : [...sourceList];

  filtered.sort((a, b) => {
    const dir = sortDir === 'asc' ? 1 : -1;
    if (sortBy === 'title') {
      return String(a.title || '').localeCompare(String(b.title || '')) * dir;
    }
    return ((Number(a[sortBy]) || 0) - (Number(b[sortBy]) || 0)) * dir;
  });
  return filtered;
}

export function paginateItems(items, page = 1, pageSize = 25) {
  const list = Array.isArray(items) ? items : [];
  const safePageSize = Math.max(1, Number(pageSize) || 25);
  const totalItems = list.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const safePage = Math.max(1, Math.min(totalPages, Math.floor(Number(page) || 1)));
  const startIndex = totalItems === 0 ? 0 : (safePage - 1) * safePageSize;
  const endIndex = Math.min(totalItems, startIndex + safePageSize);
  return {
    items: list.slice(startIndex, endIndex),
    page: safePage,
    pageSize: safePageSize,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
  };
}

function parseOptionalNumber(raw, fallback) {
  if (raw === null || raw === undefined) return fallback;
  const trimmed = String(raw).trim();
  if (trimmed === '') return fallback;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : NaN;
}

export function formatLimitMillions(tokens, fallback = '20') {
  const n = Number(tokens);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  const raw = n / 1_000_000;
  const formatted = raw >= 0.01
    ? Number(raw.toFixed(2)).toString()
    : raw.toFixed(6).replace(/\.?0+$/, '');
  return formatted && Number(formatted) > 0 ? formatted : fallback;
}

export function extractToolResultPayload(res, fallbackMsg = 'Request failed') {
  if (res?.isError) {
    const msg = Array.isArray(res.content)
      ? res.content.find((c) => c?.type === 'text' && typeof c.text === 'string' && c.text.trim())?.text
      : null;
    return { ok: false, error: msg ? msg.trim() : fallbackMsg };
  }
  if (!res?.structuredContent) {
    return { ok: false, error: fallbackMsg };
  }
  return { ok: true, data: res.structuredContent };
}

export function parseSettingsFormValues(raw = {}, fallbackConfig = {}) {
  const fallback5hM = Number(formatLimitMillions(fallbackConfig.rolling5hLimit, '20'));
  const fallback7dM = Number(formatLimitMillions(fallbackConfig.rolling7dLimit, '100'));
  const fallbackWarn = Number.isFinite(Number(fallbackConfig.warningThreshold))
    ? Number(fallbackConfig.warningThreshold)
    : 35;
  const fallbackDanger = Number.isFinite(Number(fallbackConfig.dangerThreshold))
    ? Number(fallbackConfig.dangerThreshold)
    : 15;

  const h5 = parseOptionalNumber(raw.limit5h, fallback5hM);
  const d7 = parseOptionalNumber(raw.limit7d, fallback7dM);
  const warnRaw = parseOptionalNumber(raw.warningThreshold, fallbackWarn);
  const dangerRaw = parseOptionalNumber(raw.dangerThreshold, fallbackDanger);

  if (!Number.isFinite(h5) || h5 <= 0 || !Number.isFinite(d7) || d7 <= 0) {
    return { ok: false, errorCode: 'invalid_limits' };
  }
  if (!Number.isFinite(warnRaw) || !Number.isFinite(dangerRaw)) {
    return { ok: false, errorCode: 'invalid_thresholds' };
  }
  const warn = Math.round(warnRaw);
  const danger = Math.round(dangerRaw);
  if (warn < 1 || warn > 99 || danger < 0 || danger > 98) {
    return { ok: false, errorCode: 'invalid_thresholds' };
  }
  if (danger >= warn) {
    return { ok: false, errorCode: 'danger_gte_warning' };
  }

  return {
    ok: true,
    values: {
      rolling5hLimit: Math.round(h5 * 1_000_000),
      rolling7dLimit: Math.round(d7 * 1_000_000),
      warningThreshold: warn,
      dangerThreshold: danger,
      viewMode: raw.viewMode === 'list' ? 'list' : 'card',
      language: ['zh-TW', 'en', 'zh-CN'].includes(raw.language) ? raw.language : (fallbackConfig.language || 'en'),
      enableLiveQuota: raw.enableLiveQuota !== false && raw.enableLiveQuota !== 'false',
      liveQuotaStrategy: ['daemon-first', 'cli-first', 'daemon-only', 'cli-only'].includes(raw.liveQuotaStrategy)
        ? raw.liveQuotaStrategy
        : (fallbackConfig.liveQuotaStrategy || 'daemon-first'),
    },
  };
}

export function escapeCsvCell(val) {
  let str = String(val ?? '');
  // Neutralize spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeConversationsCsv(conversations, { privacyMode = false } = {}) {
  const header = [
    'convId',
    'source',
    'title',
    'models',
    'lastActive',
    'calls',
    'inputTokens',
    'cacheReadTokens',
    'outputTokens',
    'totalTokens',
  ];
  const rows = [header.join(',')];
  for (const c of Array.isArray(conversations) ? conversations : []) {
    const row = [
      c.convId || '',
      c.source || '',
      privacyMode ? '[REDACTED]' : (c.title || ''),
      Array.isArray(c.models) ? c.models.join('; ') : '',
      c.lastTs ? new Date(c.lastTs).toISOString() : '',
      Number(c.calls) || 0,
      Number(c.inputTokens) || 0,
      Number(c.cacheReadTokens) || 0,
      Number(c.outputTokens) || 0,
      Number(c.totalTokens) || 0,
    ];
    rows.push(row.map(escapeCsvCell).join(','));
  }
  return `${rows.join('\n')}\n`;
}

export function serializeUsageExportJson(data, filteredConversations) {
  const privacyMode = Boolean(data?.config?.privacyMode);
  const sanitizedConvs = (Array.isArray(filteredConversations) ? filteredConversations : []).map((c) => ({
    convId: c.convId,
    source: c.source,
    title: privacyMode ? '[REDACTED]' : c.title,
    models: c.models,
    lastTs: c.lastTs,
    lastActive: c.lastTs ? new Date(c.lastTs).toISOString() : null,
    calls: c.calls,
    inputTokens: c.inputTokens,
    cacheReadTokens: c.cacheReadTokens,
    outputTokens: c.outputTokens,
    totalTokens: c.totalTokens,
  }));

  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      range: data?.range || '24h',
      source: data?.source || 'all',
      startDate: data?.startDate || null,
      endDate: data?.endDate || null,
      summary: data?.summary || null,
      quota: data?.quota || null,
      models: data?.models || [],
      tools: data?.tools || [],
      daily: data?.daily || [],
      conversations: sanitizedConvs,
    },
    null,
    2
  );
}

export function formatIsoDateLocal(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getDefaultCustomDateRange(now = new Date()) {
  const end = now instanceof Date ? new Date(now.getTime()) : new Date(now);
  const start = new Date(end.getTime() - 6 * 24 * 60 * 60 * 1000);
  return {
    startDate: formatIsoDateLocal(start),
    endDate: formatIsoDateLocal(end),
  };
}
