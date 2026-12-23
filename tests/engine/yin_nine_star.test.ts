/**
 * 九星峰形分类测试 — 《撼龙经》查形落地验证
 *
 * 构造典型 DEM 形态验证 classifyNineStarPeak 判定与 nineStarScoreAdjust 符号。
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { classifyNineStarPeak, nineStarScoreAdjust } from '../../src/engine/fengshui/yin/nine_star_peaks';
import type { NineStarPeak } from '../../src/engine/fengshui/yin/nine_star_peaks';

const SIZE = 21;
const CENTER = Math.floor(SIZE / 2);

/** 以中心为峰顶，按 elevFn(距峰顶格数) 生成径向对称 DEM */
function buildRadialDEM(elevFn: (dist: number) => number, resolution = 30): DEMGrid {
  const data = new Float32Array(SIZE * SIZE);
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const dist = Math.sqrt((c - CENTER) ** 2 + (r - CENTER) ** 2);
      data[r * SIZE + c] = elevFn(dist);
    }
  }
  return {
    width: SIZE,
    height: SIZE,
    data,
    bbox: [116, 40, 116.01, 40.01],
    resolution,
  };
}

describe('classifyNineStarPeak — 九星峰形分类', () => {
  it('峰顶高程无效（NaN）时返回 null', () => {
    const dem = buildRadialDEM(() => NaN);
    expect(classifyNineStarPeak(dem, [CENTER, CENTER])).toBeNull();
  });

  it('近乎平地（无峰）→ 右弼（隐曜，吉）', () => {
    const dem = buildRadialDEM(() => 100); // 完全平坦
    const res = classifyNineStarPeak(dem, [CENTER, CENTER]);
    expect(res).not.toBeNull();
    expect(res!.star).toBe('右弼');
    expect(res!.auspicious).toBe(true);
    expect(res!.wuxing).toBe('水');
  });

  it('尖锥高峰（顶尖坡陡对称）→ 贪狼（木，吉）', () => {
    // 凹形剖面（近陡远缓）= 顶尖：topFlat≈0.63>0.6，steepness≈0.33（<0.45 不判廉贞）
    const dem = buildRadialDEM(d => 200 - 20 * Math.sqrt(d));
    const res = classifyNineStarPeak(dem, [CENTER, CENTER]);
    expect(res).not.toBeNull();
    expect(res!.star).toBe('贪狼');
    expect(res!.auspicious).toBe(true);
    expect(res!.wuxing).toBe('木');
  });

  it('方正平顶台地 → 巨门（土，吉）', () => {
    // 顶部 2 格内平坦，远处陡降 → topFlat 低、relHeight 足
    const dem = buildRadialDEM(d => (d <= 2.5 ? 200 : 200 - 25 * (d - 2.5)));
    const res = classifyNineStarPeak(dem, [CENTER, CENTER]);
    expect(res).not.toBeNull();
    expect(res!.star).toBe('巨门');
    expect(res!.auspicious).toBe(true);
    expect(res!.wuxing).toBe('土');
  });

  it('低矮圆润小丘 → 左辅（土，吉）', () => {
    // relHeight<12、顶平、圆润：峰顶 105，远圈约 -8
    const dem = buildRadialDEM(d => 105 - 1.6 * d);
    const res = classifyNineStarPeak(dem, [CENTER, CENTER]);
    expect(res).not.toBeNull();
    expect(res!.star).toBe('左辅');
    expect(res!.auspicious).toBe(true);
  });

  it('破碎偏斜山体 → 破军（金，凶）', () => {
    // 非对称+方向间高差剧烈跳变
    const data = new Float32Array(SIZE * SIZE);
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const dc = c - CENTER;
        const dr = r - CENTER;
        const dist = Math.sqrt(dc * dc + dr * dr);
        // 一半方向陡崖、一半方向平缓 + 锯齿抖动
        const angle = Math.atan2(dr, dc);
        const jag = Math.sin(angle * 8) * 40; // 8 向剧烈锯齿
        const base = dc > 0 ? 200 - 45 * dist : 200 - 4 * dist; // 强偏斜
        data[r * SIZE + c] = base + (dist > 1 ? jag : 0);
      }
    }
    const dem: DEMGrid = { width: SIZE, height: SIZE, data, bbox: [116, 40, 116.01, 40.01], resolution: 30 };
    const res = classifyNineStarPeak(dem, [CENTER, CENTER]);
    expect(res).not.toBeNull();
    expect(['破军', '禄存']).toContain(res!.star); // 破碎/拖脚均为凶
    expect(res!.auspicious).toBe(false);
  });

  it('低缓连绵坡 → 文曲（水，凶）', () => {
    // steepness<0.12（每格 30m 降 <3.6m）、relHeight<25
    const dem = buildRadialDEM(d => 120 - 2.5 * d);
    const res = classifyNineStarPeak(dem, [CENTER, CENTER]);
    expect(res).not.toBeNull();
    expect(res!.star).toBe('文曲');
    expect(res!.auspicious).toBe(false);
  });

  it('置信度在 0~1 范围且保留两位小数', () => {
    const dem = buildRadialDEM(d => 200 - 10 * d);
    const res = classifyNineStarPeak(dem, [CENTER, CENTER]);
    expect(res).not.toBeNull();
    expect(res!.confidence).toBeGreaterThan(0);
    expect(res!.confidence).toBeLessThanOrEqual(1);
    expect(res!.confidence).toBe(Math.round(res!.confidence * 100) / 100);
  });
});

describe('nineStarScoreAdjust — 九星吉凶评分调整', () => {
  const mk = (star: string, auspicious: boolean, confidence = 1): NineStarPeak => ({
    star, auspicious, confidence,
    wuxing: '土', description: '',
  });

  it('吉星（贪狼）满置信 +8', () => {
    expect(nineStarScoreAdjust(mk('贪狼', true))).toBe(8);
  });

  it('凶星（破军）满置信 -8', () => {
    expect(nineStarScoreAdjust(mk('破军', false))).toBe(-8);
  });

  it('置信度按比例缩放', () => {
    expect(nineStarScoreAdjust(mk('武曲', true, 0.5))).toBe(4);
    expect(nineStarScoreAdjust(mk('文曲', false, 0.5))).toBe(-4);
  });

  it('廉贞作祖山反转为权星加分', () => {
    expect(nineStarScoreAdjust(mk('廉贞', false, 1), true)).toBe(6);
    expect(nineStarScoreAdjust(mk('廉贞', false, 1), false)).toBe(-8);
  });
});
