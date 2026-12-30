import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const INSTALLER = path.join(REPO_ROOT, 'install.mjs');

function runInstaller(args, env) {
  const res = spawnSync(process.execPath, [INSTALLER, ...args], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
    env,
  });
  if (res.error) throw res.error;
  assert.equal(res.status, 0, `install.mjs ${args.join(' ')} exited with ${res.status}`);
}

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-ci-smoke-'));
const fakeHome = path.join(tmpRoot, 'home');
fs.mkdirSync(fakeHome, { recursive: true });
const isolatedEnv = {
  ...process.env,
  HOME: fakeHome,
  USERPROFILE: fakeHome,
};
const targetDir = path.join(tmpRoot, 'usage-dashboard');
const mcpCfgPath = path.join(targetDir, 'mcp_config.json');
const userCfgPath = path.join(targetDir, '.data', 'config.json');

try {
  // 1. Fresh install
  runInstaller([`--dir=${targetDir}`, '--lang=en', '--strategy=daemon-first'], isolatedEnv);
  assert.equal(fs.existsSync(mcpCfgPath), true, 'mcp_config.json should exist');
  assert.equal(fs.existsSync(userCfgPath), true, '.data/config.json should exist');
  assert.equal(JSON.parse(fs.readFileSync(userCfgPath, 'utf8')).language, 'en');

  // 2. Upgrade without --force-config preserves existing language
  runInstaller([`--dir=${targetDir}`, '--lang=zh-TW'], isolatedEnv);
  assert.equal(
    JSON.parse(fs.readFileSync(userCfgPath, 'utf8')).language,
    'en',
    'Upgrade without --force-config must preserve existing language'
  );

  // 3. Upgrade with --force-config updates language
  runInstaller([`--dir=${targetDir}`, '--lang=zh-TW', '--force-config'], isolatedEnv);
  assert.equal(
    JSON.parse(fs.readFileSync(userCfgPath, 'utf8')).language,
    'zh-TW',
    'Upgrade with --force-config must update language'
  );

  // 4. Uninstall preserves .data/
  runInstaller([`--dir=${targetDir}`, '--uninstall'], isolatedEnv);
  assert.equal(fs.existsSync(userCfgPath), true, 'Uninstall without --purge-data must preserve .data/config.json');
  assert.equal(fs.existsSync(mcpCfgPath), false, 'Uninstall must remove mcp_config.json');

  // 5. Uninstall with --purge-data removes everything
  runInstaller([`--dir=${targetDir}`, '--uninstall', '--purge-data'], isolatedEnv);
  assert.equal(fs.existsSync(targetDir), false, 'Uninstall with --purge-data must remove target directory');

  console.log('\nCross-platform installer smoke test passed!');
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}
