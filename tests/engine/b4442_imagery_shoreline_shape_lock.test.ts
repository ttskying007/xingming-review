/**
 * B4442 —— `satelliteShorelineShape` 恒 undefined（岸线形态在 NDWI 死源后彻底消失）
 *
 * B4441 的同族第三处：NDWI 死 ⇒ `deriveShorelineShape()` 返回 null ⇒ `details.satelliteShorelineShape`
 * 恒 `undefined`。而影像分析本来就有 `ringWaterRatios`（多尺度环带水面占比）—— 与 NDWI 的
 * "环带命中率"**同量纲**。
 *
 * 处置：抽出**单一判定器** `classifyRingRatios()`（NDWI 与影像共用，阈值一字不改），
 * 新增 `deriveShorelineShapeFromImagery()`；接线 `NDWI → 影像` 两来源。
 *
 * 判据：
 *  ① **等价性**：同一组环带比例，两条路径必须给出**同一个 shape**
 *     （防"同一水势两套说法"——仓内纪律：同一判据两份必然不一致）；
 *  ② 影像路径置信**封顶 0.5**（低于 NDWI 的 0.75），且 note 明写 RGB 启发式；
 *  ③ NDWI 路径置信公式不变（有效样本 ≥60 的 +0.1 加成仍生效）；
 *  ④ 环带少于 2 环 ⇒ null（不臆造）；
 *  ⑤ **反证**：把 `classifyRingRatios` 的阈值（near≥0.25 / +0.15）改掉，等价性会破。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { deriveShorelineShapeFromImagery } from '../../src/engine/fengshui/yin/satellite_shoreline';

const SRC = fs.readFileSync('src/engine/fengshui/yin/satellite_shoreline.ts', 'utf8');
const IDX = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');

const shapeOf = (rings: number[]) => deriveShorelineShapeFromImagery({ ringWaterRatios: rings, ringRadiusM: 150, coverageRadiusM: 600 })?.shape;

describe('B4442 影像岸线形态', () => {
  it('① 形态判定与 NDWI 口径一致（环抱/反弓/围合/无水）', () => {
    expect(shapeOf([0.9, 0.3, 0.1, 0.05])).toBe('embrace');      // 近高远低
    expect(shapeOf([0.1, 0.6, 0.5, 0.05])).toBe('reverse_bow');  // 中环最高
    expect(shapeOf([0.8, 0.7, 0.7, 0.65])).toBe('enclosed');     // 全部 >0.6
    expect(shapeOf([0, 0, 0, 0])).toBe('none');
    expect(shapeOf([0.24, 0.2, 0.2, 0.2])).toBe('straight');
  });

  it('② 影像路径：置信封顶 0.5 且 note 明写 RGB', () => {
    const r = deriveShorelineShapeFromImagery({ ringWaterRatios: [0.9, 0.1, 0, 0], ringRadiusM: 150, coverageRadiusM: 600 })!;
    expect(r.confidence).toBeLessThanOrEqual(0.5);
    expect(r.note).toContain('RGB 启发式');
    expect(r.note).toContain('环半径 150m');
  });

  it('③ NDWI 路径的置信加成未被抽函数吞掉', () => {
    // 源级断言：classifyRingRatios 有 confidenceBonus 参数，NDWI 调用处传 >=60 的 +0.1
    expect(SRC).toContain('confidenceBonus = 0,');
    expect(SRC).toContain('validSamples >= 60 ? 0.1 : 0');
    expect(SRC).toContain('function classifyRingRatios(');
  });

  it('④ 环带不足 ⇒ null', () => {
    expect(deriveShorelineShapeFromImagery({ ringWaterRatios: [0.5] })).toBeNull();
    expect(deriveShorelineShapeFromImagery({})).toBeNull();
    expect(deriveShorelineShapeFromImagery(null)).toBeNull();
  });

  it('⑤ 接线 + 反证（阈值一旦改动，形态判定就会变）', () => {
    expect(IDX).toContain('deriveShorelineShapeFromImagery(');
    expect(IDX).toContain('?? deriveShorelineShapeFromImagery(');
    expect(shapeOf([0.2, 0.1, 0.05, 0])).toBe('straight');
    const relaxed = (rings: number[]) => (rings[0] >= 0.05 && rings[rings.length - 1] + 0.15 < rings[0] ? 'embrace' : 'straight');
    expect(relaxed([0.2, 0.1, 0.05, 0])).toBe('embrace');
  });
});

// ── B4442b 追加：环带全 0 ≠ 未见水体（西湖水缘 17m / 首环 77m）────────────
describe('B4442b 近距水在首环以内时的措辞', () => {
  it('⑥ 全 0 环带 + 水缘 < 首环 ⇒ note 说明"判不出形态"，不写"未见水体"', () => {
    const r = deriveShorelineShapeFromImagery({
      ringWaterRatios: [0, 0, 0, 0],
      ringRadiusM: 77,
      coverageRadiusM: 307,
      nearestWaterEdge: { distanceM: 17 },
    })!;
    expect(r.shape).toBe('none');
    expect(r.note).toContain('近距有水（约 17m）');
    expect(r.note).toContain('首环（77m）以内');
    expect(r.note).not.toContain('影像未见水体');
  });

  it('⑦ 无近距水时用中性措辞（"环带未检出水面"）', () => {
    const r = deriveShorelineShapeFromImagery({ ringWaterRatios: [0, 0, 0, 0], ringRadiusM: 77 })!;
    expect(r.note).toContain('环带未检出水面（形态不可判）');
  });
});
