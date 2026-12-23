/**
 * B3587 锁：外置存储之后，**归档/裁剪/恢复**这条老链路必须仍然成立
 *
 * 背景：B3586 把 `resultFull` 挪到 `history_full/<id>.json`（索引只留 `resultFullRef`）。这类"数据形态变更"
 * 最危险的不是新代码，而是**没跟上的周边工具**——本批一查就发现两处：
 *   1. `scripts/trim_history_full.mjs` 只认内联 `resultFull` → 面对外置库会打印 `rowsWithFullBefore: 0`
 *      （看着像"库里没有全文"），`--apply` 也什么都不做；
 *   2. `scripts/restore_history_archived.mjs` 只搬索引行，**不检查 blob 是否还在** → 可能"恢复成功"却没有全文。
 *
 * 另外验证一个关键不变量：**裁剪/归档只搬索引，不删 blob**；删行才删 blob。
 * 否则用户从"已归档"里点找回，会拿回一条没有报告的壳。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { historyRouter } from '../../server/routes/history.ts';
import { saveConfig } from '../../server/config_store.ts';
import { signToken } from '../../server/license_core.ts';

/** **B5193b** —— 整片并行跑时 `beforeEach` 被拖到 60s 以上（`Hook timed out in 60000ms`）。
 *  该 hook 要建临时目录 + 写索引/blob；与 B5144b 给 `b3586` 的处理相同：文件级放宽。 */
vi.setConfig({ testTimeout: 300_000, hookTimeout: 180_000 });

const SECRET = 'b3587secret'.repeat(4);
const KEYS = ['HISTORY_DATA_FILE', 'HISTORY_FULL_DIR', 'HISTORY_ARCHIVE_FILE', 'HISTORY_VOLUME_CAP_MB', 'LICENSE_JWT_SECRET', 'CONFIG_FILE'] as const;
const backup: Record<string, string | undefined> = {};

let dir = '';
let store = '';
let fullDir = '';
let archive = '';
let srv: import('node:http').Server | null = null;
let base = '';
let token = '';

function bigFull(tag: string, mb: number) {
  const fill = tag.repeat(Math.ceil((mb * 1024 * 1024) / tag.length / 3));
  return { lifecycleReport: { rows: [{ fill }, { fill }] }, baziChart: { ancientReadings: [{ reading: fill }] } };
}

const H = () => ({ 'content-type': 'application/json', authorization: `Bearer ${token}` });

