/**
 * B3588 锁：`GET /api/history/:id?meta=1` —— 只要元数据，不下发完整报告
 *
 * 实测动机：线上「云端历史 → 找回」这条路径只把 `birthData` 回填到排盘输入，
 * 却把整份报告拉了下来：**31MB / 2,021ms**（B3586 实测数字）。用户看到的只是"正在加载"几秒。
 *
 * 契约：
 *   - 默认（不带 meta）行为**完全不变**：返回 `resultFull`（内联或外置 blob），老客户端不受影响；
 *   - `?meta=1`：不返回 `resultFull`，但必须说明 `hasFull`（服务端有没有全文）与
 *     `resultFullOmitted: true`（是"没要"而不是"没有"）——否则前端会误判成"这条记录没有报告"。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { historyRouter } from '../../server/routes/history.ts';
import { saveConfig } from '../../server/config_store.ts';
import { signToken } from '../../server/license_core.ts';

const SECRET = 'b3588secret'.repeat(4);
const KEYS = ['HISTORY_DATA_FILE', 'HISTORY_FULL_DIR', 'HISTORY_ARCHIVE_FILE', 'LICENSE_JWT_SECRET', 'CONFIG_FILE'] as const;
const backup: Record<string, string | undefined> = {};

let dir = '';
let store = '';
let fullDir = '';
let srv: import('node:http').Server | null = null;
let base = '';
let token = '';

beforeEach(async () => {
  for (const k of KEYS) backup[k] = process.env[k];
  dir = mkdtempSync(path.join(tmpdir(), 'b3588-'));
  store = path.join(dir, 'history_data.json');
  fullDir = path.join(dir, 'history_full');
  mkdirSync(fullDir, { recursive: true });
  process.env.HISTORY_DATA_FILE = store;
  process.env.HISTORY_FULL_DIR = fullDir;
  process.env.HISTORY_ARCHIVE_FILE = path.join(dir, 'archive.jsonl');
  process.env.LICENSE_JWT_SECRET = SECRET;
  process.env.CONFIG_FILE = path.join(dir, 'config.json');
  saveConfig({ license: { jwtSecret: SECRET } }, process.env.CONFIG_FILE);
  token = signToken({ deviceId: 'b3588', grants: [], userId: 'u_b3588' }, SECRET);

  // 一条外置全文行（真实形态：索引只有 ref，报告在 blob 里，约 2MB）
  const big = { lifecycleReport: { rows: [{ fill: 'y'.repeat(1_000_000) }, { fill: 'y'.repeat(1_000_000) }] } };
  const json = JSON.stringify(big);
  writeFileSync(path.join(fullDir, 'bigrow1.json'), json);
  writeFileSync(store, JSON.stringify({
    history: [{
      id: 'bigrow1', userId: 'u_b3588', type: 'bazi', title: '命×1984',
      birthData: { birthDate: '1984-12-02', birthTime: '10:00', gender: 'male' },
      config: {}, summary: {}, createdAt: 1, updatedAt: 2,
      resultFullRef: 'bigrow1', resultFullBytes: Buffer.byteLength(json),
    }],
    updatedAt: 2,
  }));

  const app = express();
  app.use(express.json({ limit: '40mb' }));
  app.use(historyRouter);
  srv = app.listen(0, '127.0.0.1');
  await new Promise<void>((r) => (srv as import('node:net').Server).once('listening', () => r()));
  base = `http://127.0.0.1:${(srv!.address() as AddressInfo).port}`;
});

afterEach(async () => {
  if (srv) await new Promise<void>((r) => { (srv as import('node:http').Server).closeAllConnections?.(); (srv as import('node:http').Server).close(() => r()); });
  srv = null;
  for (const k of KEYS) { if (backup[k] === undefined) delete process.env[k]; else process.env[k] = backup[k]; }
  rmSync(dir, { recursive: true, force: true });
});

const H = () => ({ authorization: `Bearer ${token}` });

describe('B3588 历史单条 meta=1', () => {
  it('锁1：?meta=1 不下发 resultFull，但说明 hasFull / resultFullOmitted，且体积降到千字节级', async () => {
    const res = await fetch(`${base}/api/history/bigrow1?meta=1`, { headers: H() });
    expect(res.status).toBe(200);
    const text = await res.text();
    const j = JSON.parse(text);
    expect(j.resultFull).toBeNull();
    expect(j.resultFullOmitted).toBe(true);
    expect(j.hasFull).toBe(true);                       // 服务端确实有全文（只是在 blob 里）
    expect(j.birthData.birthDate).toBe('1984-12-02');   // 找回输入所需字段在
    expect(text.length).toBeLessThan(4096);             // 2MB 报告 → 千字节级响应
  });

  it('锁2：默认行为不变——不带 meta 仍拿回完整报告（老客户端/外部调用不受影响）', async () => {
    const res = await fetch(`${base}/api/history/bigrow1`, { headers: H() });
    expect(res.status).toBe(200);
    const j = await res.json();
    expect(j.resultFull).toBeTruthy();
    expect(j.resultFull.lifecycleReport.rows).toHaveLength(2);
    expect(j.hasFull).toBe(true);
  });

  it('锁3：归属隔离仍然有效（他人 id → 404，meta=1 也不例外）', async () => {
    const other = signToken({ deviceId: 'b3588b', grants: [], userId: 'u_other' }, SECRET);
    for (const qs of ['', '?meta=1']) {
      const r = await fetch(`${base}/api/history/bigrow1${qs}`, { headers: { authorization: `Bearer ${other}` } });
      expect(r.status).toBe(404);
    }
  });
});
