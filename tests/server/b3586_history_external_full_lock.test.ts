/**
 * B3586 锁：历史库「小索引 + 大文件外置」——保存不再整库序列化/整库重写
 *
 * 实测动机（真实用户日志）：`PUT /api/history` **9.4s**，且这 9 秒里**整个站点不响应**——
 * 每次保存都要 `JSON.stringify` 整份 187MB（≈2.4s，同步，实测 PUT 期间 `/api/health` 最慢 2.4s）
 * 再整份重写（≈1.5s）。改异步写只解决后者，序列化仍在主线程；根因是"一行 11–48MB 全文塞在同一个 JSON 里"。
 *
 * 本批把 `resultFull` 外置到 `history_full/<id>.json`，索引只留 `resultFullRef` + `resultFullBytes`。
 * 实测（同一份 178.8MB 真实库副本 + 5.97MB 请求体）：
 *   迁移前 PUT **6,781ms** / 迁移后 **145ms**；PUT 期间 health 最慢 **2,473ms → 39ms**。
 *
 * 锁的纪律：锁**能力**（外置、可读回、删除清 blob、失败回退内联、幂等迁移），不锁实现细节。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import express from 'express';
import { historyRouter } from '../../server/routes/history.ts';
import { saveConfig } from '../../server/config_store.ts';

const BIRTH = { birthDateTime: '1984-12-02 10:00:00' };
const SECRET = 'b3586secret'.repeat(4);

function bigFull(label: string, mb = 1): Record<string, unknown> {
  // 造一份 ~mb 的报告。**关键**：主体必须放在"瘦身后仍保留"的字段里（lifecycleReport），
  // 否则（像首版那样把体积全塞在 ancientReadings）入库瘦身会把它削成 100 字节，测不出外置效果。
  const fill = label.repeat(Math.ceil((mb * 1024 * 1024) / label.length / 4));
  return {
    baziChart: { ancientReadings: [{ reading: fill }], pillars: ['甲子', '乙丑'] },   // 纯载荷（应被摘）
    lifecycleReport: { note: label, rows: [{ fill }, { fill }] },                     // 真实内容（应保留）
  };
}

/**
 * **B5144 续**：整片并行跑时 `beforeEach` 偶发 `Hook timed out in 60000ms`
 * （该 hook 要动态 import `server/license_core.ts` + 写临时 config + `app.listen`，
 * 3,795 个用例抢 CPU 时模块 transform 可能超过默认 60s）。
 * 断言本身没错，是**环境争用** ⇒ 文件级放宽（B5097 同法）。
 */
vi.setConfig({ testTimeout: 600_000, hookTimeout: 180_000 });