beforeEach(async () => {
  for (const k of KEYS) backup[k] = process.env[k];
  dir = mkdtempSync(path.join(tmpdir(), 'b3587-'));
  store = path.join(dir, 'history_data.json');
  fullDir = path.join(dir, 'history_full');
  archive = path.join(dir, 'history_archive.jsonl');
  writeFileSync(store, JSON.stringify({ history: [], updatedAt: 0 }));
  process.env.HISTORY_DATA_FILE = store;
  process.env.HISTORY_FULL_DIR = fullDir;
  process.env.HISTORY_ARCHIVE_FILE = archive;
  process.env.HISTORY_VOLUME_CAP_MB = '1';           // 上限 = max(1MB, 2×最大单行) → 三行 3MB 必裁一条
  process.env.LICENSE_JWT_SECRET = SECRET;
  process.env.CONFIG_FILE = path.join(dir, 'config.json');
  saveConfig({ license: { jwtSecret: SECRET } }, process.env.CONFIG_FILE);
  token = signToken({ deviceId: 'b3587', grants: [], userId: 'u_b3587' }, SECRET);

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

describe('B3587 外置存储下的归档/裁剪/恢复', () => {
  it('锁1：体积裁剪把最旧一行移入归档，但**不删它的 blob**（找回时仍能拿到全文）', async () => {
    const ids: string[] = [];
    for (const tag of ['AAA', 'BBB', 'CCC']) {
      const r = await fetch(`${base}/api/history`, { method: 'PUT', headers: H(), body: JSON.stringify({ type: 'bazi', title: `行${tag}`, resultFull: bigFull(tag, 3) }) });
      expect(r.status).toBe(200);
      ids.push((await r.json()).id);
    }
    const disk = JSON.parse(readFileSync(store, 'utf8'));
    expect(disk.history.length).toBeLessThan(3);                       // 裁剪真的发生了
    const archivedIds = readFileSync(archive, 'utf8').split('\n').filter(Boolean)
      .map((l) => JSON.parse(l)).map((e) => e.row.id);
    expect(archivedIds.length).toBeGreaterThan(0);
    for (const id of archivedIds) {
      expect(existsSync(path.join(fullDir, `${id}.json`)), `归档行的 blob 不能被删：${id}`).toBe(true);
    }
  });

  it('锁2：归档列表 hasFull=true，点找回后 GET :id 全文可从 blob 读回', async () => {
    for (const tag of ['DDD', 'EEE', 'FFF']) {
      await fetch(`${base}/api/history`, { method: 'PUT', headers: H(), body: JSON.stringify({ type: 'bazi', title: `行${tag}`, resultFull: bigFull(tag, 3) }) });
    }
    const arch = await (await fetch(`${base}/api/history/archived`, { headers: H() })).json();
    expect(arch.archived.length).toBeGreaterThan(0);
    expect(arch.archived.every((a: any) => a.hasFull === true)).toBe(true);

    const target = arch.archived[0];
    const restored = await (await fetch(`${base}/api/history/archived/${target.id}/restore`, { method: 'POST', headers: H() })).json();
    expect(restored.ok).toBe(true);
    const one = await (await fetch(`${base}/api/history/${target.id}`, { headers: H() })).json();
    expect(one.resultFull, '找回的行必须有完整报告').toBeTruthy();
    expect(one.resultFull.lifecycleReport?.rows?.length).toBe(2);
  });

  it('锁3：trim_history_full 认外置（报告 rowsExternal），dry-run 不删 blob，--apply 只降级超出 keep 的', () => {
    // 手工造 4 条外置行（同一用户），keep=2 时应有 2 条被降级
    mkdirSync(fullDir, { recursive: true });
    const rows = [0, 1, 2, 3].map((i) => {
      const id = `row${i}`;
      const json = JSON.stringify({ lifecycleReport: { tag: id, pad: 'x'.repeat(200_000) } });
      writeFileSync(path.join(fullDir, `${id}.json`), json);
      return { id, userId: 'u1', type: 'bazi', title: id, createdAt: i + 1, updatedAt: i + 1, resultFullRef: id, resultFullBytes: Buffer.byteLength(json) };
    });
    writeFileSync(store, JSON.stringify({ history: rows, updatedAt: 9 }));
    const script = path.resolve(process.cwd(), 'scripts', 'trim_history_full.mjs');
    const env = { ...process.env, HISTORY_DATA_FILE: store, HISTORY_FULL_DIR: fullDir };

    const dry = JSON.parse(execFileSync(process.execPath, [script, '--keep', '2'], { env, encoding: 'utf8' }).trim());
    expect(dry.rowsExternal).toBe(4);                 // 首版会误报 0
    expect(dry.rowsWithFullBefore).toBe(4);
    expect(dry.rowsTrimmed).toBe(2);
    expect(existsSync(path.join(fullDir, 'row0.json'))).toBe(true);   // dry-run 不动数据

    execFileSync(process.execPath, [script, '--keep', '2', '--apply'], { env, encoding: 'utf8' });
    const after = JSON.parse(readFileSync(store, 'utf8'));
    const stillRef = after.history.filter((r: any) => r.resultFullRef);
    expect(stillRef.map((r: any) => r.id).sort()).toEqual(['row2', 'row3']);   // 保留最新 2 条
    expect(existsSync(path.join(fullDir, 'row0.json'))).toBe(false);           // 被降级的 blob 已删
    expect(existsSync(path.join(fullDir, 'row3.json'))).toBe(true);
  });

  it('锁4：restore_history_archived 对"blob 已丢"的行给出明确警告（不许假装恢复完整）', () => {
    const rows = [{ id: 'ghost1', userId: 'u1', type: 'bazi', title: 'ghost', createdAt: 1, updatedAt: 1, resultFullRef: 'ghost1', resultFullBytes: 100 }];
    writeFileSync(archive, JSON.stringify({ archivedAt: 2, reason: 'volume', row: rows[0] }) + '\n');
    writeFileSync(store, JSON.stringify({ history: [], updatedAt: 0 }));
    const script = path.resolve(process.cwd(), 'scripts', 'restore_history_archived.mjs');
    const out = JSON.parse(execFileSync(process.execPath, [script, '--ids', 'ghost1'], { env: { ...process.env, HISTORY_DATA_FILE: store, HISTORY_FULL_DIR: fullDir }, encoding: 'utf8' }).trim());
    expect(out.restorable).toBe(1);
    expect(out.restoreWithoutFull).toEqual(['ghost1']);
    expect(String(out.warning)).toContain('完整报告');
  });
});
