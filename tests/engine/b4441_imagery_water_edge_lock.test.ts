/**
 * B4441 —— `satelliteWaterEdge` 恒 `undefined` ⇒ 「影像补盲割脚水」分支从未触发过
 *
 * 现场（2026-11-13，汉阳陵/西湖，带 imageryAnalysis）：`details.satelliteWaterEdge` **undefined**、
 * `satelliteShorelineShape` undefined、`satelliteVegetationCross` unavailable ——
 * 全是 NDWI/NDVI 那条死源（`io.biodiversity.ro` ENOTFOUND）的连带损失。
 * 后果：`detectWaterShas()` 里 B3292 的"OSM 无水体但影像见近距水缘 ⇒ 割脚水（影像）"分支**从未执行**。
 *
 * 处置：`deriveWaterEdgeFromImagery()` —— 用影像分析的 `nearestWaterEdge{distanceM,bearingDeg,px,py}`
 * + `coverageBbox` + `mosaic{width,height}` 还原 `SatelliteWaterEdge`（含水缘经纬度）；
 * NDWI 可用时优先 NDWI，否则用它。note 明确写"RGB 启发式、置信较低、岸线像元未计"。
 *
 * 判据：
 *  ① 坐标换算：px/py → 经纬度必须落在 bbox 内，且与入参点自洽（偏差过大则该水缘**不采用**）；
 *  ② 无可换算字段 ⇒ null（不臆造）；
 *  ③ 接线：`satelliteWaterEdge` 与 `detectWaterShas` 的 satEdge 都走"NDWI→影像"两来源；
 *  ④ **反证**：内置一条 5° 外的错误 px/py ⇒ nearest 必须为 null（防止给出错坐标）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { deriveWaterEdgeFromImagery } from '../../src/engine/fengshui/yin/satellite_shoreline';

const PS = fs.readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf8');
const IDX = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');

const LAT = 34.38, LNG = 109.25;
const img = (over: Record<string, unknown> = {}) => ({
  ratios: { water: 0.02 },
  counts: { water: 40 },
  pixelSizeM: 1.0,
  mosaic: { width: 768, height: 768 },
  coverageBbox: [LNG - 0.005, LAT - 0.005, LNG + 0.005, LAT + 0.005],
  nearestWaterEdge: { distanceM: 30, bearingDeg: 90, px: 384, py: 384 },
  ...over,
});

describe('B4441 影像水缘兜底', () => {
  it('① px/py → 经纬度落在 bbox 内，且结构齐全', () => {
    const e = deriveWaterEdgeFromImagery(img(), [LAT, LNG]);
    expect(e).toBeTruthy();
    expect(e!.nearest).toBeTruthy();
    expect(e!.nearest!.lat).toBeGreaterThan(LAT - 0.005);
    expect(e!.nearest!.lat).toBeLessThan(LAT + 0.005);
    expect(e!.nearest!.lng).toBeGreaterThan(LNG - 0.005);
    expect(e!.nearest!.lng).toBeLessThan(LNG + 0.005);
    expect(e!.waterPixels).toBe(40);
    expect(e!.pixelSizeM).toBe(1);
    expect(e!.note).toContain('RGB 启发式');
    expect(e!.note).toContain('岸线像元数未计');
  });

  it('② 缺 coverageBbox / mosaic / ratio ⇒ null（不臆造）', () => {
    expect(deriveWaterEdgeFromImagery(img({ coverageBbox: undefined }), [LAT, LNG])).toBeNull();
    expect(deriveWaterEdgeFromImagery(img({ mosaic: undefined }), [LAT, LNG])).toBeNull();
    expect(deriveWaterEdgeFromImagery(img({ ratios: undefined }), [LAT, LNG])).toBeNull();
    expect(deriveWaterEdgeFromImagery(null, [LAT, LNG])).toBeNull();
  });

  it('③ 接线：两处都用"NDWI → 影像"两来源', () => {
    expect(PS).toContain('deriveWaterEdgeFromImagery(imageryAnalysis, coord)');
    expect(PS).toContain('const fromImg = deriveWaterEdgeFromImagery');
    expect(IDX).toContain('deriveWaterEdgeFromImagery(');
    expect(IDX).toContain('?? deriveWaterEdgeFromImagery(');
    // evaluateXuePoint 的新可选参数必须真的被传入（否则候选评估里拿不到影像水缘）
    expect(IDX).toContain('searchRangeMode, (input as { imageryAnalysis?: unknown }).imageryAnalysis);');
  });

  it('④ 反证：与入参点自洽性校验（越界坐标不采用）', () => {
    // px/py 指向远处（相对 bbox 换算后与入参点相差 > 0.05°）⇒ nearest 应为 null
    const far = deriveWaterEdgeFromImagery(img({
      mosaic: { width: 10, height: 10 },
      coverageBbox: [LNG + 1, LAT + 1, LNG + 1.1, LAT + 1.1],
      nearestWaterEdge: { distanceM: 30, bearingDeg: 90, px: 1, py: 1 },
    }), [LAT, LNG]);
    expect(far).toBeTruthy();
    expect(far!.nearest).toBeNull();
  });
});
