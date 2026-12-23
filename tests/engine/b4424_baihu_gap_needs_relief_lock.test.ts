/**
 * B4424 —— 「白虎开口」在**本来没有地形**的地块上恒真（B4041 同族）
 *
 * 现场（舟山，海岛；B4423 部署后 OCR 触发率审计）：
 * ```
 * 舟山 overall 68 → **40**，veto **5/5**，理由 {"白虎开口":4, "路反弓":2, "水反弓":1}
 * 白虎开口 触发 2/12 地块（舟山 4/5、武夷山 1/5）
 * ```
 * 根因：`detectBaihuGap()` = `baihu.score < 25 && (baihu.height <= 0 || baihu.distance > 800)`；
 * 白虎方是海面 ⇒ `height 0`（B4423 把噪声峰归零后更容易）⇒ **恒真** ⇒ 硬否决整盘。
 * 「本来没有高差」与「该有砂却没有」是两件事，只有后者才是"开口"。
 *
 * 处置：要求该扇区`已经`有起伏（`sectorMaxRiseM >= 3m`，与砂峰显著性下限同口径）。
 *
 * 判据：
 *  ① 无起伏（sectorMaxRiseM 0/2）⇒ **不判**开口；
 *  ② 有起伏（10m）且白虎低分/无砂 ⇒ 仍判开口（**反证**：不许把闸门关掉）；
 *  ③ 字段缺省（旧数据无 sectorMaxRiseM）⇒ 按"有起伏"处理（从严，保持旧行为）。
 */
import { describe, it, expect } from 'vitest';
import { detectBaihuGap } from '../../src/engine/fengshui/yin/point_selection.ts';

const fsWith = (baihu: Record<string, unknown>) => ({ baihu } as never);

describe('B4424 白虎开口需要"确有起伏"', () => {
  it('① 无起伏（海面/平原）⇒ 不判开口', () => {
    expect(detectBaihuGap(fsWith({ score: 10, height: 0, distance: 0, sectorMaxRiseM: 0 }))).toBe(false);
    expect(detectBaihuGap(fsWith({ score: 10, height: 0, distance: 0, sectorMaxRiseM: 2 }))).toBe(false);
  });

  it('② 反证：有起伏却无砂（10m）⇒ 仍判开口', () => {
    expect(detectBaihuGap(fsWith({ score: 10, height: 0, distance: 0, sectorMaxRiseM: 10 }))).toBe(true);
  });

  it('③ 字段缺省（旧数据）⇒ 按"有起伏"从严处理，保持旧行为', () => {
    expect(detectBaihuGap(fsWith({ score: 10, height: 0, distance: 0 }))).toBe(true);
  });

  it('④ 白虎正常（有砂、分高）⇒ 任何情况都不判开口', () => {
    expect(detectBaihuGap(fsWith({ score: 70, height: 20, distance: 300, sectorMaxRiseM: 20 }))).toBe(false);
  });
});
