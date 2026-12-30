import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  loadConfig,
  saveConfig,
  normalizeConfig,
  getUsageSummary,
  getConversationDetails,
  clearTranscriptCache,
} from '../usage-store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.join(__dirname, 'fixtures');

function writeTranscript(brainDir, convId, lines) {
  const logDir = path.join(brainDir, convId, '.system_generated', 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  const logPath = path.join(logDir, 'transcript.jsonl');
  const content = typeof lines === 'string'
    ? lines
    : `${lines.map((l) => JSON.stringify(l)).join('\n')}\n`;
  fs.writeFileSync(logPath, content, 'utf8');
  return logPath;
}

test('saveConfig preserves unrelated settings when updates contain undefined keys', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-config-test-'));
  const dataDir = path.join(tmp, '.data');
  try {
    saveConfig(dataDir, {
      language: 'zh-TW',
      rolling5hLimit: 50_000_000,
      rolling7dLimit: 250_000_000,
      privacyMode: true,
      enableLiveQuota: false,
      liveQuotaStrategy: 'daemon-only',
      warningThreshold: 40,
      dangerThreshold: 10,
      viewMode: 'card',
    });

    // Simulate partial update with explicit undefined values (Bug #1 regression)
    const after = saveConfig(dataDir, {
      viewMode: 'list',
      language: undefined,
      rolling5hLimit: undefined,
      rolling7dLimit: undefined,
      privacyMode: undefined,
      enableLiveQuota: undefined,
      liveQuotaStrategy: undefined,
      warningThreshold: undefined,
      dangerThreshold: undefined,
    });

    assert.equal(after.viewMode, 'list');
    assert.equal(after.language, 'zh-TW');
    assert.equal(after.rolling5hLimit, 50_000_000);
    assert.equal(after.rolling7dLimit, 250_000_000);
    assert.equal(after.privacyMode, true);
    assert.equal(after.enableLiveQuota, false);
    assert.equal(after.liveQuotaStrategy, 'daemon-only');
    assert.equal(after.warningThreshold, 40);
    assert.equal(after.dangerThreshold, 10);

    const reloaded = loadConfig(dataDir);
    assert.deepEqual(reloaded, after);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('normalizeConfig rejects empty/null numeric fields and enforces danger < warning', () => {
  const cfgEmpty = normalizeConfig({
    warningThreshold: '',
    dangerThreshold: '',
    rolling5hLimit: '',
  });
  assert.equal(cfgEmpty.warningThreshold, 35);
  assert.equal(cfgEmpty.dangerThreshold, 15);
  assert.equal(cfgEmpty.rolling5hLimit, 20_000_000);

  const cfgClamped = normalizeConfig({
    warningThreshold: 20,
    dangerThreshold: 25,
  });
  assert.equal(cfgClamped.warningThreshold, 20);
  assert.equal(cfgClamped.dangerThreshold, 19);

  const cfgEqual = normalizeConfig({
    warningThreshold: 10,
    dangerThreshold: 10,
  });
  assert.equal(cfgEqual.dangerThreshold, 9);
});

test('rolling 5h/7d quota windows always aggregate all sources regardless of analytics source filter', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-quota-scope-test-'));
  const dataDir = path.join(tmp, '.data');
  const appBrain = path.join(tmp, 'app-brain');
  const cliBrain = path.join(tmp, 'cli-brain');
  try {
    const nowIso = new Date().toISOString();
    writeTranscript(appBrain, 'app-1', [
      { type: 'USER_INPUT', created_at: nowIso, content: 'App chat' },
      { type: 'PLANNER_RESPONSE', created_at: nowIso, step_index: 1, model: 'gemini-3-pro', input_tokens: 1000, cache_read_tokens: 500, output_tokens: 200 },
    ]);
    writeTranscript(cliBrain, 'cli-1', [
      { type: 'USER_INPUT', created_at: nowIso, content: 'CLI chat' },
      { type: 'PLANNER_RESPONSE', created_at: nowIso, step_index: 1, model: 'claude-3-7-sonnet', input_tokens: 3000, cache_read_tokens: 1000, output_tokens: 300 },
    ]);

    const brainRoots = [
      { source: 'app', dir: appBrain },
      { source: 'cli', dir: cliBrain },
    ];

    const allSummary = getUsageSummary({ dataDir, range: '24h', source: 'all', brainRoots });
    const appSummary = getUsageSummary({ dataDir, range: '24h', source: 'app', brainRoots });
    const cliSummary = getUsageSummary({ dataDir, range: '24h', source: 'cli', brainRoots });

    // Detailed analytics MUST reflect source filter
    assert.equal(allSummary.summary.totalTokens, 6000);
    assert.equal(appSummary.summary.totalTokens, 1700);
    assert.equal(cliSummary.summary.totalTokens, 4300);

    // Rolling 5h and 7d quota windows MUST always include both App + CLI (6000 total)
    assert.equal(allSummary.quota.window5h.used, 6000);
    assert.equal(appSummary.quota.window5h.used, 6000);
    assert.equal(cliSummary.quota.window5h.used, 6000);
    assert.equal(appSummary.quota.window7d.used, 6000);
    assert.equal(cliSummary.quota.window7d.used, 6000);
  } finally {
    clearTranscriptCache();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('getUsageSummary computes model groups, cache hit rate, tools, daily stats, and custom date range', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-stats-test-'));
  const dataDir = path.join(tmp, '.data');
  const brainDir = path.join(tmp, 'brain');
  try {
    writeTranscript(brainDir, 'conv-multi', [
      { type: 'USER_INPUT', created_at: '2026-11-10T10:00:00.000Z', content: '<USER_REQUEST>November task</USER_REQUEST>' },
      { type: 'PLANNER_RESPONSE', created_at: '2026-11-10T10:05:00.000Z', step_index: 1, model: 'gemini-3-pro', input_tokens: 1000, cache_read_tokens: 3000, output_tokens: 500, tool_calls: [{ name: 'read_file' }, { name: 'edit_file' }] },
      { type: 'PLANNER_RESPONSE', created_at: '2026-11-12T12:00:00.000Z', step_index: 2, model: 'gpt-5', input_tokens: 500, cache_read_tokens: 500, output_tokens: 200, tool_calls: [{ name: 'read_file' }] },
    ]);

    const brainRoots = [{ source: 'app', dir: brainDir }];
    const all = getUsageSummary({ dataDir, range: 'all', source: 'all', brainRoots });

    assert.equal(all.summary.totalTokens, 5700);
    assert.equal(all.summary.calls, 2);
    assert.equal(all.summary.conversations, 1);
    assert.equal(all.summary.toolCalls, 3);
    // cache hit rate: (3000 + 500) / (1000 + 500 + 3000 + 500) = 3500 / 5000 = 70.0%
    assert.equal(all.summary.cacheHitRate, 70);
    assert.deepEqual(all.modelGroups.map((g) => g.groupName), ['Gemini', 'OpenAI']);
    assert.deepEqual(all.tools, [
      { name: 'read_file', count: 2 },
      { name: 'edit_file', count: 1 },
    ]);

    // Custom date range selecting only Nov 10 (also verify swapped dates auto-normalize)
    const customSingle = getUsageSummary({
      dataDir,
      range: 'custom',
      source: 'all',
      startDate: '2026-11-10',
      endDate: '2026-11-10',
      brainRoots,
    });
    assert.equal(customSingle.summary.calls, 1);
    assert.equal(customSingle.summary.totalTokens, 4500);

    const customSwapped = getUsageSummary({
      dataDir,
      range: 'custom',
      source: 'all',
      startDate: '2026-11-12',
      endDate: '2026-11-10',
      brainRoots,
    });
    assert.equal(customSwapped.startDate, '2026-11-10');
    assert.equal(customSwapped.endDate, '2026-11-12');
    assert.equal(customSwapped.summary.calls, 2);
  } finally {
    clearTranscriptCache();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('transcript mtime/size cache reuses parsed entries and invalidates on modification', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-cache-test-'));
  const dataDir = path.join(tmp, '.data');
  const brainDir = path.join(tmp, 'brain');
  clearTranscriptCache();
  try {
    const nowIso = new Date().toISOString();
    const logPath = writeTranscript(brainDir, 'conv-cached', [
      { type: 'USER_INPUT', created_at: nowIso, content: 'Cache test' },
      { type: 'PLANNER_RESPONSE', created_at: nowIso, step_index: 1, model: 'gemini-3-pro', input_tokens: 100, cache_read_tokens: 0, output_tokens: 50 },
    ]);
    const brainRoots = [{ source: 'app', dir: brainDir }];

    const first = getUsageSummary({ dataDir, range: 'all', source: 'all', brainRoots });
    assert.equal(first.summary.totalTokens, 150);

    // Second call with unchanged file should still return identical cached stats
    const second = getUsageSummary({ dataDir, range: 'all', source: 'all', brainRoots });
    assert.equal(second.summary.totalTokens, 150);

    // Append a new turn -> size & mtime change -> cache invalidates automatically
    fs.appendFileSync(
      logPath,
      `${JSON.stringify({ type: 'PLANNER_RESPONSE', created_at: nowIso, step_index: 2, model: 'gemini-3-pro', input_tokens: 200, cache_read_tokens: 100, output_tokens: 50 })}\n`,
      'utf8'
    );
    const third = getUsageSummary({ dataDir, range: 'all', source: 'all', brainRoots });
    assert.equal(third.summary.totalTokens, 500);
    assert.equal(third.summary.calls, 2);
  } finally {
    clearTranscriptCache();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('transcript format compatibility diagnostics flag missing token fields and unrecognized schemas', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-format-diag-test-'));
  const dataDir = path.join(tmp, '.data');
  try {
    // 1. Valid fixture -> no warning
    const validBrain = path.join(tmp, 'valid');
    writeTranscript(validBrain, 'c1', fs.readFileSync(path.join(FIXTURES_DIR, 'valid-transcript.jsonl'), 'utf8'));
    const validRes = getUsageSummary({ dataDir, range: 'all', brainRoots: [{ source: 'app', dir: validBrain }] });
    assert.equal(validRes.diagnostics.formatWarningCode, null);
    assert.equal(validRes.diagnostics.plannerSteps, 2);
    assert.equal(validRes.diagnostics.plannerStepsMissingTokens, 0);
    assert.equal(validRes.summary.totalTokens, 9850);

    // 2. Missing token fields fixture -> missing_token_fields warning
    const missingBrain = path.join(tmp, 'missing');
    writeTranscript(missingBrain, 'c2', fs.readFileSync(path.join(FIXTURES_DIR, 'missing-tokens-transcript.jsonl'), 'utf8'));
    const missingRes = getUsageSummary({ dataDir, range: 'all', brainRoots: [{ source: 'app', dir: missingBrain }] });
    assert.equal(missingRes.diagnostics.formatWarningCode, 'missing_token_fields');
    assert.equal(missingRes.diagnostics.plannerSteps, 1);
    assert.equal(missingRes.diagnostics.plannerStepsMissingTokens, 1);

    // 3. Unrecognized schema fixture -> unrecognized_transcript_format warning
    const unknownBrain = path.join(tmp, 'unknown');
    writeTranscript(unknownBrain, 'c3', fs.readFileSync(path.join(FIXTURES_DIR, 'unknown-schema-transcript.jsonl'), 'utf8'));
    const unknownRes = getUsageSummary({ dataDir, range: 'all', brainRoots: [{ source: 'app', dir: unknownBrain }] });
    assert.equal(unknownRes.diagnostics.formatWarningCode, 'unrecognized_transcript_format');
    assert.equal(unknownRes.diagnostics.unrecognizedFiles, 1);
  } finally {
    clearTranscriptCache();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('getConversationDetails skips null JSONL lines and rejects convKey with extra colons', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-details-hardening-'));
  const dataDir = path.join(tmp, '.data');
  const brainDir = path.join(tmp, 'brain');
  try {
    const raw = [
      'null',
      JSON.stringify({ type: 'USER_INPUT', content: '<USER_REQUEST>Null line test</USER_REQUEST>' }),
      JSON.stringify({ type: 'PLANNER_RESPONSE', step_index: 1, model: 'gemini-3-pro', input_tokens: 100, cache_read_tokens: 0, output_tokens: 50 }),
    ].join('\n');
    writeTranscript(brainDir, 'conv-null', raw);
    const brainRoots = [{ source: 'app', dir: brainDir }];

    const details = getConversationDetails('app:conv-null', dataDir, { brainRoots });
    assert.equal(details.error, undefined);
    assert.equal(details.steps.length, 1);
    assert.equal(details.steps[0].totalTokens, 150);

    const malformed = getConversationDetails('app:conv-null:extra', dataDir, { brainRoots });
    assert.equal(malformed.error, 'Conversation not found');
    assert.deepEqual(malformed.steps, []);
  } finally {
    clearTranscriptCache();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('negative/non-finite token values are sanitized to 0 and custom date range excludes undated events', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-token-sanitize-'));
  const dataDir = path.join(tmp, '.data');
  const brainDir = path.join(tmp, 'brain');
  try {
    writeTranscript(brainDir, 'conv-bad-tokens', [
      { type: 'USER_INPUT', created_at: '2026-11-10T10:00:00.000Z', content: 'Bad tokens' },
      { type: 'PLANNER_RESPONSE', created_at: '2026-11-10T10:05:00.000Z', step_index: 1, model: 'gemini-3-pro', input_tokens: -500, cache_read_tokens: 'Infinity', output_tokens: 200 },
      { type: 'PLANNER_RESPONSE', created_at: null, step_index: 2, model: 'gemini-3-pro', input_tokens: 300, cache_read_tokens: 0, output_tokens: 100 },
    ]);
    const brainRoots = [{ source: 'app', dir: brainDir }];

    const all = getUsageSummary({ dataDir, range: 'all', source: 'all', brainRoots });
    assert.equal(all.summary.inputTokens, 300);
    assert.equal(all.summary.cacheReadTokens, 0);
    assert.equal(all.summary.outputTokens, 300);
    assert.equal(all.summary.totalTokens, 600);

    const details = getConversationDetails('app:conv-bad-tokens', dataDir, { brainRoots });
    assert.equal(details.steps[0].inputTokens, 0);
    assert.equal(details.steps[0].cacheReadTokens, 0);
    assert.equal(details.steps[0].outputTokens, 200);
    assert.equal(details.steps[0].totalTokens, 200);

    // Custom date range with only endDate set must exclude undated events (ts === 0)
    const endOnly = getUsageSummary({
      dataDir,
      range: 'custom',
      source: 'all',
      endDate: '2026-11-15',
      brainRoots,
    });
    assert.equal(endOnly.summary.calls, 1);
    assert.equal(endOnly.summary.totalTokens, 200);
  } finally {
    clearTranscriptCache();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('oversized transcripts are counted in diagnostics and return descriptive error in details', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-oversized-test-'));
  const dataDir = path.join(tmp, '.data');
  const brainDir = path.join(tmp, 'brain');
  try {
    writeTranscript(brainDir, 'conv-big', [
      { type: 'USER_INPUT', created_at: '2026-11-10T10:00:00.000Z', content: 'A'.repeat(200) },
    ]);
    const brainRoots = [{ source: 'app', dir: brainDir }];

    const summary = getUsageSummary({
      dataDir,
      range: 'all',
      source: 'all',
      brainRoots,
      maxTranscriptBytes: 50,
    });
    assert.equal(summary.diagnostics.oversizedFiles, 1);
    assert.equal(summary.conversations.length, 0);

    const details = getConversationDetails('app:conv-big', dataDir, {
      brainRoots,
      maxTranscriptBytes: 50,
    });
    assert.equal(details.error, 'Transcript exceeds 50 MiB limit');
    assert.deepEqual(details.steps, []);
  } finally {
    clearTranscriptCache();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
