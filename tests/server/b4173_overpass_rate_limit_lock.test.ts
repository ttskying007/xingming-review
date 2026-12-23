/**
 * B4173 — Overpass 出站令牌桶（只节流不拒绝）
 *
 * 量化依据（2026-11-09）：`prod.log` 的 `[XMSY][dem]` 行 9,784 条，**峰值 275 行/分钟 ≈ 4.6/s**，
 * 其中 `过于频繁` 204 条。逐时段核对：5 个高峰时段的 `/api/fengshui/yin` **全是探针**（真实用户 0 条）
 * ⇒ 限流是我们自己的审计把上游打出来的。
 *
 * 公共 Overpass 约 **2 req/s/IP** ⇒ 限额到 2/s：慢，但**不降级**。
 */
import { describe, it, expect, afterEach } from 'vitest';
import { takeOverpassToken, resetOverpassTokensForTest } from '../../server/routes/geo_proxy';

const orig = process.env.OVERPASS_MAX_RPS;
afterEach(() => {
  if (orig === undefined) delete process.env.OVERPASS_MAX_RPS; else process.env.OVERPASS_MAX_RPS = orig;
});

describe('B4173 Overpass 令牌桶', () => {
  it('锁1：桶内令牌可立即取用（不惩罚正常速率）', async () => {
    resetOverpassTokensForTest(2);
    const a = await takeOverpassToken();
    const b = await takeOverpassToken();
    expect(a.waitedMs).toBeLessThan(50);
    expect(b.waitedMs).toBeLessThan(50);
  });

  it('锁2（行为）：超额后**等待**而不是拒绝（第三个要等 ~1/rps）', async () => {
    resetOverpassTokensForTest(2);
    await takeOverpassToken();
    await takeOverpassToken();
    const t0 = Date.now();
    const c = await takeOverpassToken();
    const elapsed = Date.now() - t0;
    // 2 req/s ⇒ 第三个约等 500ms（放宽到 200–1500ms，避免 CI 竞态）
    expect(c.waitedMs).toBeGreaterThan(150);
    expect(elapsed).toBeLessThan(2000);   // 但必须**返回**（不是永久阻塞）
  });

  it('锁3：rps=0 关闭限速（立即返回，供压测/诊断）', async () => {
    resetOverpassTokensForTest(0);
    for (let i = 0; i < 20; i++) {
      const r = await takeOverpassToken();
      expect(r.waitedMs).toBeLessThan(20);
    }
  });

  it('锁4：源码默认 2 req/s 且**只节流不拒绝**（无 429/throw 路径）', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync('server/routes/geo_proxy.ts', 'utf8');
    expect(src).toMatch(/OVERPASS_MAX_RPS/);
    expect(src).toMatch(/return 2;/);          // 默认值 2 req/s（测试环境另有 0 的旁路）
    // 令牌不足时是 await sleep，不是 return error
    expect(src).toMatch(/if \(ovpTokens >= 1\)/);
    expect(src).not.toMatch(/takeOverpassToken[\s\S]{0,200}throw new Error\('rate/);
  });
});