describe('B3586 历史库外置存储', () => {
  let dir = '';
  let store = '';
  let fullDir = '';
  let server: import('node:http').Server;
  let base = '';
  let savedEnv: Record<string, string | undefined>;

  beforeEach(async () => {
    dir = mkdtempSync(path.join(tmpdir(), 'b3586-'));
    store = path.join(dir, 'history.json');
    fullDir = path.join(dir, 'history_full');
    writeFileSync(store, JSON.stringify({ history: [], updatedAt: 0 }));
    savedEnv = {
      HISTORY_DATA_FILE: process.env.HISTORY_DATA_FILE, HISTORY_FULL_DIR: process.env.HISTORY_FULL_DIR,
      LICENSE_JWT_SECRET: process.env.LICENSE_JWT_SECRET, CONFIG_FILE: process.env.CONFIG_FILE,
    };
    process.env.HISTORY_DATA_FILE = store;
    process.env.HISTORY_FULL_DIR = fullDir;
    process.env.LICENSE_JWT_SECRET = SECRET;
    // jwtSecret() 读的是 config_store（不是纯环境变量）→ 必须同时写临时 CONFIG_FILE
    process.env.CONFIG_FILE = path.join(dir, 'config.json');
    saveConfig({ license: { jwtSecret: SECRET } }, process.env.CONFIG_FILE);
    const { signToken } = await import('../../server/license_core.ts');
    // 必须用 `userId`（routes/history.ts 的 loggedInUserId 读 payload.userId；写 sub 会 401）
    const token = signToken({ deviceId: 'b3586', grants: [], userId: 'u_b3586' }, SECRET);
    const app = express();
    app.use(express.json({ limit: '40mb' }));
    app.use(historyRouter);
    await new Promise<void>((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
    const addr = server.address() as { port: number };
    base = `http://127.0.0.1:${addr.port}`;
    (globalThis as { __b3586Token?: string }).__b3586Token = token;
  });

  afterEach(async () => {
    await new Promise<void>((r) => server?.close(() => r()));
    for (const [k, v] of Object.entries(savedEnv)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    rmSync(dir, { recursive: true, force: true });
  });

  const H = () => ({ 'content-type': 'application/json', authorization: `Bearer ${(globalThis as any).__b3586Token}` });

  it('锁1：PUT 后索引只留引用（无内联全文），blob 落盘且字节数一致', async () => {
    const full = bigFull('A', 1);
    const r = await fetch(`${base}/api/history`, { method: 'PUT', headers: H(), body: JSON.stringify({ type: 'bazi', title: '外置测试', birthData: BIRTH, resultFull: full }) });
    expect(r.status).toBe(200);
    const { id } = await r.json();

    const disk = JSON.parse(readFileSync(store, 'utf8'));
    const row = disk.history.find((h: any) => h.id === id);
    expect(row, '行必须入库').toBeTruthy();
    // 能力：全文不在索引里，但引用与字节数在（体积统计因此变成 O(1)）
    expect(row.resultFull ?? null).toBeNull();
    expect(typeof row.resultFullRef).toBe('string');
    expect(row.resultFullBytes).toBeGreaterThan(1000);
    const blob = path.join(fullDir, `${row.resultFullRef}.json`);
    expect(existsSync(blob)).toBe(true);
    expect(statSync(blob).size).toBe(row.resultFullBytes);
    // 索引必须远小于 blob（证明"整库 187MB 重写"被打断）
    expect(statSync(store).size).toBeLessThan(statSync(blob).size / 4);
  });

  it('锁2：列表 hasFull 认外置；GET :id 能读回全文；DELETE 同时清掉 blob', async () => {
    const full = bigFull('B', 1);
    const { id } = await (await fetch(`${base}/api/history`, { method: 'PUT', headers: H(), body: JSON.stringify({ type: 'bazi', title: '读回测试', resultFull: full }) })).json();

    const list = await (await fetch(`${base}/api/history`, { headers: H() })).json();
    expect(list.history[0].hasFull).toBe(true);
    expect(list.history[0].resultFull).toBeUndefined();          // 列表仍脱敏

    const one = await (await fetch(`${base}/api/history/${id}`, { headers: H() })).json();
    expect(one.resultFull).toBeTruthy();
    expect(Object.keys(one.resultFull)).toContain('lifecycleReport');   // 读回的是完整报告
    // B3586：入库前瘦身（与响应同一契约）——纯载荷 ancientReadings 不该被存
    expect(one.resultFull.baziChart?.ancientReadings).toBeUndefined();
    expect(one.resultFull.lifecycleReport).toBeTruthy();

    const blob = path.join(fullDir, `${id}.json`);
    expect(existsSync(blob)).toBe(true);
    const del = await fetch(`${base}/api/history/${id}`, { method: 'DELETE', headers: H() });
    expect(del.status).toBe(200);
    expect(existsSync(blob)).toBe(false);                         // 不留孤儿文件
  });

  it('锁3：id 不安全（会拼进文件名）→ 不外置，回退内联存储，绝不丢报告', async () => {
    // 客户端可以自带 id；`bad/id` 会让路径穿越出 history_full —— 必须被白名单挡住并回退内联
    const full = { lifecycleReport: { note: 'inline-fallback' } };
    const r = await fetch(`${base}/api/history`, { method: 'PUT', headers: H(), body: JSON.stringify({ id: 'bad/id', type: 'bazi', title: '穿越测试', resultFull: full }) });
    expect(r.status).toBe(200);
    const disk = JSON.parse(readFileSync(store, 'utf8'));
    const row = disk.history.find((h: any) => h.id === 'bad/id');
    expect(row.resultFullRef).toBeUndefined();
    expect(row.resultFull).toBeTruthy();                          // 报告仍在（宁可索引大，也不丢）
    expect(existsSync(path.join(dir, 'bad', 'id.json'))).toBe(false);
  });

  it('锁4：迁移脚本 dry-run 不改文件；--apply 把内联外置、幂等、可读回', () => {
    // 造"迁移前"的库：两条内联全文
    const rows = [
      { id: 'rowA123', userId: 'u1', type: 'bazi', title: 'A', createdAt: 1, updatedAt: 1, resultFull: bigFull('C', 1) },
      { id: 'rowB456', userId: 'u1', type: 'bazi', title: 'B', createdAt: 2, updatedAt: 2, resultFull: bigFull('D', 1) },
    ];
    writeFileSync(store, JSON.stringify({ history: rows, updatedAt: 2 }));
    const beforeBytes = statSync(store).size;
    const script = path.resolve(process.cwd(), 'scripts', 'migrate_history_external_full.mjs');
    const env = { ...process.env, HISTORY_DATA_FILE: store, HISTORY_FULL_DIR: fullDir };

    execFileSync(process.execPath, [script], { env, encoding: 'utf8' });
    expect(statSync(store).size).toBe(beforeBytes);               // dry-run 不动数据
    expect(existsSync(fullDir)).toBe(false);

    const out = execFileSync(process.execPath, [script, '--apply'], { env, encoding: 'utf8' });
    expect(out).toContain('外置成功');
    const afterBytes = statSync(store).size;
    expect(afterBytes).toBeLessThan(beforeBytes / 4);             // 索引显著变小
    const disk = JSON.parse(readFileSync(store, 'utf8'));
    for (const row of disk.history) {
      expect(row.resultFull).toBeUndefined();
      expect(existsSync(path.join(fullDir, `${row.resultFullRef}.json`))).toBe(true);
    }
    // 读回：迁移后的 blob 必须能解析且含原内容
    const blobA = JSON.parse(readFileSync(path.join(fullDir, 'rowA123.json'), 'utf8'));
    expect(blobA.lifecycleReport).toBeTruthy();

    // 幂等：再跑一次不重复外置、不破坏数据
    const second = execFileSync(process.execPath, [script, '--apply'], { env, encoding: 'utf8' });
    expect(second).toContain('外置成功');
    expect(statSync(store).size).toBe(afterBytes);
  });

  it('锁5：路由层用异步保存（不得在请求里同步重写整库）', () => {
    const src = readFileSync(path.resolve(process.cwd(), 'server', 'routes', 'history.ts'), 'utf8');
    expect(src).toContain('await saveHistoryFileAsync(file)');
    expect(src).not.toMatch(/\n\s*saveHistoryFile\(file\);/);      // 同步版不得出现在 handler 里
    // 体积统计必须走 O(1) 的 rowFullBytes，而不是整行 stringify
    expect(src).toContain('rowFullBytes(h)');
  });
});
