import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createUsageDashboardServer, APP_URI } from '../server.mjs';
import { clearTranscriptCache } from '../usage-store.mjs';

function writeTranscript(brainDir, convId, lines) {
  const logDir = path.join(brainDir, convId, '.system_generated', 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  fs.writeFileSync(
    path.join(logDir, 'transcript.jsonl'),
    `${lines.map((l) => JSON.stringify(l)).join('\n')}\n`,
    'utf8'
  );
}

async function createTestHarness(liveQuotaLoader = null, serverOptions = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-server-test-'));
  const dataDir = path.join(tmp, '.data');
  const brainDir = path.join(tmp, 'brain');
  const nowIso = new Date().toISOString();
  writeTranscript(brainDir, 'conv-1', [
    { type: 'USER_INPUT', created_at: nowIso, content: '<USER_REQUEST>Build dashboard tests</USER_REQUEST>' },
    {
      type: 'PLANNER_RESPONSE',
      created_at: nowIso,
      step_index: 1,
      model: 'gemini-3-pro',
      input_tokens: 1500,
      cache_read_tokens: 3500,
      output_tokens: 400,
      tool_calls: [{ name: 'read_file' }],
    },
  ]);

  let liveQuotaCalls = 0;
  const loader = liveQuotaLoader || (async ({ forceLiveRefresh }) => {
    liveQuotaCalls += 1;
    return {
      status: 'ok',
      source: 'local-daemon',
      planName: 'Pro',
      limits: [{ label: '5-hour (Gemini)', group: 'Gemini', windowType: '5h', remainingPct: 88, usedPct: 12, resetAt: Date.now() + 3600_000 }],
      fetchedAt: Date.now(),
      stale: false,
      cliBackoffUntil: null,
      error: null,
      _forceSeen: forceLiveRefresh,
    };
  });

  const server = createUsageDashboardServer({
    dataDir,
    brainRoots: [{ source: 'app', dir: brainDir }],
    liveQuotaLoader: loader,
    ...serverOptions,
  });

  const client = new Client({ name: 'test-client', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);

  return {
    tmp,
    dataDir,
    brainDir,
    client,
    server,
    getLiveQuotaCalls: () => liveQuotaCalls,
    async close() {
      await client.close();
      await server.close();
      clearTranscriptCache();
      fs.rmSync(tmp, { recursive: true, force: true });
    },
  };
}

test('MCP server registers all 5 tools and UI resource', async () => {
  const h = await createTestHarness();
  try {
    const toolsRes = await h.client.listTools();
    const names = new Set(toolsRes.tools.map((t) => t.name));
    assert.ok(names.has('open_usage_dashboard'));
    assert.ok(names.has('get_usage_data'));
    assert.ok(names.has('get_live_quota'));
    assert.ok(names.has('save_quota_config'));
    assert.ok(names.has('get_conversation_details'));

    const resList = await h.client.listResources();
    const uiRes = resList.resources.find((r) => r.uri === APP_URI);
    assert.ok(uiRes);
    assert.equal(uiRes.mimeType, 'text/html;profile=mcp-app');

    const readRes = await h.client.readResource({ uri: APP_URI });
    assert.ok(readRes.contents[0].text.includes('<!DOCTYPE html>'));
  } finally {
    await h.close();
  }
});

test('save_quota_config preserves all other settings when only viewMode is toggled', async () => {
  const h = await createTestHarness();
  try {
    await h.client.callTool({
      name: 'save_quota_config',
      arguments: {
        language: 'zh-TW',
        rolling5hLimit: 50_000_000,
        privacyMode: true,
        enableLiveQuota: false,
        warningThreshold: 40,
        dangerThreshold: 12,
      },
    });

    const res = await h.client.callTool({
      name: 'save_quota_config',
      arguments: {
        viewMode: 'list',
      },
    });

    const cfg = res.structuredContent.config;
    assert.equal(cfg.viewMode, 'list');
    assert.equal(cfg.language, 'zh-TW');
    assert.equal(cfg.rolling5hLimit, 50_000_000);
    assert.equal(cfg.privacyMode, true);
    assert.equal(cfg.enableLiveQuota, false);
    assert.equal(cfg.warningThreshold, 40);
    assert.equal(cfg.dangerThreshold, 12);
    // Conversations remain privacy-redacted
    assert.equal(res.structuredContent.conversations[0].title, '');
  } finally {
    await h.close();
  }
});

test('get_usage_data decouples live quota when includeLiveQuota is false and get_live_quota fetches independently', async () => {
  const h = await createTestHarness();
  try {
    const usageRes = await h.client.callTool({
      name: 'get_usage_data',
      arguments: { range: '24h', source: 'all', includeLiveQuota: false },
    });
    assert.equal(h.getLiveQuotaCalls(), 0);
    assert.equal(usageRes.structuredContent.summary.totalTokens, 5400);
    assert.equal(usageRes.structuredContent.liveQuota, undefined);

    const liveRes = await h.client.callTool({
      name: 'get_live_quota',
      arguments: { forceLiveRefresh: true },
    });
    assert.equal(h.getLiveQuotaCalls(), 1);
    assert.equal(liveRes.structuredContent.liveQuota.status, 'ok');
    assert.equal(liveRes.structuredContent.liveQuota._forceSeen, true);
  } finally {
    await h.close();
  }
});

test('open_usage_dashboard, get_conversation_details, and Zod v4 validation work end-to-end', async () => {
  const h = await createTestHarness();
  try {
    const openRes = await h.client.callTool({
      name: 'open_usage_dashboard',
      arguments: { range: '24h', source: 'all' },
    });
    assert.match(openRes.content[0].text, /5\.4K/);
    assert.match(openRes.content[0].text, /88% left/);

    const detailsRes = await h.client.callTool({
      name: 'get_conversation_details',
      arguments: { convKey: 'app:conv-1' },
    });
    assert.equal(detailsRes.structuredContent.title, 'Build dashboard tests');
    assert.equal(detailsRes.structuredContent.steps.length, 1);

    // Invalid schema arguments must fail Zod v4 validation (SDK returns isError: true or throws)
    let validationRejected = false;
    try {
      const badRes = await h.client.callTool({
        name: 'get_usage_data',
        arguments: { range: 'custom', startDate: '2026/12/30' },
      });
      validationRejected = Boolean(badRes?.isError);
    } catch {
      validationRejected = true;
    }
    assert.equal(validationRejected, true, 'Invalid startDate should be rejected by Zod schema');
  } finally {
    await h.close();
  }
});

test('open_usage_dashboard does not block past openLiveQuotaTimeoutMs when live quota is slow', async () => {
  let rejectLate = null;
  const h = await createTestHarness(
    async () => new Promise((_resolve, reject) => {
      rejectLate = reject;
      setTimeout(() => reject(new Error('late failure')), 300).unref?.();
    }),
    { openLiveQuotaTimeoutMs: 50 }
  );
  try {
    const start = Date.now();
    const openRes = await h.client.callTool({
      name: 'open_usage_dashboard',
      arguments: { range: '24h', source: 'all' },
    });
    const elapsed = Date.now() - start;

    assert.ok(elapsed < 250, `Expected open_usage_dashboard to return quickly, took ${elapsed}ms`);
    assert.match(openRes.content[0].text, /5\.4K/);
    assert.equal(openRes.structuredContent.liveQuota, undefined);
    // Ensure late rejection does not crash process
    if (rejectLate) await new Promise((r) => setTimeout(r, 320));
  } finally {
    await h.close();
  }
});

test('open_usage_dashboard skips calling liveQuotaLoader when openLiveQuotaTimeoutMs is 0', async () => {
  let loaderCalls = 0;
  const h = await createTestHarness(
    async () => {
      loaderCalls += 1;
      return { status: 'ok', source: 'local-daemon', limits: [] };
    },
    { openLiveQuotaTimeoutMs: 0 }
  );
  try {
    const openRes = await h.client.callTool({
      name: 'open_usage_dashboard',
      arguments: { range: '24h', source: 'all' },
    });
    assert.equal(loaderCalls, 0);
    assert.equal(openRes.structuredContent.liveQuota, undefined);
  } finally {
    await h.close();
  }
});
