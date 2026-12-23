import { describe, it, expect } from 'vitest';
import { slimReportForResponseWith, droppedBaziReadingsBytes } from '../../server/report_slim.ts';

/**
 * B3582 — 再瘦 8.2MB：`baziChart.ancientReadings` 默认不随响应下发
 *
 * 实测（1984-12-02 命例）：响应 19.46MB，其中 `baziChart` 8.24MB、`ancientReadings` **8,232,133 B / 915 条**
 * （`sourcePassages` 6.93MB + `enrichedText` 1.03MB + `reading` 0.23MB）。
 * 全仓 `grep ancientReadings` 只有两处：引擎内部生成、以及 `CaseComparisonView` ——
 * **后者用的是自己 `calculateBazi()` 现算的 chart**（`runSystemAnalysis` 内），不读响应这份。
 * → 这 8.2MB 是纯载荷。
 *
 * 口径：默认摘（`slimReportForResponseWith`），显式 `keepBaziReadings`（`?include=readings`）才保留；
 * **服务端缓存仍是全量**，AI/审计/导出侧不受影响。
 */
const mkReport = () => ({
  baziChart: {
    day: { gan: '甲', zhi: '子' },
    ancientReadings: Array.from({ length: 20 }, (_, i) => ({
      reading: { reading: `断语${i}`, source: '千里命稿' },
      sourcePassages: [{ text: 'x'.repeat(200) }],
      enrichedText: 'y'.repeat(40),
    })),
  },
  periodReading: { a: 1 },
  lifecycleReport: { b: 2 },
  astrometricData: { bazi: { day: { gan: '甲' }, ancientReadings: [{ reading: 'dup' }] } },
});

describe('B3582 baziChart.ancientReadings 默认摘除', () => {
  it('锁1：默认摘掉（且 B3484 的 astrometricData 那份也仍被摘）', () => {
    const slim = slimReportForResponseWith(mkReport()) as Record<string, any>;
    expect(slim.baziChart.ancientReadings).toBeUndefined();
    expect(slim.astrometricData.bazi.ancientReadings).toBeUndefined();
    // 其它字段原样保留
    expect(slim.baziChart.day).toEqual({ gan: '甲', zhi: '子' });
    expect(slim.periodReading).toEqual({ a: 1 });
    expect(slim.lifecycleReport).toEqual({ b: 2 });
  });

  it('锁2：keepBaziReadings=true → 保留全量（`?include=readings` 用）', () => {
    const slim = slimReportForResponseWith(mkReport(), { keepBaziReadings: true }) as Record<string, any>;
    expect(slim.baziChart.ancientReadings).toHaveLength(20);
    // B3593 迁移：`keepBaziReadings` 的语义是"**要回全量**"，所以 `astrometricData.bazi.ancientReadings`
    // 也必须保留。原断言写的是"仍然摘（B3484 不变）"——那让 `?include=readings` 变成"半量"，
    // 名字与行为不一致（导出/历史取全文时会被误读成"这份数据本来就缺断语"）。
    expect(slim.astrometricData.bazi.ancientReadings).toHaveLength(1);   // fixture 里 astro 那份只有 1 条
    // 默认（不传开关）仍要摘这两处——那条能力由锁1 守
    const def = slimReportForResponseWith(mkReport()) as Record<string, any>;
    expect(def.baziChart.ancientReadings).toBeUndefined();
    expect(def.astrometricData.bazi.ancientReadings).toBeUndefined();
  });

  it('锁3：不可变 + 能度量瘦身幅度', () => {
    const original = mkReport();
    const before = JSON.stringify(original).length;
    slimReportForResponseWith(original);
    expect(JSON.stringify(original).length).toBe(before);          // 入参未被修改
    expect(droppedBaziReadingsBytes(original)).toBeGreaterThan(4000);
    expect(droppedBaziReadingsBytes(slimReportForResponseWith(original))).toBe(0);
  });

  it('锁4：源码口径 —— 四个响应出口都走 With 版本，且开关按 `include=readings` 解析', () => {
    const src = require('node:fs').readFileSync('server.ts', 'utf8') as string;
    // B3828：`/api/analyze` 的命中出口改为"直接发已瘦身并序列化的串"，所以 With 版本调用从 4 处降到 3 处。
    // 判据改为：三个重端点出口都走 With 版 + 命中出口的缓存体**本身就是瘦身后序列化的结果**。
    const withCount = (src.match(/slimReportForResponseWith\(/g) ?? []).length;
    // B3831：/api/calculate 也改走 `serveReportBody`（瘦身在 produce() 内），With 调用数 3 → 2
    expect(withCount).toBeGreaterThanOrEqual(2);
    expect(src).toContain("const slimmed = slimReportForResponseWith(report, { keepBaziReadings: keepReadings });");
    expect(src).toContain("const variant = keepReadings ? 'readings' : 'slim';");
    expect(src).toContain('function wantsReadings(');
    expect(src).toContain('includes("readings")');
  });
});
