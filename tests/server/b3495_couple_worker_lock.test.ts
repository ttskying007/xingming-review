import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3495 — 合婚端点移出主线程（台账 871）
 *
 * 背景：`/api/couple-analysis` 要**连算两张整盘**（各 10–20s）。B3483 只把
 * `/api/analyze`、`/api/calculate` 移进 worker 池，合婚仍在主线程同步跑
 * → 一次合婚等于把站点冻住 20–40s（与 524 同源）。
 *
 * 实测（dist，端口 3109）：合婚 18,134ms 期间 `/api/health` 2–14ms（一次 565ms 尖峰 =
 * 两份 ~18MB 报告在主线程 JSON.parse）。
 */
const root = resolve(__dirname, '../..');
const src = readFileSync(resolve(root, 'server.ts'), 'utf8');

describe('B3495 合婚走 worker 池', () => {
  it('锁1：handler 为 async，且两次整盘计算都用 await runFullReport', () => {
    expect(src).toContain('app.post("/api/couple-analysis", async (req, res) => {');
    const body = src.slice(src.indexOf('app.post("/api/couple-analysis"'));
    const seg = body.slice(0, body.indexOf('// API 2:'));
    expect(seg).toContain('await runFullReport(');
    // 两张盘都要走池（男 + 女）
    expect((seg.match(/await runFullReport\(/g) ?? []).length).toBe(2);
    // 反证：不得再残留同步整盘计算
    expect(seg).not.toMatch(/= compileFullReport\(/);
  });

  it('锁2：worker 池本身具备主线程兜底（合婚不能因 worker 不可用而失败）', () => {
    const pool = readFileSync(resolve(root, 'server/engine_pool.ts'), 'utf8');
    expect(pool).toContain('flushToMainThread');
    expect(pool).toContain('ENGINE_WORKERS');
  });
});
