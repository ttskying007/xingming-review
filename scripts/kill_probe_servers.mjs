/**
 * B3575 — **安全地**清理探针实例（绝不误杀生产进程）
 *
 * 真实事故（我自己的）：B3566 期间为了给临时实例腾端口，我用了
 *   `Get-CimInstance Win32_Process | Where CommandLine -like '*dist/server.cjs*' | Stop-Process -Force`
 * —— 这个通配**把监听 3000 的生产进程一起杀了**，线上随即 `520`，
 * 而 `server_errors` 里**没有任何崩溃记录**（因为它不是崩溃，是被外部 kill）。
 * 更糟的是：这类"进程悄悄消失"很难联想到"是我几分钟前的一条清理命令"。
 *
 * 本脚本的正确口径：
 *   - 受保护进程 = `server/data/prod.pid` 里的 pid + 一切监听 `PROTECTED_PORTS`（默认 3000）的进程；
 *   - 只清理其余 `dist/server.cjs`（探针实例）；
 *   - **默认 dry-run**，`--apply` 才真的杀；`--port=31xx` 精确清理某个探针端口。
 *
 * 用法：
 *   node scripts/kill_probe_servers.mjs                 # 列出将被清理的探针实例
 *   node scripts/kill_probe_servers.mjs --apply
 *   node scripts/kill_probe_servers.mjs --port=3185 --apply
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PROTECTED_PORTS = (process.env.PROTECTED_PORTS ?? '3000')
  .split(',').map((s) => Number(s.trim())).filter(Number.isFinite);
const apply = process.argv.includes('--apply');
const onlyPort = (() => {
  const hit = process.argv.find((a) => a.startsWith('--port='));
  return hit ? Number(hit.slice('--port='.length)) : null;
})();

const isWin = process.platform === 'win32';
const ps = (cmd) => execFileSync('powershell', ['-NoProfile', '-Command', cmd], { encoding: 'utf8' });

/** pid → 监听端口（Windows netstat） */
function listeningPorts() {
  const out = isWin
    ? execFileSync('netstat', ['-ano'], { encoding: 'utf8' })
    : execFileSync('sh', ['-c', 'ss -ltnp 2>/dev/null || netstat -ltnp'], { encoding: 'utf8' });
  const map = new Map();
  for (const line of out.split('\n')) {
    const m = line.match(/(?:0\.0\.0\.0|\[::\]|127\.0\.0\.1|\*):(\d+)\s+.*?(\d+)\s*$/) ?? line.match(/LISTEN\s+\d+\s+\d+\s+\S+:(\d+)\s+.*?pid=(\d+)/);
    if (!m) continue;
    const port = Number(m[1]);
    const pid = Number(m[2]);
    if (!Number.isFinite(port) || !Number.isFinite(pid)) continue;
    if (!map.has(pid)) map.set(pid, []);
    map.get(pid).push(port);
  }
  return map;
}

const prodPidFile = process.env.PROD_PID_FILE ?? resolve(process.cwd(), 'server', 'data', 'prod.pid');
const prodPid = existsSync(prodPidFile) ? Number(readFileSync(prodPidFile, 'utf8').trim()) : null;

const candidates = isWin
  ? JSON.parse(ps(`Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like '*dist/server.cjs*' } | Select-Object ProcessId,CommandLine | ConvertTo-Json -Compress`) || '[]')
  : [];
const list = Array.isArray(candidates) ? candidates : [candidates];
const ports = listeningPorts();

const rows = list.map((c) => {
  const pid = Number(c.ProcessId);
  const pids = ports.get(pid) ?? [];
  const protectedBy = pids.some((p) => PROTECTED_PORTS.includes(p)) ? '监听受保护端口' : (prodPid && pid === prodPid ? 'prod.pid' : null);
  return { pid, ports: pids, protectedBy, command: String(c.CommandLine ?? '').slice(0, 60) };
});

const targets = rows.filter((r) => !r.protectedBy && (onlyPort === null || r.ports.includes(onlyPort)));

console.log(JSON.stringify({
  mode: apply ? 'apply' : 'dry-run',
  protectedPorts: PROTECTED_PORTS,
  prodPid,
  total: rows.length,
  protected: rows.filter((r) => r.protectedBy).map((r) => ({ pid: r.pid, ports: r.ports, reason: r.protectedBy })),
  willKill: targets.map((r) => ({ pid: r.pid, ports: r.ports })),
}, null, 2));

if (apply) {
  for (const t of targets) {
    try { process.kill(t.pid, 'SIGKILL'); console.log(`killed ${t.pid}`); } catch (e) { console.log(`kill ${t.pid} failed: ${e?.message ?? e}`); }
  }
}
