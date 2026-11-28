import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(process.cwd());
const BUILD_SCRIPT = path.join(ROOT, 'scripts', 'build-public-html.mjs');
const SOURCE_GLOBS = [
  path.join(ROOT, 'index.html'),
  path.join(ROOT, 'css'),
  path.join(ROOT, 'js'),
  path.join(ROOT, 'assets'),
];
const IGNORED_PREFIXES = [
  path.join(ROOT, 'public_html') + path.sep,
  path.join(ROOT, 'node_modules') + path.sep,
  path.join(ROOT, '.git') + path.sep,
];

let serverProcess = null;
let syncTimer = null;
let shuttingDown = false;

await runBuild();
startServer();
startWatcher();

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

async function runBuild() {
  const moduleUrl = `${pathToFileURL(BUILD_SCRIPT).href}?v=${Date.now()}`;
  const module = await import(moduleUrl);
  await module.buildPublicHtml();
  console.log('[dev] public_html synced');
}

function startServer() {
  serverProcess = spawn(process.execPath, ['server/index.js'], {
    cwd: ROOT,
    stdio: 'inherit',
    env: process.env,
  });

  serverProcess.on('exit', (code, signal) => {
    if (shuttingDown) {
      return;
    }

    console.error(`[dev] server exited (${signal || code || 0})`);
    process.exit(code ?? 1);
  });
}

function startWatcher() {
  const watcher = fs.watch(ROOT, { recursive: true }, (eventType, filename) => {
    if (!filename) {
      return;
    }

    const fullPath = path.resolve(ROOT, filename.toString());
    if (shouldIgnore(fullPath)) {
      return;
    }

    if (!isSourcePath(fullPath)) {
      return;
    }

    scheduleSync();
  });

  watcher.on('error', (error) => {
    console.error('[dev] watcher error:', error.message);
  });
}

function scheduleSync() {
  if (syncTimer) {
    clearTimeout(syncTimer);
  }

  syncTimer = setTimeout(async () => {
    syncTimer = null;

    try {
      await runBuild();
      await notifyBrowserReload();
    } catch (error) {
      console.error('[dev] sync failed:', error.message);
    }
  }, 120);
}

function shouldIgnore(fullPath) {
  return IGNORED_PREFIXES.some((prefix) => fullPath.startsWith(prefix));
}

function isSourcePath(fullPath) {
  return SOURCE_GLOBS.some((candidate) => {
    if (candidate.endsWith(path.sep)) {
      return fullPath.startsWith(candidate);
    }

    return fullPath === candidate;
  });
}

async function shutdown() {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }

  if (serverProcess && !serverProcess.killed) {
    serverProcess.kill('SIGINT');
  }

  process.exit(0);
}

async function notifyBrowserReload() {
  try {
    await fetch(`http://127.0.0.1:${process.env.PORT || 8000}/__reload`, {
      method: 'POST',
    });
  } catch {
    // The server may not be ready yet or the browser may not be connected.
  }
}
