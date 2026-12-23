/**
 * B4295 —— 40 秒 `analysisMs` 的**第二个决定性维度**：DEM 网格规模
 *
 * 取证过程（本批）：
 *   ① 真 DEM 复现（`scripts/probe_b4295_yin_real_dem.mjs`，天安门 2km / Copernicus 148×148@27m）：
 *      `analysisMs 731ms / candidates 22 / 33.2ms per point` —— **毫秒级，不是 40s**；
 *   ② 怀疑"并行评估 30s 超时 + 串行重算"⇒ 直接在 Node 里调 `evaluateCandidatesParallel`：
 *      **1ms 返回 null**，因为 Node 没有全局 `Worker`（`typeof Worker === 'undefined'`）⇒ **假设被否**；
 *   ③ 因此 40s 只能来自"**同一段 CPU，但规模不同**" —— 而台账里只有 `bboxSpanKm`，
 *      **没有 DEM 网格尺寸/分辨率**（196×196@10m 与 148×148@27m 完全不是一件事）。
 *
 * 处置：台账行新增 `demGrid: {width,height,resolution}`（取自 `details.dem`）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { yinPerfFromReport } from '../../../server/yin_perf_store.ts';

const STORE = fs.readFileSync('server/yin_perf_store.ts', 'utf8');

const baseReport = {
  results: [{
    details: {
      osmTimings: { demMs: 1, terrainMs: 2, osmMs: 3, analysisMs: 4, totalMs: 5, candidates: 22, evaluatedPoints: 22, veins: 6, analysisPerPointMs: 0.18 },
      dem: { width: 196, height: 196, resolution: 10, bbox: [1, 2, 3, 4] },
      waterFeaturesList: [], osmRoads: [],
    },
  }],
};

describe('B4295 台账记录 DEM 网格规模', () => {
  it('① 行为：demGrid 从 details.dem 取到三数', () => {
    const r = yinPerfFromReport(baseReport);
    expect(r.demGrid).toEqual({ width: 196, height: 196, resolution: 10 });
  });

  it('② 缺 details.dem 时为 null（不写假 0，也不抛）', () => {
    const r = yinPerfFromReport({ results: [{ details: { osmTimings: {}, dem: undefined } }] });
    expect(r.demGrid).toBeNull();
  });

  it('③ 非数字/缺字段 ⇒ null（防 `Number(undefined)` 之类的假值）', () => {
    const r = yinPerfFromReport({ results: [{ details: { dem: { width: 'abc', height: 10, resolution: 30 } } }] });
    expect(r.demGrid).toBeNull();
  });

  it('④ 台账行类型里必须有 demGrid（否则写进去也读不到）', () => {
    expect(STORE).toMatch(/demGrid: \{ width: number; height: number; resolution: number \} \| null;/);
  });

  it('⑤ 反证：把 width/height 互换，① 的断言会红（判据不是恒绿）', () => {
    const swapped = { ...baseReport, results: [{ details: { ...baseReport.results[0].details, dem: { width: 196, height: 10, resolution: 10 } } }] };
    expect(yinPerfFromReport(swapped).demGrid).not.toEqual({ width: 196, height: 196, resolution: 10 });
  });
});
