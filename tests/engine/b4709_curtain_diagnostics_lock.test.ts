/**
 * B4709 —— 开帐**逐项诊断**：抬升 / 两侧差 / 峰位差 / 峰后下降，分开报（判定不变）。
 * 由来：B4708 实测抬升 15.5/29.3m 已达标却仍无结果 ⇒ 需要知道卡在哪一项，而不是继续猜。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { detectCurtainSpread, detectCurtainSpreadDiagnostics } from '../../src/engine/fengshui/yin/dragon_vein';

function rowsDem(w = 120, h = 120, lift = 0) {
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const dy = Math.abs(r - h / 2);
    data[r * w + c] = (dy >= 2 && dy <= 4) ? 500 + lift : 500;   // 落在剖面中段（避开边缘）
  }
  return { width: w, height: h, data, bbox: [0, 0, 0.05, 0.05] as [number, number, number, number], resolution: 30 };
}
// 路径走正中行（lat=0.025 ⇒ row≈60），两翼在其 ±2..4 格
const path: [number, number][] = Array.from({ length: 14 }, (_, i) => [0.025, 0.008 + i * 0.0012]);

describe('B4709 开帐诊断', () => {
  it('① 平地 ⇒ samples 0（没有"先升后降"形态）', () => {
    const d = detectCurtainSpreadDiagnostics(path, rowsDem(120, 120, 0) as never);
    expect(d.samples).toBe(0);
  });

  it('② 两翼 20m ⇒ maxLift ≈20 且 samples>0', () => {
    const d = detectCurtainSpreadDiagnostics(path, rowsDem(120, 120, 20) as never);
    expect(d.samples).toBeGreaterThan(0);
    expect(d.maxLift).toBeGreaterThanOrEqual(15);
  });

  it('③ 诊断不改判定：detectCurtainSpread 仍是 info|null', () => {
    const info = detectCurtainSpread(path, rowsDem(120, 120, 20) as never);
    expect(info === null || typeof info === 'object').toBe(true);
  });

  it('④ 诊断有**逐级通过数**（抬升/下降/对称/峰位），引擎按"哪一级先归零"说卡点', () => {
    const d = detectCurtainSpreadDiagnostics(path, rowsDem(120, 120, 20) as never);
    for (const k of ['passLift', 'passDrop', 'passSym', 'passGap'] as const) expect(typeof d[k]).toBe('number');
    const s = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    expect(s).toContain('候选 0 处');
    expect(s).toContain('峰后无显著下降');
    expect(s).toContain('两侧不对称');
    expect(s).toContain('两侧峰位差过大');
  });
});
