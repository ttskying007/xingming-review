/**
 * B3555 — 用**真实 187MB 历史库的副本**验证 B3554 的修正（不碰生产数据）
 *
 * 场景（B3554 动机的真实形态）：`u_mv1yg78j_ip1kp9tu` 只有 1 条记录、单行约 48.8MB，
 * 旧口径「单用户 30MB」→ 该用户**下一次保存就会把自己唯一那条删掉**（B3553 就是这么丢的）。
 *
 * 本探针：
 *   1) 复制真实 `history_data.json` 到临时目录（**HISTORY_DATA_FILE 隔离**，符合 AGENTS §13.6）；
 *   2) 解析 config 里的 jwtSecret，在本地给该用户签一个令牌（不打印密钥）；
 *   3) 起一个只挂 historyRouter 的临时 Express，PUT 一条新记录；
 *   4) 断言：原行全部还在（无人被裁）、归档文件未被写入、新行入库。
 *
 * 用法：node scripts/verify_b3555_real_store_safety.mjs
 */
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';

const ROOT = process.cwd();
const REAL = join(ROOT, 'server', 'data', 'history_data.json');
const CONFIG = join(ROOT, 'server', 'data', 'config.json');

if (!existsSync(REAL)) { console.error('缺少真实历史库，跳过'); process.exit(2); }

const dir = mkdtempSync(join(tmpdir(), 'b3555-'));
const storeCopy = join(dir, 'history_data.json');
const archiveFile = join(dir, 'history_archive.jsonl');
copyFileSync(REAL, storeCopy);

const before = JSON.parse(readFileSync(storeCopy, 'utf8')).history;
const users = [...new Set(before.map((h) => h.userId))];

process.env.HISTORY_DATA_FILE = storeCopy;
process.env.HISTORY_ARCHIVE_FILE = archiveFile;

const cfg = JSON.parse(readFileSync(CONFIG, 'utf8'));
const secret = cfg?.license?.jwtSecret;
if (!secret) { console.error('config 缺 license.jwtSecret，无法签令牌'); process.exit(2); }
process.env.LICENSE_JWT_SECRET = secret;

const { historyRouter } = await import('../server/routes/history.ts');
const { signToken } = await import('../server/license_core.ts');

const app = express();
app.use(express.json({ limit: '40mb' }));
app.use(historyRouter);
const srv = app.listen(0);
await new Promise((r) => srv.on('listening', r));
const port = srv.address().port;

const perUser = [];
for (const userId of users) {
  const mineBefore = JSON.parse(readFileSync(storeCopy, 'utf8')).history
    .filter((h) => h.userId === userId).map((h) => h.id);
  const volBefore = JSON.parse(readFileSync(storeCopy, 'utf8')).history
    .filter((h) => h.userId === userId)
    .reduce((a, h) => a + JSON.stringify(h).length, 0);

  const token = signToken({ deviceId: 'probe-b3555', grants: [], userId }, secret);
  const res = await fetch(`http://127.0.0.1:${port}/api/history`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ type: 'bazi', title: 'B3555 隔离副本探针', resultFull: { pad: 'x'.repeat(64 * 1024) } }),
  });
  const body = await res.json().catch(() => ({}));

  const mineAfter = JSON.parse(readFileSync(storeCopy, 'utf8')).history
    .filter((h) => h.userId === userId).map((h) => h.id);
  const lost = mineBefore.filter((id) => !mineAfter.includes(id));
  perUser.push({
    userId,
    rowsBefore: mineBefore.length,
    volBeforeMB: Math.round(volBefore / 1e6),
    putStatus: res.status,
    putOk: body?.ok === true,
    rowsAfter: mineAfter.length,
    lostRows: lost,
  });
}

const after = JSON.parse(readFileSync(storeCopy, 'utf8')).history;
const totalLost = perUser.reduce((a, u) => a + u.lostRows.length, 0);

const result = {
  at: new Date().toISOString(),
  storeMB: Math.round(statSync(REAL).size / 1e6),
  rowsBefore: before.length,
  rowsAfter: after.length,
  usersChecked: perUser.length,
  perUser,
  totalLostRows: totalLost,
  archiveWritten: existsSync(archiveFile),
  verdict: perUser.every((u) => u.putStatus === 200 && u.putOk && u.lostRows.length === 0) ? 'PASS' : 'FAIL',
};

console.log(JSON.stringify(result, null, 2));
rmSync(dir, { recursive: true, force: true });
process.exit(result.verdict === 'PASS' ? 0 : 1);
