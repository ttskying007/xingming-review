/**
 * 寻龙3D龙脉线宽量纲归一化测试
 *
 * 根因回归：vein.strength 数据量纲为 0~100，直接代入 0.5 + s*0.5
 * 导致管道半径爆大 25~50 倍（红色气球）。normalizeVeinStrength 必须
 * 兼容 0~100 与 0~1 两种量纲并 clamp 到 [0,1]。
 */
import { describe, it, expect } from 'vitest';
import { normalizeVeinStrength } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';

describe('normalizeVeinStrength 量纲归一化', () => {
  it('百分制 80 → 0.8', () => {
    expect(normalizeVeinStrength(80)).toBeCloseTo(0.8, 5);
  });

  it('已归一化 0.8 保持不变', () => {
    expect(normalizeVeinStrength(0.8)).toBeCloseTo(0.8, 5);
  });

  it('undefined 回退 0.5', () => {
    expect(normalizeVeinStrength(undefined)).toBe(0.5);
  });

  it('NaN 回退 0.5', () => {
    expect(normalizeVeinStrength(Number.NaN)).toBe(0.5);
  });

  it('超过 100 clamp 到 1', () => {
    expect(normalizeVeinStrength(150)).toBe(1);
  });

  it('负数 clamp 到 0', () => {
    expect(normalizeVeinStrength(-5)).toBe(0);
  });

  it('边界值 1 视为已归一化', () => {
    expect(normalizeVeinStrength(1)).toBe(1);
  });

  it('半径因子范围：strengthFactor = 0.5 + norm*0.5 恒在 [0.5, 1.0]', () => {
    for (const s of [0, 0.3, 1, 20, 50, 80, 100, 999]) {
      const f = 0.5 + normalizeVeinStrength(s) * 0.5;
      expect(f).toBeGreaterThanOrEqual(0.5);
      expect(f).toBeLessThanOrEqual(1.0);
    }
  });
});
