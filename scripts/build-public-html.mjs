import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(process.cwd());
const TARGET_ROOT = path.join(ROOT, 'public_html');
const MIRRORS = [
  { source: path.join(ROOT, 'index.html'), target: path.join(TARGET_ROOT, 'index.html') },
  { source: path.join(ROOT, 'css'), target: path.join(TARGET_ROOT, 'css') },
  { source: path.join(ROOT, 'js'), target: path.join(TARGET_ROOT, 'js') },
  { source: path.join(ROOT, 'assets'), target: path.join(TARGET_ROOT, 'assets') },
];
const ALLOWED_TOP_LEVEL = new Set(['index.html', 'css', 'js', 'assets']);

export async function buildPublicHtml() {
  await syncPublicHtml();
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await buildPublicHtml();
}

async function syncPublicHtml() {
  await fs.mkdir(TARGET_ROOT, { recursive: true });

  for (const item of MIRRORS) {
    await mirrorPath(item.source, item.target);
  }

  await pruneTopLevelExtras();
}

async function mirrorPath(source, target) {
  const stat = await fs.stat(source);

  if (stat.isFile()) {
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.copyFile(source, target);
    return;
  }

  if (!stat.isDirectory()) {
    return;
  }

  await fs.mkdir(target, { recursive: true });

  const entries = await fs.readdir(source, { withFileTypes: true });
  const seen = new Set();

  for (const entry of entries) {
    seen.add(entry.name);
    await mirrorPath(path.join(source, entry.name), path.join(target, entry.name));
  }

  const targetEntries = await fs.readdir(target, { withFileTypes: true }).catch(() => []);
  for (const entry of targetEntries) {
    if (!seen.has(entry.name)) {
      await fs.rm(path.join(target, entry.name), { recursive: true, force: true });
    }
  }
}

async function pruneTopLevelExtras() {
  const entries = await fs.readdir(TARGET_ROOT, { withFileTypes: true }).catch(() => []);

  for (const entry of entries) {
    if (!ALLOWED_TOP_LEVEL.has(entry.name)) {
      await fs.rm(path.join(TARGET_ROOT, entry.name), { recursive: true, force: true });
    }
  }
}
