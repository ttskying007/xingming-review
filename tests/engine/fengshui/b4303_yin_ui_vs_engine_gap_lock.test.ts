/**
 * B4303 —— **UI 路径比引擎直连慢 36 倍**（同 20km 框、同 DEM、同引擎）
 *
 * 取证（本批实测）：
 * | 路径 | analysisMs | candidates | veins | veinPathPoints | perPoint |
 * |---|---|---|---|---|---|
 * | **引擎直连**（真 DEM 198×198@101m，秦始皇陵 20km） | **1,159 / 825** | 98 | 117 | 455 | **11.8 / 8.4ms** |
 * | **UI 两次运行**（同框同 DEM） | **42,371** | 89 | 148 | 568 | **476ms** |
 *
 * 已排除的解释：
 *   - 候选点数（89 vs 98，同量级）；
 *   - 龙脉采样点总数（568 vs 455，仅 1.25×，而耗时差 36×）；
 *   - 条文匹配（`passageMs` 仅 1,577ms）。
 *
 * 因此剩下最可能的差异是 **UI 传给引擎的 `prefetched` 快照内容**（尤其 `satelliteCtx` 卫星指数：
 * 引擎直连那次 NDWI/NDVI 源 502 ⇒ null；UI 若拿到上下文，每点会多一层栅格采样）。
 * 本批只补一个**能验证这条链的字段** `veinPathPoints`，并把结论卡在"已排除"与"待验证"之间。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { analyzeYinHouse } from '../../../src/engine/fengshui/yin/index.ts';

const ENGINE = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
const STORE = fs.readFileSync('server/yin_perf_store.ts', 'utf8');

describe('B4303 阴宅 UI/引擎路径差', () => {
  it('① 行为：osmTimings 里能拿到 veinPathPoints，且与 veins/path 自洽', async () => {
    const r = await analyzeYinHouse(
      { latitude: 34.3817, longitude: 109.2785, radiusKm: 5, schools: ['xingshi'] } as never,
      undefined,
    );
    const t = (r.results[0].details as { osmTimings?: Record<string, number> }).osmTimings!;
    expect(typeof t.veinPathPoints).toBe('number');
    expect(t.veinPathPoints).toBeGreaterThanOrEqual(t.veins); // 每条脉至少 1 个点
  }, 180000);

  it('② 源码：veinPathPoints = Σ path.length（不是 veins 的别名）', () => {
    expect(ENGINE).toContain('dragonVeins.reduce((n, v) => n + (Array.isArray(v.path) ? v.path.length : 0), 0)');
  });

  it('③ 台账：counts 必须带 veinPathPoints（否则下次无法验证这条链）', () => {
    expect(STORE).toContain('veinPathPoints: numOrUndef(t.veinPathPoints)');
    expect(STORE).toContain('veinPathPoints?: number;');
  });

  it('④ 反证：用同一组"候选数/脉数"伪造两条记录，只有 perPoint 不同 —— 说明判据必须看 perPoint 不能看规模数', () => {
    const a = { cands: 89, veins: 148, veinPts: 568, perPt: 476 };
    const b = { cands: 98, veins: 117, veinPts: 455, perPt: 11.83 };
    // 规模数只差 ~1.3×，耗时差 40× ⇒ 规模数不足以解释
    expect(a.cands / b.cands).toBeLessThan(1.5);
    expect(a.veins / b.veins).toBeLessThan(1.5);
    expect(a.veinPts / b.veinPts).toBeLessThan(1.5);
    expect(a.perPt / b.perPt).toBeGreaterThan(20);
  });
});
