/**
 * B3558 — 归档端点**在真实 dist 产物上**的端到端验证（不只是单测里的 express 拼装）
 *
 * 单测用的是 `express() + historyRouter` 的最小拼装，验证不到：
 *  - 路由注册顺序（`/api/history/:id` 若先注册，`archived` 会被当成 id）；
 *  - dist 产物里 server.ts 的真实中间件（10MB/80MB body parser、userEnforce 守卫、限流）；
 *  - 真实 `server/data` 之外的隔离（HISTORY_DATA_FILE / HISTORY_ARCHIVE_FILE）。
 *
 * 做法：临时 store + 临时归档 → 离线签令牌（不登录、不碰真实 license 数据）→
 * 起 `node dist/server.cjs`（端口 3160）→ 真 HTTP 打 4 步。
 */
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';

const PORT = Number(process.env.PROBE_PORT ?? 3160);
const USER = 'e2e-archived';
const dir = mkdtempSync(join(tmpdir(), 'b3558-'));
const store = join(dir, 'history_data.json');
const archive = `${store}.archive.jsonl`;
const row = (id, createdAt) => ({ id, userId: USER, type: 'bazi', title: `命×${id}`, birthData: {}, config: {}, resultFull: { pad: 'x'.repeat(2048) }, summary: {}, createdAt, updatedAt: createdAt });
writeFileSync(store, JSON.stringify({ history: [row('hot1', 100)], updatedAt: 100 }), 'utf8');
appendFileSync(archive, [
  JSON.stringify({ archivedAt: 900, reason: 'volume', row: row('arch1', 200) }),
  JSON.stringify({ archivedAt: 950, reason: 'count>100', row: row('arch2', 300) }),
  '',
].join('\n'), 'utf8');

const cfg = JSON.parse(readFileSync(join(process.cwd(), 'server', 'data', 'config.json'), 'utf8'));
const secret = cfg?.license?.jwtSecret;
if (!secret) { console.error('缺 license.jwtSecret'); process.exit(2); }
const { signToken } = await import('../server/license_core.ts');
const token = signToken({ deviceId: 'probe-b3558', grants: [], userId: USER }, secret);

const child = spawn(process.execPath, ['dist/server.cjs'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    NODE_ENV: 'production',
    HISTORY_DATA_FILE: store,
    HISTORY_ARCHIVE_FILE: archive,
    ENGINE_WORKERS: '1',
    ERROR_LOG: '0',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let bootLog = '';
child.stdout.on('data', (d) => { bootLog += String(d); });
child.stderr.on('data', (d) => { bootLog += String(d); });

// B3458 约定：所有实机探针必须支持 PROBE_BASE（可指向已起好的实例；此时不再依赖本脚本的端口）
const base = process.env.PROBE_BASE || `http://127.0.0.1:${PORT}`;
const auth = { authorization: `Bearer ${token}` };
const waitReady = async () => {
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(1500) });
      if (r.ok) return true;
    } catch { /* 未就绪 */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
};

const steps = {};
try {
  steps.ready = await waitReady();
  if (!steps.ready) throw new Error('服务未就绪');

  // ① 未登录 → 401（不能匿名枚举归档）
  steps.anonList = (await fetch(`${base}/api/history/archived`)).status;

  // ② 登录 → 列出归档（应 2 条，均属自己）
  const list = await fetch(`${base}/api/history/archived`, { headers: auth });
  const listBody = await list.json();
  steps.listStatus = list.status;
  steps.listIds = (listBody.archived ?? []).map((a) => a.id).sort();
  steps.listCount = listBody.count;

  // ③ 找回 arch1 → 200 且进热库
  const restore = await fetch(`${base}/api/history/archived/arch1/restore`, { method: 'POST', headers: auth });
  const restoreBody = await restore.json();
  steps.restoreStatus = restore.status;
  steps.restoreAlready = restoreBody.alreadyInStore;

  // ④ 再列 → 只剩 arch2；热库 GET 里能见到 arch1
  const list2 = await (await fetch(`${base}/api/history/archived`, { headers: auth })).json();
  steps.listIdsAfter = (list2.archived ?? []).map((a) => a.id);
  const hot = await (await fetch(`${base}/api/history`, { headers: auth })).json();
  steps.hotIds = (hot.history ?? []).map((h) => h.id).sort();

  // ⑤ 幂等：再找回一次 → alreadyInStore=true
  const again = await (await fetch(`${base}/api/history/archived/arch1/restore`, { method: 'POST', headers: auth })).json();
  steps.restoreAgainAlready = again.alreadyInStore;

  // ⑥ 别人的 id → 404（这里用不存在的 id 等价于"不是我的"）
  steps.foreignStatus = (await fetch(`${base}/api/history/archived/nope/restore`, { method: 'POST', headers: auth })).status;

  // ⑦ store 落盘校验（真实文件，不是内存）
  const onDisk = JSON.parse(readFileSync(store, 'utf8'));
  steps.diskIds = onDisk.history.map((h) => h.id).sort();
} finally {
  child.kill('SIGKILL');
  await new Promise((r) => setTimeout(r, 300));
  rmSync(dir, { recursive: true, force: true });
}

const ok = steps.ready
  && steps.anonList === 401
  && steps.listStatus === 200 && steps.listCount === 2 && steps.listIds.join(',') === 'arch1,arch2'
  && steps.restoreStatus === 200 && steps.restoreAlready === false
  && steps.listIdsAfter.join(',') === 'arch2'
  && steps.hotIds.join(',') === 'arch1,hot1'
  && steps.restoreAgainAlready === true
  && steps.foreignStatus === 404
  && steps.diskIds.join(',') === 'arch1,hot1';

console.log(JSON.stringify({ verdict: ok ? 'PASS' : 'FAIL', steps, bootLogTail: bootLog.slice(-300) }, null, 2));
process.exit(ok ? 0 : 1);
