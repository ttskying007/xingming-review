import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3516 — `/api/debug-chart` 移出主线程（B3483 的漏网端点）
 *
 * 实测（dist :3126，带鉴权）：
 *   修复前：200 / **18,284ms** / 14.5MB；期间 `/api/health` 首个采样被堵 **8,035ms**（后续正常）
 *   修复后：200 / 12,347ms / 9 个字段齐全；期间 health **10/4/4/4/4/4/6/24 ms**
 * 即：这个调试端点此前仍在主线程同步跑整盘，是「点一下就冻站 8–18s」的同源隐患，与 B3483 修法一致。
 */
const root = resolve(__dirname, '../..');
const src = readFileSync(resolve(root, 'server.ts'), 'utf8');

describe('B3516 debug-chart 走 worker', () => {
  it('锁1：handler 为 async，且整盘计算用 await runFullReport', () => {
    expect(src).toContain('app.post("/api/debug-chart", async (req, res) => {');
    const seg = src.slice(src.indexOf('app.post("/api/debug-chart"'), src.indexOf('app.post("/api/debug-chart"') + 4000);
    expect(seg).toContain('await runFullReport(birthDateTime');
    expect(seg).not.toMatch(/= compileFullReport\(/);
  });

  it('锁2：worker 池兜底仍在（worker 不可用不影响该端点）', () => {
    const pool = readFileSync(resolve(root, 'server/engine_pool.ts'), 'utf8');
    expect(pool).toContain('flushToMainThread');
  });
});
