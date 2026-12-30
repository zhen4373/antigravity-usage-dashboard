import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import {
  getUsageSummary,
  getUsageSummaryAsync,
  getLiveQuotaOnly,
  saveConfig,
  getConversationDetails,
} from './usage-store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const APP_URI = 'ui://usage-dashboard/app.html';
export const SERVER_VERSION = '1.2.0';

const RANGE_ENUM = z.enum(['5h', '24h', '7d', '30d', 'all', 'custom']);
const SOURCE_ENUM = z.enum(['all', 'app', 'cli']);
const DATE_STR = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

function parseDataDir() {
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith('--data_dir=')) {
      return arg.slice('--data_dir='.length);
    }
  }
  return process.env.PLUGIN_DATA || path.join(__dirname, '.data');
}

function loadAppHtml() {
  const htmlPath = process.env.USAGE_APP_HTML || path.join(__dirname, 'app.html');
  return fs.readFileSync(htmlPath, 'utf8');
}

function formatNumber(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

const CONFIG_KEYS = [
  'rolling5hLimit',
  'rolling7dLimit',
  'includeCacheInQuota',
  'warningThreshold',
  'dangerThreshold',
  'viewMode',
  'privacyMode',
  'language',
  'enableLiveQuota',
  'liveQuotaStrategy',
  'liveQuotaRefreshSec',
];

function pickDefinedConfigUpdates(args = {}) {
  const updates = {};
  for (const key of CONFIG_KEYS) {
    if (args[key] !== undefined) {
      updates[key] = args[key];
    }
  }
  return updates;
}

export function createUsageDashboardServer({
  dataDir = parseDataDir(),
  brainRoots = null,
  liveQuotaLoader = null,
  openLiveQuotaTimeoutMs = 1500,
} = {}) {
  const server = new McpServer(
    {
      name: 'usage-dashboard',
      version: SERVER_VERSION,
    },
    {
      capabilities: {
        resources: {},
        tools: {},
      },
    }
  );

  async function resolveLiveQuota(config, forceLiveRefresh) {
    if (typeof liveQuotaLoader === 'function') {
      return liveQuotaLoader({ dataDir, config, forceLiveRefresh });
    }
    return getLiveQuotaOnly({ dataDir, config, forceLiveRefresh });
  }

  async function resolveLiveQuotaWithTimeout(config, forceLiveRefresh, timeoutMs) {
    const quotaPromise = Promise.resolve()
      .then(() => resolveLiveQuota(config, forceLiveRefresh))
      .catch(() => null);
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      return null;
    }
    let timer = null;
    const timeoutPromise = new Promise((resolve) => {
      timer = setTimeout(() => resolve(null), timeoutMs);
      timer.unref?.();
    });
    try {
      return await Promise.race([quotaPromise, timeoutPromise]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function buildUsagePayload({
    range = '24h',
    source = 'all',
    startDate = null,
    endDate = null,
    forceLiveRefresh = false,
    includeLiveQuota = true,
  } = {}) {
    if (typeof liveQuotaLoader === 'function') {
      const summary = getUsageSummary({
        dataDir,
        range,
        source,
        startDate,
        endDate,
        brainRoots,
      });
      if (!includeLiveQuota) return summary;
      const liveQuota = await resolveLiveQuota(summary.config, forceLiveRefresh);
      return { ...summary, liveQuota };
    }
    return getUsageSummaryAsync({
      dataDir,
      range,
      source,
      startDate,
      endDate,
      forceLiveRefresh,
      includeLiveQuota,
      brainRoots,
    });
  }

  server.registerResource(
    'usage-dashboard-ui',
    APP_URI,
    {
      title: 'Usage Dashboard UI',
      description: 'Local Antigravity model usage and live quota monitoring dashboard',
      mimeType: 'text/html;profile=mcp-app',
      _meta: {
        ui: {
          prefersBorder: false,
        },
      },
    },
    async () => ({
      contents: [
        {
          uri: APP_URI,
          mimeType: 'text/html;profile=mcp-app',
          text: loadAppHtml(),
        },
      ],
    })
  );

  server.registerTool(
    'open_usage_dashboard',
    {
      title: 'Usage Dashboard',
      description: 'Open the local Antigravity Model Usage & Live Quota Dashboard (zero extra LLM API token cost).',
      inputSchema: {
        range: RANGE_ENUM.optional(),
        source: SOURCE_ENUM.optional(),
        startDate: DATE_STR.optional(),
        endDate: DATE_STR.optional(),
      },
      _meta: {
        ui: {
          resourceUri: APP_URI,
        },
        'com.google.antigravity/ui': {
          entrypoints: [
            { type: 'aux_pane', title: 'Usage Dashboard' },
            { type: 'global', title: 'Usage Dashboard' },
          ],
        },
      },
    },
    async (args = {}) => {
      const range = args?.range || '24h';
      const source = args?.source || 'all';
      const summary = getUsageSummary({
        dataDir,
        range,
        source,
        startDate: args?.startDate || null,
        endDate: args?.endDate || null,
        brainRoots,
      });
      const liveQuota = await resolveLiveQuotaWithTimeout(
        summary.config,
        false,
        openLiveQuotaTimeoutMs
      );
      const data = liveQuota ? { ...summary, liveQuota } : summary;
      const s = data.summary;
      const lines = [
        `Scanned local transcripts (range: ${range}, source: ${source})`,
        `- Total tokens: ${formatNumber(s.totalTokens)} (${s.calls} calls, ${s.conversations} conversations)`,
        `- Cache hit rate: ${s.cacheHitRate}% (cache read: ${formatNumber(s.cacheReadTokens)})`,
        `- New input: ${formatNumber(s.inputTokens)}, output: ${formatNumber(s.outputTokens)}`,
      ];
      if (data.liveQuota?.limits?.length) {
        const liveText = data.liveQuota.limits
          .map((l) => `${l.label} ${l.remainingPct}% left`)
          .join(', ');
        lines.push(`- Live quota (${data.liveQuota.source}): ${liveText}`);
      }
      if (data.diagnostics?.formatWarningCode) {
        lines.push(`- Warning: transcript format compatibility issue detected (${data.diagnostics.formatWarningCode})`);
      }
      const textSummary = lines.join('\n');

      return {
        content: [{ type: 'text', text: textSummary }],
        structuredContent: data,
      };
    }
  );

  server.registerTool(
    'get_usage_data',
    {
      title: 'Get Local Usage Data',
      description: 'App-only: scan local transcripts (with optional live Antigravity quota).',
      inputSchema: {
        range: RANGE_ENUM.optional(),
        source: SOURCE_ENUM.optional(),
        startDate: DATE_STR.optional(),
        endDate: DATE_STR.optional(),
        forceLiveRefresh: z.boolean().optional(),
        includeLiveQuota: z.boolean().optional(),
      },
      _meta: {
        ui: {
          visibility: ['app'],
        },
      },
    },
    async (args = {}) => {
      const includeLiveQuota = args?.includeLiveQuota !== undefined
        ? Boolean(args.includeLiveQuota)
        : true;
      const data = await buildUsagePayload({
        range: args?.range || '24h',
        source: args?.source || 'all',
        startDate: args?.startDate || null,
        endDate: args?.endDate || null,
        forceLiveRefresh: Boolean(args?.forceLiveRefresh),
        includeLiveQuota,
      });
      return {
        content: [{ type: 'text', text: 'ok' }],
        structuredContent: data,
      };
    }
  );

  server.registerTool(
    'get_live_quota',
    {
      title: 'Get Live Antigravity Quota',
      description: 'App-only: fetch live Antigravity account quota independently of transcript scanning.',
      inputSchema: {
        forceLiveRefresh: z.boolean().optional(),
      },
      _meta: {
        ui: {
          visibility: ['app'],
        },
      },
    },
    async (args = {}) => {
      const liveQuota = await resolveLiveQuota(null, Boolean(args?.forceLiveRefresh));
      return {
        content: [{ type: 'text', text: 'ok' }],
        structuredContent: { liveQuota },
      };
    }
  );

  server.registerTool(
    'save_quota_config',
    {
      title: 'Save Quota Config',
      description: 'App-only: save Rolling 5h/7d limits, cache inclusion, UI preferences, and live quota settings.',
      inputSchema: {
        rolling5hLimit: z.number().positive().optional(),
        rolling7dLimit: z.number().positive().optional(),
        includeCacheInQuota: z.boolean().optional(),
        warningThreshold: z.number().min(1).max(99).optional(),
        dangerThreshold: z.number().min(0).max(98).optional(),
        viewMode: z.enum(['card', 'list']).optional(),
        privacyMode: z.boolean().optional(),
        language: z.enum(['zh-TW', 'en', 'zh-CN']).optional(),
        enableLiveQuota: z.boolean().optional(),
        liveQuotaStrategy: z.enum(['daemon-first', 'cli-first', 'daemon-only', 'cli-only']).optional(),
        liveQuotaRefreshSec: z.number().min(15).max(3600).optional(),
        range: RANGE_ENUM.optional(),
        source: SOURCE_ENUM.optional(),
        startDate: DATE_STR.optional(),
        endDate: DATE_STR.optional(),
        includeLiveQuota: z.boolean().optional(),
      },
      _meta: {
        ui: {
          visibility: ['app'],
        },
      },
    },
    async (args = {}) => {
      const updates = pickDefinedConfigUpdates(args);
      saveConfig(dataDir, updates);
      const includeLiveQuota = args?.includeLiveQuota !== undefined
        ? Boolean(args.includeLiveQuota)
        : false;
      const data = await buildUsagePayload({
        range: args?.range || '24h',
        source: args?.source || 'all',
        startDate: args?.startDate || null,
        endDate: args?.endDate || null,
        includeLiveQuota,
      });
      return {
        content: [{ type: 'text', text: 'saved' }],
        structuredContent: data,
      };
    }
  );

  server.registerTool(
    'get_conversation_details',
    {
      title: 'Get Conversation Details',
      description: 'App-only: retrieve per-step token and tool details for a single conversation.',
      inputSchema: {
        convKey: z.string(),
      },
      _meta: {
        ui: {
          visibility: ['app'],
        },
      },
    },
    async (args) => {
      const details = getConversationDetails(args.convKey, dataDir, { brainRoots });
      return {
        content: [{ type: 'text', text: 'ok' }],
        structuredContent: details,
      };
    }
  );

  return server;
}

function isDirectMain() {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  }
}

if (isDirectMain()) {
  const server = createUsageDashboardServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
