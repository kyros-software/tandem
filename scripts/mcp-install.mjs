// mcp-install.mjs — the pinned @playwright/mcp, installed once under tandem's data dir.
//
// Why not npx: npx installs into ~/.npm/_npx/<hash>, a directory every npx of the same package shares. With
// npm < 11.5 or so (Node 22 ships 10.9) nothing locks it, so two sessions starting at once on a cold cache — a
// first install, or the first start after the pin moved — install over each other: one or both die (ENOTEMPTY),
// and the directory can be left half-written, after which NO session starts until someone deletes it by hand
// (reproduced 2026-12-11 with npm 10.9.2: 2 of 8 rounds failed, one for good).
//
// Here each install goes to a directory of its own, <data dir>/mcp/.<version>-XXXXXX, and is renamed to
// <data dir>/mcp/<version> only once complete. No lock to go stale: whoever renames first wins, the others use
// the winner's. Starting is then `node cli.js`, without the npm process npx keeps alive per session.
// If it can't be installed (no npm, no network), → null and the launcher falls back to npx.

import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PKG = '@playwright/mcp';
const EXACT = /^\d+\.\d+\.\d+(-[\w.]+)?$/;
const DAY = 24 * 3600_000;
const rm = (d) => { try { rmSync(d, { recursive: true, force: true }); } catch { /* swept another day */ } };

// The cli.js of a complete install of exactly that version in `dir`, or null.
export function installedCli(dir, version) {
  try {
    const at = join(dir, 'node_modules', ...PKG.split('/'));
    const pkg = JSON.parse(readFileSync(join(at, 'package.json'), 'utf8'));
    const cli = join(at, 'cli.js');
    // Its dependencies too: the half-written installs seen were missing files of playwright-core, not its own.
    for (const d of Object.keys(pkg.dependencies || {})) readFileSync(join(dir, 'node_modules', ...d.split('/'), 'package.json'));
    return pkg.version === version && statSync(cli).isFile() ? cli : null;
  } catch { return null; }
}

// Windows: an antivirus reading what npm just wrote makes a rename fail for a moment.
async function rename(from, to) {
  for (let i = 0; ; i++) {
    try { return renameSync(from, to); }
    catch (e) { if (i >= 10 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code) || process.platform !== 'win32') throw e; }
    await new Promise((r) => setTimeout(r, 200));
  }
}

// npm's stdout must never reach ours (it is the MCP protocol): it goes to stderr. Windows: npm is a .cmd shim,
// which Node only runs through a shell; the arguments are ours, and the path goes by cwd, not by argument.
function npmInstall(cwd, version, { timeoutMs, env }) {
  const args = ['install', '--prefix', '.', '--no-save', '--no-package-lock', '--no-audit', '--no-fund', '--ignore-scripts', '--loglevel=error', `${PKG}@${version}`];
  const win = process.platform === 'win32';
  return new Promise((resolve) => {
    const opts = { cwd, env, windowsHide: true, stdio: ['ignore', 2, 'inherit'], timeout: timeoutMs };
    const p = win ? spawn(['npm.cmd', ...args].join(' '), { ...opts, shell: true }) : spawn('npm', args, opts);
    p.on('error', () => resolve(false));
    p.on('exit', (code) => resolve(code === 0));
  });
}

// → path of cli.js, or null (npx then). Never throws.
export async function ensureMcp({ dataDir, version, timeoutMs = 5 * 60_000, env = process.env, log = () => {} }) {
  if (!EXACT.test(version)) return null;   // TANDEM_MCP_VERSION=latest, a range…: npx resolves those
  const base = join(dataDir, 'mcp'); const final = join(base, version);
  const ready = installedCli(final, version);
  if (ready) return ready;
  let tmp;
  try {
    mkdirSync(base, { recursive: true });
    for (const d of readdirSync(base).filter((n) => n.startsWith('.'))) {   // of installs that were killed
      try { if (Date.now() - statSync(join(base, d)).mtimeMs > DAY) rm(join(base, d)); } catch { /* another launcher's, just renamed */ }
    }
    tmp = mkdtempSync(join(base, `.${version}-`));
    writeFileSync(join(tmp, 'package.json'), '{"private":true}\n');   // npm's root is here, not a parent's
    const t0 = Date.now();
    const done = await npmInstall(tmp, version, { timeoutMs, env });
    if (!done || !installedCli(tmp, version)) { log(`mcp-install: npm could not install ${PKG}@${version}`); rm(tmp); return installedCli(final, version); }
    log(`mcp-install: ${PKG}@${version} installed in ${Date.now() - t0} ms`);
  } catch (e) { log(`mcp-install: ${e.message}`); if (tmp) rm(tmp); return installedCli(final, version); }
  try { await rename(tmp, final); return installedCli(final, version); } catch { /* somebody's is there */ }
  const theirs = installedCli(final, version);
  if (theirs) { rm(tmp); return theirs; }
  // What is there is not a working install: aside with it, ours in its place.
  try { const bad = mkdtempSync(join(base, '.bad-')); renameSync(final, join(bad, version)); await rename(tmp, final); rm(bad); return installedCli(final, version); }
  catch (e) { log(`mcp-install: ${e.message}`); }
  return installedCli(final, version) ?? installedCli(tmp, version);   // another launcher repaired it first, or ours where it is
}
