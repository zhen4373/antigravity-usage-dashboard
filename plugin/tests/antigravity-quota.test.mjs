import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {
  CLI_RETRY_MS,
  CLI_MANUAL_COOLDOWN_MS,
  ABSENT_MAX_BACKOFF_MS,
  parseSemver,
  compareSemver,
  isLoopbackHost,
  isProcessAlive,
  isAntigravityAuthPrompt,
  isAntigravityCliDue,
  nextAntigravityDelayMs,
  readAntigravityDaemonFiles,
  parseAntigravityPlan,
  parseAntigravityLimits,
  parseAntigravityLegacyLimits,
  parseAntigravityCliLimits,
  readAntigravityEndpoints,
  getAntigravityCliCandidates,
  readAntigravityCli,
  getLiveAntigravityQuota,
} from '../antigravity-quota.mjs';

test('semver parsing and comparison', () => {
  assert.deepEqual(parseSemver('v1.5.22\n'), [1, 5, 22]);
  assert.deepEqual(parseSemver('1.5.30-beta.1'), [1, 5, 30]);
  assert.equal(parseSemver('unknown'), null);
  assert.ok(compareSemver([1, 5, 22], [1, 5, 21]) > 0);
  assert.ok(compareSemver([1, 1, 11], [1, 0, 9]) > 0);
});

test('loopback host guard rejects non-loopback addresses', () => {
  assert.equal(isLoopbackHost('127.0.0.1'), true);
  assert.equal(isLoopbackHost('localhost'), true);
  assert.equal(isLoopbackHost('[::1]'), true);
  assert.equal(isLoopbackHost('192.168.1.10'), false);
  assert.equal(isLoopbackHost('example.com'), false);
});

