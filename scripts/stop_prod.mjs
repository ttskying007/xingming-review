#!/usr/bin/env node
/**
 * B3592b — 精准停止生产进程（`npm run stop:prod`）
 *
 * 为什么需要：`start:prod` 改成**后台 detached** 之后，就没有"Ctrl+C 那个窗口"这回事了。
 * 停止必须按 `prod.pid` 精准来（B3575 事故教训：**禁止**用 CommandLine 通配杀 `dist/server.cjs`，
 * 那把监听 3000 的生产一起杀过，站点 520 了几小时）。
 *
 * 行为：
 *   1. 读 `server/data/prod.pid`（`PROD_PID_FILE` 可覆盖）；文件缺失/内容非法 → 明确提示后退出码 1
 *   2. `SIGTERM` 优雅停 → 最多等 15s → 仍存活则 `SIGKILL`
 *   3. 确认端口已释放，删 pid 文件，打印结果
 *
 * 只杀 pid 文件里那**一个** pid，不做任何匹配式查杀。
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import net from 'node:net';

const PID_FILE = process.env.PROD_PID_FILE || 'server/data/prod.pid';
const PORT = Number(process.env.PORT || 3000);

if (!existsSync(PID_FILE)) {
  console.error(`❌ 未找到 ${PID_FILE} —— 生产进程可能不是用 \`npm run start:prod\` 启动的。\n   · 若确认没有在跑：\`npm run start:prod\`\n   · 若要排查：\`netstat -ano | grep :${PORT}\``);
  process.exit(1);
}
const pid = Number(readFileSync(PID_FILE, 'utf8').trim());
if (!Number.isFinite(pid) || pid <= 0) {
  console.error(`❌ ${PID_FILE} 内容非法（pid=${pid}）`);
  process.exit(1);
}

const alive = (p) => { try { process.kill(p, 0); return true; } catch { return false; } };
const portFree = () => new Promise((resolve) => {
  const srv = net.createServer();
  srv.once('error', (err) => resolve(err.code !== 'EADDRINUSE'));
  srv.once('listening', () => srv.close(() => resolve(true)));
  srv.listen(PORT, '0.0.0.0');
});

if (!alive(pid)) {
  console.log(`[stop] pid ${pid} 已不存在（陈旧 pid 文件）→ 清理`);
  try { rmSync(PID_FILE); } catch { /* 忽略 */ }
  console.log(JSON.stringify({ ok: true, alreadyStopped: true, pid, portFree: await portFree() }));
  process.exit(0);
}

/**
 * B3599b：优先走**协作通道** `POST /api/admin/shutdown`。
 * 原因：Windows 上 SIGTERM 是 TerminateProcess 模拟、不可捕获 → 优雅停机不会触发（实测 97ms 直接死）。
 * 令牌来源：环境 `ADMIN_TOKEN` 优先，其次 `server/data/config.json` 的 `admin.token`。
 */
async function requestGracefulShutdown() {
  let token = process.env.ADMIN_TOKEN || '';
  if (!token) {
    try {
      const cfg = JSON.parse(readFileSync('server/data/config.json', 'utf8'));
      token = cfg?.admin?.token || cfg?.admin?.adminToken || '';
    } catch { /* 没配置就不尝试 */ }
  }
  if (!token) return { ok: false, reason: 'no-admin-token' };
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/api/admin/shutdown`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-admin-token': token },
      body: JSON.stringify({ reason: 'stop:prod' }),
      signal: AbortSignal.timeout(5000),
    });
    return { ok: r.ok, status: r.status, body: await r.text().catch(() => '') };
  } catch (e) {
    return { ok: false, reason: String(e?.message ?? e) };
  }
}

/**
 * B3599c：**哨兵文件**是这里的首选通道——零配置、跨平台（Windows 上 SIGTERM 不可捕获，
 * admin HTTP 通道需要 ADMIN_TOKEN 而生产未配）。进程每 500ms 看一眼，看到 `{pid: 自己}` 就开始优雅停机。
 */
const REQUEST_FILE = process.env.SHUTDOWN_REQUEST_FILE || 'server/data/shutdown.request.json';
function writeShutdownRequest() {
  try {
    writeFileSync(REQUEST_FILE, JSON.stringify({ pid, reason: 'stop:prod', at: Date.now() }), 'utf8');
    return true;
  } catch { return false; }
}

const sentinelOk = writeShutdownRequest();
if (sentinelOk) console.log(`[stop] 已写入停机请求文件 ${REQUEST_FILE}（pid=${pid}）→ 等待优雅停机`);

const graceful = await requestGracefulShutdown();
if (graceful.ok) {
  console.log('[stop] 已请求协作式优雅停机（POST /api/admin/shutdown）→ 等待在途请求完成');
} else {
  console.log(`[stop] 协作通道不可用（${graceful.reason ?? graceful.status}）→ 退回 SIGTERM（Windows 上等于硬杀）`);
  console.log(`[stop] 向 ${pid} 发送 SIGTERM …`);
}

try { process.kill(pid, 'SIGTERM'); } catch { /* 已退出 */ }
const t0 = Date.now();
// B3599：服务端优雅停机默认等 12s → 这里给 20s 窗口，避免提前 SIGKILL 掉收尾中的进程
while (alive(pid) && Date.now() - t0 < 20000) await new Promise((r) => setTimeout(r, 200));
let killed = false;
if (alive(pid)) {
  console.warn('[stop] 20s 内未退出 → SIGKILL（优雅停机未能在窗口内完成）');
  try { process.kill(pid, 'SIGKILL'); killed = true; } catch { /* 忽略 */ }
  await new Promise((r) => setTimeout(r, 800));
}
const free = await portFree();
if (free) { try { rmSync(PID_FILE); } catch { /* 忽略 */ } }
console.log(JSON.stringify({ ok: free, pid, killed, portFree: free, elapsedMs: Date.now() - t0 }));
if (free) {
  // B3599c：停机是"主动下线"——必须提醒怎么恢复，否则很容易留下来一个空站点（今天我就留了一次）
  console.log('⚠️ 站点现在已下线。要恢复：npm run start:prod');
}
process.exit(free ? 0 : 1);
