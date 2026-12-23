/**
 * B4788 —— 阴宅慢请求台账里**四个只写不读的字段**（B4786/B4787 同族第三次）。
 *
 * `cacheHit`（B4302）/ `counts.*`（B4294）/ `demGrid.*`（B4295）/ `ua`（B4297）
 * 都写进了 `yin_perf-*.jsonl`，而 `logs:yin-perf` 一个都没读 ⇒
 * **统计 p50 时把"1ms 的缓存命中"和"10s 的冷算"混在一起**（这比"少一个字段"严重：它让结论错）。
 *
 * 判据：① 命中/冷算必须分开 ② 工作量/分辨率/UA 有值 ③ 缺字段 ⇒ n=0（不当 0 值）
 * ④ 接线（工具 import + 打印 + JSON 暴露）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { summarizeYinPerfExtra } from '../../scripts/lib/perf_rollup.mjs';

const row = (over = {}) => ({
  totalMs: 1000,
  cacheHit: false,
  counts: { candidates: 100, evaluatedPoints: 90, veins: 80, analysisPerPointMs: 20 },
  demGrid: { width: 198, height: 198, resolution: 30 },
  ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/145',
  ...over,
});

describe('B4788 阴宅台账四个只写不读的字段', () => {
  it('① 命中与冷算必须分开（混算 p50 会把"缓存命中"读成"计算变快"）', () => {
    const s = summarizeYinPerfExtra([
      row({ totalMs: 8, cacheHit: true, client: { effectiveMs: 6000 } }),
      row({ totalMs: 12, cacheHit: true, client: { effectiveMs: 8000 } }),
      row({ totalMs: 9000, cacheHit: false }),
      row({ totalMs: 3000, cacheHit: false }),
    ]);
    // 最近秩：n=2 的 p50 取 index 0（较小者），不是平均值
    expect(s.cacheSplit).toMatchObject({ hit: 2, cold: 2, coldTotalP50: 3000, hitTotalP50: 8, hitClientP50: 6000 });
    // 反证：命中样本绝不能进冷算分布（否则 p50 被拉到 12ms）
    expect(s.cacheSplit.coldTotalP50).toBeGreaterThan(1000);
  });

  it('② 工作量 / DEM 分辨率 / UA Top 都有值', () => {
    const s = summarizeYinPerfExtra([row(), row({ counts: { candidates: 300, evaluatedPoints: 280, veins: 90, analysisPerPointMs: 40 } })]);
    expect(s.workload).toMatchObject({ n: 2, candidatesP50: 100, evaluatedP50: 90, veinsP50: 80, perPointP50: 20 });
    expect(s.demResolution).toMatchObject({ n: 2, p50: 30 });
    expect(s.uaTop[0].n).toBe(2);
    expect(s.uaTop[0].ua.length).toBeLessThanOrEqual(40);
  });

  it('③ 缺字段 ⇒ n=0 且分位为 null（**不许把缺失当 0 值**）', () => {
    const s = summarizeYinPerfExtra([{ totalMs: 5 }, { totalMs: 6, counts: {}, demGrid: null, ua: null }]);
    expect(s.workload).toMatchObject({ n: 0, candidatesP50: null, perPointP50: null });
    expect(s.demResolution).toMatchObject({ n: 0, p50: null });
    expect(s.uaTop).toEqual([]);
    expect(s.cacheSplit).toMatchObject({ hit: 0, cold: 2 });
  });

  it('④ 非有限数必须过滤（NaN 不许污染分位与工作量）', () => {
    const s = summarizeYinPerfExtra([
      row({ counts: { candidates: Number.NaN, evaluatedPoints: 10, veins: Number.POSITIVE_INFINITY, analysisPerPointMs: 5 } }),
      row({ counts: { candidates: 20, evaluatedPoints: 20, veins: 7, analysisPerPointMs: 5 } }),
    ]);
    expect(s.workload.n).toBe(2);
    expect(s.workload.candidatesP50).toBe(20);
    expect(s.workload.veinsP50).toBe(7);
  });

  it('⑤ 接线：logs:yin-perf 必须 import + 打印 + JSON 暴露四个字段', () => {
    const s = fs.readFileSync('scripts/yin_perf_summary.mjs', 'utf8');
    expect(s).toContain("import { summarizeYinPerfExtra } from './lib/perf_rollup.mjs'");
    expect(s).toContain('const extra = summarizeYinPerfExtra(rows);');
    for (const k of ['cacheSplit', 'workload', 'demResolution', 'uaTop']) {
      expect(s).toContain(`${k}: extra.${k},`);
    }
    expect(s).toContain('样本构成：冷算');
    expect(s).toContain('工作量：候选');
    expect(s).toContain('DEM 有效分辨率 p50');
    expect(s).toContain('UA Top');
  });
});
