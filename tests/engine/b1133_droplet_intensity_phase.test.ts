/**
 * B1133 永久测试：3D 水滴数量/大小随雨强联动 + 汇流时间错峰相位（源码级锁）
 *
 * 承接 B1131（速度物理化）：本批补完「雨强→视觉」的体积口径与到达顺序口径——
 *   ① 数量 = 长度基数 × (0.6 + 0.8·i/80)，i≥80mm/h 满档（雨大水多滴多）；
 *   ② 半径 × (0.8 + 0.4·i/80)（与流速不变的稳态物理不矛盾：只改体积呈现）；
 *   ③ 初相 = 种子格汇流时间/maxTravelMin 平移——下游路径水滴视觉上晚到，
 *      与汇流到达顺序一致（timeOfConcentrationMin 复用，不重算）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const ENG = () => readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');

describe('B1133 水滴雨强联动 + 错峰相位', () => {
  it('① 雨强归一：count 半径均含 iNorm 因子（i/80 钳制）', () => {
    const src = ENG();
    expect(src).toContain("Math.min(1, Math.max(0, (flow.intensityMmPerHour ?? 30) / 80))");
    // 旧纯长度公式不再使用（防回退）
    expect(src).not.toContain('Math.max(3, Math.min(14, Math.round(total / 6)))');
    expect(src).toContain('Math.round((total / 6) * (0.6 + 0.8 * iNorm))');
    expect(src).toContain('(0.088 + 0.019 * cls) * (0.8 + 0.4 * iNorm)'); // B1163 放大 1.6×
  });

  it('② 错峰相位：初相 = 汇流时间/maxTravelMin，下游晚到；B1131 速度公式保留', () => {
    const src = ENG();
    expect(src).toContain('flow.timeOfConcentrationMin?.[seedIdx]');
    expect(src).toContain('(tSeed / flow.maxTravelMin) % 1');
    expect(src).toContain('const u = ((k / count) + pathPhase) % 1');
    // B1131 速度物理化不被本批破坏
    expect(src).toContain('const speedPerSec = 0.06 + 0.24 * speedNorm');
    // 诚实注释：稳态流速不随雨强（体积口径与流速解耦）
    expect(src).toContain('与流速不变的稳态物理不矛盾');
  });
});
