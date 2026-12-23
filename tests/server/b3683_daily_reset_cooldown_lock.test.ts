/**
 * B3683 锁：**"当日额度耗尽"的冷却应对着额度重置时刻**，不是拍一个 6h
 *
 * 实测（2026-10-25 07:04 本地 = **23:04 UTC**）：open-meteo 仍回
 * `429 {"reason":"Daily API request limit exceeded. Please try again tomorrow."}`，
 * 而它的免费额度在 **UTC 00:00** 重置（约 56 分钟后）。
 * 原实现按固定 6h 冷却：若在 21:15 UTC 撞到，会一直守到 **03:15 UTC** —— 比真正重置晚 3 小时+，
 * 期间**上游已恢复，我们却还在用兜底**。
 *
 * 处置：默认冷却到「下一个 UTC `ELEVATION_DAILY_RESET_UTC_HOUR`（默认 0）点 + 2 分钟缓冲」，
 * 上限 12h；显式设置 `ELEVATION_DAILY_EXHAUSTED_COOLDOWN_MS>0` 时仍按固定时长（压测/特殊环境用）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { nextDailyResetAt, dailyExhaustedUntil } from '../../server/routes/tile_proxy.ts';

const HOUR = 3600_000;

describe('B3683 日额度重置感知的冷却', () => {
  it('锁1：白天撞到额度耗尽 → 冷却到**次日 UTC 00:00 + 2 分钟**', () => {
    // 2026-10-24 12:00:00Z
    const now = Date.UTC(2026, 9, 24, 12, 0, 0);
    const until = nextDailyResetAt(now);
    expect(until).toBe(Date.UTC(2026, 9, 25, 0, 2, 0));
    expect(until - now).toBeGreaterThan(11 * HOUR);   // 约 12h
    expect(until - now).toBeLessThan(12.1 * HOUR);
  });

  it('锁2：深夜 23:04 UTC → 冷却只有约 **1 小时**（而不是 6h）', () => {
    const now = Date.UTC(2026, 9, 24, 23, 4, 0);
    expect(nextDailyResetAt(now)).toBe(Date.UTC(2026, 9, 25, 0, 2, 0));
    expect(dailyExhaustedUntil(now) - now).toBeLessThan(1.1 * HOUR);
  });

  it('锁3：缓冲窗口内（00:01 UTC，重置点后 1 分钟）→ 冷却只有约 1 分钟（不会整天锁住）', () => {
    const now = Date.UTC(2026, 9, 25, 0, 1, 0);
    expect(nextDailyResetAt(now)).toBe(Date.UTC(2026, 9, 25, 0, 2, 0));
    expect(dailyExhaustedUntil(now) - now).toBeLessThanOrEqual(61_000);
  });

  it('锁3b：重置点之后正常请求若再次被判耗尽 → 指向**明天**（只有缓冲窗口内才是分钟级）', () => {
    const now = Date.UTC(2026, 9, 25, 0, 5, 0);   // 已过缓冲窗口
    expect(nextDailyResetAt(now)).toBe(Date.UTC(2026, 9, 26, 0, 2, 0));
  });

  it('锁4：上限 12h（防止时区/配置把冷却拉成一整天以上）', () => {
    const now = Date.UTC(2026, 9, 24, 0, 3, 0);   // 刚过重置点 → 目标在 24h 后
    expect(dailyExhaustedUntil(now) - now).toBeLessThanOrEqual(12 * HOUR + 1000);
  });

  it('锁5：路由用 dailyExhaustedUntil()（不再直接用固定 6h 常量）', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'server', 'routes', 'tile_proxy.ts'), 'utf8');
    expect(src).toContain('elevationDailyExhaustedUntil = dailyExhaustedUntil(Date.now())');
    expect(src).not.toContain('elevationDailyExhaustedUntil = Date.now() + ELEVATION_DAILY_EXHAUSTED_COOLDOWN_MS');
  });
});
