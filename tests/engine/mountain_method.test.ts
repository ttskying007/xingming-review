import { describe, it, expect } from 'vitest';
import { calculateFacing, calculateSitting } from '../../src/engine/fengshui/yin/mountain_method';

// ═══════════════════════════════════════
// 阴宅山法（B2.1 缺口补齐冒烟 + B2.4 类型修复回归：SymbolFeature.direction 依赖方）
// ═══════════════════════════════════════

describe('阴宅山法引擎冒烟', () => {
  it('calculateFacing 穴-明堂向量输出 0-360 方位角', () => {
    // 穴在北、明堂在南 → 朝南（180°）
    const facing = calculateFacing([39.92, 116.40], [39.90, 116.40]);
    expect(facing).toBeGreaterThanOrEqual(0);
    expect(facing).toBeLessThan(360);
    // 南北朝向：角度接近 180（±15 容差）
    expect(Math.abs(facing - 180)).toBeLessThan(15);
  });

  it('calculateSitting 与 facing 互补 180°', () => {
    expect(calculateSitting(0)).toBe(180);
    expect(calculateSitting(180)).toBe(0);
    expect(calculateSitting(90)).toBe(270);
  });

  it('calculateFacing 东西朝向：穴在西、明堂在东 → 朝东（90°±15）', () => {
    const facing = calculateFacing([39.90, 116.38], [39.90, 116.42]);
    expect(Math.abs(facing - 90)).toBeLessThan(15);
  });
});
