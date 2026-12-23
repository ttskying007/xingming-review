import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { historyRouter } from '../../server/routes/history';
import { signToken } from '../../server/license_core';
import { saveConfig } from '../../server/config_store';

/**
 * B3554 — 被裁剪的历史**先归档再删除**，且永不裁剪"本次写入的那一行"
 *
 * 起因（B3553 的后续核查）：库里 5 个账号的历史都超过「单用户 30MB」上限 → 他们**下次保存就会再裁一次**，
 * 我刚恢复的那条（单行 48.8MB）会被"最旧优先"直接删掉。根子：单条分析结果本身就有 25–48MB，
 * 拿固定 30MB 当上限 = "用户刚存的这条就超纲"。三条修正由本锁固定：
 *  1) 先写 `history_archive.jsonl` 再删；归档失败则**不删**（保数据）；
 *  2) 本次写入的行永不被裁；
 *  3) 上限 = max(HISTORY_VOLUME_CAP_MB, 2×最大单行)。
 */
const SECRET = 'c'.repeat(40);
const user = (id: string, mb: number, createdAt: number) => ({
  id, userId: 'u-arch', type: 'bazi', title: `命×${id}`,
  birthData: {}, config: {},
  resultFull: { pad: 'x'.repeat(Math.round(mb * 1024 * 1024)) },
  summary: {}, createdAt, updatedAt: createdAt,
});

let dir = '';
let dataFile = '';
let archiveFile = '';
// 并行纪律：**不得整体替换 process.env**（同进程其它测试文件共享它，`process.env = {...}` 会把别人的 env 抹掉，
// B3554 首版就这么干过 → history.test 4 个用例连带红）。只按键保存/恢复。
const KEYS = ['HISTORY_DATA_FILE', 'HISTORY_ARCHIVE_FILE', 'HISTORY_VOLUME_CAP_MB', 'LICENSE_JWT_SECRET', 'CONFIG_FILE'] as const;
const backup: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const k of KEYS) backup[k] = process.env[k];
  dir = mkdtempSync(join(tmpdir(), 'b3554-'));
  dataFile = join(dir, 'history_data.json');
  archiveFile = join(dir, 'history_archive.jsonl');
  process.env.HISTORY_DATA_FILE = dataFile;
  process.env.HISTORY_ARCHIVE_FILE = archiveFile;
  process.env.HISTORY_VOLUME_CAP_MB = '1';
  process.env.LICENSE_JWT_SECRET = SECRET;
  // jwtSecret() 读的是 config_store（不是纯环境变量）→ 必须同时写临时 CONFIG_FILE
  process.env.CONFIG_FILE = join(dir, 'config.json');
  saveConfig({ license: { jwtSecret: SECRET } }, join(dir, 'config.json'));
});

afterEach(() => {
  // B3556：临时目录必须清掉——本文件的用例会写 3–4MB，漏清会累积（实测把 C: 写满 → 整套 tests/server ENOSPC）
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* 忽略 */ }
  for (const k of KEYS) {
    if (backup[k] === undefined) delete process.env[k];
    else process.env[k] = backup[k];
  }
});

async function putHistory(body: Record<string, unknown>) {
  const app = express();
  app.use(express.json({ limit: '40mb' }));
  app.use(historyRouter);
  const srv = app.listen(0);
  await new Promise<void>((r) => srv.on('listening', () => r()));
  const port = (srv.address() as AddressInfo).port;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/history`, {
      method: 'PUT',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${signToken({ deviceId: 'd', grants: [], userId: 'u-arch' }, SECRET)}`,
      },
      body: JSON.stringify(body),
    });
    return { status: res.status, json: await res.json() as Record<string, unknown> };
  } finally {
    await new Promise<void>((r) => { srv.closeAllConnections?.(); srv.close(() => r()); });
  }
}

describe('B3554 历史裁剪 = 归档而非销毁', () => {
  it('锁1：超上限时旧行进入 history_archive.jsonl（reason=volume），新行留在库里', async () => {
    writeFileSync(dataFile, JSON.stringify({
      history: [user('old1', 1, 1000), user('old2', 1, 2000), user('old3', 1, 3000)], updatedAt: 3000,
    }), 'utf8');
    const r = await putHistory({ type: 'bazi', title: '新记录', resultFull: { pad: 'y'.repeat(1024 * 1024) } });
    expect(r.status).toBe(200);
    const newId = String(r.json.id);

    const hot = JSON.parse(readFileSync(dataFile, 'utf8')).history as Array<{ id: string }>;
    expect(hot.map((h) => h.id)).toContain(newId);           // 新行在
    expect(hot.length).toBeLessThan(4);                       // 有行被裁出热库

    expect(existsSync(archiveFile)).toBe(true);               // 归档文件已生成
    const lines = readFileSync(archiveFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    expect(lines.length).toBeGreaterThan(0);
    expect(lines[0].reason).toBe('volume');
    const archivedIds = lines.map((l: { row: { id: string } }) => l.row.id);
    const removed = ['old1', 'old2', 'old3'].filter((id) => !hot.some((h) => h.id === id));
    expect(removed.length).toBeGreaterThan(0);
    for (const id of removed) expect(archivedIds).toContain(id);   // 被删的一定在归档里
  }, 120000);

  it('锁2：本次写入的行永不被裁（即使它是最旧的）', async () => {
    // 先放一条"很旧"的行占位，再用很旧的 createdAt 写入新行 → 按时间排序它在最后，但仍须保留
    writeFileSync(dataFile, JSON.stringify({
      history: [user('old1', 1, 5000), user('old2', 1, 6000), user('old3', 1, 7000)], updatedAt: 7000,
    }), 'utf8');
    const r = await putHistory({ type: 'bazi', title: '旧时间戳的新行', createdAt: 1, resultFull: { pad: 'z'.repeat(1024 * 1024) } });
    expect(r.status).toBe(200);
    const hot = JSON.parse(readFileSync(dataFile, 'utf8')).history as Array<{ id: string }>;
    expect(hot.map((h) => h.id)).toContain(String(r.json.id));
  }, 120000);

  it('锁3：归档失败 → 不删除（宁可超上限也不丢数据）', async () => {
    // 把归档路径指到一个不可能创建的目录（父级是文件）
    const blocker = join(dir, 'blocked');
    writeFileSync(blocker, 'not a dir', 'utf8');
    process.env.HISTORY_ARCHIVE_FILE = join(blocker, 'sub', 'archive.jsonl');
    writeFileSync(dataFile, JSON.stringify({
      history: [user('old1', 1, 1000), user('old2', 1, 2000), user('old3', 1, 3000)], updatedAt: 3000,
    }), 'utf8');
    const r = await putHistory({ type: 'bazi', title: '归档失败场景', resultFull: { pad: 'q'.repeat(1024 * 1024) } });
    expect(r.status).toBe(200);
    const hot = JSON.parse(readFileSync(dataFile, 'utf8')).history as Array<{ id: string }>;
    // 归档失败 → 三旧行都还在（超上限但保数据）
    for (const id of ['old1', 'old2', 'old3']) expect(hot.map((h) => h.id)).toContain(id);
  }, 120000);
});
