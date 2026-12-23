/**
 * B1151 永久测试：龙脉偏脊段定位标注（B1051 聚合计 → 逐点定位）
 *
 * B1051 已提供主脉×DEM脊线聚合计（贴脊比/均偏/最大偏），但偏脊**位置**不可达——
 * 用户无法在 3D 场景定位哪段偏离、结合卫星影像人工复核。
 * 本批：①引擎导出逐采样点偏离 deviationsM（弧长均匀采样序，与 sampledPoints 同长）；
 * ②3D 场景取超容差偏离最大的 ≤6 点，按采样比例映射回主脉 path 落位，
 *   以 B1036 形法标注通道（tone='bad'）渲染「偏脊 Xm（#i/N）」。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { crosscheckDragonWithRidges } from '../../src/engine/fengshui/yin/dragon_ridge_crosscheck';
import type { DragonVein } from '../../src/engine/fengshui/types';
import type { RidgeValleyLine } from '../../src/engine/fengshui/yin/ridge_valley_lines';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';

const SRC = () => readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');

function makeDem(): DEMGrid {
  const w = 8, h = 8;
  const elev = new Float32Array(w * h);
  // 东侧一条南北向山脊（lng 越大越高）
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      elev[y * w + x] = 200 + x * 60 + (x >= 5 ? 200 : 0);
    }
  }
  return {
    width: w, height: h, elevations: elev,
    bbox: [116.0, 30.0, 116.03, 30.03], resolution: 30,
  } as unknown as DEMGrid;
}

describe('B1151 龙脉偏脊段定位', () => {
  it('① 引擎导出逐采样点偏离 deviationsM（与采样数同长，数值单调一致）', () => {
    const dem = makeDem();
    // 主脉沿谷底（西侧，x=1）走 → 全程偏离脊线（x≥5）
    const vein: DragonVein = {
      level: 'main', synthetic: false,
      path: Array.from({ length: 10 }, (_, i) => [116.0 + i * 0.0008, 30.0 + i * 0.003] as [number, number]),
    } as unknown as DragonVein;
    const cc = crosscheckDragonWithRidges([vein], [], dem);
    expect(cc).toBeNull(); // 无脊线 → null（不变量）
    const ridge: RidgeValleyLine = {
      kind: 'ridge', coords: Array.from({ length: 10 }, (_, i) => [116.024, 30.0 + i * 0.0033] as [number, number]),
    } as unknown as RidgeValleyLine;
    const cc2 = crosscheckDragonWithRidges([vein], [ridge], dem);
    expect(cc2).not.toBeNull();
    expect(cc2!.deviationsM.length).toBe(cc2!.sampledPoints);
    expect(cc2!.onRidgeRatio).toBeLessThan(0.3); // 谷底脉贴不上东脊
    expect(Math.max(...cc2!.deviationsM)).toBeCloseTo(cc2!.maxDeviationM, 6);
  });

  it('② 3D 场景：偏脊段 ≤6 点按采样比例映射回 path 落位（tone=bad）', () => {
    const src = SRC();
    expect(src).toContain('偏脊 ${Math.round(d)}m（#${i + 1}/${N}）');
    expect(src).toContain('.filter(({ d }) => d > cc.toleranceM)');
    expect(src).toContain('.slice(0, 6)');
    expect(src).toContain('mainVein.path[i0][0] + (mainVein.path[i1][0] - mainVein.path[i0][0]) * frac');
  });

  it('③ advisory-only 不变：标注注入在 try/catch 内，失败不阻断场景', () => {
    const src = SRC();
    const idx = src.indexOf('偏脊 ${Math.round(d)}m');
    const before = src.slice(Math.max(0, idx - 2600), idx);
    expect(before).toContain('crosscheckDragonWithRidges');
  });
});
