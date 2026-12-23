/**
 * B3699 锁：**上游已知不可用时，兜底预算要放宽**（别在 6s 准点失败）
 *
 * 由来（今天实机）：探针一轮里 2 次 `POST /api/dem/elevation` **502（6,008 / 6,498ms）**，
 * 当时 `/api/health.elevationSource` = `degraded:true`，原因「兑底亦失败（上游 Open-Meteo HTTP 429）」。
 * 即主源被限流 → 只剩 terrarium → 而 terrarium 用的是同一条 6s 预算 → 冷瓦片一慢就 502。
 * 但此时没有第二条路：既然已确定主源不可用，多等几秒换来成功，比 6s 准点失败更好。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { elevationFallbackBudgetMs } from '../../server/routes/tile_proxy.ts';

describe('B3699 兜底预算按"主源是否可用"选择', () => {
  it('锁1：主源正常 → 仍用默认 6s（不为兜底多等）', () => {
    expect(elevationFallbackBudgetMs(false)).toBe(6000);
  });

  it('锁2：主源已知不可用 → 放宽到 12s', () => {
    expect(elevationFallbackBudgetMs(true)).toBe(12_000);
    expect(elevationFallbackBudgetMs(true)).toBeGreaterThan(elevationFallbackBudgetMs(false));
  });

  it('锁3：预算永远有下限 1000ms（配错成 0/负数也不许"立即放弃"）', () => {
    expect(elevationFallbackBudgetMs(false)).toBeGreaterThanOrEqual(1000);
    expect(elevationFallbackBudgetMs(true)).toBeGreaterThanOrEqual(1000);
  });

  it('锁4：路由里两个"主源不可用 → 兜底"的调用点都用了宽预算（能力锁）', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'server', 'routes', 'tile_proxy.ts'), 'utf8');
    const wide = src.match(/terrariumElevations\(upLats, upLngs, elevationFallbackBudgetMs\(true\)\)/g) ?? [];
    expect(wide.length).toBeGreaterThanOrEqual(2);
    // 失败的 note 必须带上**实际用掉的预算**（否则排查时看不出是 6s 还是 12s 耗尽）
    expect(src).toContain('terrarium 兜底预算耗尽（${Math.round(budgetMs)}ms）');
  });

  it('锁5：/api/health 里那条原因不许再有错别字「兑底」（会直接给运维看）', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'server', 'routes', 'tile_proxy.ts'), 'utf8');
    expect(src).not.toContain('`兑底亦失败');
    expect(src).toContain('兜底亦失败');
  });
});
