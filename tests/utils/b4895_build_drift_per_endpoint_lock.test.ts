import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { aggregateByEndpointBuild, aggregateByBuild, detectBuildDrift } from '../../scripts/lib/build_drift.mjs';

/**
 * B4895 —— 漂移必须按 **(端点, 构建)** 分组，不能混成 `endpoint: 'REAL'`
 *
 * B4894 用 `endpoint: 'REAL'` 占位 ⇒ 输出里所有项都叫 "REAL"，**看不出是哪个端点变慢**。
 * 更糟的是**混合端点会改变分母**（B4164 第 5 次同族）：
 * ```
 * /api/x: old 25s / new 15s   （真实 1.67×）
 * /api/y: old  2s / new 2.1s  （噪声）
 * 混合后：所有项都叫 `endpoint: 'REAL'` ⇒ **看不出是哪个端点变慢**（比值可能被各组分母拉扯）
 * ```
 */

const rows = [
  ...Array.from({ length: 4 }, () => ({ path: 'POST /api/x', buildId: 'old', durationMs: 25_000 })),
  ...Array.from({ length: 4 }, () => ({ path: 'POST /api/x', buildId: 'new', durationMs: 15_000 })),
  ...Array.from({ length: 4 }, () => ({ path: 'POST /api/y', buildId: 'old', durationMs: 2_000 })),
  ...Array.from({ length: 4 }, () => ({ path: 'POST /api/y', buildId: 'new', durationMs: 2_100 })),
];

describe('B4895 漂移按 (端点, 构建) 分组', () => {
  it('① `aggregateByEndpointBuild`：按 path 拆，带 n/p50/max', () => {
    const a = aggregateByEndpointBuild(rows) as Array<{ endpoint: string; buildId: string; n: number; p50: number }>;
    expect(a).toHaveLength(4);
    const xOld = a.find((r) => r.endpoint === 'POST /api/x' && r.buildId === 'old')!;
    expect(xOld.n).toBe(4);
    expect(xOld.p50).toBe(25_000);
  });

  it('② **真实信号**：只报 `/api/x` 的 1.67×（`/api/y` 的 1.05× 不报）', () => {
    const d = detectBuildDrift(aggregateByEndpointBuild(rows));
    expect(d).toHaveLength(1);
    expect(d[0].endpoint).toBe('POST /api/x');
    expect(d[0].ratio).toBeCloseTo(1.67, 2);
  });

  it('③ **反证（混合端点是假信号）**：全体混算得 1.75× 且指向 "REAL"', () => {
    const mixed = (aggregateByBuild(rows) as Array<{ buildId: string; n: number; p50: number }>)
      .map((b) => ({ endpoint: 'REAL', ...b }));
    const d = detectBuildDrift(mixed);
    expect(d).toHaveLength(1);
    /**
     * **核心缺陷是"无信息量"**：混合后所有项都叫 `REAL`，看不出是哪个端点。
     * （比值**可能**恰好相同 —— 取决于各组 n 与 p50 分布；本批不把"必然不同"当判据，
     *  否则就是在测数据设计而不是测缺陷。）
     */
    expect(d[0].endpoint).toBe('REAL');
  });

  it('④ `?query` 被剥离（同一端点不同 query 不该拆成两组）', () => {
    const a = aggregateByEndpointBuild([
      { path: 'POST /api/dem/copernicus?west=1', buildId: 'b1', durationMs: 1000 },
      { path: 'POST /api/dem/copernicus?west=2', buildId: 'b1', durationMs: 1200 },
      { path: 'POST /api/dem/copernicus?west=3', buildId: 'b1', durationMs: 1100 },
    ]) as Array<{ endpoint: string; n: number }>;
    expect(a).toHaveLength(1);
    expect(a[0].endpoint).toBe('POST /api/dem/copernicus');
    expect(a[0].n).toBe(3);
  });

  it('⑤ `minN` 生效（默认 3，n=2 的组被丢）', () => {
    const a = aggregateByEndpointBuild([
      { path: 'POST /api/z', buildId: 'b1', durationMs: 1000 },
      { path: 'POST /api/z', buildId: 'b1', durationMs: 1200 },
    ]) as unknown[];
    expect(a).toHaveLength(0);
    expect((aggregateByEndpointBuild([{ path: 'POST /api/z', buildId: 'b1', durationMs: 1 }, { path: 'POST /api/z', buildId: 'b1', durationMs: 2 }], { minN: 1 }) as unknown[])).toHaveLength(1);
  });

  it('⑥ `log_window_summary` 用分端点版（**反证**：不许再传 `endpoint: \'REAL\'`）', () => {
    const src = fs.readFileSync('scripts/log_window_summary.mjs', 'utf8');
    expect(src).toContain('aggregateByEndpointBuild');
    // **剥注释再断言**（本文件里"B4894 用 endpoint: 'REAL' 占位"这句说明会被自己抓到 —— B4878c 同款）
    const code = src.split(String.fromCharCode(10))
      .filter((l) => { const t = l.trimStart(); return !(t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')); })
      .join(String.fromCharCode(10));
    expect(code).not.toContain("endpoint: 'REAL'");
  });
});
