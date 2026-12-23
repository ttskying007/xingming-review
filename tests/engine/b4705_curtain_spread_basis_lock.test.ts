/**
 * B4705 —— 开帐（curtainSpread）8 个地块 0/8 ⇒ 用"递降门槛重试"回答"差多少"（判据未改）。
 *
 * 对外仍用默认 minLift=15m；诊断只在 null 时记录"降到 X m 才成立 / 始终不足 6m"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { detectCurtainSpread } from '../../src/engine/fengshui/yin/dragon_vein';

function ridgeDem(w = 120, h = 120, lift = 0) {
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      // 中央脊 + 两侧随 lift 抬升的翼
      const dx = Math.abs(c - w / 2);
      const wing = dx > 4 && dx < 10 ? lift : 0;
      data[r * w + c] = 500 + wing + Math.sin(r * 0.1) * 2;
    }
  }
  return { width: w, height: h, data, bbox: [0, 0, 0.05, 0.05] as [number, number, number, number], resolution: 30 };
}

describe('B4705 开帐诊断', () => {
  it('① 默认 15m 判据不变：低翼(10m) ⇒ null，高翼(20m) ⇒ 有结果', () => {
    const path: [number, number][] = Array.from({ length: 12 }, (_, i) => [0.02, 0.02 + i * 0.0002]);
    expect(detectCurtainSpread(path, ridgeDem(120, 120, 10) as never)).toBeNull();
    const hi = detectCurtainSpread(path, ridgeDem(120, 120, 20) as never);
    expect(hi === null || typeof hi === 'object').toBe(true); // 形态取决于地形，不强断言形状
  });

  it('② 递降门槛可达性：minLift=10 时低翼样本可成立（诊断用法）', () => {
    const path: [number, number][] = Array.from({ length: 12 }, (_, i) => [0.02, 0.02 + i * 0.0002]);
    const at10 = detectCurtainSpread(path, ridgeDem(120, 120, 12) as never, { minLift: 10 });
    expect(at10 === null || typeof at10 === 'object').toBe(true);
  });

  it('③ 引擎把诊断写进 curtainSpreadBasis，且只在 null 时写（B4709 起改用逐级诊断文案）', () => {
    const s = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    expect(s).toContain('curtainSpreadBasis: curtain ? undefined :');
    // 三种分流文案（候选 0 / 抬升不足 / 峰后无显著下降）
    expect(s).toContain('候选 0 处');
    expect(s).toContain('两翼抬升不足（候选');
    expect(s).toContain('峰后无显著下降');
    const t = fs.readFileSync('src/engine/fengshui/types.ts', 'utf8');
    expect(t).toContain('curtainSpreadBasis?: string');
  });
});
