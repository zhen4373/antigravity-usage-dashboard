#!/usr/bin/env node
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_PLUGIN_DIR = path.join(__dirname, 'plugin');
const DEFAULT_PLUGIN_DIR = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'usage-dashboard');

const VALID_LANGS = new Set(['en', 'zh-TW', 'zh-CN']);
const VALID_STRATEGIES = new Set(['daemon-first', 'cli-first', 'daemon-only', 'cli-only', 'disabled']);

const COPY_FILES = [
  'plugin.json',
  'package.json',
  'package-lock.json',
  'server.mjs',
  'usage-store.mjs',
  'antigravity-quota.mjs',
  'build-ui.mjs',
  'app.html',
];

const COPY_DIRS = ['assets', 'src', 'tests'];

function printHelp() {
  console.log(`Antigravity Usage Dashboard Installer

Usage:
  node install.mjs [options]

Options:
  --dir=<path>           Install location (default: ${DEFAULT_PLUGIN_DIR})
  --lang=<code>          Initial UI language: en | zh-TW | zh-CN
  --strategy=<mode>      Live quota strategy: daemon-first | cli-first | daemon-only | cli-only | disabled
  --limit-5h=<M>         Default Rolling 5h limit in millions of tokens (default: 20)
  --limit-7d=<M>         Default Rolling 7d limit in millions of tokens (default: 100)
  --force-config         Apply --lang/--strategy/--limit-* even if .data/config.json already exists
  --rebuild              Install devDependencies and rebuild app.html locally via esbuild
  --node-cmd=<path>      Node executable written to mcp_config.json (default: current node path)
  --skip-verify          Skip post-install MCP stdio handshake check
  --dry-run              Preview planned actions without modifying disk
  --uninstall            Remove installed plugin files (preserves .data/ unless --purge-data is set)
  --purge-data           With --uninstall, also delete .data/ settings and cached state
  -h, --help             Show this help message
`);
}

function parseArgs(argv) {
  const opts = {
    dir: DEFAULT_PLUGIN_DIR,
    lang: null,
    strategy: null,
    limit5h: null,
    limit7d: null,
    forceConfig: false,
    rebuild: false,
    nodeCmd: process.execPath,
    skipVerify: false,
    dryRun: false,
    uninstall: false,
    purgeData: false,
    help: false,
  };

  for (const raw of argv) {
    if (raw === '-h' || raw === '--help') {
      opts.help = true;
    } else if (raw === '--force-config') {
      opts.forceConfig = true;
    } else if (raw === '--rebuild') {
      opts.rebuild = true;
    } else if (raw === '--skip-verify') {
      opts.skipVerify = true;
    } else if (raw === '--dry-run') {
      opts.dryRun = true;
    } else if (raw === '--uninstall') {
      opts.uninstall = true;
    } else if (raw === '--purge-data') {
      opts.purgeData = true;
    } else if (raw.startsWith('--dir=')) {
      const val = raw.slice('--dir='.length).trim();
      if (!val) throw new Error('--dir cannot be empty');
      if (val === '~') {
        opts.dir = os.homedir();
      } else if (val.startsWith('~/') || val.startsWith('~\\')) {
        opts.dir = path.join(os.homedir(), val.slice(2));
      } else {
        opts.dir = path.resolve(val);
      }
    } else if (raw.startsWith('--lang=')) {
      const val = raw.slice('--lang='.length).trim();
      if (!VALID_LANGS.has(val)) {
        throw new Error(`Unsupported --lang="${val}". Expected one of: en, zh-TW, zh-CN`);
      }
      opts.lang = val;
    } else if (raw.startsWith('--strategy=')) {
      const val = raw.slice('--strategy='.length).trim();
      if (!VALID_STRATEGIES.has(val)) {
        throw new Error(`Unsupported --strategy="${val}". Expected one of: daemon-first, cli-first, daemon-only, cli-only, disabled`);
      }
      opts.strategy = val;
    } else if (raw.startsWith('--limit-5h=')) {
      const n = Number(raw.slice('--limit-5h='.length));
      if (!Number.isFinite(n) || n <= 0) throw new Error('--limit-5h must be a positive number (in millions)');
      opts.limit5h = Math.round(n * 1_000_000);
    } else if (raw.startsWith('--limit-7d=')) {
      const n = Number(raw.slice('--limit-7d='.length));
      if (!Number.isFinite(n) || n <= 0) throw new Error('--limit-7d must be a positive number (in millions)');
      opts.limit7d = Math.round(n * 1_000_000);
    } else if (raw.startsWith('--node-cmd=')) {
      const val = raw.slice('--node-cmd='.length).trim();
      if (!val) throw new Error('--node-cmd cannot be empty');
      opts.nodeCmd = val;
    } else {
      throw new Error(`Unknown option: ${raw}`);
    }
  }

  return opts;
}