test('readAntigravityDaemonFiles filters stale PIDs, bad tokens, hidden/oversized files', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-daemon-test-'));
  try {
    fs.writeFileSync(path.join(tmp, '.hidden.json'), JSON.stringify({ pid: 10, httpsPort: 4001, csrfToken: 'hid' }));
    fs.writeFileSync(path.join(tmp, 'dead.json'), JSON.stringify({ pid: 999, httpsPort: 4002, csrfToken: 'dead' }));
    fs.writeFileSync(path.join(tmp, 'bad-token.json'), JSON.stringify({ pid: 10, httpsPort: 4003, csrfToken: 'bad\r\ntoken' }));
    fs.writeFileSync(path.join(tmp, 'oversized.json'), 'x'.repeat(70_000));
    fs.writeFileSync(path.join(tmp, 'hub_live.json'), JSON.stringify({
      pid: 10,
      httpsPort: 49885,
      httpPort: 4400,
      csrfToken: 'valid-csrf-token',
    }));

    const endpoints = readAntigravityDaemonFiles({
      daemonDirs: [tmp],
      isPidAlive: (pid) => pid === 10,
    });

    assert.equal(endpoints.length, 2);
    assert.deepEqual(endpoints[0], { scheme: 'https', host: '127.0.0.1', port: 49885, csrfToken: 'valid-csrf-token' });
    assert.deepEqual(endpoints[1], { scheme: 'http', host: '127.0.0.1', port: 4400, csrfToken: 'valid-csrf-token' });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('parseAntigravityLimits parses RetrieveUserQuotaSummary, skips disabled buckets, sorts Gemini first then window', () => {
  const payload = {
    response: {
      groups: [
        {
          displayName: 'Claude and GPT models',
          buckets: [
            { bucketId: '3p-weekly', window: 'weekly', remaining: { remainingFraction: 0.4 }, resetTime: '2026-12-31T10:00:00Z' },
            { bucketId: '3p-5h', window: '5h', disabled: true, remaining: { remainingFraction: 0 } },
          ],
        },
        {
          displayName: 'Gemini Models',
          buckets: [
            { bucketId: 'gemini-weekly', window: 'weekly', remaining: { remainingFraction: 0.7354 }, resetTime: '2026-12-31T23:43:55Z' },
            { bucketId: 'gemini-5h', window: '5h', remaining: { remainingFraction: 0.9 }, resetTime: '2026-12-31T04:17:04Z' },
          ],
        },
      ],
    },
  };

  const limits = parseAntigravityLimits(payload);
  assert.equal(limits.length, 3);
  assert.deepEqual(limits.map((l) => l.label), ['5-hour (Gemini)', 'Weekly (Gemini)', 'Weekly (Claude/GPT)']);
  assert.equal(limits[0].remainingPct, 90);
  assert.equal(limits[0].usedPct, 10);
  assert.equal(limits[1].usedPct, 26.5);
  assert.equal(limits[2].usedPct, 60);
});

test('parseAntigravityCliLimits requires SUCCESS + usage command and strips conversation_id', () => {
  const valid = JSON.stringify({
    status: 'SUCCESS',
    conversation_id: 'secret-conv-123',
    num_turns: 0,
    command: {
      name: 'usage',
      data: {
        groups: [
          {
            name: 'Gemini Models',
            buckets: [
              { id: 'gemini-weekly', window: 'weekly', remaining_fraction: 0.7354, reset_time: '2026-12-31T23:43:55Z' },
              { id: 'gemini-5h', window: '5h', remaining_fraction: 1, reset_time: '2026-12-31T04:17:04Z' },
            ],
          },
        ],
      },
    },
  });

  const limits = parseAntigravityCliLimits(valid);
  assert.ok(limits);
  assert.equal(limits.length, 2);
  assert.equal(limits[0].label, '5-hour (Gemini)');
  assert.equal(limits[1].usedPct, 26.5);
  assert.equal(JSON.stringify(limits).includes('secret-conv-123'), false);

  assert.equal(parseAntigravityCliLimits(JSON.stringify({ status: 'ERROR', command: { name: 'usage', data: { groups: [] } } })), null);
  assert.equal(parseAntigravityCliLimits(JSON.stringify({ groups: [{ buckets: [{ remaining_fraction: 0.5 }] }] })), null);
});

test('parseAntigravityPlan and parseAntigravityLegacyLimits handle GetUserStatus fallback', () => {
  const status = {
    userStatus: {
      planStatus: { planInfo: { planName: 'Google AI Ultra' } },
      cascadeModelConfigData: {
        clientModelConfigs: [
          { label: 'Gemini 3 Pro', quotaInfo: { remainingFraction: 0.65, resetTime: '2026-12-31T08:00:00Z' } },
        ],
      },
    },
  };
  assert.equal(parseAntigravityPlan(status), 'Google AI Ultra');
  const legacy = parseAntigravityLegacyLimits(status);
  assert.equal(legacy.length, 1);
  assert.equal(legacy[0].label, 'Gemini 3 Pro');
  assert.equal(legacy[0].remainingPct, 65);
});

test('readAntigravityEndpoints communicates with local loopback Connect-RPC server', async () => {
  const seenHeaders = [];
  const server = http.createServer((req, res) => {
    seenHeaders.push({ url: req.url, csrf: req.headers['x-codeium-csrf-token'], proto: req.headers['connect-protocol-version'] });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    if (req.url.endsWith('/RetrieveUserQuotaSummary')) {
      res.end(JSON.stringify({
        response: {
          groups: [{
            name: 'Gemini Models',
            buckets: [{ id: 'gemini-5h', window: '5h', remaining: { remainingFraction: 0.85 } }],
          }],
        },
      }));
    } else if (req.url.endsWith('/GetUserStatus')) {
      res.end(JSON.stringify({ userStatus: { userTier: { name: 'Pro Tier' } } }));
    } else {
      res.writeHead(404);
      res.end();
    }
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const result = await readAntigravityEndpoints([
      { scheme: 'http', host: '127.0.0.1', port, csrfToken: 'test-token-123' },
    ]);
    assert.ok(result);
    assert.equal(result.source, 'local-daemon');
    assert.equal(result.planName, 'Pro Tier');
    assert.equal(result.limits.length, 1);
    assert.equal(result.limits[0].remainingPct, 85);
    assert.equal(seenHeaders[0].csrf, 'test-token-123');
    assert.equal(seenHeaders[0].proto, '1');
  } finally {
    server.close();
  }
});

test('readAntigravityCli applies version gating and prefers valid JSON stdout over stderr auth wording', async () => {
  // Unsupported < 1.1.11 never runs usage command
  let calls = 0;
  const oldRes = await readAntigravityCli('agy', {
    runProcess: async () => {
      calls++;
      return { exitCode: 0, stdout: '1.0.0\n', stderr: '', authRequired: false, timedOut: false };
    },
  });
  assert.equal(oldRes.outcome, 'unavailable');
  assert.equal(calls, 1);

  // >= 1.5.22 uses `usage --json` and accepts valid JSON even if stderr has auth text (#1535)
  const seenArgs = [];
  const newRes = await readAntigravityCli('agy', {
    runProcess: async (_cli, args, { env }) => {
      seenArgs.push(args);
      assert.equal(env.AGY_CLI_DISABLE_AUTO_UPDATE, 'true');
      assert.equal(env.BROWSER, 'false');
      if (args[0] === '--version') {
        return { exitCode: 0, stdout: '1.5.30\n', stderr: '', authRequired: false, timedOut: false };
      }
      return {
        exitCode: 0,
        stdout: JSON.stringify({
          status: 'SUCCESS',
          command: {
            name: 'usage',
            data: { groups: [{ name: 'Gemini Models', buckets: [{ id: 'g-5h', window: '5h', remaining_fraction: 0.92 }] }] },
          },
        }),
        stderr: 'Authentication required warning on stderr',
        authRequired: false,
        timedOut: false,
      };
    },
  });
  assert.deepEqual(seenArgs[1], ['usage', '--json']);
  assert.equal(newRes.outcome, 'ok');
  assert.equal(newRes.data.limits[0].remainingPct, 92);

  // 1.5.21 uses legacy print mode
  const legacyArgs = [];
  await readAntigravityCli('agy', {
    runProcess: async (_cli, args) => {
      legacyArgs.push(args);
      return args[0] === '--version'
        ? { exitCode: 0, stdout: '1.5.21', stderr: '', authRequired: false, timedOut: false }
        : { exitCode: 1, stdout: '', stderr: 'Please visit the URL to log in', authRequired: true, timedOut: false };
    },
  });
  assert.deepEqual(legacyArgs[1], ['-p', '/usage', '--output-format', 'json', '--print-timeout', '15s']);
});

test('backoff timing and retained cache on subsequent failure', async () => {
  assert.equal(isAntigravityCliDue(0, 5_000), true);
  assert.equal(isAntigravityCliDue(1_000, 1_000 + CLI_RETRY_MS - 1), false);
  assert.equal(isAntigravityCliDue(1_000, 1_000 + CLI_RETRY_MS), true);

  let misses = 0;
  const delays = [];
  for (let i = 0; i < 6; i++) {
    const next = nextAntigravityDelayMs(false, false, misses);
    delays.push(next.delayMs);
    misses = next.absentMisses;
  }
  assert.deepEqual(delays, [30_000, 60_000, 120_000, 240_000, ABSENT_MAX_BACKOFF_MS, ABSENT_MAX_BACKOFF_MS]);

  let persisted = {};
  let now = 1_000_000;
  let cliCalls = 0;

  // First call succeeds via daemon
  const ok = await getLiveAntigravityQuota({
    config: { enableLiveQuota: true, liveQuotaStrategy: 'daemon-first', liveQuotaRefreshSec: 60 },
    deps: {
      clock: () => now,
      readState: () => ({ ...persisted }),
      writeState: (s) => { persisted = JSON.parse(JSON.stringify(s)); },
      findEndpoints: () => [{ scheme: 'http', host: '127.0.0.1', port: 9999, csrfToken: 'tok' }],
      readEndpoints: async () => ({
        source: 'local-daemon',
        planName: 'Pro',
        limits: [{ id: 'g-5h', group: 'Gemini', label: '5-hour (Gemini)', windowType: '5h', remainingPct: 80, usedPct: 20, resetAt: null }],
      }),
      findCli: () => null,
      isInstalled: () => true,
    },
  });
  assert.equal(ok.status, 'ok');
  assert.equal(ok.limits[0].remainingPct, 80);

  // Within 60s returns cached without re-probing
  now += 15_000;
  const cached = await getLiveAntigravityQuota({
    config: { enableLiveQuota: true, liveQuotaStrategy: 'daemon-first', liveQuotaRefreshSec: 60 },
    deps: {
      clock: () => now,
      readState: () => ({ ...persisted }),
      writeState: (s) => { persisted = JSON.parse(JSON.stringify(s)); },
      findEndpoints: () => { throw new Error('should use cache'); },
    },
  });
  assert.equal(cached.status, 'cached');

  // After 60s daemon fails and CLI requires auth -> retains lastGood limits + enters 30m CLI backoff
  now += 65_000;
  const stale = await getLiveAntigravityQuota({
    config: { enableLiveQuota: true, liveQuotaStrategy: 'daemon-first', liveQuotaRefreshSec: 60 },
    deps: {
      clock: () => now,
      readState: () => ({ ...persisted }),
      writeState: (s) => { persisted = JSON.parse(JSON.stringify(s)); },
      findEndpoints: () => [],
      findCli: () => '/usr/local/bin/agy',
      readCli: async () => {
        cliCalls++;
        return { outcome: 'auth_required', data: null, reason: 'Not signed in' };
      },
      isInstalled: () => true,
    },
  });
  assert.equal(cliCalls, 1);
  assert.equal(stale.stale, true);
  assert.equal(stale.limits[0].remainingPct, 80);
  assert.equal(stale.status, 'backoff');

  // Manual force refresh within 60s cooldown must NOT re-run CLI (#861)
  now += CLI_MANUAL_COOLDOWN_MS - 1_000;
  await getLiveAntigravityQuota({
    force: true,
    config: { enableLiveQuota: true, liveQuotaStrategy: 'daemon-first', liveQuotaRefreshSec: 60 },
    deps: {
      clock: () => now,
      readState: () => ({ ...persisted }),
      writeState: (s) => { persisted = JSON.parse(JSON.stringify(s)); },
      findEndpoints: () => [],
      findCli: () => '/usr/local/bin/agy',
      readCli: async () => {
        cliCalls++;
        return { outcome: 'auth_required', data: null };
      },
      isInstalled: () => true,
    },
  });
  assert.equal(cliCalls, 1);
});

test('isAntigravityAuthPrompt ignores JSON stdout unless allowJson is set', () => {
  assert.equal(isAntigravityAuthPrompt('{"error":"Authentication required"}'), false);
  assert.equal(isAntigravityAuthPrompt('{"error":"Authentication required"}', { allowJson: true }), true);
  assert.equal(isAntigravityAuthPrompt('Please visit the URL to log in'), true);
});

test('isProcessAlive treats EPERM and non-positive PIDs as not owned / not alive', () => {
  assert.equal(isProcessAlive(0), false);
  assert.equal(isProcessAlive(-1), false);
  assert.equal(
    isProcessAlive(4242, () => {
      const err = new Error('operation not permitted');
      err.code = 'EPERM';
      throw err;
    }),
    false
  );
  assert.equal(
    isProcessAlive(4242, () => {
      const err = new Error('no such process');
      err.code = 'ESRCH';
      throw err;
    }),
    false
  );
  assert.equal(isProcessAlive(4242, () => true), true);
});

test('readAntigravityEndpoints does not resend live csrfToken to HTTP fallback after HTTPS responded', async () => {
  const probed = [];
  const res = await readAntigravityEndpoints(
    [
      { scheme: 'https', host: '127.0.0.1', port: 49885, csrfToken: 'live-secret-token' },
      { scheme: 'http', host: '127.0.0.1', port: 4400, csrfToken: 'live-secret-token' },
    ],
    {
      postRpc: async (ep, method) => {
        probed.push(`${ep.scheme}:${ep.port}:${method}`);
        // Simulate live HTTPS daemon returning empty quota buckets (e.g., raw API key)
        if (ep.scheme === 'https') return { response: { groups: [] } };
        throw new Error('should not fall back to plaintext HTTP with same csrfToken');
      },
    }
  );
  assert.equal(res, null);
  assert.deepEqual(probed, [
    'https:49885:RetrieveUserQuotaSummary',
    'https:49885:GetUserStatus',
  ]);
});

test('getAntigravityCliCandidates ignores relative PATH entries and prioritizes ~/.gemini/bin', () => {
  const candidates = getAntigravityCliCandidates({
    platform: 'darwin',
    home: '/Users/tester',
    envPath: '.:relative/bin:/usr/local/bin:/opt/homebrew/bin',
  });
  assert.equal(candidates[0], path.posix.join('/Users/tester', '.gemini', 'bin', 'agy'));
  assert.equal(candidates.includes('agy'), false);
  assert.equal(candidates.some((p) => p.startsWith('relative')), false);
  assert.ok(candidates.includes('/usr/local/bin/agy'));
});

test('getAntigravityCliCandidates strips Windows PATH quotes and uses win32 separators', () => {
  const candidates = getAntigravityCliCandidates({
    platform: 'win32',
    home: 'C:\\Users\\tester',
    localAppData: 'C:\\Users\\tester\\AppData\\Local',
    envPath: '"C:\\Program Files\\agy\\bin";C:\\Tools;relative\\dir',
  });
  assert.equal(candidates[0], 'C:\\Users\\tester\\.gemini\\bin\\agy.exe');
  assert.ok(candidates.includes('C:\\Users\\tester\\AppData\\Local\\agy\\bin\\agy.exe'));
  assert.ok(candidates.includes('C:\\Program Files\\agy\\bin\\agy.exe'));
  assert.ok(candidates.includes('C:\\Tools\\agy.exe'));
  assert.equal(candidates.some((p) => p.includes('"') || p.startsWith('relative')), false);
});

test('getLiveAntigravityQuota does not serve empty cached limits and deduplicates concurrent probes', async () => {
  const now = 2_000_000;
  let probeCalls = 0;

  // 1. Fresh cache with empty limits must NOT return { status: 'cached', limits: [] }
  const emptyCachedRes = await getLiveAntigravityQuota({
    dataDir: '/tmp/ag-empty-cache-test',
    config: { enableLiveQuota: true, liveQuotaStrategy: 'daemon-only', liveQuotaRefreshSec: 60 },
    deps: {
      clock: () => now,
      readState: () => ({ lastGood: { source: 'local-daemon', fetchedAt: now - 5_000, limits: [] } }),
      writeState: () => {},
      findEndpoints: () => [{ scheme: 'http', host: '127.0.0.1', port: 9999, csrfToken: 'tok' }],
      readEndpoints: async () => {
        probeCalls += 1;
        return {
          source: 'local-daemon',
          planName: 'Pro',
          limits: [{ id: 'g-5h', group: 'Gemini', label: '5-hour (Gemini)', windowType: '5h', remainingPct: 90, usedPct: 10, resetAt: null }],
        };
      },
      findCli: () => null,
      isInstalled: () => true,
    },
  });
  assert.equal(probeCalls, 1);
  assert.equal(emptyCachedRes.status, 'ok');
  assert.equal(emptyCachedRes.limits.length, 1);

  // 2. Two concurrent calls for the same dataDir share one in-flight probe
  let concurrentProbes = 0;
  const makeDeps = () => ({
    clock: () => now,
    readState: () => ({}),
    writeState: () => {},
    findEndpoints: () => [{ scheme: 'http', host: '127.0.0.1', port: 9999, csrfToken: 'tok' }],
    readEndpoints: async () => {
      concurrentProbes += 1;
      await new Promise((r) => setTimeout(r, 40));
      return {
        source: 'local-daemon',
        planName: 'Pro',
        limits: [{ id: 'g-5h', group: 'Gemini', label: '5-hour (Gemini)', windowType: '5h', remainingPct: 77, usedPct: 23, resetAt: null }],
      };
    },
    findCli: () => null,
    isInstalled: () => true,
  });

  const [r1, r2] = await Promise.all([
    getLiveAntigravityQuota({
      dataDir: '/tmp/ag-dedup-test',
      config: { enableLiveQuota: true, liveQuotaStrategy: 'daemon-only', liveQuotaRefreshSec: 60 },
      deps: makeDeps(),
    }),
    getLiveAntigravityQuota({
      dataDir: '/tmp/ag-dedup-test',
      config: { enableLiveQuota: true, liveQuotaStrategy: 'daemon-only', liveQuotaRefreshSec: 60 },
      deps: makeDeps(),
    }),
  ]);
  assert.equal(concurrentProbes, 1);
  assert.equal(r1.limits[0].remainingPct, 77);
  assert.equal(r2.limits[0].remainingPct, 77);

  // 3. Equivalent unnormalized dataDir paths still deduplicate
  let normProbes = 0;
  const makeNormDeps = () => ({
    clock: () => now,
    readState: () => ({}),
    writeState: () => {},
    findEndpoints: () => [{ scheme: 'http', host: '127.0.0.1', port: 9999, csrfToken: 'tok' }],
    readEndpoints: async () => {
      normProbes += 1;
      await new Promise((r) => setTimeout(r, 30));
      return {
        source: 'local-daemon',
        planName: 'Pro',
        limits: [{ id: 'g-5h', group: 'Gemini', label: '5-hour (Gemini)', windowType: '5h', remainingPct: 66, usedPct: 34, resetAt: null }],
      };
    },
    findCli: () => null,
    isInstalled: () => true,
  });
  await Promise.all([
    getLiveAntigravityQuota({
      dataDir: path.join(os.tmpdir(), 'ag-norm-dedup', '.', 'data'),
      config: { enableLiveQuota: true, liveQuotaStrategy: 'daemon-only', liveQuotaRefreshSec: 60 },
      deps: makeNormDeps(),
    }),
    getLiveAntigravityQuota({
      dataDir: path.join(os.tmpdir(), 'ag-norm-dedup', 'data'),
      config: { enableLiveQuota: true, liveQuotaStrategy: 'daemon-only', liveQuotaRefreshSec: 60 },
      deps: makeNormDeps(),
    }),
  ]);
  assert.equal(normProbes, 1);
});
