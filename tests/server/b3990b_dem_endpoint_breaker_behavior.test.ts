/**
 * B3990b — 端点级熔断的**行为锁**（不是只扫源码）。
 *
 * 做法：请求一个**无 DEM 覆盖**的 bbox（太平洋中部），瓦片全部取不到 ⇒ `tileData.size === 0` ⇒ 502；
 * 连续 `DEM_ENDPOINT_BREAK_THRESHOLD=2` 次后，第 3 次应**立即 503**（带 Retry-After），不再烧预算。
 * 用 `vi.resetModules()` + 动态 import 获取干净的模块级状态，并用 express app.listen(0)（B3039 口径）。
 */
import { describe, it, expect, beforeAll } from 'vitest';
import express from 'express';
import { startFetchSafe } from '../fixtures/fetch_safe_server.ts';

let base = '';
let close: (() => void) | null = null;

beforeAll(async () => {
  process.env.DEM_ENDPOINT_BREAK_THRESHOLD = '2';
  process.env.DEM_ENDPOINT_BREAK_MS = '60000';
  process.env.DEM_REQUEST_BUDGET_MS = '4000'; // 缩短预算，避免测试久等
  const { demRouter } = await import('../../server/routes/dem_proxy');
  // B3706 纪律：listen(0)+fetch 必须走 startFetchSafe（避开 fetch 禁区端口）
  const { base: b, close: c } = await startFetchSafe(() => {
    const app = express();
    app.use(demRouter);
    return app.listen(0);
  });
  base = b;
  close = () => { void c(); };
}, 60_000);

describe('B3990 端点级熔断行为', () => {
  it('连续全败 2 次后，第 3 次立即 503（不再打满预算）', async () => {
    // 太平洋中部：Copernicus GLO-30 无覆盖 ⇒ 瓦片取不到
    const url = `${base}/api/dem/copernicus?west=-140.2&south=-10.2&east=-140.1&north=-10.1&width=8&height=8`;
    const rows: { status: number; ms: number; retryAfter: string | null }[] = [];
    for (let i = 0; i < 3; i++) {
      const t0 = Date.now();
      const r = await fetch(url);
      await r.text().catch(() => '');
      rows.push({ status: r.status, ms: Date.now() - t0, retryAfter: r.headers.get('retry-after') });
    }
    // 前两次：上游全败 ⇒ 502（或 503 若已熔断，取决于瓦片是否被快速判失败）
    expect([502, 503]).toContain(rows[0].status);
    // 第 3 次：必须是熔断快速失败
    expect(rows[2].status).toBe(503);
    expect(rows[2].ms).toBeLessThan(1500);
    expect(rows[2].retryAfter).toBeTruthy();
  }, 120_000);
});

afterAll(() => { close?.(); });
