import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  saveConfig,
  getUsageSummary,
  getConversationDetails,
} from '../usage-store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');

function writeTranscript(brainDir, convId, lines) {
  const logDir = path.join(brainDir, convId, '.system_generated', 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  fs.writeFileSync(
    path.join(logDir, 'transcript.jsonl'),
    `${lines.map((l) => JSON.stringify(l)).join('\n')}\n`,
    'utf8'
  );
}

test('privacyMode redacts conversation titles server-side in summary and details', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-privacy-test-'));
  const dataDir = path.join(tmp, '.data');
  const brainDir = path.join(tmp, 'brain');
  try {
    const nowIso = new Date().toISOString();
    writeTranscript(brainDir, 'conv-secret', [
      { type: 'USER_INPUT', created_at: nowIso, content: '<USER_REQUEST>Top secret acquisition deal</USER_REQUEST>' },
      {
        type: 'PLANNER_RESPONSE',
        created_at: nowIso,
        step_index: '<img src=x onerror=alert(1)>',
        model: 'gemini-3-pro',
        input_tokens: 100,
        cache_read_tokens: 50,
        output_tokens: 25,
        tool_calls: [{ name: 'read_file' }],
      },
    ]);

    saveConfig(dataDir, { privacyMode: true });
    const brainRoots = [{ source: 'app', dir: brainDir }];

    const summary = getUsageSummary({ dataDir, range: '24h', source: 'app', brainRoots });
    assert.equal(summary.conversations.length, 1);
    assert.equal(summary.conversations[0].title, '');
    assert.equal(JSON.stringify(summary).includes('Top secret acquisition'), false);

    const details = getConversationDetails('app:conv-secret', dataDir, { brainRoots });
    assert.equal(details.title, '');
    assert.equal(details.steps.length, 1);
    // Non-numeric step_index must be coerced to 0 (prevents HTML injection sink)
    assert.equal(details.steps[0].stepIndex, 0);
    assert.equal(typeof details.steps[0].stepIndex, 'number');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('getConversationDetails blocks path traversal and escaping symlinks', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-traversal-test-'));
  const brainDir = path.join(tmp, 'brain');
  const outsideDir = path.join(tmp, 'outside');
  fs.mkdirSync(brainDir, { recursive: true });
  fs.mkdirSync(path.join(outsideDir, '.system_generated', 'logs'), { recursive: true });
  fs.writeFileSync(
    path.join(outsideDir, '.system_generated', 'logs', 'transcript.jsonl'),
    `${JSON.stringify({ type: 'USER_INPUT', content: 'outside secret' })}\n`,
    'utf8'
  );

  try {
    const brainRoots = [{ source: 'app', dir: brainDir }];
    assert.equal(getConversationDetails('app:../outside', null, { brainRoots }).error, 'Conversation not found');
    assert.equal(getConversationDetails('app:.', null, { brainRoots }).error, 'Conversation not found');
    assert.equal(getConversationDetails('app:a/b', null, { brainRoots }).error, 'Conversation not found');

    if (process.platform !== 'win32') {
      fs.symlinkSync(outsideDir, path.join(brainDir, 'linked-outside'));
      const res = getConversationDetails('app:linked-outside', null, { brainRoots });
      assert.equal(res.error, 'Conversation not found');
      assert.deepEqual(res.steps, []);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('scanTranscripts ignores symlinked transcript.jsonl escaping brain root', () => {
  if (process.platform === 'win32') return;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-scan-symlink-test-'));
  const dataDir = path.join(tmp, '.data');
  const brainDir = path.join(tmp, 'brain');
  const outsideDir = path.join(tmp, 'outside');
  const logDir = path.join(brainDir, 'conv-link', '.system_generated', 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  fs.mkdirSync(outsideDir, { recursive: true });
  const outsideFile = path.join(outsideDir, 'secret.jsonl');
  const nowIso = new Date().toISOString();
  fs.writeFileSync(
    outsideFile,
    `${JSON.stringify({ type: 'USER_INPUT', created_at: nowIso, content: '<USER_REQUEST>Outside private secret</USER_REQUEST>' })}\n${JSON.stringify({ type: 'PLANNER_RESPONSE', created_at: nowIso, step_index: 1, model: 'gemini-3-pro', input_tokens: 999, cache_read_tokens: 0, output_tokens: 1 })}\n`,
    'utf8'
  );
  fs.symlinkSync(outsideFile, path.join(logDir, 'transcript.jsonl'));

  try {
    const brainRoots = [{ source: 'app', dir: brainDir }];
    const summary = getUsageSummary({ dataDir, range: 'all', source: 'all', brainRoots });
    assert.equal(summary.conversations.length, 0);
    assert.equal(summary.summary.totalTokens, 0);
    assert.equal(JSON.stringify(summary).includes('Outside private secret'), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('install.mjs --uninstall refuses to delete an unrecognized directory', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-uninstall-guard-'));
  const sentinel = path.join(tmp, 'important.txt');
  fs.writeFileSync(sentinel, 'do-not-delete', 'utf8');
  try {
    const res = spawnSync(
      process.execPath,
      [path.join(REPO_ROOT, 'install.mjs'), `--dir=${tmp}`, '--uninstall', '--purge-data'],
      { encoding: 'utf8' }
    );
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /Refusing to uninstall/);
    assert.equal(fs.existsSync(sentinel), true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('install.mjs refuses to install into source plugin directory and does not mis-expand ~username', () => {
  const sourcePluginDir = path.join(REPO_ROOT, 'plugin');
  const selfInstall = spawnSync(
    process.execPath,
    [path.join(REPO_ROOT, 'install.mjs'), `--dir=${sourcePluginDir}`, '--dry-run'],
    { encoding: 'utf8' }
  );
  assert.notEqual(selfInstall.status, 0);
  assert.match(selfInstall.stderr, /Refusing to install/i);
  assert.equal(fs.existsSync(path.join(sourcePluginDir, 'src')), true);

  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-tilde-home-'));
  const tmpCwd = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-tilde-cwd-'));
  const realTmpCwd = fs.realpathSync(tmpCwd);
  try {
    const tildeRes = spawnSync(
      process.execPath,
      [path.join(REPO_ROOT, 'install.mjs'), '--dir=~notahome', '--dry-run'],
      {
        cwd: realTmpCwd,
        encoding: 'utf8',
        env: { ...process.env, HOME: tmpHome, USERPROFILE: tmpHome },
      }
    );
    assert.equal(tildeRes.status, 0);
    const out = process.platform === 'win32' ? tildeRes.stdout.toLowerCase() : tildeRes.stdout;
    const unexpected = path.join(tmpHome, 'notahome');
    const expected = path.resolve(realTmpCwd, '~notahome');
    assert.equal(out.includes(process.platform === 'win32' ? unexpected.toLowerCase() : unexpected), false);
    assert.ok(out.includes(process.platform === 'win32' ? expected.toLowerCase() : expected));
  } finally {
    fs.rmSync(tmpHome, { recursive: true, force: true });
    fs.rmSync(tmpCwd, { recursive: true, force: true });
  }
});

test('install.mjs blocks symlinked paths targeting source plugin directory on install and uninstall', () => {
  if (process.platform === 'win32') return;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-repo-symlink-'));
  const repoLink = path.join(tmp, 'repo-link');
  fs.symlinkSync(REPO_ROOT, repoLink);
  try {
    const installRes = spawnSync(
      process.execPath,
      [path.join(REPO_ROOT, 'install.mjs'), `--dir=${path.join(repoLink, 'plugin')}`, '--dry-run'],
      { encoding: 'utf8' }
    );
    assert.notEqual(installRes.status, 0);
    assert.match(installRes.stderr, /Refusing to install/i);

    const uninstallRes = spawnSync(
      process.execPath,
      [path.join(REPO_ROOT, 'install.mjs'), `--dir=${path.join(repoLink, 'plugin')}`, '--uninstall', '--dry-run'],
      { encoding: 'utf8' }
    );
    assert.notEqual(uninstallRes.status, 0);
    assert.match(uninstallRes.stderr, /Refusing to uninstall/i);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
