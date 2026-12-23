/**
 * G52 气场模拟参数 — 纯函数单测（node 环境）
 *
 * 覆盖：粒子数按户型面积缩放（下限/上限/线性）、30fps 帧间隔常量。
 */

import { describe, expect, it } from 'vitest';
import {
  FRAME_INTERVAL_30FPS,
  PARTICLE_MIN,
  PARTICLE_MAX,
  calcParticleCount,
} from '../../src/engine/fengshui/qi_simulation/qi_field_params';

describe('calcParticleCount 粒子数按面积缩放', () => {
  it('小户型落到下限 2000', () => {
    expect(calcParticleCount(300, 250)).toBe(2000); // 75000/40 ≈ 1875 → clamp
    expect(calcParticleCount(200, 150)).toBe(2000);
    expect(calcParticleCount(1, 1)).toBe(2000);
  });

  it('中型户型按面积线性', () => {
    expect(calcParticleCount(400, 300)).toBe(3000); // 120000/40 = 3000
    expect(calcParticleCount(500, 400)).toBe(5000); // 200000/40 = 5000
  });

  it('大户型封顶 6000', () => {
    expect(calcParticleCount(600, 450)).toBe(6000); // 270000/40 = 6750 → clamp
    expect(calcParticleCount(1000, 1000)).toBe(6000);
  });

  it('边界常量一致', () => {
    expect(PARTICLE_MIN).toBe(2000);
    expect(PARTICLE_MAX).toBe(6000);
    expect(FRAME_INTERVAL_30FPS).toBeCloseTo(33.33, 1);
  });
});