function checkNodeVersion() {
  const major = Number(process.versions.node.split('.')[0]);
  if (!Number.isFinite(major) || major < 20) {
    throw new Error(`Node.js v20+ is required (detected v${process.versions.node}).`);
  }
}

function readJsonSafe(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function runCommand(cmd, args, cwd) {
  const isWin = process.platform === 'win32';
  const result = spawnSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    shell: isWin && cmd.toLowerCase().endsWith('.cmd'),
  });
  if (result.error) {
    throw result.error;
  }
  return result.status ?? 1;
}

function copyPluginFiles(targetDir) {
  fs.mkdirSync(targetDir, { recursive: true });

  for (const file of COPY_FILES) {
    const src = path.join(SOURCE_PLUGIN_DIR, file);
    if (!fs.existsSync(src)) {
      if (file === 'app.html') continue;
      throw new Error(`Missing required source file: ${src}`);
    }
    fs.copyFileSync(src, path.join(targetDir, file));
  }

  for (const dir of COPY_DIRS) {
    const srcDir = path.join(SOURCE_PLUGIN_DIR, dir);
    const dstDir = path.join(targetDir, dir);
    if (!fs.existsSync(srcDir)) continue;
    fs.rmSync(dstDir, { recursive: true, force: true });
    fs.cpSync(srcDir, dstDir, { recursive: true });
  }

  // Remove obsolete bash wrapper from legacy installs so mcp_config.json uses node directly
  const legacyWrapper = path.join(targetDir, 'run-server');
  if (fs.existsSync(legacyWrapper)) {
    fs.rmSync(legacyWrapper, { force: true });
  }
}

function installDependencies(targetDir, rebuild) {
  const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const hasLock = fs.existsSync(path.join(targetDir, 'package-lock.json'));
  const baseArgs = hasLock ? ['ci', '--no-audit', '--no-fund'] : ['install', '--no-audit', '--no-fund'];
  if (!rebuild) {
    baseArgs.push('--omit=dev', '--ignore-scripts');
  }

  console.log(`\nInstalling ${rebuild ? 'all' : 'runtime'} dependencies in ${targetDir}...`);
  const code = runCommand(npmBin, baseArgs, targetDir);
  if (code !== 0) {
    throw new Error(
      hasLock
        ? `Dependency installation failed (npm ci exited ${code}). Refusing to fall back to npm install to preserve lockfile integrity.`
        : `Dependency installation failed with exit code ${code}.`
    );
  }

  const appHtmlPath = path.join(targetDir, 'app.html');
  if (rebuild || !fs.existsSync(appHtmlPath)) {
    console.log('\nRebuilding app.html via esbuild...');
    let buildCode = runCommand(process.execPath, ['build-ui.mjs'], targetDir);
    if (buildCode !== 0) {
      const esbuildInstall = path.join(targetDir, 'node_modules', 'esbuild', 'install.js');
      if (fs.existsSync(esbuildInstall)) {
        console.log('Running esbuild postinstall helper and retrying build...');
        runCommand(process.execPath, [esbuildInstall], targetDir);
        buildCode = runCommand(process.execPath, ['build-ui.mjs'], targetDir);
      }
    }
    if (buildCode !== 0) {
      throw new Error(`UI build failed with exit code ${buildCode}.`);
    }
  }
}

function buildMcpConfig(targetDir, nodeCmd) {
  const serverPath = path.resolve(targetDir, 'server.mjs');
  const dataDir = path.resolve(targetDir, '.data');
  return {
    mcpServers: {
      dashboard: {
        command: nodeCmd,
        args: [serverPath, `--data_dir=${dataDir}`],
      },
    },
  };
}

