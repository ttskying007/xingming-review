/**
 * B3593 锁：历史取全文**与 `/api/calculate` 同一个瘦身契约**
 *
 * 背景：B3586 之后历史库是外置 blob，但**老行的 blob 里仍带着** `baziChart.ancientReadings`
 * （8.2MB/份，前端零消费，B3582 已证）。如果 `GET /api/history/:id` 原样下发，
 * 就会出现"算法接口瘦身了、历史没瘦"——将来任何「打开历史报告」的界面都会又拉 31MB。
 *
 * 契约（与 calculate 同名同义）：
 *   - 默认：摘 `baziChart.ancientReadings` 与 `astrometricData.bazi.ancientReadings`；
 *   - `?include=readings`：要回全量（导出/审计/断语面板）；
 *   - `?meta=1`：本来就不下发全文（B3588），行为不变；
 *   - **不得**顺手摘 `periodReading` / `lifecycleReport`（界面真在显示的字段，见 b3494 锁）。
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

const SECRET = 'b3593secret'.repeat(4);
const KEYS = ['HISTORY_DATA_FILE', 'HISTORY_FULL_DIR', 'HISTORY_ARCHIVE_FILE', 'LICENSE_JWT_SECRET', 'CONFIG_FILE'] as const;
const backup: Record<string, string | undefined> = {};

let dir = '';
let store = '';
let fullDir = '';
let srv: import('node:http').Server | null = null;
let base = '';
let token = '';

// 一条"老行"：blob 里同时有 纯载荷断语、界面真在显示的 periodReading/lifecycleReport
function legacyFull() {
  const readings = Array.from({ length: 40 }, (_, i) => ({ index: i, reading: `断语${i}`, sourcePassages: [{ text: 'x'.repeat(500) }] }));
  return {
    baziChart: { pillars: ['甲子', '乙丑', '丙寅', '丁卯'], ancientReadings: readings },
    astrometricData: { bazi: { ancientReadings: readings } },
    periodReading: [{ year: 2024, text: '运限详批' }],
    lifecycleReport: { rows: [{ age: 30, text: '百年批算' }] },
  };
}

beforeEach(async () => {
  for (const k of KEYS) backup[k] = process.env[k];
  dir = mkdtempSync(path.join(tmpdir(), 'b3593-'));
  store = path.join(dir, 'history_data.json');
  fullDir = path.join(dir, 'history_full');
  mkdirSync(fullDir, { recursive: true });
  process.env.HISTORY_DATA_FILE = store;
  process.env.HISTORY_FULL_DIR = fullDir;
  process.env.HISTORY_ARCHIVE_FILE = path.join(dir, 'archive.jsonl');
  process.env.LICENSE_JWT_SECRET = SECRET;
  process.env.CONFIG_FILE = path.join(dir, 'config.json');
  saveConfig({ license: { jwtSecret: SECRET } }, process.env.CONFIG_FILE);
  token = signToken({ deviceId: 'b3593', grants: [], userId: 'u_b3593' }, SECRET);

  const json = JSON.stringify(legacyFull());
  writeFileSync(path.join(fullDir, 'legacy1.json'), json);
  writeFileSync(store, JSON.stringify({
    history: [{
      id: 'legacy1', userId: 'u_b3593', type: 'bazi', title: '老行',
      birthData: { birthDate: '1990-01-01', birthTime: '08:00' }, config: {}, summary: {},
      createdAt: 1, updatedAt: 1, resultFullRef: 'legacy1', resultFullBytes: Buffer.byteLength(json),
    }],
    updatedAt: 1,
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

describe('B3593 历史全文瘦身契约', () => {
  it('锁1：默认摘断语（两处都摘），但 periodReading / lifecycleReport 必须原样保留', async () => {
    const j = await (await fetch(`${base}/api/history/legacy1`, { headers: H() })).json();
    expect(j.resultFull).toBeTruthy();
    expect(j.resultFull.baziChart?.ancientReadings).toBeUndefined();
    expect(j.resultFull.astrometricData?.bazi?.ancientReadings).toBeUndefined();
    // 界面真在显示的字段不能被误伤
    expect(j.resultFull.periodReading).toHaveLength(1);
    expect(j.resultFull.lifecycleReport?.rows).toHaveLength(1);
    expect(j.resultFull.baziChart?.pillars).toEqual(['甲子', '乙丑', '丙寅', '丁卯']);
  });

  it('锁2：?include=readings 能要回全量（导出/审计/断语面板的回退通道）', async () => {
    const r = await fetch(`${base}/api/history/legacy1?include=readings`, { headers: H() });
    const txt = await r.text();
    expect(r.status, txt.slice(0, 300)).toBe(200);
    const j = JSON.parse(txt);
    expect(txt.slice(0, 200), JSON.stringify(j).slice(0, 200)).toContain('resultFull');
    const chartKeys = Object.keys((j.resultFull && j.resultFull.baziChart) || {});
    expect(chartKeys, `baziChart 键=${chartKeys.join(',')}`).toContain('ancientReadings');
    expect(j.resultFull.baziChart.ancientReadings).toHaveLength(40);
    expect(j.resultFull.astrometricData.bazi.ancientReadings).toHaveLength(40);
  });

  it('锁3：默认响应显著小于全量（证明真的瘦了，不是"字段搬了个位置"）', async () => {
    const slimText = await (await fetch(`${base}/api/history/legacy1`, { headers: H() })).text();
    const fullText = await (await fetch(`${base}/api/history/legacy1?include=readings`, { headers: H() })).text();
    expect(slimText.length).toBeLessThan(fullText.length / 2);
  });

  it('锁4：?meta=1 仍不下发全文（B3588 契约不变），且 hasFull 仍为 true', async () => {
    const j = await (await fetch(`${base}/api/history/legacy1?meta=1`, { headers: H() })).json();
    expect(j.resultFull).toBeNull();
    expect(j.resultFullOmitted).toBe(true);
    expect(j.hasFull).toBe(true);
  });
});
