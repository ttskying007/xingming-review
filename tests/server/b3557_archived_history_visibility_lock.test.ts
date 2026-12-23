import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { historyRouter } from '../../server/routes/history';
import { signToken } from '../../server/license_core';
import { saveConfig } from '../../server/config_store';

/**
 * B3557 — 归档必须**对用户可见且可找回**
 *
 * B3554 起裁剪是「先归档再删」，但归档对用户完全不可见：云端历史列表少了几条，
 * 用户只会认为"数据丢了"（这正是 B3553 那次事故的用户视角）。本锁固定三条：
 *  ① GET /api/history/archived 只返回**自己**的归档（归属隔离），且排除已回到热库的 id；
 *  ② POST /api/history/archived/:id/restore 真正写回热库，且**幂等**（再次调用不重复插入）；
 *  ③ 别人的归档 id → 404（不能靠猜 id 拿走别人的数据）。
 */
const SECRET = 'd'.repeat(40);
const KEYS = ['HISTORY_DATA_FILE', 'HISTORY_ARCHIVE_FILE', 'CONFIG_FILE', 'LICENSE_JWT_SECRET'] as const;
const backup: Record<string, string | undefined> = {};
let dir = '';

const row = (id: string, userId: string, createdAt: number, full = true) => ({
  id, userId, type: 'bazi', title: `命×${id}`, birthData: {}, config: {},
  resultFull: full ? { pad: 'x'.repeat(2048) } : null, summary: {}, createdAt, updatedAt: createdAt,
});
const archivedLine = (id: string, userId: string, archivedAt: number, reason = 'volume') =>
  JSON.stringify({ archivedAt, reason, row: row(id, userId, archivedAt - 1000) });

async function withServer(fn: (base: string) => Promise<void>) {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use(historyRouter);
  const srv = app.listen(0);
  await new Promise<void>((r) => srv.on('listening', () => r()));
  const port = (srv.address() as AddressInfo).port;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((r) => { srv.closeAllConnections?.(); srv.close(() => r()); });
  }
}

const tok = (userId: string) => `Bearer ${signToken({ deviceId: 'd', grants: [], userId }, SECRET)}`;

beforeEach(() => {
  for (const k of KEYS) backup[k] = process.env[k];
  dir = mkdtempSync(join(tmpdir(), 'b3557-'));
  const store = join(dir, 'history_data.json');
  process.env.HISTORY_DATA_FILE = store;
  delete process.env.HISTORY_ARCHIVE_FILE;
  process.env.CONFIG_FILE = join(dir, 'config.json');
  process.env.LICENSE_JWT_SECRET = SECRET;
  saveConfig({ license: { jwtSecret: SECRET } }, process.env.CONFIG_FILE);
  writeFileSync(store, JSON.stringify({ history: [row('mine-hot', 'u-me', 500)], updatedAt: 500 }), 'utf8');
  // 归档：我的 2 条（其中 mine-hot 已回热库，应被排除）+ 别人的 1 条 + 同 id 两条取最新
  writeFileSync(`${store}.archive.jsonl`, [
    archivedLine('mine-old', 'u-me', 100),
    archivedLine('mine-old', 'u-me', 200),          // 同 id 更新的一条（取最新）
    archivedLine('mine-hot', 'u-me', 150),          // 已在热库 → 不出现在列表
    archivedLine('other-old', 'u-other', 300),      // 别人 → 不可见/不可恢复
    '',
  ].join('\n'), 'utf8');
});

afterEach(() => {
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* 忽略 */ }
  for (const k of KEYS) {
    if (backup[k] === undefined) delete process.env[k]; else process.env[k] = backup[k];
  }
});

describe('B3557 归档可见与找回', () => {
  it('锁1：GET archived 只列自己的、排除已回热库的，且同 id 取最新归档', async () => {
    await withServer(async (base) => {
      const res = await fetch(`${base}/api/history/archived`, { headers: { authorization: tok('u-me') } });
      expect(res.status).toBe(200);
      const body = await res.json() as { archived: Array<{ id: string; archivedAt: number; reason: string }>; count: number };
      expect(body.archived.map((a) => a.id)).toEqual(['mine-old']);   // 只有它
      expect(body.archived[0].archivedAt).toBe(200);                  // 取最新那条归档
      expect(body.count).toBe(1);
      // 未登录 401
      const anon = await fetch(`${base}/api/history/archived`);
      expect(anon.status).toBe(401);
    });
  });

  it('锁2：恢复真正写回热库且幂等（第二次 alreadyInStore=true，不重复插入）', async () => {
    await withServer(async (base) => {
      const first = await fetch(`${base}/api/history/archived/mine-old/restore`, { method: 'POST', headers: { authorization: tok('u-me') } });
      expect(first.status).toBe(200);
      expect((await first.json() as { alreadyInStore: boolean }).alreadyInStore).toBe(false);

      const store = JSON.parse(readFileSync(process.env.HISTORY_DATA_FILE!, 'utf8'));
      expect(store.history.map((h: { id: string }) => h.id).sort()).toEqual(['mine-hot', 'mine-old']);

      const second = await fetch(`${base}/api/history/archived/mine-old/restore`, { method: 'POST', headers: { authorization: tok('u-me') } });
      expect((await second.json() as { alreadyInStore: boolean }).alreadyInStore).toBe(true);
      const after = JSON.parse(readFileSync(process.env.HISTORY_DATA_FILE!, 'utf8'));
      expect(after.history.length).toBe(2);      // 没有重复行
    });
  });

  it('锁3：别人的归档 id → 404（归属隔离）', async () => {
    await withServer(async (base) => {
      const res = await fetch(`${base}/api/history/archived/other-old/restore`, { method: 'POST', headers: { authorization: tok('u-me') } });
      expect(res.status).toBe(404);
      const store = JSON.parse(readFileSync(process.env.HISTORY_DATA_FILE!, 'utf8'));
      expect(store.history.map((h: { id: string }) => h.id)).toEqual(['mine-hot']);
    });
  });
});
