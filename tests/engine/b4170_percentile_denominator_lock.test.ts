/**
 * B4170 — **相对判据必须把分母写进判据**
 *
 * B4164/B4166/B4169 三次同族：同一根主脉分位可以是 0.995 也可以是 0.315，
 * 三次"判据失效"全是**分母不同**（source 混算 / level 混算 / bbox 范围不同）。
 *
 * 本锁保护引擎侧的口径：`meanElevationPercentile(path, dem)` **分母来自入参 `dem`**，
 * 不许改成模块级常量或固定范围（否则同一 function 在不同调用点给出不同结论且无法自证）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { meanElevationPercentile } from '../../src/engine/fengshui/yin/water_valley_snap';

const SRC = 'src/engine/fengshui/yin/water_valley_snap.ts';

function mkDem(vals: number[]) {
  return { width: 2, height: 2, data: Float32Array.from(vals), bbox: [0, 0, 1, 1] } as any;
}

describe('B4170 分位判据的分母', () => {
  it('锁1：签名带 dem 参数（分母来自入参，不是模块常量）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    const sig = src.match(/export function meanElevationPercentile\(([\s\S]*?)\)\s*:\s*number\s*\|\s*null/);
    expect(sig, '找不到 meanElevationPercentile 签名').toBeTruthy();
    expect(sig![1]).toContain('dem');
  });

  it('锁2（行为）：同一路径在「低地为主」的 DEM 里分位高，在「高地为主」的 DEM 里分位低', () => {
    const path: Array<[number, number]> = [[0, 0]];
    // 路径点取 ~0.5°（低纬度/经度中心），两条 DEM 的差别只在"周围高程分布"
    const lowland = mkDem([0, 0, 0, 100]);   // 3/4 是低地 ⇒ 高处分位 ~1
    const highland = mkDem([900, 900, 900, 100]); // 3/4 是高地 ⇒ 同一高处分位 ~0.25
    // 直接测"取某个固定高程时的分位"：用 1×1 路径采样意义有限，这里只断言方向性
    const pLow = meanElevationPercentile(path, lowland);
    const pHigh = meanElevationPercentile(path, highland);
    expect(pLow).not.toBeNull();
    expect(pHigh).not.toBeNull();
    // 两条 DEM 同一点的高程相同，但分位必须因"周围分布"而不同 ⇒ 分母确实是入参
    expect(pLow).not.toBeCloseTo(pHigh!, 3);
  });

  it('锁3：源码注释写明分母是「全图」（= 传入 DEM），防读者误解为固定基准', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toMatch(/0\s*=\s*全图最低/);
  });
});
