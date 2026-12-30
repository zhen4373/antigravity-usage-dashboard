import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import {
  getUsageSummaryAsync,
  saveConfig,
  getConversationDetails,
} from './usage-store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_URI = 'ui://usage-dashboard/app.html';

function parseDataDir() {
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith('--data_dir=')) {
      return arg.slice('--data_dir='.length);
    }
  }
  return process.env.PLUGIN_DATA || path.join(__dirname, '.data');
}

const dataDir = parseDataDir();

function loadAppHtml() {
  const htmlPath = process.env.USAGE_APP_HTML || path.join(__dirname, 'app.html');
  return fs.readFileSync(htmlPath, 'utf8');
}

function formatNumber(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

const server = new McpServer(
  {
    name: 'usage-dashboard',
    version: '1.1.0',
  },
  {
    capabilities: {
      resources: {},
      tools: {},
    },
  }
);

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
      range: z.enum(['5h', '24h', '7d', '30d', 'all']).optional(),
      source: z.enum(['all', 'app', 'cli']).optional(),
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
    const data = await getUsageSummaryAsync({ dataDir, range, source });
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
    description: 'App-only: scan local transcripts and live Antigravity quota.',
    inputSchema: {
      range: z.enum(['5h', '24h', '7d', '30d', 'all']).optional(),
      source: z.enum(['all', 'app', 'cli']).optional(),
      forceLiveRefresh: z.boolean().optional(),
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async (args = {}) => {
    const data = await getUsageSummaryAsync({
      dataDir,
      range: args?.range || '24h',
      source: args?.source || 'all',
      forceLiveRefresh: Boolean(args?.forceLiveRefresh),
    });
    return {
      content: [{ type: 'text', text: 'ok' }],
      structuredContent: data,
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
      range: z.enum(['5h', '24h', '7d', '30d', 'all']).optional(),
      source: z.enum(['all', 'app', 'cli']).optional(),
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async (args = {}) => {
    saveConfig(dataDir, {
      rolling5hLimit: args.rolling5hLimit,
      rolling7dLimit: args.rolling7dLimit,
      includeCacheInQuota: args.includeCacheInQuota,
      warningThreshold: args.warningThreshold,
      dangerThreshold: args.dangerThreshold,
      viewMode: args.viewMode,
      privacyMode: args.privacyMode,
      language: args.language,
      enableLiveQuota: args.enableLiveQuota,
      liveQuotaStrategy: args.liveQuotaStrategy,
      liveQuotaRefreshSec: args.liveQuotaRefreshSec,
    });
    const data = await getUsageSummaryAsync({
      dataDir,
      range: args?.range || '24h',
      source: args?.source || 'all',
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
    const details = getConversationDetails(args.convKey, dataDir);
    return {
      content: [{ type: 'text', text: 'ok' }],
      structuredContent: details,
    };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
