/**
 * B1138 永久测试：慢推算分段计时落盘归因（日志驱动迭代）
 *
 * 0914-0919 user_activity 实录：单用户 /api/calculate 慢请求 21s-86s（全 200），
 * 但 B1065 仅请求级 compileMs（stdout 不落盘）——无法归因热点引擎段。
 * 本批：perf_logger 分段累计（takePerfSegments 取出清零）+ server.ts 慢推算 >10s
 * 时把 segments 落盘 server/data/calc_perf.jsonl，下轮日志分析可直接定位热点。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('B1138 慢推算分段落盘归因', () => {
  it('① perf_logger：分段累计 + takePerfSegments 取出清零', () => {
    const src = readFileSync('src/engine/utils/perf_logger.ts', 'utf8');
    expect(src).toContain('lastStarts.set(label, Date.now())');
    expect(src).toContain('lastSegments.set(label, (lastSegments.get(label) ?? 0) + (Date.now() - t0))');
    expect(src).toContain('export function takePerfSegments()');
    expect(src).toContain('lastSegments.clear()');
  });

  it('② server.ts：compileMs > 10s 时 segments 落盘 calc_perf.jsonl（失败不阻断响应）', () => {
    const src = readFileSync('server.ts', 'utf8');
    expect(src).toContain("takePerfSegments()");
    expect(src).toContain("calc_perf.jsonl");
    expect(src).toContain('catch { /* 落盘失败不阻断响应 */ }');
  });

  it('③ takePerfSegments 行为级验证（累计/取出/清零）', async () => {
    const { perfStart, perfEnd, takePerfSegments } = await import('../../src/engine/utils/perf_logger.ts');
    perfStart('[perf] segA');
    perfEnd('[perf] segA');
    perfStart('[perf] segB');
    perfEnd('[perf] segB');
    const segs = takePerfSegments();
    expect(Object.keys(segs).length).toBeGreaterThanOrEqual(2);
    expect(segs['[perf] segA']).toBeGreaterThanOrEqual(0);
    // 取出后清零
    expect(Object.keys(takePerfSegments()).length).toBe(0);
  });
});
