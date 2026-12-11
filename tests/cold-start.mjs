#!/usr/bin/env node
// cold-start.mjs — several sessions starting at once on a machine that never ran tandem: empty npm cache, empty
// data dir, the real npm (network). Each must complete the MCP handshake, and so must one more afterwards. With npx
// this failed now and then on npm 10 (Node 22), sometimes for good (scripts/mcp-install.mjs). No Chrome.
// Usage: node tests/cold-start.mjs [sessions=4] [rounds=2]
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [N, R] = [+(process.argv[2] ?? 4), +(process.argv[3] ?? 2)];
const launcher = fileURLToPath(new URL('../scripts/mcp-launch.mjs', import.meta.url));
const session = (env) => new Promise((resolve) => {
  const t0 = Date.now(); let out = ''; let err = ''; let asked = false; let timer;
  const p = spawn(process.execPath, [launcher], { env, stdio: ['pipe', 'pipe', 'pipe'] });
  const send = (m) => p.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
  const end = (why) => { clearTimeout(timer); resolve({ ok: why === 'ok', why, s: ((Date.now() - t0) / 1000).toFixed(1), err, p }); };
  timer = setTimeout(() => end('timeout'), 120_000);
  p.stdin.on('error', () => {}); p.stderr.on('data', (d) => { err += d; }); p.on('exit', (c) => end(`exit ${c}`));
  p.stdout.on('data', (d) => {
    out += d;
    for (const line of out.split('\n').slice(0, -1)) {
      let m; try { m = JSON.parse(line); } catch { return end(`not JSON on stdout: ${line.slice(0, 80)}`); }
      if (m.id === 1 && !asked) { asked = true; send({ method: 'notifications/initialized' }); send({ id: 2, method: 'tools/list', params: {} }); }
      if (m.id === 2) return end(m.result?.tools?.length ? 'ok' : 'no tools');
    }
  });
  send({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'cold-start', version: '0' } } });
});
const stop = async (s) => { if (s.p.exitCode === null && s.p.signalCode === null) { const gone = new Promise((r) => s.p.once('exit', r)); s.p.kill(); await Promise.race([gone, new Promise((r) => setTimeout(r, 3000))]); } };

let bad = 0;
for (let i = 1; i <= R; i++) {
  const dir = mkdtempSync(join(tmpdir(), 'tandem cold '));
  const env = { ...process.env, npm_config_cache: join(dir, 'npm'), TANDEM_DATA_DIR: join(dir, 'data'), TANDEM_CDP_PORT: '9399' };
  const all = await Promise.all(Array.from({ length: N }, () => session(env)));
  for (const s of all) await stop(s);
  const after = await session(env); await stop(after);
  for (const s of [...all, after]) if (!s.ok) { bad++; process.stdout.write(`${s.err.trim().split('\n').slice(-12).join('\n')}\n`); }
  process.stdout.write(`cold-start ${i}: ${all.map((s) => `${s.why} ${s.s} s`).join(', ')}; then one more: ${after.why} ${after.s} s\n`);
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* Windows: still in use */ }
}
process.stdout.write(bad ? `cold-start FAILED: ${bad} session(s)\n` : 'cold-start OK\n');
process.exit(bad ? 1 : 0);
