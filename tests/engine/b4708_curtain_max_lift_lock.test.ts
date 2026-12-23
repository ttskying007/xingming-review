/**
 * B4708 —— 开帐诊断：量"两翼最大抬升"，回答"差多少"（判据与实现不动）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { measureCurtainMaxLift } from '../../src/engine/fengshui/yin/dragon_vein';

function wingDem(w = 120, h = 120, lift = 0) {
  // 路径沿经度（lng）⇒ 垂直方向是行（row）⇒ 两翼做成**行带**
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const dy = Math.abs(r - h / 2);
    data[r * w + c] = (dy >= 2 && dy <= 6) ? 500 + lift : 500;
  }
  return { width: w, height: h, data, bbox: [0, 0, 0.05, 0.05] as [number, number, number, number], resolution: 30 };
}

describe('B4708 开帐最大抬升', () => {
  const path: [number, number][] = Array.from({ length: 14 }, (_, i) => [0.02, 0.008 + i * 0.0012]);

  it('① 平地 ⇒ 0（不无中生有）', () => {
    expect(measureCurtainMaxLift(path, wingDem(120, 120, 0) as never)).toBe(0);
  });

  it('② 两翼抬升 12m ⇒ 量到 ≈12m（±2m 容差，最近邻采样）', () => {
    const v = measureCurtainMaxLift(path, wingDem(120, 120, 12) as never);
    expect(v).toBeGreaterThanOrEqual(10);
    expect(v).toBeLessThanOrEqual(14);
  });

  it('③ B4709 起引擎改用逐级诊断（本函数保留为可测工具，不再被直接调用）', () => {
    const s = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    expect(s).toContain('detectCurtainSpreadDiagnostics');
    expect(s).toContain('峰后无显著下降');
    // 反证：旧测量式写法不应再出现（否则又回到"只看最大抬升"的口径）
    expect(s).not.toContain('measureCurtainMaxLift(path, dem)');
  });
});
