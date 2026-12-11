#!/usr/bin/env node
// mcp-install.test.mjs — installing the pinned MCP into the data dir (scripts/mcp-install.mjs) with a fake npm:
// no network. POSIX only (the fake npm is a shell script); the real npm, on every platform: cold-start.mjs.
// No dependencies: mini-runner. Usage: node tests/mcp-install.test.mjs
import { spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.platform === 'win32') { console.log('mcp-install: skipped on Windows'); process.exit(0); }
const mod = fileURLToPath(new URL('../scripts/mcp-install.mjs', import.meta.url));
const { ensureMcp, installedCli } = await import('../scripts/mcp-install.mjs');
let pass = 0; let fail = 0;
const ok = (desc, cond, extra = '') => { if (cond) { pass++; console.log(`  ✓ ${desc}`); } else { fail++; console.log(`  ✗ ${desc}${extra ? ` — ${extra}` : ''}`); } };

const root = mkdtempSync(join(tmpdir(), 'tandem mcpi ')); const V = '0.0.83';   // a space on purpose
// A fake npm: counts its runs, talks on stdout (as npm does), and writes the package slowly, one file at a time.
const bin = join(root, 'bin'); mkdirSync(bin); const count = join(root, 'runs');
const fake = (body) => { writeFileSync(join(bin, 'npm'), `#!/bin/sh\necho run >> "${count}"\necho "added 3 packages"\n${body}\n`); chmodSync(join(bin, 'npm'), 0o755); };
const GOOD = `p=node_modules/@playwright/mcp; mkdir -p $p node_modules/playwright-core
echo '{"name":"@playwright/mcp","version":"${V}","dependencies":{"playwright-core":"1"}}' > $p/package.json; sleep 0.2
echo '//' > $p/cli.js; sleep 0.2; echo '{}' > node_modules/playwright-core/package.json`;
const env = { ...process.env, PATH: bin + delimiter + process.env.PATH };
const runs = () => { try { return readFileSync(count, 'utf8').trim().split('\n').length; } catch { return 0; } };
const left = (d) => readdirSync(join(d, 'mcp')).sort().join();
const data = (n) => { const d = join(root, n); mkdirSync(d); rmSync(count, { force: true }); return d; };
const at = (d, v = V) => join(d, 'mcp', v, 'node_modules', '@playwright', 'mcp', 'cli.js');

try {
  fake(GOOD);
  let d = data('one');
  ok('cold: installs, and says where', await ensureMcp({ dataDir: d, version: V, env }) === at(d));
  ok('…and leaves nothing else behind', left(d) === V, left(d));
  await ensureMcp({ dataDir: d, version: V, env });
  ok('warm: npm is not run again', runs() === 1, `${runs()} runs`);

  d = data('many');   // one process each, as the launchers are
  const each = await Promise.all(Array.from({ length: 6 }, () => new Promise((res) => {
    const p = spawn(process.execPath, ['--input-type=module', '-e', `const { ensureMcp } = await import(${JSON.stringify('file://' + encodeURI(mod))}); process.stdout.write(String(await ensureMcp({ dataDir: ${JSON.stringify(d)}, version: '${V}' })));`], { env, stdio: ['ignore', 'pipe', 'ignore'] });
    let o = ''; p.stdout.on('data', (x) => { o += x; }); p.on('exit', () => res(o));
  })));
  ok('six sessions at once, cold: all get the same working install', each.every((x) => x === at(d)) && !!installedCli(join(d, 'mcp', V), V), [...new Set(each)].join(' | '));
  ok('…and only that is left', left(d) === V, left(d));
  ok('…and npm\'s own output never reaches stdout (it is the MCP protocol)', !each.some((x) => x.includes('added')));

  d = data('broken'); mkdirSync(join(d, 'mcp', V, 'node_modules', '@playwright', 'mcp'), { recursive: true });
  writeFileSync(join(d, 'mcp', V, 'node_modules', '@playwright', 'mcp', 'package.json'), '{"version":"0.0.83"');
  ok('a half-written install is replaced', await ensureMcp({ dataDir: d, version: V, env }) === at(d) && left(d) === V, left(d));
  rmSync(join(d, 'mcp', V, 'node_modules', 'playwright-core'), { recursive: true });
  ok('…also when what is missing is a dependency', await ensureMcp({ dataDir: d, version: V, env }) === at(d) && existsSync(join(d, 'mcp', V, 'node_modules', 'playwright-core', 'package.json')));

  d = data('killed'); mkdirSync(join(d, 'mcp', '.0.0.83-old'), { recursive: true }); mkdirSync(join(d, 'mcp', '.0.0.83-new'));
  const old = new Date(Date.now() - 2 * 24 * 3600_000); utimesSync(join(d, 'mcp', '.0.0.83-old'), old, old);
  await ensureMcp({ dataDir: d, version: V, env });
  ok('leftovers of killed installs go after a day, not before', left(d) === `.0.0.83-new,${V}`, left(d));

  d = data('other'); ok('a range or a tag is left to npx', await ensureMcp({ dataDir: d, version: 'latest', env }) === null && runs() === 0);

  fake('exit 1'); d = data('fails');
  ok('npm fails → null (npx then), nothing left behind', await ensureMcp({ dataDir: d, version: V, env }) === null && left(d) === '', left(d));
  fake('mkdir -p node_modules'); d = data('empty');
  ok('npm says yes but there is no package → null', await ensureMcp({ dataDir: d, version: V, env }) === null && left(d) === '', left(d));
  ok('no npm at all → null', await ensureMcp({ dataDir: data('none'), version: V, env: { ...env, PATH: join(root, 'nowhere') } }) === null);
} catch (e) { ok(`no exception: ${e.stack}`, false); }
rmSync(root, { recursive: true, force: true });
console.log(`mcp-install: ${pass} ok, ${fail} failures`);
process.exit(fail ? 1 : 0);