function writeInitialConfig(targetDir, opts) {
  const hasOverrides = Boolean(opts.lang || opts.strategy || opts.limit5h || opts.limit7d);
  if (!hasOverrides) return;

  const dataDir = path.join(targetDir, '.data');
  const cfgPath = path.join(dataDir, 'config.json');
  const exists = fs.existsSync(cfgPath);

  if (exists && !opts.forceConfig) {
    console.log('Preserving existing .data/config.json (pass --force-config to override).');
    return;
  }

  const current = exists ? (readJsonSafe(cfgPath) || {}) : {};
  const next = { ...current };
  if (opts.lang) next.language = opts.lang;
  if (opts.strategy === 'disabled') {
    next.enableLiveQuota = false;
  } else if (opts.strategy) {
    next.enableLiveQuota = true;
    next.liveQuotaStrategy = opts.strategy;
  }
  if (opts.limit5h) next.rolling5hLimit = opts.limit5h;
  if (opts.limit7d) next.rolling7dLimit = opts.limit7d;

  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const tmpPath = path.join(dataDir, `config.json.${process.pid}.${Date.now()}.${crypto.randomBytes(6).toString('hex')}.tmp`);
  try {
    fs.writeFileSync(tmpPath, `${JSON.stringify(next, null, 2)}\n`, {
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
  console.log(`Updated ${cfgPath}`);
}

function verifyMcpHandshake(targetDir) {
  return new Promise((resolve, reject) => {
    const serverPath = path.resolve(targetDir, 'server.mjs');
    const dataDir = path.resolve(targetDir, '.data');
    const child = spawn(process.execPath, [serverPath, `--data_dir=${dataDir}`], {
      cwd: targetDir,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });

    const responses = new Map();
    let stdoutBuf = '';
    let stderrBuf = '';

    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`MCP handshake timed out. stderr: ${stderrBuf.trim() || '(empty)'}`));
    }, 10_000);

    const cleanup = () => {
      clearTimeout(timer);
      try {
        if (!child.killed) child.kill('SIGTERM');
      } catch {
        // ignore
      }
    };

    child.stderr.on('data', (chunk) => {
      if (stderrBuf.length < 4096) stderrBuf += chunk.toString('utf8');
    });

    child.stdout.on('data', (chunk) => {
      stdoutBuf += chunk.toString('utf8');
      const lines = stdoutBuf.split('\n');
      stdoutBuf = lines.pop() || '';
      for (const line of lines) {
        if (!line.trim()) continue;
        let msg;
        try {
          msg = JSON.parse(line);
        } catch {
          continue;
        }
        if (msg.id) responses.set(msg.id, msg);
        if (responses.has(1) && responses.has(2) && responses.has(3)) {
          cleanup();
          try {
            const init = responses.get(1)?.result;
            const tools = responses.get(2)?.result?.tools || [];
            const resources = responses.get(3)?.result?.resources || [];

            if (init?.serverInfo?.name !== 'usage-dashboard') {
              throw new Error(`Unexpected server name: ${init?.serverInfo?.name}`);
            }
            const names = new Set(tools.map((t) => t.name));
            for (const reqTool of ['open_usage_dashboard', 'get_usage_data', 'get_live_quota', 'save_quota_config', 'get_conversation_details']) {
              if (!names.has(reqTool)) throw new Error(`Missing required MCP tool: ${reqTool}`);
            }
            const uiRes = resources.find((r) => r.uri === 'ui://usage-dashboard/app.html');
            if (!uiRes || uiRes.mimeType !== 'text/html;profile=mcp-app') {
              throw new Error('Missing ui://usage-dashboard/app.html MCP App resource');
            }
            resolve({ toolCount: tools.length, uiUri: uiRes.uri });
          } catch (err) {
            reject(err);
          }
          return;
        }
      }
    });

    child.on('error', (err) => {
      cleanup();
      reject(err);
    });

    child.on('close', (code) => {
      if (!responses.has(3)) {
        cleanup();
        reject(new Error(`MCP server exited early (code ${code}). stderr: ${stderrBuf.trim() || '(empty)'}`));
      }
    });

    const messages = [
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'installer-verify', version: '1.0' } } },
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
      { jsonrpc: '2.0', id: 3, method: 'resources/list', params: {} },
    ];
    for (const m of messages) {
      child.stdin.write(`${JSON.stringify(m)}\n`);
    }
  });
}

function canonicalPath(p) {
  let cur = path.resolve(p);
  const tail = [];
  while (!fs.existsSync(cur)) {
    const parent = path.dirname(cur);
    if (parent === cur) break;
    tail.unshift(path.basename(cur));
    cur = parent;
  }
  let base = cur;
  try {
    if (fs.existsSync(cur)) base = fs.realpathSync(cur);
  } catch {
    base = cur;
  }
  const full = tail.length ? path.join(base, ...tail) : base;
  return process.platform === 'win32' ? full.toLowerCase() : full;
}

function assertUninstallTargetSafe(targetDir) {
  const resolved = path.resolve(targetDir);
  const canonTarget = canonicalPath(resolved);
  const canonHome = canonicalPath(os.homedir());
  const canonSource = canonicalPath(SOURCE_PLUGIN_DIR);
  const sep = path.sep;
  if (
    canonTarget === canonHome ||
    path.dirname(canonTarget) === canonTarget ||
    canonTarget === canonSource ||
    canonTarget.startsWith(`${canonSource}${sep}`) ||
    canonSource.startsWith(`${canonTarget}${sep}`)
  ) {
    throw new Error(`Refusing to uninstall from unsafe target directory: ${resolved}`);
  }
  const manifestPath = path.join(resolved, 'plugin.json');
  const manifest = readJsonSafe(manifestPath);
  if (!manifest || manifest.name !== 'usage-dashboard') {
    const entries = fs.readdirSync(resolved);
    const onlyDataDir = entries.length === 1 && entries[0] === '.data' && fs.statSync(path.join(resolved, '.data')).isDirectory();
    if (!onlyDataDir) {
      throw new Error(
        `Refusing to uninstall from ${resolved}: expected plugin.json with "name": "usage-dashboard" (or an already-uninstalled .data/-only directory).`
      );
    }
  }
}

