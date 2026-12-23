/**
 * R1 罗盘旋转交互纯函数测试
 *
 * 覆盖 useLuopanRotation 导出的角度数学：
 * - normalizeDegree 归一化
 * - pointerToDegree 屏幕坐标→方位角（0=正北顺时针）
 * - shortestDelta 最短带符号角差
 * - snapDegree 24山磁吸（±tolerance 内吸附 / 外不吸）
 * - inertiaTotalDelta 惯性衰减总回转量（等比数列和）
 */

import { describe, it, expect } from 'vitest';
import {
  normalizeDegree,
  pointerToDegree,
  shortestDelta,
  snapDegree,
  inertiaTotalDelta,
} from '../../src/hooks/useLuopanRotation';

describe('normalizeDegree', () => {
  it('区间内原样返回', () => {
    expect(normalizeDegree(0)).toBe(0);
    expect(normalizeDegree(359.5)).toBe(359.5);
  });

  it('负角度归一化到 [0, 360)', () => {
    expect(normalizeDegree(-90)).toBe(270);
    expect(normalizeDegree(-360)).toBe(0);
    expect(normalizeDegree(-725)).toBeCloseTo(355, 10);
  });

  it('超 360 折返', () => {
    expect(normalizeDegree(360)).toBe(0);
    expect(normalizeDegree(720.5)).toBeCloseTo(0.5, 10);
  });
});

describe('pointerToDegree', () => {
  const cx = 100, cy = 100;

  it('正上方 = 0°（正北）', () => {
    expect(pointerToDegree(cx, cy, 100, 0)).toBeCloseTo(0, 6);
  });

  it('正右方 = 90°（正东，顺时针）', () => {
    expect(pointerToDegree(cx, cy, 200, 100)).toBeCloseTo(90, 6);
  });

  it('正下方 = 180°（正南）', () => {
    expect(pointerToDegree(cx, cy, 100, 200)).toBeCloseTo(180, 6);
  });

  it('正左方 = 270°（正西）', () => {
    expect(pointerToDegree(cx, cy, 0, 100)).toBeCloseTo(270, 6);
  });

  it('右上 45°', () => {
    expect(pointerToDegree(cx, cy, 200, 0)).toBeCloseTo(45, 6);
  });
});

describe('shortestDelta', () => {
  it('普通差值', () => {
    expect(shortestDelta(10, 30)).toBe(20);
    expect(shortestDelta(30, 10)).toBe(-20);
  });

  it('跨 0° 边界走短弧', () => {
    expect(shortestDelta(350, 10)).toBe(20);
    expect(shortestDelta(10, 350)).toBe(-20);
  });

  it('对径 180° 归入正区间 (−180, 180]', () => {
    expect(shortestDelta(0, 180)).toBe(180);
    expect(shortestDelta(90, 270)).toBe(180);
  });

  it('同角为 0', () => {
    expect(shortestDelta(123.4, 123.4)).toBe(0);
  });
});

describe('snapDegree（24山 15°格磁吸，默认容差 ±1.5°）', () => {
  it('容差内吸附到山心', () => {
    expect(snapDegree(15.9)).toBe(15);
    expect(snapDegree(14.2)).toBe(15);
    expect(snapDegree(1.4)).toBe(0);
    expect(snapDegree(358.6)).toBe(0); // 跨 0° 边界吸附
  });

  it('恰在容差边界（1.5°）吸附', () => {
    expect(snapDegree(16.5)).toBe(15);
    expect(snapDegree(13.5)).toBe(15);
  });

  it('容差外不吸附', () => {
    expect(snapDegree(16.6)).toBeCloseTo(16.6, 10);
    expect(snapDegree(7.5)).toBeCloseTo(7.5, 10); // 两格正中
    expect(snapDegree(22.4)).toBeCloseTo(22.4, 10);
  });

  it('自定义 step/tolerance/offset', () => {
    expect(snapDegree(89.5, 90, 1)).toBe(90);
    expect(snapDegree(88.5, 90, 1)).toBeCloseTo(88.5, 10);
    // offset=7.5：吸到格线（山界）而非山心
    expect(snapDegree(8.0, 15, 1.5, 7.5)).toBe(7.5);
  });

  it('网格点自身不动', () => {
    expect(snapDegree(0)).toBe(0);
    expect(snapDegree(345)).toBe(345);
  });
});

describe('inertiaTotalDelta（friction=0.95，minV=0.1°/帧）', () => {
  it('初速低于阈值不产生回转', () => {
    expect(inertiaTotalDelta(0.05)).toBe(0);
    expect(inertiaTotalDelta(-0.09)).toBe(0);
  });

  it('等比数列和公式：与逐帧模拟一致', () => {
    const simulate = (v0: number, friction: number, minV: number) => {
      let v = v0, total = 0;
      for (;;) {
        v *= friction;
        if (Math.abs(v) < minV) return total;
        total += v;
      }
    };
    for (const v0 of [5, 12, -8, 0.3]) {
      // 公式含最后一帧临界项，与模拟差异不超过一帧速度量级
      expect(Math.abs(inertiaTotalDelta(v0) - simulate(v0, 0.95, 0.1))).toBeLessThanOrEqual(0.1);
    }
  });

  it('方向与初速一致、速度越大回转越多', () => {
    expect(inertiaTotalDelta(5)).toBeGreaterThan(0);
    expect(inertiaTotalDelta(-5)).toBeLessThan(0);
    expect(inertiaTotalDelta(10)).toBeGreaterThan(inertiaTotalDelta(5));
  });

  it('非法摩擦系数返回 0', () => {
    expect(inertiaTotalDelta(5, 0)).toBe(0);
    expect(inertiaTotalDelta(5, 1)).toBe(0);
  });
});
