/** B2321 日志批：2026-10-01~04 行为日志扫描（502 分类+认证探测拒绝+502 结构化改进源级锁） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('B2321 日志批', () => {
  it('dem_proxy 的 502 响应体带 retryable 标记 + Retry-After 头（B3573 起还有 504 预算路径）', () => {
    const s = readFileSync('server/routes/dem_proxy.ts', 'utf-8');
    // **保护能力不保护数量**：原断言"恰好 2 处"在 B3573 给影像分析加 504 预算路径后假红。
    // 口径改为：①copernicus 两条 502 仍带 retryable 与 Retry-After 60s；
    //           ②任何 `retryable: true` 的响应都必须同时设置 Retry-After（否则客户端无法退避）。
    expect(s.split('retryable: true').length - 1).toBeGreaterThanOrEqual(2);
    expect(s.split("res.set('Retry-After', '60')").length - 1).toBeGreaterThanOrEqual(2);
    const retryableCount = s.split('retryable: true').length - 1;
    const retryAfterCount = s.split("res.set('Retry-After'").length - 1;
    expect(retryAfterCount).toBeGreaterThanOrEqual(retryableCount);
  });
  it('日志实录分类登记台账', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2321（八百七十六');
    expect(t).toContain('copernicus 502×19');
  });
});
