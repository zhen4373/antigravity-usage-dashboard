import test from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeHtml,
  fmtTokens,
  filterAndSortConversations,
  paginateItems,
  parseSettingsFormValues,
  formatLimitMillions,
  extractToolResultPayload,
  escapeCsvCell,
  serializeConversationsCsv,
  serializeUsageExportJson,
  getDefaultCustomDateRange,
} from '../src/ui-logic.mjs';

test('parseSettingsFormValues preserves fallback when dangerThreshold is blank and rejects danger >= warning', () => {
  const fallback = {
    rolling5hLimit: 50_000_000,
    rolling7dLimit: 200_000_000,
    warningThreshold: 35,
    dangerThreshold: 15,
    viewMode: 'card',
    language: 'zh-TW',
    enableLiveQuota: true,
    liveQuotaStrategy: 'daemon-first',
  };

  // Blank dangerThreshold MUST keep fallback (15), NOT turn into 0
  const blankDanger = parseSettingsFormValues({
    limit5h: '50',
    limit7d: '200',
    warningThreshold: '35',
    dangerThreshold: '',
    viewMode: 'list',
    language: 'zh-TW',
    enableLiveQuota: 'true',
    liveQuotaStrategy: 'daemon-first',
  }, fallback);
  assert.equal(blankDanger.ok, true);
  assert.equal(blankDanger.values.dangerThreshold, 15);
  assert.equal(blankDanger.values.viewMode, 'list');

  // Explicit 0 is still allowed when warning > 0
  const explicitZero = parseSettingsFormValues({
    limit5h: '20',
    limit7d: '100',
    warningThreshold: '25',
    dangerThreshold: '0',
  }, fallback);
  assert.equal(explicitZero.ok, true);
  assert.equal(explicitZero.values.dangerThreshold, 0);

  // danger >= warning must fail validation
  const invalidOrder = parseSettingsFormValues({
    limit5h: '20',
    limit7d: '100',
    warningThreshold: '20',
    dangerThreshold: '20',
  }, fallback);
  assert.equal(invalidOrder.ok, false);
  assert.equal(invalidOrder.errorCode, 'danger_gte_warning');

  const dangerAboveWarn = parseSettingsFormValues({
    limit5h: '20',
    limit7d: '100',
    warningThreshold: '15',
    dangerThreshold: '30',
  }, fallback);
  assert.equal(dangerAboveWarn.ok, false);
  assert.equal(dangerAboveWarn.errorCode, 'danger_gte_warning');
});

test('filterAndSortConversations and paginateItems work accurately', () => {
  const convs = [
    { convId: 'c1', title: 'Alpha task', models: ['Gemini 3 Pro'], lastTs: 100, totalTokens: 500 },
    { convId: 'c2', title: 'Beta task', models: ['Claude 3.7 Sonnet'], lastTs: 300, totalTokens: 1200 },
    { convId: 'c3', title: 'Gamma task', models: ['Gemini 3 Flash'], lastTs: 200, totalTokens: 800 },
  ];

  const byModel = filterAndSortConversations(convs, { searchQuery: 'gemini', sortBy: 'totalTokens', sortDir: 'desc' });
  assert.deepEqual(byModel.map((c) => c.convId), ['c3', 'c1']);

  const byTitleAsc = filterAndSortConversations(convs, { sortBy: 'title', sortDir: 'asc' });
  assert.deepEqual(byTitleAsc.map((c) => c.convId), ['c1', 'c2', 'c3']);

  const page2 = paginateItems(byTitleAsc, 2, 2);
  assert.equal(page2.page, 2);
  assert.equal(page2.totalPages, 2);
  assert.equal(page2.startIndex, 2);
  assert.equal(page2.endIndex, 3);
  assert.deepEqual(page2.items.map((c) => c.convId), ['c3']);

  // Clamping out-of-range page
  const clamped = paginateItems(byTitleAsc, 99, 2);
  assert.equal(clamped.page, 2);
});

test('CSV and JSON export neutralize formula injection and honor privacyMode', () => {
  assert.equal(escapeCsvCell('=CMD()'), "'=CMD()");
  assert.equal(escapeCsvCell('+1+2'), "'+1+2");
  assert.equal(escapeCsvCell('hello, "world"'), '"hello, ""world"""');

  const convs = [
    {
      convId: 'abc-1',
      source: 'app',
      title: '=HYPERLINK("http://evil")',
      models: ['Gemini 3 Pro'],
      lastTs: Date.UTC(2026, 11, 30, 10, 0, 0),
      calls: 2,
      inputTokens: 100,
      cacheReadTokens: 200,
      outputTokens: 50,
      totalTokens: 350,
    },
  ];

  const csvNormal = serializeConversationsCsv(convs, { privacyMode: false });
  assert.ok(csvNormal.includes('"\'=HYPERLINK(""http://evil"")"'));

  const csvPrivate = serializeConversationsCsv(convs, { privacyMode: true });
  assert.ok(csvPrivate.includes('[REDACTED]'));
  assert.equal(csvPrivate.includes('HYPERLINK'), false);

  const jsonPrivate = JSON.parse(
    serializeUsageExportJson({ range: '24h', source: 'all', config: { privacyMode: true } }, convs)
  );
  assert.equal(jsonPrivate.conversations[0].title, '[REDACTED]');
});

test('escapeHtml, fmtTokens, and getDefaultCustomDateRange format values safely', () => {
  assert.equal(escapeHtml('<script>"\'&</script>'), '&lt;script&gt;&quot;&#39;&amp;&lt;/script&gt;');
  assert.equal(fmtTokens(500), '500');
  assert.equal(fmtTokens(2500), '2.5K');
  assert.equal(fmtTokens(1_500_000), '1.50M');

  const range = getDefaultCustomDateRange(new Date(2026, 11, 10, 12, 0, 0));
  assert.equal(range.startDate, '2026-12-04');
  assert.equal(range.endDate, '2026-12-10');
});

test('parseSettingsFormValues validates after rounding, formatLimitMillions preserves decimals, and extractToolResultPayload catches isError', () => {
  const fallback = {
    rolling5hLimit: 400_000,
    rolling7dLimit: 100_000_000,
    warningThreshold: 35,
    dangerThreshold: 15,
  };

  const roundedCollision = parseSettingsFormValues({
    limit5h: '0.4',
    limit7d: '100',
    warningThreshold: '15.4',
    dangerThreshold: '14.6',
  }, fallback);
  assert.equal(roundedCollision.ok, false);
  assert.equal(roundedCollision.errorCode, 'danger_gte_warning');

  assert.equal(formatLimitMillions(400_000), '0.4');
  assert.equal(formatLimitMillions(4_000), '0.004');
  assert.equal(formatLimitMillions(500), '0.0005');
  assert.equal(formatLimitMillions(20_000_000), '20');
  assert.equal(formatLimitMillions(1_250_000), '1.25');

  assert.deepEqual(
    extractToolResultPayload({ structuredContent: { summary: { totalTokens: 1 } } }, 'Fallback'),
    { ok: true, data: { summary: { totalTokens: 1 } } }
  );
  assert.deepEqual(
    extractToolResultPayload({ isError: true, content: [{ type: 'text', text: 'Validation error' }] }, 'Fallback'),
    { ok: false, error: 'Validation error' }
  );
  assert.deepEqual(
    extractToolResultPayload({}, 'Fallback'),
    { ok: false, error: 'Fallback' }
  );
});
