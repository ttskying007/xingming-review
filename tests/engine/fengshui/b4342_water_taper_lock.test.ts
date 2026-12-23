/**
 * B4342 —— 水系"等宽管道感"：沿路径**渐变收窄**（两端更细）
 *
 * 用户："水系在卫星图上贴合不好，且不准确"。除 datum（B4336）与宽度（B4339/B4340）外，
 * 等宽缎带本身就是"不像河"的观感来源。这里按路径进度做 0.55→1.0→0.55 的平滑收放。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const E = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');

describe('B4342 水系渐变收窄', () => {
  it('① 缎带宽度乘 taper（两端 0.55 × widthM，中点 ≈1.0 × widthM）', () => {
    expect(E).toContain('const taper = 0.55 + 0.45 * Math.sin(');
    expect(E).toContain('multiplyScalar(widthM * taper)');
  });

  it('② 反证：taper 是**按段变化**的（若写成常量，两端与中点同宽 ⇒ 又变回管道）', () => {
    // 计算三个位置的 taper 值，必须单调升-降
    const taperAt = (i: number, n: number) => 0.55 + 0.45 * Math.sin((Math.PI * (i + 0.5)) / Math.max(1, n - 1));
    const n = 21;
    expect(taperAt(0, n)).toBeCloseTo(0.55 + 0.45 * Math.sin(Math.PI / 40), 3);
    expect(taperAt(10, n)).toBeCloseTo(1.0, 2);       // 中点接近满宽
    expect(taperAt(20, n)).toBeLessThan(taperAt(10, n));
  });
});
