/**
 * B3738 — **历史保存端到端**（写入 → 索引 → 外置 blob → 读回 → 删除）
 *
 * 为什么单独做：线上探针账号**被 B3662 跳过写库**，所以"真实保存链路"从未被端到端验证过；
 * 而这条链路决定用户报告会不会丢。
 *
 * 隔离要求（红线）：必须用临时 `HISTORY_DATA_FILE` / `HISTORY_FULL_DIR` / `LICENSE_DATA_FILE` / `PORT`，
 * 起一个**临时 dist 服务**，跑完必须关掉。绝不碰生产端口与生产数据目录。
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = Number(process.env.PROBE_PORT || 3411);
const dir = mkdtempSync(join(tmpdir(), 'b3738-'));
const HISTORY = join(dir, 'history_data.json');
const FULL = join(dir, 'history_full');
const LICENSE = join(dir, 'license.json');
const CONFIG = join(dir, 'config.json');
const { writeFileSync } = await import('node:fs');
// 临时配置：**关闭注册验证码与授权强制**（只读生产配置会因 emailVerify/logto 无法注册）。
// `CONFIG_FILE` 与 `LICENSE_DATA_FILE` 同性质，是测试隔离入口（server/config_store.ts 注释明示）。
writeFileSync(CONFIG, JSON.stringify({
  license: { enforce: false, userEnforce: false },
  register: { emailVerify: false, smsVerify: false, mode: 'either' },
  email: { mode: 'none' },
  sms: {},
  llm: {},
}, null, 2), 'utf8');
const base = `http://127.0.0.1:${PORT}`;

const proc = spawn(process.execPath, ['dist/server.cjs'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    NODE_ENV: 'production',
    HISTORY_DATA_FILE: HISTORY,
    HISTORY_FULL_DIR: FULL,
    LICENSE_DATA_FILE: LICENSE,
    CONFIG_FILE: CONFIG,
    DISABLE_RATE_LIMIT: '1',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let log = '';
proc.stdout.on('data', (d) => { log += d; });
proc.stderr.on('data', (d) => { log += d; });

const stop = () => { try { proc.kill(); } catch { /* 已退出 */ } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitHealth(timeoutMs = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const r = await fetch(`${base}/api/health`);
      if (r.ok) return true;
    } catch { /* 还没起来 */ }
    await wait(300);
  }
  return false;
}

const result = { steps: [], ok: false };
try {
  if (!(await waitHealth())) throw new Error(`临时服务未就绪（端口 ${PORT}）\n${log.slice(-800)}`);
  result.steps.push('health ok');

  // 1) 注册临时用户（独立 license 库）
  const reg = await fetch(`${base}/api/auth/register`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: '探针3738',
      phone: `139${String(Date.now()).slice(-8)}`,
      email: `probe3738${Date.now()}@example.com`,
      source: '自动化探针',
      password: 'Probe3738#ok',
      deviceId: 'e2e-b3738',   // 不能用 probe- 前缀：B3662 会把探针设备的写库整条跳过（本探针已用临时目录隔离）
    }),
  });
  const regJson = await reg.json().catch(() => ({}));
  const token = regJson.token ?? regJson.accessToken;
  result.steps.push(`register ${reg.status} token=${!!token}`);
  if (!token) throw new Error(`注册未拿到 token：${JSON.stringify(regJson).slice(0, 200)}`);

  const H = { 'content-type': 'application/json', authorization: `Bearer ${token}` };
  const rowBody = (id) => ({
    id, type: 'bazi', title: `E2E 命例 ${id}`,
    birthData: { birthDate: '1990-05-20', birthTime: '08:30' },
    config: {}, summary: { name: id },
    resultFull: { inputData: { birthDateTime: '1990-05-20 08:30' }, stability: {}, meta: { v: 1 }, blob: 'x'.repeat(2000) },
  });

  // 2) 连写两行（同一用户，模拟"改一次存一次"）
  for (const id of ['e2e1', 'e2e2']) {
    const r = await fetch(`${base}/api/history`, { method: 'PUT', headers: H, body: JSON.stringify(rowBody(id)) });
    const j = await r.json().catch(() => ({}));
    result.steps.push(`PUT ${id} → ${r.status}${j?.skipped ? ' (skipped!)' : ''}`);
    if (!r.ok || j?.skipped) throw new Error(`PUT ${id} 失败：${r.status} ${JSON.stringify(j).slice(0, 160)}`);
  }

  // 3) 索引里两行都在，且 resultFull 已外置
  const idx = await (await fetch(`${base}/api/history?meta=1`, { headers: H })).json();
  const rows = idx?.history ?? idx?.rows ?? [];
  const ids = rows.map((x) => x.id);
  result.steps.push(`索引行数 ${rows.length} ids=${ids.join(',')}`);
  const bothPresent = ids.includes('e2e1') && ids.includes('e2e2');
  const externalized = rows.every((x) => !x.resultFull);

  // 4) blob 文件确实落盘
  const blobs = existsSync(FULL) ? readdirSync(FULL) : [];
  result.steps.push(`blob 文件 ${blobs.length} 个`);

  // 5) 单条读回（带全文）
  const one = await (await fetch(`${base}/api/history/e2e1?include=readings`, { headers: H })).json();
  const hasFull = !!one?.resultFull?.inputData;
  result.steps.push(`读回 e2e1 resultFull=${hasFull}`);

  // 6) 删除一行 → 另一行仍在，blob 相应减少
  const del = await fetch(`${base}/api/history/e2e2`, { method: 'DELETE', headers: H });
  result.steps.push(`DELETE e2e2 → ${del.status}`);
  const idx2 = await (await fetch(`${base}/api/history?meta=1`, { headers: H })).json();
  const ids2 = (idx2?.history ?? idx2?.rows ?? []).map((x) => x.id);
  const deletionKeptOther = ids2.includes('e2e1') && !ids2.includes('e2e2');

  // 7) 索引文件本身是小体积（外置是否生效的物理证据）
  const idxSize = existsSync(HISTORY) ? readFileSync(HISTORY).length : -1;
  result.steps.push(`索引文件 ${idxSize} 字节`);

  result.ok = bothPresent && externalized && hasFull && deletionKeptOther && blobs.length >= 2 && idxSize > 0;
  result.detail = { bothPresent, externalized, hasFull, deletionKeptOther, blobCount: blobs.length, idxSize };
} catch (e) {
  result.error = String(e).slice(0, 400);
} finally {
  stop();
  await wait(500);
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* 忽略 */ }
}

console.log(JSON.stringify(result, null, 1));
if (!result.ok) { console.error('❌ 历史保存端到端未通过'); process.exit(1); }
console.log('✅ 历史保存端到端通过（写入/外置/读回/删除/索引体积）');