function handleUninstall(opts) {
  const targetDir = path.resolve(opts.dir);
  const canonTarget = canonicalPath(targetDir);
  const canonSource = canonicalPath(SOURCE_PLUGIN_DIR);
  if (canonTarget === canonSource || canonTarget.startsWith(`${canonSource}${path.sep}`)) {
    throw new Error(`Refusing to uninstall from the repository source directory: ${targetDir}`);
  }
  if (!fs.existsSync(targetDir)) {
    console.log(`Nothing to uninstall: ${targetDir} does not exist.`);
    return;
  }

  assertUninstallTargetSafe(targetDir);

  if (opts.dryRun) {
    console.log(`[dry-run] Would uninstall from ${targetDir} (purgeData=${opts.purgeData})`);
    return;
  }

  if (opts.purgeData) {
    fs.rmSync(targetDir, { recursive: true, force: true });
    console.log(`Removed ${targetDir} including .data/.`);
    return;
  }

  // Remove plugin files while preserving .data/ if present
  const entries = fs.readdirSync(targetDir);
  for (const name of entries) {
    if (name === '.data') continue;
    fs.rmSync(path.join(targetDir, name), { recursive: true, force: true });
  }
  const remaining = fs.readdirSync(targetDir);
  if (remaining.length === 0) {
    fs.rmSync(targetDir, { recursive: true, force: true });
    console.log(`Removed ${targetDir}.`);
  } else {
    console.log(`Uninstalled plugin files from ${targetDir} (preserved .data/; pass --purge-data to delete it too).`);
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  checkNodeVersion();

  if (opts.uninstall) {
    handleUninstall(opts);
    return;
  }

  if (!fs.existsSync(path.join(SOURCE_PLUGIN_DIR, 'plugin.json'))) {
    throw new Error(`Source plugin directory not found at ${SOURCE_PLUGIN_DIR}`);
  }

  const targetDir = path.resolve(opts.dir);
  const canonTarget = canonicalPath(targetDir);
  const canonSource = canonicalPath(SOURCE_PLUGIN_DIR);
  if (canonTarget === canonSource || canonTarget.startsWith(`${canonSource}${path.sep}`)) {
    throw new Error(`Refusing to install directly into the repository source directory: ${targetDir}`);
  }
  const srcManifest = readJsonSafe(path.join(SOURCE_PLUGIN_DIR, 'plugin.json')) || {};
  const existingManifest = readJsonSafe(path.join(targetDir, 'plugin.json'));
  const isUpgrade = Boolean(existingManifest);
  const mcpConfig = buildMcpConfig(targetDir, opts.nodeCmd);

  console.log(`${isUpgrade ? 'Upgrading' : 'Installing'} Antigravity Usage Dashboard v${srcManifest.version || '1.2.0'}...`);
  console.log(`  Source: ${SOURCE_PLUGIN_DIR}`);
  console.log(`  Target: ${targetDir}`);
  if (isUpgrade) {
    console.log(`  Existing version: v${existingManifest.version || 'unknown'} (.data/ will be preserved)`);
  }

  if (opts.dryRun) {
    console.log('\n[dry-run] Generated mcp_config.json:');
    console.log(JSON.stringify(mcpConfig, null, 2));
    return;
  }

  copyPluginFiles(targetDir);
  installDependencies(targetDir, opts.rebuild);

  fs.writeFileSync(
    path.join(targetDir, 'mcp_config.json'),
    `${JSON.stringify(mcpConfig, null, 2)}\n`,
    'utf8'
  );
  console.log(`Wrote ${path.join(targetDir, 'mcp_config.json')}`);

  writeInitialConfig(targetDir, opts);

  if (!opts.skipVerify) {
    console.log('\nVerifying MCP server handshake...');
    const verify = await verifyMcpHandshake(targetDir);
    console.log(`Verified MCP server (${verify.toolCount} tools, resource ${verify.uiUri}).`);
  }

  const dirName = path.basename(targetDir);
  console.log(`
Done! Antigravity Usage Dashboard is ready.
- Plugin directory: ${targetDir}
- Antigravity link: [Usage Dashboard](customization://${dirName})
- Next step: Enable or restart "usage-dashboard_dashboard" in Antigravity Customizations / MCP Servers, then open "Usage Dashboard" from the left sidebar under Plugins.
`);
}

main().catch((err) => {
  console.error(`\nInstall failed: ${err.message}`);
  process.exit(1);
});
